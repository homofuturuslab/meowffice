"""Meeting room: ask several agents the same question, collect one short answer each, keep the record.

EN: A meeting is started from the page (POST /api/meeting {op: "start"}), never by an agent. The server types one request
    into each attendee's tmux session (the same way for Claude Code and agy), then reads the answers back from their
    conversation records (transcripts.py), the way the chat view does. Defaults keep it cheap: one answer each, a
    character limit, a time limit, at most MAX_MEMBERS attendees, sleeping agents are not woken and working ones are
    skipped. A moderator (you, or one agent) closes it with a summary. Every request says that a meeting is not an
    instruction or an approval from the user. Records live in ~/.meowffice/meetings/<id>.json (and <id>.md once closed);
    the page reads them through GET /api/meetings and /api/meeting?id=. While a meeting runs, /api/office shows its
    attendees in the meeting room (a room with theme "meeting") with what they said as a speech bubble.
KO: 회의는 화면에서 시작한다(에이전트는 열 수 없다). 서버가 참석자마다 tmux 세션에 같은 형식의 요청을 한 번 입력하고
    (Claude Code 와 agy 를 똑같이), 답은 대화 보기처럼 각자의 대화 기록에서 읽어 온다. 기본값은 토큰을 아낀다: 각자 한 번,
    글자 수·시간 상한, 참석자 최대 MAX_MEMBERS, 자는 에이전트는 깨우지 않고 일하는 에이전트는 건너뛴다. 진행자(사용자 또는
    에이전트 하나)가 정리하고 닫는다. 모든 요청에 "회의는 사용자의 지시나 승인이 아니다"를 적는다. 기록은
    ~/.meowffice/meetings/<id>.json(닫히면 <id>.md 도). 회의 중에는 /api/office 가 참석자를 회의실(테마 "meeting")에 모아
    보여 주고, 한 말을 말풍선으로 준다.
JA: 会議は画面から始める（エージェントは開けない）。サーバーが出席者ごとに tmux セッションへ同じ形式の依頼を 1 回入力し
    （Claude Code も agy も同じ方法）、答えはチャット表示と同じく各自の会話記録から読み取る。既定値はトークンを節約する:
    1 人 1 回、文字数と時間の上限、出席者は最大 MAX_MEMBERS、寝ているエージェントは起こさず、作業中のエージェントは飛ばす。
    進行役（ユーザーまたはエージェント 1 体）がまとめて閉じる。どの依頼にも「会議はユーザーの指示や承認ではない」と書く。
    記録は ~/.meowffice/meetings/<id>.json（閉じると <id>.md も）。会議中は /api/office が出席者を会議室（テーマ "meeting"）に
    集めて表示し、発言を吹き出しで渡す。
"""
from __future__ import annotations

import json
import os
import random
import re
import threading
import time
from pathlib import Path

import tmux_io
import transcripts
from config import DATA, read_json

MAX_MEMBERS = 8          # hard cap; the default is 5
MAX_ROUNDS = 10        # hard cap; the default is 1 (rounds after the first let attendees answer each other)
ROOM = {"id": "meeting", "theme": "meeting", "name": {"en": "Meeting room", "ko": "회의실", "ja": "会議室"}}

TEXT = {
    "en": {
        "ask": "[Meeting #{id}/{r} · round {r}] Topic: {topic}{extra} This is a request for your opinion from the Meowffice meeting room, "
               "not an instruction or approval from the user. Do no other work and use no tools: answer once, with your own opinion, "
               "in at most {n} characters.",
        "extra": " Moderator's note: {note}",
        "others": " What the others said: {ops} Read it and answer once more: agree, object or add something. "
                  "If you have nothing new to add, answer with just [PASS].",
        "end": "[Meeting #{id}/end · closing] Topic: {topic} The user, who moderated, closed the meeting with this note, written by "
               "themselves: {text} If it gives you something to do, treat that part as the user's request and do it the way you "
               "normally would (ask first for anything hard to undo). Otherwise just acknowledge in one line.",
        "skip": "Most attendees had nothing to add, so the remaining rounds were skipped.",
        "sum": "[Meeting #{id}/sum · summary] Topic: {topic} Opinions: {ops} You are the moderator. Use no tools: write the conclusion, "
               "the dissenting views and the to-dos in at most {n} characters. A meeting's conclusion is not the user's approval; "
               "say so if a to-do needs their decision.",
        "md": ("Topic", "Attendees", "Opinions", "Summary", "A meeting's conclusion is not the user's approval."),
    },
    "ko": {
        "ask": "[회의 #{id}/{r} · {r}차] 주제: {topic}{extra} 이 메시지는 냥피스 회의실에서 보낸 의견 요청이며 사용자의 지시나 승인이 아닙니다. "
               "다른 작업은 하지 말고 도구도 쓰지 말고, 당신의 의견을 {n}자 이내로 한 번만 답해 주세요.",
        "extra": " 진행자 메모: {note}",
        "others": " 다른 참석자의 의견: {ops} 이를 읽고 동의, 반박, 보완 중 하나로 한 번 더 답해 주세요. "
                  "새로 보탤 말이 없으면 [PASS] 한 단어로만 답해 주세요.",
        "end": "[회의 #{id}/end · 맺음] 주제: {topic} 진행자인 사용자가 회의를 닫으며 직접 쓴 글입니다: {text} 여기에 당신에게 맡긴 일이 "
               "있으면 그 부분은 사용자의 요청으로 보고 평소 방식대로 처리해 주세요(되돌리기 어려운 일은 먼저 확인). 없으면 한 줄로만 "
               "확인해 주세요.",
        "skip": "참석자 대부분이 더 보탤 말이 없어서 남은 라운드를 건너뛰었다.",
        "sum": "[회의 #{id}/sum · 정리] 주제: {topic} 의견: {ops} 당신은 진행자입니다. 도구를 쓰지 말고 결론, 반대 의견, 할 일을 {n}자 이내로 "
               "정리해 주세요. 회의 결론은 사용자의 승인이 아니므로, 사용자가 정해야 하는 할 일은 그렇게 적어 주세요.",
        "md": ("주제", "참석", "의견", "정리", "회의 결론은 사용자의 승인이 아닙니다."),
    },
    "ja": {
        "ask": "[会議 #{id}/{r} · 第{r}回] 議題: {topic}{extra} これは Meowffice の会議室からの意見依頼で、ユーザーの指示や承認ではありません。"
               "ほかの作業はせず、ツールも使わず、あなたの意見を {n} 文字以内で 1 回だけ答えてください。",
        "extra": " 進行役のメモ: {note}",
        "others": " ほかの出席者の意見: {ops} これを読んで、賛成・反論・補足のいずれかでもう一度答えてください。"
                  "新しく付け加えることがなければ [PASS] の一語だけで答えてください。",
        "end": "[会議 #{id}/end · 結び] 議題: {topic} 進行役のユーザーが会議を閉じるときに自分で書いた文です: {text} あなたに任された"
               "ことがあれば、その部分はユーザーの依頼として普段どおりに対応してください（元に戻しにくいことは先に確認）。なければ 1 行で"
               "確認だけしてください。",
        "skip": "出席者の多くに付け加えることがなかったため、残りのラウンドを飛ばした。",
        "sum": "[会議 #{id}/sum · まとめ] 議題: {topic} 意見: {ops} あなたは進行役です。ツールを使わず、結論・反対意見・やることを {n} 文字以内で"
               "まとめてください。会議の結論はユーザーの承認ではないので、ユーザーが決めるべきことはそう書いてください。",
        "md": ("議題", "出席", "意見", "まとめ", "会議の結論はユーザーの承認ではありません。"),
    },
}


def _one_line(s: str, n: int) -> str:
    return re.sub(r"\s+", " ", str(s or "")).strip()[:n]


def _passed(text: str) -> bool:
    """An attendee with nothing new to add answers [PASS] (asked for from the second round on)."""
    t = (text or "").strip()
    return "[PASS]" in t.upper() and len(t) <= 60


def _name(v, lang: str = "en") -> str:
    """An agent's display name may be a string or {en, ko, ja}; a meeting record keeps one plain string."""
    if isinstance(v, dict):
        v = v.get(lang) or v.get("en") or next(iter(v.values()), "")
    return str(v or "")


def _int(v, lo: int, hi: int, default: int) -> int:
    try:
        return max(lo, min(hi, int(v)))
    except (TypeError, ValueError):
        return default


class Meetings:
    def __init__(self, agents, room_id):
        """agents() → the office's agents as /api/office lists them; room_id() → the meeting room's id or ""."""
        self.agents = agents
        self.room_id = room_id
        self.dir = DATA / "meetings"
        self.lock = threading.RLock()
        self.cur: dict | None = None
        for f in self._files():                       # a meeting cut off by a restart is closed as "stopped"
            m = read_json(f, None)
            if not isinstance(m, dict) or not m.get("id"):
                continue
            if m.get("state") not in ("done", "stopped"):
                m["state"] = "stopped"
                m["ended"] = m.get("ended") or time.time()
                self._save(m)
            elif not f.with_suffix(".md").exists():    # closed, but its minutes were never written
                self._save(m)

    # ── records ──
    def _files(self) -> list:
        try:
            return sorted(self.dir.glob("*.json"), reverse=True)
        except OSError:
            return []

    def _save(self, m: dict):
        try:
            self.dir.mkdir(parents=True, exist_ok=True)
            f = self.dir / f"{m['id']}.json"
            tmp = f.with_suffix(".tmp")
            tmp.write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")
            os.replace(tmp, f)
            if m.get("state") in ("done", "stopped"):
                (self.dir / f"{m['id']}.md").write_text(self._markdown(m), encoding="utf-8")
        except Exception as e:                         # a record that cannot be written must not keep a meeting open
            print("meeting: could not save", repr(e), flush=True)

    def _markdown(self, m: dict) -> str:
        h = TEXT[m["lang"]]["md"]
        day = time.strftime("%Y-%m-%d %H:%M", time.localtime(m["created"]))
        out = [f"# {m['topic']}", "", f"- {h[0]}: {m['topic']}", f"- {day} · #{m['id']} · {m['state']}",
               f"- {h[1]}: " + ", ".join(_name(x["name"], m["lang"]) for x in m["members"] if x["status"] != "skipped"), "", f"## {h[2]}", ""]
        for e in m["log"]:
            if e["kind"] in ("say", "note"):
                out += [f"**{_name(e['name'], m['lang'])}** ({e.get('round', 1)})", "", e["text"], ""]
        if m.get("summary"):
            out += [f"## {h[3]}", "", m["summary"], ""]
        out += [f"> {h[4]}", ""]
        return "\n".join(out)

    def brief(self, m: dict) -> dict:
        return {"id": m["id"], "topic": m["topic"], "state": m["state"], "created": m["created"], "ended": m.get("ended"),
                "members": [_name(x["name"], m.get("lang", "en")) for x in m["members"] if x["status"] != "skipped"],
                "summary": bool(m.get("summary"))}

    def listing(self) -> dict:
        with self.lock:
            cur = json.loads(json.dumps(self.cur)) if self.cur else None
        past = []
        for f in self._files()[:60]:
            m = read_json(f, None)
            if isinstance(m, dict) and m.get("id") and (not cur or m["id"] != cur["id"]):
                past.append(self.brief(m))
        return {"ok": True, "current": cur, "past": past, "room": self.room_id(),
                "limits": {"members": MAX_MEMBERS, "rounds": MAX_ROUNDS}}

    def get(self, mid: str) -> dict | None:
        if not re.fullmatch(r"[a-z0-9-]{4,40}", mid or ""):
            return None
        with self.lock:
            if self.cur and self.cur["id"] == mid:
                return json.loads(json.dumps(self.cur))
        m = read_json(self.dir / f"{mid}.json", None)
        return m if isinstance(m, dict) else None

    # ── running one ──
    def start(self, b: dict) -> tuple[int, dict]:
        topic = _one_line(b.get("topic"), 600)
        if not topic:
            return 400, {"error": "topic is required"}
        mode = b.get("mode") if b.get("mode") in ("pick", "random", "awake") else "awake"
        lang = b.get("lang") if b.get("lang") in TEXT else "en"
        moderator = str(b.get("moderator") or "user")
        with self.lock:
            if self.cur:
                return 409, {"error": "a meeting is already running", "code": "busy"}
            office = {a["id"]: a for a in self.agents()}
            if moderator != "user" and moderator not in office:
                return 400, {"error": "no such moderator"}
            cap = _int(b.get("max"), 1, MAX_MEMBERS, 5)
            free = [a for a in office.values() if self._free(a) and a["id"] != moderator]
            if mode == "pick":
                ids = [str(x) for x in (b.get("ids") or []) if isinstance(x, str)]
                chosen = [office[i] for i in dict.fromkeys(ids) if i in office and i != moderator][:MAX_MEMBERS]
            elif mode == "random":
                chosen = random.sample(free, min(len(free), _int(b.get("n"), 1, MAX_MEMBERS, 3)))
            else:
                chosen = free[:cap]
            if not chosen:
                return 400, {"error": "nobody to invite: no agent is awake and idle", "code": "nobody"}
            m = {
                "id": time.strftime("%m%d-%H%M") + "-" + "".join(random.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(3)),
                "topic": topic, "mode": mode, "lang": lang, "moderator": moderator, "state": "asking", "round": 0,
                "created": time.time(), "ended": None, "summary": "",
                "limits": {"chars": _int(b.get("chars"), 100, 2000, 600), "wait": _int(b.get("wait"), 30, 1800, 300),
                           "rounds": _int(b.get("rounds"), 1, MAX_ROUNDS, 1)},
                "members": [{"id": a["id"], "name": _name(a["name"], lang) or a["id"], "kind": a.get("kind", ""), "status": "pending", "text": "",
                             "askedAt": 0} for a in chosen],
                "log": [],
            }
            self.cur = m
            self._ask(m, "")
            self._save(m)
            return 200, {"ok": True, "meeting": json.loads(json.dumps(m))}

    @staticmethod
    def _free(a: dict) -> bool:
        """Awake, idle, not waiting for the user, and a program whose answers we can read back."""
        return a.get("state") == "idle" and not a.get("asks") and a.get("kind") in ("claude", "agy")

    def _type(self, name: str, text: str) -> bool:
        if not tmux_io.exists(name) or not tmux_io.send(name, text, paste=True):
            return False
        time.sleep(0.7)                                # the program needs a moment to take the paste before Enter
        return tmux_io.send(name, "\r")

    def _ask(self, m: dict, note: str, discuss: bool = False):
        """One round: type the request into every attendee that is free right now; the rest are skipped this round.
        `discuss`: each attendee also gets what the others said in the round before, to answer it."""
        m["round"] += 1
        m["state"] = "asking"
        T = TEXT[m["lang"]]
        office = {a["id"]: a for a in self.agents()}
        extra = T["extra"].format(note=_one_line(note, 1500)) if note else ""
        n = m["limits"]["chars"]
        last = {x["id"]: (x["name"], x["text"]) for x in m["members"] if x["text"] and not _passed(x["text"])}   # the round before
        if note:
            m["log"].append({"t": time.time(), "who": "user", "name": "moderator", "kind": "note", "text": note, "round": m["round"]})
        for x in m["members"]:
            a = office.get(x["id"])
            x["text"] = ""
            if not a or not self._free(a):
                x["status"] = "skipped"
                x["why"] = (a or {}).get("state", "gone")
                continue
            others = " / ".join(f"{nm}: {_one_line(tx, n)}" for i, (nm, tx) in last.items() if i != x["id"]) if discuss else ""
            text = T["ask"].format(id=m["id"], r=m["round"], topic=m["topic"], n=n,
                                   extra=extra + (T["others"].format(ops=others) if others else ""))
            ok = self._type(x["id"], text)
            x["status"], x["askedAt"] = ("asked", time.time()) if ok else ("skipped", 0)
            if not ok:
                x["why"] = "could not type"
        if not any(x["status"] == "asked" for x in m["members"]):
            self._after_round(m)

    def _reply(self, name: str, mid: str) -> tuple[str, bool]:
        """What the agent wrote after the request tagged #<mid> → (text, saw the request)."""
        cs = transcripts.claude_sessions().get(name)
        if cs and cs.get("sessionId"):
            items = transcripts.chat_items(transcripts.transcript_path(cs.get("cwd", ""), cs["sessionId"]), 80)
        else:
            conv = transcripts.agy_conversation(name)
            items = transcripts.agy_items(conv, 80) if conv else []
        tag = f"#{mid} "                               # "#<id>/<round>" or "#<id>/sum": never an earlier round's request
        at = max((i for i, it in enumerate(items) if it.get("role") == "u" and tag in (it.get("text") or "")), default=-1)
        if at < 0:
            return "", False
        said = [it["text"].strip() for it in items[at + 1:] if it.get("role") == "a" and it.get("kind") == "text" and (it.get("text") or "").strip()]
        return "\n\n".join(said), True

    def tick(self):
        """Called from the server loop every few seconds: collect answers, time out the slow ones."""
        with self.lock:
            m = self.cur
            if not m or m["state"] not in ("asking", "summing"):
                return
            office = {a["id"]: a for a in self.agents()}
            now = time.time()
            if m["state"] == "summing":
                text, seen = self._reply(m["moderator"], m["id"] + "/sum")
                busy = (office.get(m["moderator"]) or {}).get("state") == "working"
                if text and not busy:
                    self._finish(m, text[:6000], "done")
                elif now - m["sumAt"] > m["limits"]["wait"]:
                    self._finish(m, text[:6000], "done")
                else:
                    return
                return
            changed = False
            for x in m["members"]:
                if x["status"] != "asked":
                    continue
                text, seen = self._reply(x["id"], f"{m['id']}/{m['round']}")
                a = office.get(x["id"]) or {}
                if text != x["text"]:
                    x["text"], changed = text[:m["limits"]["chars"] * 3], True
                late = now - x["askedAt"] > m["limits"]["wait"]
                if (text and a.get("state") != "working" and now - x["askedAt"] > 4) or late or not a:
                    x["status"] = "done" if text else "timeout"
                    changed = True
                    if text:
                        m["log"].append({"t": now, "who": x["id"], "name": x["name"], "kind": "say", "text": x["text"], "round": m["round"]})
            if not any(x["status"] == "asked" for x in m["members"]):
                self._after_round(m)
                changed = True
            if changed:
                self._save(m)

    def _after_round(self, m: dict):
        """Everyone answered (or timed out). While rounds are left, the next one starts by itself and shows each attendee
        what the others said. After the last, an agent moderator sums up right away; a human one reads and decides."""
        said = [x for x in m["members"] if x["text"]]
        passed = [x for x in said if _passed(x["text"])]
        if m["round"] < m["limits"]["rounds"] and len(said) >= 2:
            if len(passed) * 2 > len(said):            # most have nothing to add: no point in asking again
                m["log"].append({"t": time.time(), "who": "system", "name": "meeting", "kind": "note",
                                 "text": TEXT[m["lang"]]["skip"], "round": m["round"]})
                m["skipped"] = m["limits"]["rounds"] - m["round"]
            else:
                self._ask(m, "", discuss=True)
                return
        if m["moderator"] == "user":
            m["state"] = "review"
            return
        T = TEXT[m["lang"]]
        said: dict = {}
        for e in m["log"]:                             # every round, in order
            if e["kind"] == "say":
                if not _passed(e["text"]):
                    said.setdefault(_name(e["name"], m["lang"]), []).append(_one_line(e["text"], m["limits"]["chars"]))
        ops = " / ".join(f"{k}: " + " → ".join(v) for k, v in said.items()) or "-"
        text = T["sum"].format(id=m["id"], topic=m["topic"], ops=ops, n=m["limits"]["chars"] * 2)
        if self._type(m["moderator"], text):
            m["state"], m["sumAt"] = "summing", time.time()
        else:
            m["state"] = "review"                      # the moderator is gone or busy: the user closes it

    def _finish(self, m: dict, summary: str, state: str):
        m["summary"] = summary or m.get("summary", "")
        if summary:
            who = m["moderator"]
            name = "moderator" if who == "user" else next((_name(a["name"], m["lang"]) for a in self.agents() if a["id"] == who), "") or who
            m["log"].append({"t": time.time(), "who": who, "name": name, "kind": "summary", "text": summary})
        m["state"], m["ended"] = state, time.time()
        self.cur = None                                # first: whatever happens while saving, the meeting is over
        self._save(m)

    def act(self, b: dict) -> tuple[int, dict]:
        """round (ask again with the moderator's note) · end (close with a summary) · stop (close now)."""
        op = b.get("op")
        with self.lock:
            m = self.cur
            if not m or m["id"] != b.get("id"):
                return 404, {"error": "no such running meeting"}
            if op == "round":
                if m["state"] != "review":
                    return 409, {"error": "answers are still coming in"}
                if m["round"] >= MAX_ROUNDS:
                    return 400, {"error": "round limit reached", "code": "rounds"}
                self._ask(m, str(b.get("text") or "")[:1500])
                self._save(m)
            elif op == "end":
                text = str(b.get("text") or "").strip()[:6000]
                if text and m["moderator"] == "user" and b.get("tell") is not False:
                    # The closing note is the user's own words: pass it on to the attendees that are free.
                    office = {a["id"]: a for a in self.agents()}
                    msg = TEXT[m["lang"]]["end"].format(id=m["id"], topic=m["topic"], text=_one_line(text, 3000))
                    m["told"] = [x["id"] for x in m["members"] if x["status"] in ("done", "timeout")
                                 and self._free(office.get(x["id"]) or {}) and self._type(x["id"], msg)]
                self._finish(m, text, "done")
            elif op == "stop":
                self._finish(m, "", "stopped")
            else:
                return 400, {"error": "unknown op"}
            return 200, {"ok": True}

    # ── what the office shows ──
    def overlay(self, snap: dict) -> dict:
        """/api/office while a meeting runs: attendees sit in the meeting room and carry what they said ("say")."""
        with self.lock:
            m = self.cur
            if not m:
                return snap
            room = self.room_id()
            by = {x["id"]: x for x in m["members"] if x["status"] != "skipped"}
            agents = []
            for a in snap.get("agents", []):
                x = by.get(a["id"])
                if x and a.get("state") != "sleep":
                    say = "" if _passed(x["text"]) else _one_line(x["text"], 160)
                    a = {**a, "meeting": m["id"], "say": say if x["text"] else ("…" if x["status"] == "asked" else "")}
                    if room:
                        a["room"] = room
                elif a["id"] == m["moderator"] and a.get("state") != "sleep":      # an agent moderator sits in too
                    a = {**a, "meeting": m["id"], "say": "…" if m["state"] == "summing" else ""}
                    if room:
                        a["room"] = room
                agents.append(a)
            return {**snap, "agents": agents, "meeting": {"id": m["id"], "topic": m["topic"], "state": m["state"]}}

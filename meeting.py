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
MIN_CHARS = 2500       # the minutes: at most this many characters
MIN_HOLD = 900         # the scribe is busy: wait this long (s) for it to be free before giving up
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
        "min": "[Meeting #{id}/min · minutes] The meeting has ended. Please write its minutes. Topic: {topic} Attendees: {who} "
               "What was said, in order: {log}{close} Use no tools and do no other work: this only asks for the minutes. Write them in "
               "Markdown, at most {n} characters, with these parts: Discussion, Agreed, Disagreed, To-dos (with who), For the user to "
               "decide. Add nothing that was not said. A meeting's conclusion is not the user's approval.",
        "close": " The moderator's closing note: {text}",
        "cut": "Another message reached this agent during the meeting; what it wrote after that is left out.",
        "md": ("Topic", "Attendees", "Opinions", "Summary", "A meeting's conclusion is not the user's approval.", "Minutes", "written by", "What was said"),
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
        "min": "[회의 #{id}/min · 회의록] 회의가 끝났습니다. 회의록을 정리해 주세요. 주제: {topic} 참석: {who} 발언 기록(순서대로): {log}{close} "
               "도구를 쓰지 말고 다른 작업도 하지 마세요. 이 요청은 회의록 작성만 부탁합니다. 마크다운으로 {n}자 이내, 다음 순서로 써 주세요: "
               "논의 요약, 합의한 점, 이견, 할 일(담당), 사용자가 정할 일. 기록에 없는 내용은 보태지 마세요. 회의 결론은 사용자의 승인이 아닙니다.",
        "close": " 진행자가 닫으며 쓴 글: {text}",
        "cut": "회의 중에 이 에이전트에게 다른 메시지가 들어왔습니다. 그 뒤에 쓴 글은 뺐습니다.",
        "md": ("주제", "참석", "의견", "정리", "회의 결론은 사용자의 승인이 아닙니다.", "회의록", "작성", "발언 기록"),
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
        "min": "[会議 #{id}/min · 議事録] 会議が終わりました。議事録をまとめてください。議題: {topic} 出席: {who} 発言の記録（順番どおり）: {log}{close} "
               "ツールを使わず、ほかの作業もしないでください。この依頼は議事録の作成だけです。Markdown で {n} 文字以内、次の順で書いてください: "
               "議論の要約、合意した点、異論、やること（担当）、ユーザーが決めること。記録にない内容は足さないでください。会議の結論はユーザーの承認ではありません。",
        "close": " 進行役が閉じるときに書いた文: {text}",
        "cut": "会議中にこのエージェントへ別のメッセージが届きました。その後に書いた文は除いています。",
        "md": ("議題", "出席", "意見", "まとめ", "会議の結論はユーザーの承認ではありません。", "議事録", "作成", "発言の記録"),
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
        self._cur_copy: dict | None = None            # the running meeting as last copied for the list (listing())
        self.pending: dict = {}                       # id -> closed meeting whose minutes are still being written
        for f in self._files():                       # a meeting cut off by a restart is closed as "stopped"
            m = read_json(f, None)
            if not isinstance(m, dict) or not m.get("id"):
                continue
            if m.get("state") not in ("done", "stopped"):
                m["state"] = "stopped"
                m["ended"] = m.get("ended") or time.time()
                self._save(m)
            elif (m.get("minutes") or {}).get("state") in ("waiting", "writing"):
                # A restart must not lose the minutes: keep waiting for the scribe (or for its answer, which is
                # found in its conversation by the meeting id). The usual time limits in _minutes_tick still end it.
                self.pending[m["id"]] = m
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
               f"- {h[1]}: " + ", ".join(_name(x["name"], m["lang"]) for x in m["members"] if x["status"] != "skipped"), ""]
        mn = m.get("minutes") or {}
        if mn.get("text"):                             # the minutes first, what was said after them
            out += [f"## {h[5]} ({h[6]}: {mn.get('name', '')})", "", mn["text"], ""] + ([f"*{TEXT[m['lang']]['cut']}*", ""] if mn.get("cut") else []) + [f"## {h[7]}", ""]
        else:
            out += [f"## {h[2]}", ""]
        for e in m["log"]:
            if e["kind"] in ("say", "note"):
                out += [f"**{_name(e['name'], m['lang'])}** ({e.get('round', 1)})", "", e["text"], ""]
                if e.get("cut"):
                    out += [f"*{TEXT[m['lang']]['cut']}*", ""]
        if m.get("summary"):
            out += [f"## {h[3]}", "", m["summary"], ""]
        out += [f"> {h[4]}", ""]
        return "\n".join(out)

    def brief(self, m: dict) -> dict:
        return {"id": m["id"], "topic": m["topic"], "state": m["state"], "created": m["created"], "ended": m.get("ended"),
                "members": [_name(x["name"], m.get("lang", "en")) for x in m["members"] if x["status"] != "skipped"],
                "summary": bool(m.get("summary")), "minutes": (m.get("minutes") or {}).get("state", "")}

    def listing(self) -> dict:
        # The engine holds the lock while it types into sessions and reads their answers, which can take seconds
        # (longer when tmux is slow). The recorder must still open, so a busy lock answers with the last copy.
        if self.lock.acquire(timeout=0.5):
            try:
                self._cur_copy = json.loads(json.dumps(self.cur)) if self.cur else None
            finally:
                self.lock.release()
        cur = self._cur_copy
        past = []
        for f in self._files()[:60]:
            m = read_json(f, None)
            if isinstance(m, dict) and m.get("id") and (not cur or m["id"] != cur["id"]):
                past.append(self.brief(m))
        past.sort(key=lambda x: x.get("created") or 0, reverse=True)   # newest first (ids of the same minute are not in time order)
        return {"ok": True, "current": cur, "past": past, "room": self.room_id(),
                "limits": {"members": MAX_MEMBERS, "rounds": MAX_ROUNDS}}

    def get(self, mid: str) -> dict | None:
        if not re.fullmatch(r"[a-z0-9-]{4,40}", mid or ""):
            return None
        if self.lock.acquire(timeout=0.5):
            try:
                live = self.cur if self.cur and self.cur["id"] == mid else self.pending.get(mid)
                if live:
                    return json.loads(json.dumps(live))
            finally:
                self.lock.release()
        elif self._cur_copy and self._cur_copy["id"] == mid:
            return self._cur_copy
        m = read_json(self.dir / f"{mid}.json", None)
        return m if isinstance(m, dict) else None

    def markdown(self, mid: str) -> str | None:
        """The closed meeting as one Markdown document (GET /api/meeting?id=…&fmt=md)."""
        m = self.get(mid)
        return self._markdown(m) if m and m.get("state") in ("done", "stopped") else None

    # ── the minutes ──
    def _scribe(self, m: dict) -> dict | None:
        """Who writes the minutes: the one picked at the start; "auto" = the agent moderator, else the first who answered."""
        want = m.get("scribe", "auto")
        if want == "none":
            return None
        office = {a["id"]: a for a in self.agents()}
        ok = lambda i: i in office and office[i].get("kind") in ("claude", "agy", "codex") and office[i].get("state") != "sleep"   # noqa: E731
        if want != "auto":
            ids = [want]
        else:
            ids = ([m["moderator"]] if m["moderator"] != "user" else []) + [e["who"] for e in m["log"] if e["kind"] == "say"]
        i = next((i for i in ids if ok(i)), None)
        return {"by": i, "name": _name(office[i]["name"], m["lang"]) or i, "state": "waiting", "t": time.time(), "text": ""} if i else None

    def _minutes_ask(self, m: dict) -> bool:
        T, n = TEXT[m["lang"]], m["limits"]["chars"]
        rows, close = [], ""
        for e in m["log"]:
            if e["kind"] in ("say", "note") and not _passed(e["text"]):
                who = "moderator" if e["who"] == "user" else _name(e["name"], m["lang"])
                rows.append(f"({e.get('round', 1)}) {who}: {_one_line(e['text'], n)}")
            elif e["kind"] == "summary":
                close = T["close"].format(text=_one_line(e["text"], 3000))
        log = " / ".join(rows)
        if len(log) > 12000:                           # a long meeting: keep the end, where it settled
            log = "… " + log[-12000:]
        who = ", ".join(_name(x["name"], m["lang"]) for x in m["members"] if x["status"] != "skipped")
        return self._type(m["minutes"]["by"], T["min"].format(id=m["id"], topic=m["topic"], who=who, log=log or "-", close=close, n=MIN_CHARS))

    def _minutes_tick(self):
        """Closed meetings whose minutes are on the way: type the request once the scribe is free, then read the answer."""
        if not self.pending:
            return
        office = {a["id"]: a for a in self.agents()}
        now = time.time()
        for mid, m in list(self.pending.items()):
            mn = m["minutes"]
            a = office.get(mn["by"]) or {}
            before = (mn["state"], mn["text"])
            if mn["state"] == "waiting":
                if self._free(a) and now - mn["t"] > 3:
                    mn["state"], mn["t"] = ("writing", now) if self._minutes_ask(m) else ("timeout", now)
                elif not a or now - mn["t"] > MIN_HOLD:
                    mn["state"] = "timeout"
            else:
                text, _seen, cut = self._reply(mn["by"], mid + "/min")
                mn["text"] = text[:MIN_CHARS * 3]
                if cut:
                    mn["cut"] = True
                if text and a.get("state") != "working" and now - mn["t"] > 4:
                    mn["state"] = "done"
                elif not a or now - mn["t"] > max(600, m["limits"]["wait"] * 2):
                    mn["state"] = "done" if text else "timeout"
            if mn["state"] in ("done", "timeout"):
                self.pending.pop(mid, None)
            if (mn["state"], mn["text"]) != before:
                self._save(m)

    # ── running one ──
    def start(self, b: dict) -> tuple[int, dict]:
        topic = _one_line(b.get("topic"), 600)
        if not topic:
            return 400, {"error": "topic is required"}
        mode = b.get("mode") if b.get("mode") in ("pick", "random", "awake") else "awake"
        lang = b.get("lang") if b.get("lang") in TEXT else "en"
        moderator = str(b.get("moderator") or "user")
        scribe = str(b.get("scribe") or "auto")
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
                "topic": topic, "mode": mode, "lang": lang, "moderator": moderator, "scribe": scribe, "state": "asking", "round": 0,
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
        return a.get("state") == "idle" and not a.get("asks") and a.get("kind") in ("claude", "agy", "codex")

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
            x.pop("cut", None)
            if not ok:
                x["why"] = "could not type"
        if not any(x["status"] == "asked" for x in m["members"]):
            self._after_round(m)

    def _reply(self, name: str, mid: str) -> tuple[str, bool, bool]:
        """What the agent wrote in answer to the request tagged #<mid> → (text, saw the request, cut).

        EN: Only the first answer counts. An agent in a meeting still receives other messages (typed prompts, task
            notifications, messages from other sessions); what it writes for those used to be glued onto its meeting
            answer. So reading stops where the next input arrived, and `cut` says that happened. If nothing was written
            before that input (it was read in the middle of the answer), the text after it is taken instead.
        KO: 첫 답만 발언으로 친다. 회의 중인 에이전트에게도 다른 메시지(친 글, 작업 알림, 다른 세션 메시지)가 들어오는데,
            예전에는 그 답까지 회의 발언 뒤에 붙었다. 그래서 다음 입력이 들어온 곳에서 읽기를 멈추고, 그랬다는 것을
            cut 으로 알린다. 그 입력 전에 쓴 글이 없으면(답을 쓰는 도중에 읽힌 경우) 그 뒤의 글을 대신 쓴다.
        JA: 最初の回答だけを発言とする。会議中のエージェントにもほかのメッセージ（入力した文、作業通知、他セッションの
            メッセージ）が届くが、以前はその返事まで会議の発言の後ろに付いていた。そこで次の入力が届いた所で読み取りを止め、
            そうしたことを cut で知らせる。その入力より前に書いた文がなければ（回答の途中で読まれた場合）、後の文を代わりに使う。
        """
        cs = transcripts.claude_sessions().get(name)
        breaks = []
        if cs and cs.get("sessionId"):
            path = transcripts.transcript_path(cs.get("cwd", ""), cs["sessionId"])
            items = transcripts.chat_items(path, 80)
            breaks = transcripts.chat_breaks(path)
        elif (cx := transcripts.codex_rollout(name)):        # Codex: its rollout file, read the same way as the chat popup
            items = transcripts.codex_items(cx, 80)
            breaks = [it.get("ts") or "" for it in items if it.get("role") == "u"]
        else:
            conv = transcripts.agy_conversation(name)
            items = transcripts.agy_items(conv, 80) if conv else []
        tag = f"#{mid} "                               # "#<id>/<round>" or "#<id>/sum": never an earlier round's request
        at = max((i for i, it in enumerate(items) if it.get("role") == "u" and tag in (it.get("text") or "")), default=-1)
        if at < 0:
            return "", False, False
        asked = items[at].get("ts") or ""
        stops = [b for b in breaks if b > asked] if asked else []
        own = [it for it in items[at + 1:] if it.get("role") == "a" and it.get("kind") == "text" and (it.get("text") or "").strip()]
        said = own
        if stops:
            said = [it for it in own if (it.get("ts") or "") < stops[0]]
            if not said:                               # the other message was read first: the answer is what follows it
                end = stops[1] if len(stops) > 1 else "~"
                said = [it for it in own if stops[0] <= (it.get("ts") or "") < end]
        return "\n\n".join(it["text"].strip() for it in said), True, bool(stops)

    def tick(self):
        """Called from the server loop every few seconds: collect answers, time out the slow ones."""
        with self.lock:
            self._minutes_tick()
            m = self.cur
            if not m or m["state"] not in ("asking", "summing"):
                return
            office = {a["id"]: a for a in self.agents()}
            now = time.time()
            if m["state"] == "summing":
                text, seen, _cut = self._reply(m["moderator"], m["id"] + "/sum")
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
                text, seen, cut = self._reply(x["id"], f"{m['id']}/{m['round']}")
                if cut:
                    x["cut"] = True
                a = office.get(x["id"]) or {}
                if text != x["text"]:
                    x["text"], changed = text[:m["limits"]["chars"] * 3], True
                late = now - x["askedAt"] > m["limits"]["wait"]
                if (text and a.get("state") != "working" and now - x["askedAt"] > 4) or late or not a:
                    x["status"] = "done" if text else "timeout"
                    changed = True
                    if text:
                        m["log"].append({"t": now, "who": x["id"], "name": x["name"], "kind": "say", "text": x["text"], "round": m["round"],
                                         **({"cut": True} if x.get("cut") else {})})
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
        if m.get("scribe", "auto") in ("auto", m["moderator"]):   # the moderator writes the minutes: that is its summing-up
            self._finish(m, "", "done")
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
        try:
            if state == "done" and any(e["kind"] == "say" for e in m["log"]):
                mn = self._scribe(m)
                if mn:
                    m["minutes"] = mn
                    self.pending[m["id"]] = m
        except Exception as e:                         # no minutes is fine; a meeting that cannot close is not
            print("meeting: no minutes", repr(e), flush=True)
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

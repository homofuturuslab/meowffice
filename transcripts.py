"""Transcript readers for the chat popup and the state judge.

EN: Reads what agents said, without touching them: Claude Code transcripts (~/.claude) and Antigravity CLI (agy)
    conversations (~/.gemini/antigravity-cli, SQLite + protobuf). chat_view() builds everything the chat popup
    shows for one session: bubbles, the choice prompt on screen, the queue and the input-box state.
KO: 에이전트가 한 말을 읽기만 한다: Claude Code 대화 기록(~/.claude)과 agy 대화(~/.gemini/antigravity-cli, SQLite+protobuf).
    chat_view() 가 한 세션의 대화 팝업에 필요한 것(말풍선·화면의 선택지·대기 줄·입력창 상태)을 만든다.
JA: エージェントの発言を読むだけ: Claude Code の会話記録（~/.claude）と agy の会話（~/.gemini/antigravity-cli、SQLite+protobuf）。
    chat_view() が 1 セッション分の会話ポップアップの中身（吹き出し・画面の選択肢・順番待ち・入力欄の状態）を作る。
"""
from __future__ import annotations

import datetime
import html
import json
import os
import re
import time
from pathlib import Path

import menus
import tmux_io
from config import read_json

CLAUDE = Path(os.environ.get("CLAUDE_CONFIG_DIR") or (Path.home() / ".claude"))   # Claude Code's own override
TAIL_BYTES = 64 * 1024


def _alive(pid) -> bool:
    if os.name == "nt":         # os.kill(pid, 0) would terminate the process on Windows
        import winsys
        return winsys.alive(pid)
    try:
        os.kill(int(pid), 0)
        return True
    except (OSError, ValueError, TypeError):
        return False


def last_sentence(text: str, n: int = 140) -> str:
    """The closing sentence of a reply, for the speech bubble over the agent's desk: markdown marks, code blocks and
    tables dropped, the last one or two sentences of the last paragraph, at most n characters."""
    t = re.sub(r"```.*?```", " ", text or "", flags=re.S)
    keep = [l.strip() for l in t.splitlines() if l.strip() and not l.strip().startswith(("|", "```")) and not re.fullmatch(r"[-=*_#\s]+", l.strip())]
    if not keep:
        return ""
    line = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", keep[-1])
    line = re.sub(r"^(#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s+)", "", line)
    line = re.sub(r"[*_`]+", "", line).strip()
    parts = [x.strip() for x in re.split(r"(?<=[.!?。！？])\s+", line) if x.strip()]
    out = parts[-1] if parts else line
    if len(out) < 24 and len(parts) > 1:
        out = parts[-2] + " " + out
    return out if len(out) <= n else "…" + out[-(n - 1):]


def _short(s: str, n: int = 90) -> str:
    s = " ".join((s or "").split())
    return s if len(s) <= n else s[: n - 1] + "…"



# ───────────────────────────────────────── Claude Code sessions and transcripts
# EN: Claude Code writes ~/.claude/sessions/<pid>.json (with the tmux pane and a busy/idle status) and the whole
#     conversation to ~/.claude/projects/<cwd>/<sessionId>.jsonl. We only read the last few KB/MB of the JSONL.
# KO: Claude Code 는 ~/.claude/sessions/<pid>.json(tmux 칸·busy/idle 상태)과 대화 전체를 ~/.claude/projects/<폴더>/<세션>.jsonl
#     에 남긴다. JSONL 은 끝부분만 읽는다.
# JA: Claude Code は ~/.claude/sessions/<pid>.json（tmux ペイン・busy/idle 状態）と会話全体を ~/.claude/projects/<フォルダ>/<セッション>.jsonl
#     に残す。JSONL は末尾だけを読む。
def claude_sessions() -> dict:
    """tmux session name → live Claude Code session (~/.claude/sessions/<pid>.json)."""
    out: dict = {}
    jobs: dict = {}
    for f in (CLAUDE / "sessions").glob("*.json"):
        j = read_json(f)
        if not isinstance(j, dict):
            continue
        tm = (j.get("tmux") or "").split(":")[0]
        if not _alive(j.get("pid")):
            continue
        if j.get("jobId"):
            jobs[j["jobId"]] = j
        if tm:
            # A headless `claude -p` started from inside the pane (a bot, a test run) inherits its tmux and writes a session
            # file too (entrypoint sdk-*). The pane's own interactive session wins over it; then the newest.
            rank = lambda s: (not str(s.get("entrypoint") or "").startswith("sdk"), s.get("updatedAt", 0))
            if tm not in out or rank(j) > rank(out[tm]):
                out[tm] = j
    # A session sent to the background goes on in another process and another transcript; the one in the pane only names
    # it (parkedJobId) and its own transcript stops. The conversation, status and link are the background one's.
    for tm, j in out.items():
        job = j.get("parkedJobId")
        if not job:
            continue
        if job not in jobs:
            job = _resumed(j) or job
        if job in jobs:
            out[tm] = {**j, **{k: v for k, v in jobs[job].items() if k not in ("pid", "tmux", "name") and v is not None}}
        elif isinstance(job, str) and re.fullmatch(r"[0-9a-f-]{8,36}", job):   # it has ended: what it wrote is still the conversation
            hit = next(transcript_path(j.get("cwd", ""), "x").parent.glob(job + "*.jsonl"), None)
            if hit:
                out[tm] = {**j, "sessionId": hit.stem}
    return out


_resumed_cache: dict = {}


def _resumed(j: dict) -> str | None:
    """/resume on a conversation that is running in the background: the pane then shows that one, but parkedJobId names a
    job that was never started. Its real id is only in what /resume printed, at the end of the pane's own transcript:
    Opening "name", running in the background (957d4031)"""
    p = transcript_path(j.get("cwd", ""), j.get("sessionId", ""))
    try:
        st = p.stat()
        key = (st.st_mtime, st.st_size)
        hit = _resumed_cache.get(str(p))
        if hit and hit[0] == key:
            return hit[1]
        with open(p, "rb") as f:
            f.seek(max(0, st.st_size - 200_000))
            lines = f.read().decode("utf-8", "replace").splitlines()
    except OSError:
        return None
    job = None
    for line in reversed(lines):
        if "running in the background (" not in line:
            continue
        try:
            e = json.loads(line)
        except ValueError:
            continue
        c = e.get("content")
        if e.get("subtype") != "local_command" or not isinstance(c, str):
            continue
        m = re.match(r"<local-command-stdout>Opening .*running in the background \(([0-9a-f]{8})\)", c, re.S)
        if m:
            job = m.group(1)
            break
    _resumed_cache[str(p)] = (key, job)
    return job


def transcript_path(cwd: str, session_id: str) -> Path:
    return CLAUDE / "projects" / re.sub(r"[^a-zA-Z0-9]", "-", cwd) / f"{session_id}.jsonl"


# EN: Which conversations each tmux session has used, so "Delete completely" can also remove the ones left behind by
#     /clear or a restart. Kept in ~/.meowffice/history.json as {tmux session: [record paths]}; nothing is written into
#     the conversation files themselves. Only conversations seen while Meowffice was running are known.
# KO: tmux 세션마다 어떤 대화를 썼는지 적어 둔다. "완전히 삭제"가 /clear 나 재시작으로 남은 대화도 함께 지울 수 있게.
#     ~/.meowffice/history.json 에 {tmux 세션: [기록 경로]} 로 두고 대화 파일 자체에는 아무것도 쓰지 않는다.
#     냥피스가 켜져 있는 동안 본 대화만 안다.
# JA: tmux セッションごとに使った会話を記録する。「完全に削除」が /clear や再起動で残った会話も消せるように。
#     ~/.meowffice/history.json に {tmux セッション: [記録のパス]} として置き、会話ファイル自体には何も書かない。
#     Meowffice が動いている間に見た会話だけがわかる。
HISTORY_MAX = 200
_history: dict | None = None


def _history_file() -> Path:
    from config import DATA
    return DATA / "history.json"


def _history_load() -> dict:
    global _history
    if _history is None:
        j = read_json(_history_file(), {})
        _history = {str(k): [str(x) for x in v] for k, v in j.items() if isinstance(v, list)} if isinstance(j, dict) else {}
    return _history


def _history_save():
    f = _history_file()
    try:
        f.parent.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix(".tmp")
        tmp.write_text(json.dumps(_history, ensure_ascii=False, indent=1), encoding="utf-8")
        os.replace(tmp, f)
    except OSError:
        pass


def note(tmux: str, path: Path):
    """Remember that this tmux session used this conversation record. Cheap when already known."""
    h = _history_load()
    lst = h.setdefault(tmux, [])
    p = str(path)
    if p in lst:
        return
    lst.append(p)
    del lst[:-HISTORY_MAX]
    _history_save()


def forget(tmux: str):
    if _history_load().pop(tmux, None) is not None:
        _history_save()


def note_live(sessions: dict, live: set):
    """Called on every collect (judge.py) with claude_sessions() and the tmux sessions shown in the office:
    one note per live Claude Code session."""
    for tmux, cs in sessions.items():
        if tmux in live and cs.get("sessionId") and cs.get("cwd"):
            note(tmux, transcript_path(cs["cwd"], cs["sessionId"]))


def records(tmux: str, meta: dict | None = None) -> dict:
    """Where the conversations of the agent in that tmux session are kept on disk, for "Delete completely"
    (server.py App.purge): the one it uses now (a live Claude Code or agy is asked directly; a sleeping one is found
    from its wake command, `--resume <id>` with its folder or `--conversation <id>`) plus the earlier ones noted in
    history.json. Returns {"files": [Path], "folder": bool}. For Claude Code, when every conversation in a record
    folder (~/.claude/projects/<folder>, which also holds that folder's memory) is this agent's, the whole folder is
    listed and "folder" is true; otherwise just the conversations (and their sub-agent folders)."""
    meta = meta or {}
    w = meta.get("wake")
    cmd, cwd = (w.get("cmd") or "", w.get("cwd") or "") if isinstance(w, dict) else (w if isinstance(w, str) else "", "")
    mine: set = {Path(p) for p in _history_load().get(tmux, [])}
    cs = claude_sessions().get(tmux)
    if cs and cs.get("sessionId"):
        mine.add(transcript_path(cs.get("cwd", ""), cs["sessionId"]))
    m = re.search(r"(?:--resume|-r)[= ]([0-9a-f]{8}-[0-9a-f-]{27})", cmd)
    if m and cwd:
        mine.add(transcript_path(str(Path(os.path.expanduser(cwd)).resolve()), m.group(1)))
    conv = agy_conversation(tmux)
    if conv:
        mine.add(AGY_CONV / f"{conv}.db")
    m = re.search(r"--conversation[= ]([0-9a-f-]{36})", cmd)
    if m:
        mine.add(AGY_CONV / f"{m.group(1)}.db")

    files, whole = [], False
    folders: dict = {}
    for p in sorted(mine):
        if p.suffix == ".jsonl" and p.parent.parent == CLAUDE / "projects" and p.is_file():
            folders.setdefault(p.parent, []).append(p)
        elif p.suffix == ".db" and p.parent == AGY_CONV:
            files += sorted(f for f in AGY_CONV.glob(f"{p.stem}.db*") if f.is_file())
    for folder, own in folders.items():
        if set(folder.glob("*.jsonl")) <= set(own):
            files.append(folder)
            whole = True
            continue
        for p in own:
            files.append(p)
            if p.with_suffix("").is_dir():               # sub-agent transcripts and saved tool results
                files.append(p.with_suffix(""))
    return {"files": files, "folder": whole}


def _tool_brief(name: str, inp) -> str:
    inp = inp if isinstance(inp, dict) else {}
    if name.startswith("mcp__"):          # mcp__server__tool → tool
        name = name.split("__")[-1]
    for k in ("description", "command", "file_path", "pattern", "url", "query", "prompt", "skill"):
        v = inp.get(k)
        if isinstance(v, str) and v:
            if k == "file_path":
                v = Path(v).name
            return f"{name}: {_short(v, 70)}"
    return name


_INJECT = re.compile(r"<(system-reminder|local-command-caveat|command-message|command-args|local-command-stdout)>.*?</\1>", re.S)
_tail_cache: dict = {}


def _epoch(iso: str) -> float:
    try:
        return datetime.datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp() if iso else 0
    except ValueError:
        return 0


def analyze_transcript(path: Path) -> dict:
    """Summarise the end of a transcript (last 64 KB). Cached by mtime and size."""
    try:
        st = path.stat()
    except OSError:
        return {}
    hit = _tail_cache.get(str(path))
    if hit and hit[0] == st.st_mtime and hit[1] == st.st_size:
        return hit[2]
    with open(path, "rb") as f:
        f.seek(max(0, st.st_size - TAIL_BYTES))
        raw = f.read().decode("utf-8", "replace")
    lines = raw.splitlines()[1:] if st.st_size > TAIL_BYTES else raw.splitlines()
    pending: dict = {}
    err_run = 0
    last_user = last_text = last_role = model = last_ts = effort = moved = ""
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        role = e.get("type")
        if role not in ("user", "assistant") or e.get("isSidechain"):
            continue
        if not e.get("isMeta"):
            moved = e.get("timestamp") or moved
        content = (e.get("message") or {}).get("content")
        if isinstance(content, str):
            content = [{"type": "text", "text": content}]
        if not isinstance(content, list):
            continue
        for b in content:
            if not isinstance(b, dict):
                continue
            k = b.get("type")
            if role == "assistant" and k == "tool_use":
                pending[b.get("id", "")] = _tool_brief(b.get("name", "?"), b.get("input"))
                last_role = "tool"
            elif role == "assistant" and k == "text" and b.get("text", "").strip():
                last_text, last_role = b["text"].strip(), "assistant"
                last_ts = e.get("timestamp") or last_ts
            elif role == "assistant" and k == "thinking":
                last_role = "thinking"
            elif role == "user" and k == "tool_result":
                pending.pop(b.get("tool_use_id", ""), None)
                err_run = err_run + 1 if b.get("is_error") else 0
                last_role = "tool_result"
            elif role == "user" and k == "text" and not e.get("isMeta"):
                t = _INJECT.sub("", _PASTED.sub("", b.get("text", ""))).strip()
                if t and not t.startswith("<"):
                    last_user, last_role = t, "user"
        if role == "assistant":
            m_ = (e.get("message") or {}).get("model") or ""
            if not m_.startswith("<"):                 # "<synthetic>" = a harness notice (after /compact), not the model
                model = m_ or model
            effort = e.get("effort") or effort        # thinking effort of that reply (low … max), when the harness records it
    res = {
        "pending": list(pending.values())[-1] if pending else "",
        "errRun": err_run,
        "lastUser": _short(last_user, 160),
        "lastText": _short(last_text, 200),
        "fullText": last_text[-4000:],
        "asks": menus.ends_with_question(last_text) if last_role == "assistant" else False,
        "lastRole": last_role,
        "lastTs": last_ts,          # when the last reply was written (ISO time), for the speech bubble's key
        "model": model,
        "effort": effort,
        "mtime": st.st_mtime,
        "movedAt": _epoch(moved) or st.st_mtime,   # last line somebody wrote; the file itself is also touched by bookkeeping (file-history-snapshot)
    }
    if len(_tail_cache) > 64:
        _tail_cache.clear()
    _tail_cache[str(path)] = (st.st_mtime, st.st_size, res)
    return res


# ───────────────────────────────────────── chat popup: transcript as bubbles
# EN: Messages typed while Claude is busy are queued by Claude Code; they show up as queue-operation lines and
#     queued_command attachments, not as user lines — both are read so nothing you sent disappears.
# KO: Claude 가 일하는 중에 보낸 말은 Claude Code 가 줄을 세운다. user 줄이 아니라 queue-operation 줄과 queued_command 첨부로
#     남으므로 둘 다 읽는다 — 보낸 말이 사라지지 않게.
# JA: Claude が作業中に送ったメッセージは Claude Code が順番待ちにする。user 行ではなく queue-operation 行と queued_command 添付に
#     残るので両方を読む — 送った言葉が消えないように。
CHAT_BYTES = 3 * 1024 * 1024   # tool results and images are big; 768 KB held only ~17 turns
CHAT_MAX = 2000                # most bubbles the popup may ask for (it asks for more as you scroll up)
_chat_cache: dict = {}
_chat_waiting: dict = {}
# EN: Per transcript: the times at which any input reached the agent (a typed prompt, a message read mid-turn, a task
#     notification, a message from another session), including the ones the chat does not show as bubbles. The meeting
#     room uses it to stop reading an answer where another message came in (meeting.py _reply).
# KO: 대화 기록별로, 에이전트에게 입력이 들어온 시각(친 글, 턴 도중 읽은 메시지, 작업 알림, 다른 세션 메시지). 대화창에
#     말풍선으로 안 보이는 것도 포함한다. 회의실이 다른 메시지가 끼어든 곳에서 답 읽기를 멈추는 데 쓴다(meeting.py _reply).
# JA: 会話記録ごとに、エージェントへ入力が届いた時刻（入力した文、ターン途中で読んだメッセージ、作業通知、他セッションの
#     メッセージ）。チャットに吹き出しとして出ないものも含む。会議室が、別のメッセージが割り込んだ所で回答の読み取りを
#     止めるのに使う（meeting.py _reply）。
_chat_breaks: dict = {}


def chat_breaks(path: Path) -> list:
    """Times (transcript timestamps, oldest first) of every input in the part chat_items() last read."""
    return _chat_breaks.get(str(path), [])
# EN: A multi-line message arrives as a paste, and Claude Code stores it wrapped in <pasted_content id="…">…</pasted_content id="…">.
#     Only the tags are dropped; the text inside is what the user wrote (otherwise the message looked like injected markup and vanished).
# KO: 여러 줄 메시지는 붙여넣기로 들어가고, Claude Code 는 그것을 <pasted_content id="…">…</pasted_content id="…"> 로 싸서 기록한다.
#     태그만 지우고 안의 글은 그대로 둔다(안 그러면 끼워 넣은 표시로 보여 메시지가 사라졌다).
# JA: 複数行のメッセージは貼り付けとして入り、Claude Code は <pasted_content id="…">…</pasted_content id="…"> で包んで記録する。
#     タグだけを消して中の文章は残す（そうしないと注入マークアップに見えてメッセージが消えていた）。
_PASTED = re.compile(r"</?pasted_content\b[^>]*>")
_CMD_NAME = re.compile(r"<command-name>(.*?)</command-name>", re.S)
_STDOUT = re.compile(r"<local-command-stdout>(.*?)</local-command-stdout>", re.S)
_STDERR = re.compile(r"<local-command-stderr>(.*?)</local-command-stderr>", re.S)
_CMD_ARGS = re.compile(r"<command-args>(.*?)</command-args>", re.S)
_BASH_IN = re.compile(r"<bash-input>(.*?)</bash-input>", re.S)
_BASH_OUT = re.compile(r"<bash-(?:stdout|stderr)>(.*?)</bash-(?:stdout|stderr)>", re.S)

# ───────────────────────────────────────── chat images (allow-list)
# EN: Images in the chat: files Claude sent with SendUserFile, and images the user pasted (stored in the transcript as
#     "[Image: source: /abs/path]"). The server hands out only paths seen here while parsing a transcript, so
#     /api/img can never be used to read an arbitrary file.
# KO: 대화 속 그림: Claude 가 SendUserFile 로 보낸 파일과 사용자가 붙인 그림(기록에 "[Image: source: 절대경로]" 로 남음).
#     서버는 여기서 기록을 읽다가 본 경로만 건넨다 — /api/img 로 아무 파일이나 읽을 수 없게.
# JA: 会話内の画像: Claude が SendUserFile で送ったファイルと、ユーザーが貼った画像（記録に "[Image: source: 絶対パス]" で残る）。
#     サーバーはここで記録を読むときに見たパスだけを渡す — /api/img で任意のファイルを読めないように。
IMG_EXT = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp"}
IMG_MAX = 20_000_000
# Videos sent with SendUserFile play in the bubble. They are streamed with Range requests (server.py), never read whole.
VID_EXT = {".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm",
           ".wav": "audio/wav", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg"}
_IMG_SRC = re.compile(r"\[Image: source: ([^\]\n]+)\]")
_IMG_PATH = re.compile(r"(?<![\w/])(/(?:[^\s\\]|\\ )+?\.(?:png|jpe?g|gif|webp))(?=\s|$)", re.I)   # absolute image paths typed/pasted in a message ("\ " = escaped space)
_img_ok: dict = {}   # path -> content type, filled only while parsing transcripts


def _img_allow(path: str, video: bool = False) -> bool:
    p = Path(path)
    ct = IMG_EXT.get(p.suffix.lower()) or (VID_EXT.get(p.suffix.lower()) if video else None)
    if not ct or not p.is_absolute() or not p.is_file():
        return False
    if len(_img_ok) > 2000:
        _img_ok.clear()
    _img_ok[str(p)] = ct
    return True


# Videos attached in the chat (server.save_video) show in your own bubble like the ones agents send.
_VID_PATH = re.compile(r"(?<![\w/])(/(?:[^\s\\]|\\ )+?\.(?:mp4|m4v|mov|webm|wav|mp3|m4a|ogg))(?=\s|$)", re.I)


def allow_video(path: str) -> bool:
    return _img_allow(path, video=True)


def _take_videos(t: str, imgs: list) -> str:
    for m in list(_VID_PATH.finditer(t)):
        path = m.group(1).replace("\\ ", " ")
        if _img_allow(path, video=True):
            imgs.append(path)
            t = t.replace(m.group(0), "", 1)
    return t


def allow_image(path: str) -> bool:
    """Images pasted into the chat box (server.save_upload): showable before they reach a transcript."""
    return _img_allow(path)


def image_file(path: str) -> tuple | None:
    """(bytes, content type) for an image seen in a transcript; None for any other path."""
    ct = _img_ok.get(path)
    if not ct or ct.startswith(("video/", "audio/")):
        return None
    try:
        p = Path(path)
        if p.stat().st_size > IMG_MAX:
            return None
        return p.read_bytes(), ct
    except OSError:
        return None


def video_file(path: str) -> tuple | None:
    """(path, content type) for a video seen in a transcript (sent with SendUserFile); None for any other path.
    The server streams it in ranges, so there is no size limit here."""
    ct = _img_ok.get(path)
    if not ct or not ct.startswith(("video/", "audio/")) or not os.path.isfile(path):
        return None
    return path, ct


def _user_item(raw: str, id_: str, ts: str) -> dict | None:
    """One user message as a chat item, or None when nothing of it is the user's own text. Used for ordinary user lines
    and for messages sent while the agent was working (stored as queued_command attachments), so both show pasted
    pictures as pictures."""
    # A command and what it printed are separate records. What it printed, or its error, is the agent's side, as terminal
    # text (colours kept); "none" marks one that printed nothing, so the page can say so. The same goes for "! command".
    head = raw.lstrip()
    if head.startswith("<bash-input>"):
        m = _BASH_IN.match(head)
        return {"id": id_, "role": "u", "kind": "cmd", "text": "! " + m.group(1).strip()[:8000], "ts": ts} if m else None
    outs = None
    if head.startswith(("<bash-stdout>", "<bash-stderr>")):
        outs = _BASH_OUT.findall(head)
    elif head.startswith(("<local-command-stdout>", "<local-command-stderr>")):
        outs = _STDOUT.findall(head) + [html.unescape(x) for x in _STDERR.findall(head)]
    if outs is not None:
        text = "\n".join(x.strip("\n") for x in outs if x.strip())[:12000]
        it = {"id": id_, "role": "a", "kind": "out", "text": text, "ts": ts}
        if not text:
            it["none"] = True
        return it
    if head.startswith(("<command-name>", "<command-message>")) and (m := _CMD_NAME.search(head)):
        # The command as it was typed: its name and what followed it.
        args = _CMD_ARGS.search(head)
        rest = _CMD_ARGS.sub("", _CMD_NAME.sub("", head, count=1), count=1)
        raw = f"/{m.group(1).strip().lstrip('/')} {args.group(1).strip() if args else ''}".rstrip() + "\n" + rest
    t = _INJECT.sub("", _PASTED.sub("", raw)).strip()
    # Pasted images are stored as "[Image: source: path]" — drop the marker, show the picture
    imgs = [m for m in _IMG_SRC.findall(t) if _img_allow(m)]
    t = _IMG_SRC.sub("", t).strip()
    # Image paths pasted after the text (the chat's image paste sends "<text> /path/a.png /path/b.png"):
    # show them as thumbnails and drop them from the text.
    for m in list(_IMG_PATH.finditer(t)):
        path = m.group(1).replace("\\ ", " ")
        if _img_allow(path):
            imgs.append(path)
            t = t.replace(m.group(0), "", 1)
    t = _take_videos(t, imgs)
    t = t.strip()
    if t.startswith(("[Image #", "[Image: original", "<")):
        t = ""
    if not imgs and not t:
        return None
    it = {"id": id_, "role": "u", "kind": "text", "text": t[:8000], "ts": ts}
    if imgs:
        it["paths"] = imgs
    return it


def chat_items(path: Path, limit: int = 150) -> list:
    """Transcript tail → [{id, role u|a, kind text|tool, text, ts, ok}]. Thinking is left out.
    Also records Claude Code's queue (messages sent while it was working) in _chat_waiting."""
    try:
        st = path.stat()
    except OSError:
        return []
    limit = max(1, min(int(limit), CHAT_MAX))
    # Read 3 MB of the transcript's end per 150 bubbles asked for (older history is read only when scrolled to).
    nbytes = min(CHAT_BYTES * -(-limit // 150), 40 * 1024 * 1024)
    hit = _chat_cache.get(str(path))
    if hit and hit[0] == st.st_mtime and hit[1] == st.st_size and (hit[3] >= nbytes or hit[3] >= st.st_size):
        return hit[2][-limit:]
    with open(path, "rb") as f:
        f.seek(max(0, st.st_size - nbytes))
        raw = f.read().decode("utf-8", "replace")
    lines = raw.splitlines()[1:] if st.st_size > nbytes else raw.splitlines()
    items: list = []
    tools: dict = {}
    waiting: list = []
    breaks: list = []
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        role = e.get("type")
        if role == "queue-operation":
            # enqueue → dequeue (taken next) / remove (read mid-turn or deleted) / popAll (user took them back)
            op, c = e.get("operation"), e.get("content")
            if op == "enqueue":
                waiting.append({"text": _PASTED.sub("", c).strip() if isinstance(c, str) else "", "raw": c, "ts": e.get("timestamp", "")})
            elif op == "popAll":
                waiting.clear()
            elif waiting:
                i = next((i for i, w in enumerate(waiting) if w.get("raw") == c), 0) if isinstance(c, str) else 0
                waiting.pop(i)
            continue
        if role == "attachment" and not e.get("isSidechain"):
            # Messages sent while Claude was working are stored as queued_command attachments,
            # not user lines; without this they vanish from the chat.
            a = e.get("attachment") or {}
            if a.get("type") == "queued_command":
                breaks.append(e.get("timestamp", ""))   # when it was read, not when it was typed
            if a.get("type") == "queued_command" and (a.get("origin") or {}).get("kind") == "human" and isinstance(a.get("prompt"), str):
                it = _user_item(a["prompt"], e.get("uuid", ""), a.get("timestamp") or e.get("timestamp", ""))
                if it:
                    items.append(it)
            continue
        if role == "system" and e.get("subtype") == "local_command" and isinstance(e.get("content"), str) and not e.get("isSidechain"):
            it = _user_item(e["content"], e.get("uuid", ""), e.get("timestamp", ""))   # a /command, or what it printed
            if it:
                items.append(it)
            continue
        if role == "system" and e.get("subtype") == "bridge_status" and isinstance(e.get("content"), str) and not e.get("isSidechain"):
            # /remote-control prints nothing; its answer is this record, just after. (Also written at start: not shown then.)
            if items and items[-1].get("none"):
                items[-1].pop("none")
                items[-1]["text"] = e["content"].strip()[:12000]
                items[-1]["wrap"] = True   # a sentence with an address, not a table: wrapped so all of it shows
            continue
        if role not in ("user", "assistant") or e.get("isSidechain"):
            continue
        content = (e.get("message") or {}).get("content")
        if isinstance(content, str):
            content = [{"type": "text", "text": content}]
        if not isinstance(content, list):
            continue
        ts, uid = e.get("timestamp", ""), e.get("uuid", "")
        if role == "user" and not e.get("isMeta") and not e.get("isCompactSummary") and any(isinstance(b, dict) and b.get("type") == "text" for b in content):
            breaks.append(ts)
        for n, b in enumerate(content):
            if not isinstance(b, dict):
                continue
            k = b.get("type")
            if role == "assistant" and k == "text" and b.get("text", "").strip():
                items.append({"id": f"{uid}:{n}", "role": "a", "kind": "text", "text": b["text"].strip()[:8000], "ts": ts})
            elif role == "assistant" and k == "tool_use" and b.get("name") == "SendUserFile":
                # Files sent to the user: show images as pictures in the bubble
                inp = b.get("input") or {}
                files = inp.get("files") if isinstance(inp, dict) else None
                paths = [f for f in (files or []) if isinstance(f, str) and _img_allow(f, video=True)]
                if paths:
                    items.append({"id": f"{uid}:{n}", "role": "a", "kind": "image", "paths": paths,
                                  "text": str(inp.get("caption") or "")[:300], "ts": ts})
            elif role == "assistant" and k == "tool_use":
                it = {"id": f"{uid}:{n}", "role": "a", "kind": "tool", "ts": ts, "ok": None,
                      "text": _tool_brief(b.get("name", "?"), b.get("input"))}
                tools[b.get("id", "")] = it
                items.append(it)
            elif role == "user" and k == "tool_result":
                it = tools.get(b.get("tool_use_id", ""))
                if it:
                    it["ok"] = not b.get("is_error")
            elif role == "user" and k == "text":
                if e.get("isMeta") or e.get("isCompactSummary"):
                    continue
                it = _user_item(b.get("text", ""), f"{uid}:{n}", ts)
                if it:
                    items.append(it)
            elif role == "user" and k == "image":
                items.append({"id": f"{uid}:{n}", "role": "u", "kind": "text", "text": "[image]", "ts": ts})
    if len(_chat_cache) > 16:
        _chat_cache.clear()
    _chat_cache[str(path)] = (st.st_mtime, st.st_size, items, nbytes)
    _chat_breaks[str(path)] = sorted(b for b in breaks if b)
    _chat_waiting[str(path)] = [{"text": w["text"], "ts": w["ts"]} for w in waiting if w["text"].strip() and not w["text"].lstrip().startswith("<")][-20:]
    return items[-limit:]


def last_ask(path: Path) -> dict | None:
    """The last AskUserQuestion input in the transcript (full question text and option
    descriptions), single-question only. On a small terminal the question is cut off on screen."""
    try:
        with open(path, "rb") as f:
            f.seek(0, 2)
            f.seek(max(0, f.tell() - 1_500_000))
            raw = f.read().decode("utf-8", "replace")
    except OSError:
        return None
    for line in reversed(raw.splitlines()):
        if '"AskUserQuestion"' not in line:
            continue
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if e.get("type") != "assistant":
            continue
        for b in (e.get("message") or {}).get("content") or []:
            if isinstance(b, dict) and b.get("type") == "tool_use" and b.get("name") == "AskUserQuestion":
                qs = (b.get("input") or {}).get("questions") or []
                if len(qs) != 1:
                    return None
                q = qs[0]
                return {"question": str(q.get("question", ""))[:2000],
                        "options": [{"label": str(o.get("label", ""))[:200], "description": str(o.get("description", ""))[:400]}
                                    for o in q.get("options") or []]}
    return None


def _live(lines: list, agy: bool, items: list) -> dict | None:
    """What the screen shows of the turn in progress (menus.live_reply); its text is dropped once the transcript has it."""
    lv = menus.live_reply(lines, agy)
    if not lv:
        return None
    key = re.sub(r"\W+", "", lv["text"])[:40]
    for it in reversed(items or []):
        if it.get("role") == "u":
            break
        if it.get("kind") == "text":
            if key and key in re.sub(r"\W+", "", it.get("text") or ""):
                lv["text"] = ""
            break
    return lv if any(lv.values()) else None


def chat_view(tmux: str, limit: int = 150, scr: bool = False) -> dict:
    """Everything the chat popup needs for one session: bubbles, the prompt on screen,
    whether the input box is blocked or has leftover text, and Claude Code's queue."""
    raw = tmux_io.capture_raw(tmux)
    lines = menus.plain(raw)
    pr = menus.prompt(lines)
    # The screen itself, for a card in the chat: asked for (after a /command), or the agent's normal screen is not up.
    # (scr: the page sent a /command, so a menu on screen is that command's and goes to the popup too.)
    panel = lambda: tmux_io.visible_raw(tmux) if ((scr and pr) or (not pr and not menus.has_input_box(lines))) else None
    cs = claude_sessions().get(tmux)
    if cs:
        tp = transcript_path(cs.get("cwd", ""), cs.get("sessionId", ""))
        items = chat_items(tp, limit)
        hit = _chat_cache.get(str(tp))
        try:
            more = bool(hit) and (len(hit[2]) > len(items) or hit[3] < tp.stat().st_size)   # older bubbles exist
        except OSError:
            more = False
        if pr and pr.get("multi"):
            ask = last_ask(tp)
            # Attach the transcript's full question only if it is the same question (first option).
            if ask and ask["options"] and pr["rows"] and ask["options"][0]["label"].strip() == pr["rows"][0]["label"].strip():
                pr["ask"] = ask
        return {"tmux": tmux, "source": "claude", "items": items, "more": more, "prompt": pr,
                "waiting": _chat_waiting.get(str(tp), []), "live": None if pr else _live(lines, False, items), "screen": panel(),
                "blocked": bool(not pr and menus.blocked(lines)), "box": "" if pr else menus.input_box(raw)}
    cx = codex_rollout(tmux)
    if cx:
        note(tmux, cx)
        items = codex_items(cx, limit)
        hit = _codex_cache.get(str(cx))
        ready = any(re.match(r"^\s*› ", l) for l in lines[-12:])     # Codex's own input line
        busy = next((l.strip() for l in lines[-12:] if re.search(r"esc to interrupt", l, re.I)), "")
        return {"tmux": tmux, "source": "codex", "items": items, "more": bool(hit) and len(hit[2]) > len(items),
                "prompt": pr, "live": {"text": "", "run": None, "status": busy[:160], "tasks": []} if busy and not pr else None,
                "screen": tmux_io.visible_raw(tmux) if ((scr and pr) or (not pr and not ready)) else None}
    conv = agy_conversation(tmux)
    if conv:
        note(tmux, AGY_CONV / f"{conv}.db")
        items = agy_items(conv, limit)
        hit = _agy_cache.get(conv)
        more = bool(hit) and (len(hit[2]) > len(items) or hit[5])
        return {"tmux": tmux, "source": "agy", "items": items, "more": more, "prompt": pr,
                "live": None if pr else _live(lines, True, items), "screen": panel()}
    # Anything else: a plain shell is cut at its prompts into bubbles; a full-screen program is shown as it is.
    if tmux_io.pane_state(tmux)["alt"]:
        return {"tmux": tmux, "source": "screen", "items": [], "more": False, "prompt": pr, "screen": tmux_io.visible_raw(tmux)}
    wide = tmux_io.capture_raw(tmux, 400)
    return {"tmux": tmux, "source": "shell", "items": menus.shell_items(menus.plain(wide), wide), "more": False, "prompt": pr,
            "screen": tmux_io.visible_raw(tmux) if scr else None}


# ───────────────────────────────────────── Antigravity CLI (agy) conversations
# KO: agy 대화는 공개된 형식이 없어 실물을 풀어 본 필드 경로로 읽는다 — agy 가 바뀌면 빈 목록이 되고 터미널 보기만 남는다.
# JA: agy の会話は形式が公開されていないため、実物を解析したフィールドの位置で読む — agy が変わると空になり、端末表示だけが残る。
# Stored in ~/.gemini/antigravity-cli/conversations/<id>.db (SQLite), table `steps`, as protobuf
# blobs. There is no published schema; these field paths were found by inspection and will break
# if agy changes (then the chat just shows the terminal):
#   step_type 14 user input (.19.2) · 15 agy reply (.20.1 text, .20.7.2 tool name, .20.7.3 args JSON)
#   132 tool result · 101 injected notice (.114.1; cron: .114.2.1 title + .114.4.4 body) · 17 error (.24.3.1)
#   metadata field 1 = timestamp. Opened read-only (immutable).
AGY_CONV = Path.home() / ".gemini" / "antigravity-cli" / "conversations"
_agy_cache: dict = {}


def _varint(b: bytes, i: int) -> tuple:
    v = sh = 0
    while i < len(b):
        x = b[i]
        i += 1
        v |= (x & 0x7F) << sh
        sh += 7
        if not x & 0x80:
            break
    return v, i


def _pb_strings(b: bytes, depth: int = 0, path: str = "") -> list:
    """Walk protobuf without a schema and yield (field path, text) in order."""
    i, out = 0, []
    while i < len(b):
        key, i = _varint(b, i)
        f, wt = key >> 3, key & 7
        if wt == 0:
            _, i = _varint(b, i)
        elif wt == 1:
            i += 8
        elif wt == 5:
            i += 4
        elif wt == 2:
            ln, i = _varint(b, i)
            chunk = b[i:i + ln]
            i += ln
            p = f"{path}.{f}"
            try:
                s = chunk.decode("utf-8")
                # One printable character is text too (a one-word reply such as "어"): a 1-byte or one-character chunk
                # cannot be a whole nested message.
                ok = (len(s) >= 2 and sum(ch.isprintable() or ch in "\n\t\r" for ch in s) / len(s) > 0.97) or (
                    len(s) == 1 and s.isprintable() and not s.isspace())
            except UnicodeDecodeError:
                s, ok = "", False
            if ok:
                out.append((p, s))
            elif depth < 5 and ln:
                out += _pb_strings(chunk, depth + 1, p)
        else:
            break
    return out


def _pb_time(meta) -> str:
    try:
        if meta and meta[0] == 0x0A:
            _, i = _varint(meta, 1)
            if meta[i] == 0x08:
                sec, _ = _varint(meta, i + 1)
                return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(sec))
    except (IndexError, ValueError, OverflowError):
        pass
    return ""


_agy_conv: dict = {}   # agy pid -> (checked at, conversation id or None)
_agy_seen: dict = {}   # tmux session -> (asked at, conversation id or None): the answer is reused for 4 s
_agy_last: dict = {}   # tmux session -> conversation id last seen, for rounds where ps or lsof times out


def agy_conversation(tmux: str) -> str | None:
    """The conversation id of the agy running in that session: `agy --conversation <id>`, or, for an agy started
    without one (a new conversation), the conversations/<id>.db file it has open (there is none until its first message)."""
    hit = _agy_seen.get(tmux)
    if hit and time.time() - hit[0] < 4:      # each open chat asks every 1.5 s; ps is slow on a busy machine
        return hit[1]
    conv = _agy_conversation(tmux)
    if len(_agy_seen) > 64:
        _agy_seen.clear()
    _agy_seen[tmux] = (time.time(), conv)
    return conv


_AGY_OPEN = re.compile(r"(?:conversations/([0-9a-f-]{36})\.db|presence/([0-9a-f-]{36})\.lock)\b")


def _agy_open_db(pid: str) -> str | None:
    """The conversation a running agy is in, from the files it holds open: conversations/<id>.db (macOS) or
    presence/<id>.lock (Linux keeps only the lock open). Linux: read /proc/<pid>/fd (lsof is often not installed);
    elsewhere ask lsof."""
    fd = f"/proc/{pid}/fd"
    if os.path.isdir(fd):
        try:
            names = os.listdir(fd)
        except OSError:
            return None
        for n in names:
            try:
                m = _AGY_OPEN.search(os.readlink(os.path.join(fd, n)))
            except OSError:
                continue
            if m:
                return m.group(1) or m.group(2)
        return None
    out = tmux_io.cmd("lsof", "-p", pid, timeout=5).stdout
    m = re.search(r"conversations/([0-9a-f-]{36})\.db\b", out) or _AGY_OPEN.search(out)
    return (m.group(1) or (m.group(2) if m.lastindex and m.lastindex > 1 else None)) if m else None


_agy_locks: dict = {"t": 0.0, "live": set()}


def _agy_live_locks() -> set:
    """Windows: ids of the conversations a running agy is in. agy keeps a byte-range lock on presence/<id>.lock while it
    runs; the file stays behind when it quits, but then nobody holds the lock. Asked at most every 3 s."""
    now = time.time()
    if now - _agy_locks["t"] < 3:
        return _agy_locks["live"]
    import msvcrt
    live = set()
    try:
        files = list((AGY_CONV.parent / "presence").glob("*.lock"))
    except OSError:
        files = []
    for f in files:
        if not re.fullmatch(r"[0-9a-f-]{36}", f.stem):
            continue
        try:
            with open(f, "rb") as h:
                try:
                    msvcrt.locking(h.fileno(), msvcrt.LK_NBLCK, 1)
                except OSError:
                    live.add(f.stem)
                    continue
                msvcrt.locking(h.fileno(), msvcrt.LK_UNLCK, 1)
        except OSError:
            continue
    _agy_locks.update(t=now, live=live)
    return live


def _agy_conversation_win(tmux: str, pid: str) -> str | None:
    """Windows: `--conversation <id>` on the command line of a process below the pane; otherwise, for an agy started
    without one, the conversation cache/last_conversations.json names for the pane's folder, if a running agy holds
    its lock; or the only held lock when only one agy runs. None until its first message (no conversation yet)."""
    import winsys
    rows = winsys.cmdlines()
    below = winsys.descendants(pid, rows)
    for _pid, _pp, _exe, line in below:
        m = re.search(r"--conversation[= ]([0-9a-f-]{36})", line)
        if m:
            _agy_last[tmux] = m.group(1)
            return m.group(1)
    if not any(exe.lower() == "agy.exe" for _p, _pp, exe, _l in below):
        _agy_last.pop(tmux, None)
        return None
    live = _agy_live_locks()
    conv = None
    cwd = tmux_io.run("display-message", "-p", "-t", tmux_io.target(tmux), "#{pane_current_path}").stdout.strip()
    try:
        last = json.loads((AGY_CONV.parent / "cache" / "last_conversations.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        last = {}
    if cwd and isinstance(last, dict):
        want = os.path.normcase(os.path.normpath(cwd))
        for folder, c in last.items():
            if isinstance(folder, str) and os.path.normcase(os.path.normpath(folder)) == want and c in live:
                conv = c
                break
    if not conv and len(live) == 1:
        agy = {p for p, _pp, exe, _l in rows if exe.lower() == "agy.exe"}
        tops = [p for p, pp, exe, _l in rows if exe.lower() == "agy.exe" and pp not in agy]
        if len(tops) == 1:
            conv = next(iter(live))
    if conv:
        _agy_last[tmux] = conv
    return conv


def _agy_conversation(tmux: str) -> str | None:
    pid = tmux_io.pane_pid(tmux)
    if not pid:
        return None
    if os.name == "nt":         # no ps or lsof: the command line, else the lock agy holds plus its folder
        return _agy_conversation_win(tmux, pid)
    kids = []
    ps = tmux_io.cmd("ps", "-axo", "pid=,ppid=,command=").stdout
    if not ps.strip():          # ps timed out (busy machine): not "no agy here" — keep what we knew
        return _agy_last.get(tmux)
    for line in ps.splitlines():
        p = line.split(None, 2)
        if len(p) == 3 and (p[1] == pid or p[0] == pid):      # a child of the pane's shell, or the pane's own program
            m = re.search(r"--conversation[= ]([0-9a-f-]{36})", p[2])
            if m:
                _agy_last[tmux] = m.group(1)
                return m.group(1)
            if re.search(r"(^|/)agy(\s|$)", p[2]):
                kids.append(p[0])
    now = time.time()
    for k in kids:
        t, conv = _agy_conv.get(k, (0, None))
        if not conv and now - t > 5:           # lsof is slow: ask at most every 5 s until the file shows up
            conv = _agy_open_db(k)
            if len(_agy_conv) > 64:
                _agy_conv.clear()
            _agy_conv[k] = (now, conv)
        if conv:
            _agy_last[tmux] = conv
            return conv
    if kids and tmux in _agy_last:      # agy is there but lsof did not answer this round
        return _agy_last[tmux]
    _agy_last.pop(tmux, None)
    return None


# Images agy names in a reply: "[label](file:///abs/a.png)", or a bare /abs/a.png or ~/a.png. Files that exist are
# shown as thumbnails under the text (at most 8 per reply); a markdown file link is reduced to its label.
_AGY_LINK = re.compile(r"!?\[([^\]\n]*)\]\(\s*(?:file://)?((?:/|~/)[^)\n]+?)\s*\)")
_AGY_PATH = re.compile(r"(?<![\w/~.])((?:~/|/)(?:[^\s\\`'\"()<>*]|\\ )+?\.(?:png|jpe?g|gif|webp|mp4|m4v|mov|webm|wav|mp3|m4a|ogg))(?![\w/])", re.I)
if os.name == "nt":   # Windows: C:\a\b.png, C:/a/b.png and file:///C:/a/b.png as well
    _AGY_LINK = re.compile(r"!?\[([^\]\n]*)\]\(\s*(?:file:///?)?((?:/|~/|[A-Za-z]:[\\/])[^)\n]+?)\s*\)")
    _AGY_PATH = re.compile(r"(?<![\w/~.\\])((?:~[\\/]|/|[A-Za-z]:[\\/])[^\s`'\"()<>*|?]+?\.(?:png|jpe?g|gif|webp|mp4|m4v|mov|webm|wav|mp3|m4a|ogg))(?![\w/\\])", re.I)


def _agy_images(t: str) -> tuple:
    from urllib.parse import unquote
    imgs: list = []

    def add(raw: str) -> bool:
        path = os.path.expanduser(unquote(raw).replace("\\ ", " ") if os.name != "nt" else unquote(raw))
        if os.name == "nt" and re.match(r"/[A-Za-z]:[\\/]", path):   # file:///C:/x.png
            path = path[1:]
        if path in imgs:
            return True
        if len(imgs) < 8 and _img_allow(path, video=True):
            imgs.append(path)
            return True
        return False

    def link(m):
        if Path(m.group(2)).suffix.lower() in IMG_EXT or Path(m.group(2)).suffix.lower() in VID_EXT:
            add(m.group(2))
        return m.group(1) or Path(m.group(2)).name
    t = _AGY_LINK.sub(link, t)
    for m in _AGY_PATH.finditer(t):
        add(m.group(1))
    return t, imgs


def agy_items(conv: str, limit: int = 150) -> list:
    import sqlite3
    db = AGY_CONV / f"{conv}.db"
    try:
        st = db.stat()
    except OSError:
        return []
    hit = _agy_cache.get(conv)
    try:
        w = (AGY_CONV / f"{conv}.db-wal").stat(); wal = (w.st_mtime, w.st_size)
    except OSError:
        wal = None   # agy writes new steps to the -wal file first; it is part of the change check
    limit = max(1, min(int(limit), CHAT_MAX))
    steps = max(400, limit * 3)
    if hit and hit[0] == st.st_mtime and hit[1] == st.st_size and hit[3:4] == (wal,) and hit[4] >= steps:
        return hit[2][-limit:]
    try:
        con = sqlite3.connect(f"file:{db}?mode=ro", uri=True, timeout=1)
        rows = con.execute("select idx, step_type, metadata, step_payload from steps order by idx desc limit ?", (steps,)).fetchall()
        con.close()
    except sqlite3.Error:
        return hit[2] if hit else []       # agy is writing; try next round
    items: list = []
    last_tools: list = []
    for idx, stype, meta, payload in reversed(rows):
        ts = _pb_time(meta)
        strs = _pb_strings(payload or b"")
        first = lambda path: next((s for p, s in strs if p == path), "")  # noqa: E731
        if stype == 14:
            t = first(".19.2").strip()
            # Image paths pasted after the text (chat image paste) → thumbnails, same as for Claude Code.
            imgs = []
            for m in list(_IMG_PATH.finditer(t)):
                path = m.group(1).replace("\\ ", " ")
                if _img_allow(path):
                    imgs.append(path)
                    t = t.replace(m.group(0), "", 1)
            t = _take_videos(t, imgs)
            t = t.strip()
            if t or imgs:
                it = {"id": f"g{idx}", "role": "u", "kind": "text", "text": t[:8000], "ts": ts}
                if imgs:
                    it["paths"] = imgs
                items.append(it)
        elif stype == 15:
            t = first(".20.1").strip()
            if t:
                t, imgs = _agy_images(t)
                it = {"id": f"g{idx}", "role": "a", "kind": "text", "text": t[:8000], "ts": ts}
                if imgs:
                    it["paths"] = imgs
                items.append(it)
            last_tools = []
            name = ""
            for p, s in strs:
                if p == ".20.7.2":
                    name = s
                elif p == ".20.7.3":
                    try:
                        arg = json.loads(s)
                    except ValueError:
                        arg = {}
                    val = next((v for v in arg.values() if isinstance(v, str) and v), "") if isinstance(arg, dict) else ""
                    it = {"id": f"g{idx}:{len(last_tools)}", "role": "a", "kind": "tool", "ts": ts, "ok": None,
                          "text": f"{name or 'tool'}: {_short(val, 70)}" if val else (name or "tool")}
                    last_tools.append(it)
                    items.append(it)
        elif stype == 132:
            if last_tools:
                last_tools.pop(0)["ok"] = True
        elif stype == 101:
            head = first(".114.1")
            if head.startswith("Reminder:"):
                continue
            title, body = first(".114.2.1"), first(".114.4.4")
            t = (f"⏰ {title}\n{body}" if title else head).strip()
            if t:
                items.append({"id": f"g{idx}", "role": "s", "kind": "text", "text": t[:1500], "ts": ts})
        elif stype == 23:                                # /compact done: the terminal draws a "Conversation compacted" rule
            items.append({"id": f"g{idx}", "role": "s", "kind": "text", "text": "Conversation compacted", "ts": ts})
        elif stype == 17:
            t = first(".24.3.1")
            if t:
                items.append({"id": f"g{idx}", "role": "s", "kind": "text", "text": "✕ " + t[:500], "ts": ts, "err": True})
    if len(_agy_cache) > 8:
        _agy_cache.clear()
    _agy_cache[conv] = (st.st_mtime, st.st_size, items, wal, steps, len(rows) >= steps)
    return items[-limit:]


# ───────────────────────────────────────── Codex CLI conversations
# Codex writes each conversation to ~/.codex/sessions/YYYY/MM/DD/rollout-…jsonl and keeps that file open while it runs,
# so the file is found from the codex process under the tmux pane (lsof). Lines: {timestamp, type, payload};
# response_item payloads are the model's own items (message user/assistant, function_call, custom_tool_call, …).
# No published schema: if Codex changes, the chat falls back to an empty list and the terminal view still works.
_codex_find: dict = {}      # tmux -> (pid, path, checked at)
_codex_cache: dict = {}     # path -> (mtime, size, items)
_CX_INJECT = ("# AGENTS.md", "<environment_context", "<user_instructions", "<INSTRUCTIONS>", "<permissions", "<user_shell_command")


def codex_rollout(tmux: str) -> Path | None:
    import subprocess
    if os.name == "nt":         # no ps or lsof: the terminal view is used instead
        return None
    pane = tmux_io.pane_pid(tmux)
    if not pane:
        return None
    hit = _codex_find.get(tmux)
    if hit and time.time() - hit[2] < 10 and (hit[0] is None or _alive(hit[0])):
        return hit[1]
    try:
        ps = subprocess.run(["ps", "-A", "-o", "pid=,ppid=,args="], capture_output=True, text=True, timeout=5).stdout
    except (OSError, subprocess.SubprocessError):
        return None
    kids: dict = {}
    args: dict = {}
    for line in ps.splitlines():
        parts = line.split(None, 2)
        if len(parts) == 3:
            kids.setdefault(parts[1], []).append(parts[0])
            args[parts[0]] = parts[2]
    todo, pid = [pane] + list(kids.get(pane, [])), None     # the pane itself may be codex (tmux new-session "codex")
    while todo and not pid:
        p = todo.pop(0)
        if tmux_io._program_of(args.get(p, "").split()) == "codex":
            pid = p
        todo += kids.get(p, [])
    path = None
    if pid:
        try:
            out = subprocess.run(["lsof", "-p", pid, "-Fn"], capture_output=True, text=True, timeout=5).stdout
        except (OSError, subprocess.SubprocessError):
            out = ""
        files = [l[1:] for l in out.splitlines() if l.startswith("n") and "/.codex/sessions/" in l and l.endswith(".jsonl")]
        path = Path(files[-1]) if files else None
        if not path:
            # Newer Codex: the terminal is a client and a background "codex app-server" keeps the file open, possibly for
            # several terminals. Then take the newest conversation started in this codex's folder.
            try:
                cwd = next((l[1:] for l in subprocess.run(["lsof", "-a", "-p", pid, "-d", "cwd", "-Fn"], capture_output=True,
                                                            text=True, timeout=5).stdout.splitlines() if l.startswith("n")), "")
            except (OSError, subprocess.SubprocessError):
                cwd = ""
            if not cwd:             # no lsof (often so on Linux): the pane's folder
                cwd = tmux_io.run("display-message", "-p", "-t", tmux_io.target(tmux), "#{pane_current_path}").stdout.strip()
            path = _codex_newest(cwd) if cwd else None
    _codex_find[tmux] = (pid, path, time.time())
    return path


_codex_model: dict = {}     # tmux -> (when read, {"name", "effort"})


def codex_model(tmux: str) -> dict:
    """Model and thinking effort of a Codex conversation: its newest "turn_context" line (each turn records both)."""
    hit = _codex_model.get(tmux)
    if hit and time.time() - hit[0] < 30:
        return hit[1]
    out: dict = {}
    path = codex_rollout(tmux)
    if path:
        try:
            with open(path, "rb") as f:
                f.seek(0, 2)
                size = f.tell()
                f.seek(max(0, size - 2_000_000))
                tail = f.read().decode("utf-8", "replace")
            for line in reversed(tail.splitlines()):
                if '"turn_context"' not in line:
                    continue
                try:
                    pl = json.loads(line).get("payload") or {}
                except ValueError:
                    continue
                if pl.get("model"):
                    out = {"name": str(pl["model"]), "effort": str(pl.get("effort") or "")}
                    break
        except OSError:
            pass
    _codex_model[tmux] = (time.time(), out)
    return out


def _codex_newest(cwd: str) -> Path | None:
    """The most recently written rollout file of the last few days whose session_meta names this folder."""
    root = Path.home() / ".codex" / "sessions"
    days = sorted((d for y in root.glob("[0-9]*") for m in y.glob("[0-9]*") for d in m.glob("[0-9]*")), reverse=True)[:3]
    files = sorted((f for d in days for f in d.glob("rollout-*.jsonl")), key=lambda f: f.stat().st_mtime, reverse=True)[:40]
    for f in files:
        try:
            with open(f, "rb") as fh:
                meta = json.loads(fh.readline().decode("utf-8", "replace"))
        except (OSError, ValueError):
            continue
        if meta.get("type") == "session_meta" and (meta.get("payload") or {}).get("cwd") == cwd:
            return f
    return None


def _cx_text(content) -> str:
    return "".join(c.get("text", "") for c in content or []
                   if isinstance(c, dict) and c.get("type") in ("input_text", "output_text", "text")).strip()


def _cx_brief(name: str, raw) -> str:
    arg = raw
    if isinstance(raw, str):
        try:
            arg = json.loads(raw)
        except ValueError:
            arg = raw
    if isinstance(arg, dict):
        v = arg.get("cmd") or arg.get("command") or arg.get("path") or arg.get("query") \
            or next((x for x in arg.values() if isinstance(x, str) and x), "")
        if isinstance(v, list):
            v = " ".join(str(x) for x in v)
        if not isinstance(v, str):
            v = ""
    else:
        v = str(arg or "")
    v = " ".join(v.split())
    return f"{name}: {_short(v, 70)}" if v else (name or "tool")


def codex_items(path: Path, limit: int = 150) -> list:
    try:
        st = path.stat()
    except OSError:
        return []
    limit = max(1, min(int(limit), CHAT_MAX))
    hit = _codex_cache.get(str(path))
    if hit and hit[0] == st.st_mtime and hit[1] == st.st_size:
        return hit[2][-limit:]
    try:
        with open(path, "rb") as f:
            if st.st_size > 16 << 20:            # a very long conversation: the last 16 MB is plenty of bubbles
                f.seek(st.st_size - (16 << 20))
                f.readline()
            raw = f.read().decode("utf-8", "replace").splitlines()
    except OSError:
        return hit[2][-limit:] if hit else []
    items: list = []
    calls: dict = {}
    for n, line in enumerate(raw):
        try:
            d = json.loads(line)
        except ValueError:
            continue
        p, ts, kind = d.get("payload") or {}, d.get("timestamp", ""), d.get("type")
        if not isinstance(p, dict):
            continue
        pt, iid = p.get("type"), f"x{n}"
        if kind == "response_item" and pt == "message":
            t = _cx_text(p.get("content"))
            if p.get("role") == "user":
                if not t or t.startswith(_CX_INJECT):
                    continue
                imgs = []
                for m in list(_IMG_PATH.finditer(t)):
                    ip = m.group(1).replace("\\ ", " ")
                    if _img_allow(ip):
                        imgs.append(ip)
                        t = t.replace(m.group(0), "", 1)
                t = _take_videos(t, imgs).strip()
                if t or imgs:
                    it = {"id": iid, "role": "u", "kind": "text", "text": t[:8000], "ts": ts}
                    if imgs:
                        it["paths"] = imgs
                    items.append(it)
            elif p.get("role") == "assistant" and t:
                t, imgs = _agy_images(t)              # pictures and videos named in the reply play in the bubble
                it = {"id": iid, "role": "a", "kind": "text", "text": t[:8000], "ts": ts}
                if imgs:
                    it["paths"] = imgs
                items.append(it)
        elif kind == "response_item" and pt in ("function_call", "custom_tool_call", "local_shell_call", "web_search_call"):
            name = p.get("name") or ("shell" if pt == "local_shell_call" else "web search" if pt == "web_search_call" else "tool")
            body = p.get("arguments") if "arguments" in p else p.get("input") if "input" in p else p.get("action")
            it = {"id": iid, "role": "a", "kind": "tool", "ts": ts, "ok": None, "text": _cx_brief(name, body)}
            if p.get("call_id"):
                calls[p["call_id"]] = it
            else:
                it["ok"] = True
            items.append(it)
        elif kind == "response_item" and pt in ("function_call_output", "custom_tool_call_output", "local_shell_call_output"):
            it = calls.pop(p.get("call_id"), None)
            if it:
                it["ok"] = True
        elif kind == "compacted" or (kind == "event_msg" and pt == "context_compacted"):
            items.append({"id": iid, "role": "s", "kind": "text", "text": "Conversation compacted", "ts": ts})
        elif kind == "event_msg" and pt in ("error", "stream_error"):
            t = str(p.get("message") or "").strip()
            if t:
                items.append({"id": iid, "role": "s", "kind": "text", "text": "✕ " + t[:500], "ts": ts, "err": True})
        elif kind == "event_msg" and pt == "turn_aborted":
            items.append({"id": iid, "role": "s", "kind": "text", "text": "Interrupted", "ts": ts})
    if len(_codex_cache) > 8:
        _codex_cache.clear()
    _codex_cache[str(path)] = (st.st_mtime, st.st_size, items)
    return items[-limit:]

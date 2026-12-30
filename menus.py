"""Screen parsing for agent TUIs (Claude Code, Antigravity CLI): choice menus, multi-select questions,
the input box, and replies that look like a question.

EN: Pure functions over captured tmux lines, so they can be tested without tmux. Used by judge.py (is a
    decision needed?) and transcripts.chat_view (the buttons in the chat popup). The heuristics are tuned on
    real screens; each filter exists because of a real false positive — e.g. Claude echoes your message as
    "❯ text" (looks like a menu cursor), agy echoes it under a rule, /config is a cursor list but not a question,
    and an empty input box below a list means the list is old chat.
KO: tmux 화면 줄에 대한 순수 함수라 tmux 없이 시험할 수 있다. judge.py(결정이 필요한가)와 transcripts.chat_view(대화 팝업의 단추)가
    쓴다. 걸러 내는 규칙마다 실제로 잘못 읽은 일이 있었다 — Claude 는 보낸 말을 "❯ 말"로 되비추고(메뉴 커서처럼 보임), agy 는
    가로줄 아래에 되비추고, /config 는 커서 목록이지만 질문이 아니며, 목록 아래 빈 입력창이 있으면 그 목록은 지나간 대화다.
JA: tmux の画面行に対する純粋関数なので tmux なしで試せる。judge.py（判断が必要か）と transcripts.chat_view（会話ポップアップのボタン）が
    使う。除外の規則はどれも実際の誤検出から来ている — Claude は送った言葉を「❯ 文」で表示し（メニューのカーソルに見える）、agy は
    罫線の下に表示し、/config はカーソル付きの一覧だが質問ではなく、一覧の下に空の入力欄があればその一覧は過去の会話。
"""
from __future__ import annotations

import hashlib
import re
import unicodedata

ANSI = re.compile(r"\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[[0-9;:?]*[A-Za-z]")

OPT = re.compile(r"^\s*(?:[│|]\s*)?(?P<cur>[❯>›▸])?\s*(?P<n>\d{1,2})[.)]\s+(?P<label>\S.*?)\s*[│|]?\s*$")
CUR_ONLY = re.compile(r"^\s*(?:[│|]\s*)?(?P<cur>[❯>›▸])\s+(?P<label>\S.*?)\s*[│|]?\s*$")
NAV_HINT = re.compile(r"(Enter to (select|confirm)|to navigate|↑/↓|Esc to cancel|enter Select|\(esc\))", re.I)
BOX = re.compile(r"^[\s│|╭╮╰╯─━┌┐└┘]*$")
BUSY = re.compile(r"(esc to interrupt|esc to cancel|Thinking…|✻ \w+…|· \d+s ·)", re.I)
# agy's working footer ("esc to cancel   accept-edits · Gemini …") is a busy marker, not a menu hint.
AGY_BAR = re.compile(r"esc to cancel\s{2,}.*(Gemini|Claude|GPT|accept-edits|plan|auto)", re.I)
# Answer words: the first line of an unnumbered agy menu (the question shares its indentation).
ANS = re.compile(r"^\s*[❯>›▸]?\s*(Yes|No|Allow|Deny|Always|Approve|Reject|Cancel|Skip|Accept|Decline|Run|예|아니|はい|いいえ)", re.I)
# A rule: a row of ─, possibly with a short label near its start ("── History 100/100 ─────", shown over the
# input box while an earlier message is recalled with ↑).
SEP = re.compile(r"^\s*(?:─{8,}|─{1,7}\s?[^─\n]{1,40}?\s?─{8,})")

# A reply line that ends like a question addressed to the user (en / ko / ja).
QEND = re.compile(r"(\?|？|까요[.?]?|할까요|될까요|좋을까요|주세요[.!]?|알려\s?주세요|골라\s?주세요|정해\s?주세요|어떠세요|어떻게 할까요"
                  r"|ですか|ますか|でしょうか|ください)[。.]?\s*$")
# Stricter sentence test for "waiting on you": a real question, or an explicit "please pick / decide / answer".
QSENT = re.compile(r"(\?|？|까요|어떠세요|어떠신가요|어떨지요|(?:골라|정해|선택해|결정해|답해|알려|말씀해|승인해|허용해|눌러)\s?주세요"
                   r"|(?:골라|정해|선택해|결정해|답해|알려|말씀해)\s?주십시오"
                   r"|(?:選んで|決めて|教えて|答えて|承認して)ください|ですか|ますか|でしょうか"
                   r"|\b(?:please|let me know) (?:pick|choose|decide|confirm|answer|approve)\b.*)[.!)\s。]*$", re.I)
# Polite offers ("let me know if you need anything") are not questions.
POLITE = re.compile(r"(생기면|있으면|있으시면|궁금하시면|필요하면|필요하시면|원하시면|하시려면|언제든|끝나면|되면)\s*(말씀|알려|불러)"
                    r"|\bif you (?:need|want|have)\b|\banytime\b|必要があれば|いつでも", re.I)
NOISE = re.compile(r"^(✻|⎿|※|\? for shortcuts|⏵|new task\?|✔ Update|Ran \d+ shell|Read \d+|Referenced file|  ⎿|\d+% (until auto-compact|context)|Context (left|low)\b)")
STATUS_MSG = re.compile(r"^[⏺●]\s*(Compacted while idle|Task \"|Background|Update installed)")


def sig(*parts) -> str:
    return hashlib.sha1("\n".join(str(p) for p in parts).encode(), usedforsecurity=False).hexdigest()[:12]


def plain(raw: list[str]) -> list[str]:
    return [ANSI.sub("", l) for l in raw]


SGR_SPLIT = re.compile(r"(\x1b\[[0-9;:]*m)")


def _dim_after(params: str, dim: bool) -> bool:
    """Dim state after one SGR. Reads every parameter, so combined forms count too: tmux writes ESC[2m, psmux writes
    ESC[0;2m; the colour arguments of 38/48/58 (…;5;n or …;2;r;g;b) are skipped, so their 2 is not dim."""
    ps = params.split(";") if params else ["0"]
    i = 0
    while i < len(ps):
        item = ps[i]
        p = item.split(":")[0] or "0"          # "4:2" (double underline), "38:2::r:g:b" carry their own sub-arguments
        if p in ("38", "48", "58") and ":" not in item:
            i += 3 if i + 1 < len(ps) and ps[i + 1] == "5" else 5 if i + 1 < len(ps) and ps[i + 1] == "2" else 1
            continue
        if p == "0" or p == "22":
            dim = False
        elif p == "2":
            dim = True
        i += 1
    return dim


def split_dim(raw_line: str) -> tuple[str, str]:
    """(normal text, dim text). Claude Code shows a suggested reply dimmed (SGR 2) in the input box;
    that is not something the user typed."""
    rest, dimmed, dim = [], [], False
    for part in SGR_SPLIT.split(raw_line):
        if SGR_SPLIT.fullmatch(part):
            dim = _dim_after(part[2:-1], dim)
        elif part:
            (dimmed if dim else rest).append(ANSI.sub("", part))
    return "".join(rest), "".join(dimmed).strip()


def _clean(s: str) -> str:
    return re.sub(r"^[\s│|]+|[\s│|]+$", "", s)


def _empty_box_below(lines: list[str]) -> bool:
    """An empty input box (rule / lone ❯ or > / rule) under the list means the list is old chat,
    not a live menu: a menu takes the input box's place, so both can't be on screen."""
    return any(SEP.match(lines[k]) and re.match(r"^\s*[❯>]\s*$", lines[k + 1]) and SEP.match(lines[k + 2])
               for k in range(len(lines) - 2))


def parse_menu(lines: list[str]) -> dict | None:
    """A cursor-marked numbered list near the bottom (or an unnumbered cursor list plus a
    navigation hint) is a choice menu. Returns {question, options, cursor, line} or None."""
    tail = lines[-45:]
    base = len(lines) - len(tail)
    groups, cur = [], []
    for i, ln in enumerate(tail):
        m = OPT.match(ln)
        if m:
            n = int(m.group("n"))
            if n == 1:
                if cur:
                    groups.append(cur)
                cur = [(i, m)]
            elif cur and n == int(cur[-1][1].group("n")) + 1 and i - cur[-1][0] <= 4:
                cur.append((i, m))
    if cur:
        groups.append(cur)
    opts = None
    for g in reversed(groups):
        if len(g) >= 2 and any(m.group("cur") for _, m in g):
            opts = g
            break
    hint = any(NAV_HINT.search(l) and not AGY_BAR.search(l) for l in tail[-12:])
    if opts:
        # A list followed by lots of other output is history, not a live menu.
        after = [l for l in tail[opts[-1][0] + 1:] if l.strip() and not BOX.match(l)]
        if len(after) > 8 and not hint:
            return None
        options = [{"n": int(m.group("n")), "label": _clean(m.group("label"))} for _, m in opts]
        cursor = next(int(m.group("n")) - 1 for _, m in opts if m.group("cur"))
        top = opts[0][0]
    else:
        if not hint:
            return None
        ci = next((i for i in range(len(tail) - 1, -1, -1) if CUR_ONLY.match(tail[i])), None)
        if ci is None:
            return None
        lo = ci
        while lo - 1 >= 0 and tail[lo - 1].startswith("  ") and tail[lo - 1].strip() and not NAV_HINT.search(tail[lo - 1]):
            lo -= 1
        hi = ci
        while hi + 1 < len(tail) and tail[hi + 1].startswith("  ") and tail[hi + 1].strip() and not NAV_HINT.search(tail[hi + 1]):
            hi += 1
        # agy echoes the user's message as "> first line" right under a rule: not a menu.
        if ci == lo and lo - 1 >= 0 and SEP.match(tail[lo - 1]):
            return None
        first = next((k for k in range(lo, ci + 1) if ANS.match(tail[k])), None)
        if first is not None:
            lo = first
        block = tail[lo:hi + 1]
        if len(block) < 2:
            return None
        options = [{"n": k + 1, "label": _clean(re.sub(r"^\s*[❯>›▸]\s*", "", l))} for k, l in enumerate(block)]
        cursor = ci - lo
        top = lo
    # Settings screens (/config: "⌕ Search settings…" plus a cursor list) are not questions.
    if (len(options) > 9 or any(not o["label"] or o["label"][0] in "╭╰│─┌└⌕" for o in options)
            or any("Search settings" in l for l in tail)):
        return None
    if _empty_box_below(tail[top:]):
        return None
    # Question: lines above the list, up to two blank lines or a box top.
    q, blanks = [], 0
    for ln in reversed(tail[max(0, top - 14):top]):
        if BOX.match(ln) and not ln.strip():
            blanks += 1
            if blanks >= 2 and q:
                break
            continue
        if re.match(r"^\s*[╭┌]", ln):
            break
        if BOX.match(ln):
            continue
        q.insert(0, _clean(ln))
    q = [x for x in q if x][-8:]
    return {"question": "\n".join(q), "options": options, "cursor": cursor, "line": base + top}


_MROW = re.compile(r"^\s*(?P<cur>❯)?\s*(?:(?P<n>\d{1,2})\.\s+(?:\[(?P<chk>.?)\]\s+)?(?P<label>\S.*?)|(?P<submit>Submit))\s*$")


def multi_menu(lines: list[str]) -> dict | None:
    """Claude Code's multi-select question: numbered rows with check boxes plus an unnumbered
    Submit row. Rows are returned in screen order (the order ↑/↓ moves through; Submit sits
    between numbered rows). Works whichever row the cursor is on."""
    tail = lines[-40:]
    if not any("Enter to select" in l for l in tail[-6:]):
        return None
    rows, start = [], None
    for i, l in enumerate(tail):
        m = _MROW.match(l)
        if not m:
            continue
        if m.group("submit"):
            if rows:
                rows.append({"kind": "submit", "label": "Submit", "cur": bool(m.group("cur"))})
            continue
        if m.group("n") == "1":
            rows, start = [], i
        if start is None:
            continue
        # Deeper-indented lines under a row are its description.
        desc, ind = [], len(l) - len(l.lstrip(" ❯"))
        for nl in tail[i + 1:i + 4]:
            if _MROW.match(nl) or not nl.strip() or len(nl) - len(nl.lstrip()) <= ind or nl.lstrip().startswith("─"):
                break
            desc.append(nl.strip())
        rows.append({"kind": "opt", "n": int(m.group("n")), "label": m.group("label")[:200], "cur": bool(m.group("cur")),
                     "check": m.group("chk") is not None, "on": bool((m.group("chk") or "").strip()), "desc": " ".join(desc)[:300]})
    if (not rows or not any(r["kind"] == "submit" for r in rows) or not any(r.get("check") for r in rows)
            or sum(r["cur"] for r in rows) != 1):
        return None
    q = []
    for l in reversed(tail[:start]):
        t = l.strip(" │")
        if not t and q:
            break
        if t:
            q.insert(0, t)
    cur = next(i for i, r in enumerate(rows) if r["cur"])
    for r in rows:
        r.pop("cur")
    # The checked row right above Submit is "Type something" (its label becomes what you type);
    # unchecked rows below Submit are "Chat about this".
    si = next(i for i, r in enumerate(rows) if r["kind"] == "submit")
    if si > 0 and rows[si - 1].get("check"):
        rows[si - 1]["role"] = "type"
    for r in rows[si + 1:]:
        if not r.get("check"):
            r["role"] = "chat"
    return {"multi": True, "question": "\n".join(q[-10:]), "rows": rows, "cur": cur, "options": []}


def tabs(lines: list[str]) -> str:
    """The tab strip of a multi-question prompt ("←  ☐ Topic 1  ☐ Topic 2  ✔ Submit  →"), or ""."""
    for l in lines[-40:]:
        t = l.strip(" │")
        if t.startswith("←") and t.endswith("→") and len(t) > 4:
            return re.sub(r"\s{2,}", "  ", t)[:200]
        # Newer Claude Code (2.1.35x): "Ask  Topic 1   Topic 2   Submit", the open tab shown only by colour.
        if TAB_STRIP.match(t):
            return re.sub(r"\s{2,}", "  ", t)[:200]
    return ""


TAB_STRIP = re.compile(r"^Ask\s{2,}\S.*\s{2,}Submit$")


# EN: Claude Code's session rating ("How is Claude doing this session? (optional)" with "1: Bad  2: Fine  3: Good
#     0: Dismiss" on the next line) is not a cursor menu: each answer is one key press. It becomes buttons too, marked
#     "keys" so the page presses that key instead of moving a cursor. It is optional, so judge.py does not count it
#     as waiting on you.
# KO: Claude Code 의 세션 평가("How is Claude doing this session? (optional)", 다음 줄에 "1: Bad  2: Fine  3: Good
#     0: Dismiss")는 커서 메뉴가 아니라 답마다 키 하나를 누르는 방식이다. 이것도 단추로 보여 주되 "keys" 표시를 붙여서 화면이
#     커서를 옮기지 않고 그 키를 누르게 한다. 선택 사항이라 judge.py 는 사용자를 기다리는 것으로 치지 않는다.
# JA: Claude Code のセッション評価（"How is Claude doing this session? (optional)"、次の行に "1: Bad  2: Fine  3: Good
#     0: Dismiss"）はカーソル式のメニューではなく、答えごとにキーを 1 つ押す方式。これもボタンにするが "keys" の印を付け、
#     画面がカーソルを動かさずそのキーを押すようにする。任意なので judge.py はユーザー待ちとは数えない。
KEY_OPT = re.compile(r"(?<![\w.])(\d)\s*:\s*([A-Za-z][A-Za-z' ]{0,24}?)(?=\s{2,}|\s*$)")


def key_prompt(lines: list[str]) -> dict | None:
    tail = lines[-18:]
    for i in range(len(tail) - 1, 0, -1):
        opts = KEY_OPT.findall(tail[i])
        if len(opts) < 3 or len({k for k, _ in opts}) != len(opts) or KEY_OPT.sub("", tail[i]).strip():
            continue
        q = next((_clean(re.sub(r"^\s*[●⏺•*]\s*", "", l)) for l in reversed(tail[max(0, i - 2):i]) if l.strip()), "")
        if "?" not in q:
            continue
        return {"question": q, "keys": True, "cursor": -1,
                "options": [{"n": int(k), "label": lab.strip(), "key": k} for k, lab in opts]}
    return None


def prompt(lines: list[str]) -> dict | None:
    """The choice prompt on screen, shaped for the chat popup's buttons, or None.
    `sig` identifies the question so the page can re-check it right before pressing keys."""
    multi = multi_menu(lines)
    if multi:
        multi["tabs"] = tabs(lines)
        # The typed-in row's label changes as you type, so leave it out of the signature.
        multi["sig"] = sig("multi", multi["tabs"], *[r["label"] for r in multi["rows"] if r.get("role") != "type"])
        return multi
    m = parse_menu(lines)
    if not m or not m.get("options"):
        k = key_prompt(lines)
        if k:
            k["tabs"] = ""
            k["sig"] = sig("keys", k["question"], *[o["label"] for o in k["options"]])
        return k
    # agy echoes the user's message under a rule; with "esc to cancel" below it looked like a menu.
    top = m.get("line", 0)
    if m.get("cursor", 0) == 0 and 0 < top <= len(lines) and SEP.match(lines[top - 1]):
        return None
    q = "\n".join(l for l in m.get("question", "").split("\n") if not TAB_STRIP.match(l.strip(" │")))
    m["question"] = q
    out = {"question": m.get("question", ""), "cursor": m.get("cursor", 0), "tabs": tabs(lines),
           "options": [{"n": o["n"], "label": o["label"][:200]} for o in m["options"]],
           "sig": sig(m.get("question", ""), *[o["label"] for o in m["options"]])}
    return out


def input_box(raw: list[str]) -> str:
    """Text already typed in the Claude Code / agy input box (dim suggestions excluded), or "".
    If something is left there, a pasted message would be appended to it, so the page waits."""
    raw = raw[-70:]
    tail = plain(raw)
    sep = [i for i, l in enumerate(tail) if SEP.match(l)]
    if len(sep) < 2:
        return ""
    # A long message (typed, or recalled with ↑) wraps over many rows: the box may be tall when it starts with "❯".
    tall = tail[sep[-2] + 1].lstrip().startswith("❯")
    if sep[-1] - sep[-2] > (60 if tall else 8):
        return ""
    width = max(_disp(tail[sep[-1]].rstrip()), 20)
    out, glue = "", ""
    for k in range(sep[-2] + 1, sep[-1]):
        rest, _dim = split_dim(raw[k])
        row = rest.rstrip(" \xa0")
        t = re.sub(r"^\s*[❯>][ \xa0]?", "", row) if k == sep[-2] + 1 else re.sub(r"^ {1,2}", "", row)
        if t.strip() or out:
            out += glue + t
        glue = "" if _disp(row) >= width - 3 else "\n"      # a row filled to the edge was wrapped, not ended
    return out.strip(" \xa0\n")[:4000]


def blocked(lines: list[str]) -> bool:
    """True when the Claude Code input box (a '❯' line right under a rule) is not on screen.
    Screens like /usage or /model take its place and swallow whatever is sent meanwhile."""
    tail = lines[-70:]   # a long message in the box can fill the screen
    if not any(l.strip() for l in tail):
        return False
    for i, l in enumerate(tail):
        if l.startswith("❯") and i > 0 and tail[i - 1].lstrip().startswith("─"):
            return False
    return True


def ends_with_question(text: str) -> bool:
    lines = [l for l in (text or "").strip().splitlines() if l.strip()]
    if not lines:
        return False
    return bool(QEND.search(re.sub(r"[*_`]+", "", lines[-1]).strip()))


def parse_chat(lines: list[str], agy: bool, raw: list[str] | None = None) -> dict | None:
    """For an idle session: if the last reply on screen asks the user something, return
    {question, options, suggest}. A heuristic, shown as "looks like a question"."""
    tail = lines[-80:]
    rtail = (raw or lines)[-80:]
    if any(BUSY.search(l) for l in tail[-8:]):
        return None
    sep = [i for i, l in enumerate(tail) if SEP.match(l)]
    if len(sep) < 2 or sep[-1] - sep[-2] > 4:
        return None
    suggest = ""
    for k in range(sep[-2] + 1, sep[-1]):
        rest, dim = split_dim(rtail[k] if k < len(rtail) else tail[k])
        if re.sub(r"^\s*[❯>]\s?", "", rest).strip("  "):
            return None                      # the user is typing something
        suggest = suggest or re.sub(r"^\s*[❯>]\s?", "", dim).strip()
    # Only look after the last user message. Claude echoes it as "❯ text", agy as "> text" plus
    # indented continuation lines.
    head = tail[:sep[-2]]
    ureq = re.compile(r"^\s*(❯|>)\s+\S") if agy else re.compile(r"^\s*❯\s+\S")
    lu = max((i for i, l in enumerate(head) if ureq.match(l)), default=-1)
    if lu >= 0:
        lu += 1
        while lu < len(head) and head[lu].strip() and head[lu].startswith(" ") and not head[lu].lstrip().startswith(("⏺", "●", "⎿")):
            lu += 1
    body = [l for l in head[max(lu, 0):] if l.strip() and not SEP.match(l)]
    # Status notes (⏺ Compacted…, Task … still running) are not the reply.
    is_status = [bool(STATUS_MSG.match(l.lstrip())) for l in body]
    starts = [i for i, l in enumerate(body) if l.lstrip().startswith(("⏺", "●")) and not is_status[i]]
    ns = starts[-1] if starts else 0
    cut = next((i for i in range(ns + 1 if starts else 0, len(body)) if is_status[i]), len(body))
    body = body[ns:cut][-24:]
    # Drop ⎿ lines (tool output) and their wrapped continuation.
    keep, sub = [], None
    for l in body:
        ind = len(l) - len(l.lstrip())
        if l.lstrip().startswith("⎿"):
            sub = ind
            continue
        if sub is not None and ind > sub:
            continue
        sub = None
        keep.append(l)
    msg = [re.sub(r"^[⏺●]\s*", "", l.strip()) for l in keep if not NOISE.match(l.strip())]
    msg = [m for m in msg if m and not re.match(r"^[│├└┌┐┘┤┬┴┼─]+$", m)]
    if not msg:
        return None
    tail6 = " ".join(msg[-6:])
    sents = [x.strip() for x in re.split(r"(?<=[.?!？])\s+|(?<=。)", tail6) if x.strip()]
    hit = any(QSENT.search(x) and not POLITE.search(x) for x in sents[-4:])
    if not hit:
        return None
    opts = []
    for l in msg[-12:]:
        m = re.match(r"^(\d{1,2})[.)]\s+(.+)", l)
        if m:
            opts.append({"n": int(m.group(1)), "label": m.group(2)[:120]})
    return {"question": "\n".join(msg[-12:]), "options": opts, "suggest": suggest[:200]}


# ── The reply being written, read from the screen ──
# EN: A transcript gets a reply only when it is finished; the screen shows it while it is written. live_reply() returns
#     what a busy session shows of its turn: the words being written (Claude Code's last "⏺" block, agy's text
#     after its last "●" / "○" line), or the tool call now running with what it printed, and the spinner line. Lines the program wrapped at the pane width are
#     joined again. A guess by shape, so the chat shows it only until the transcript has the real message.
# KO: 대화 기록에는 답이 끝나야 적히지만 화면에는 쓰는 동안 보인다. live_reply() 는 일하는 중인 세션의 화면에서 지금 쓰고 있는
#     답의 글을 돌려준다(없으면 ""): Claude Code 는 마지막 "⏺" 덩어리(도구 호출이면 제외), agy 는 마지막 "●"·"○" 줄 뒤의 글.
#     프로그램이 창 너비에 맞춰 접은 줄은 다시 잇는다. 모양으로 하는 추측이라 기록에 진짜 메시지가 올 때까지만 보여 준다.
# JA: 記録には返事が終わってから書かれるが、画面には書いている間も見える。live_reply() は作業中のセッションの画面から、いま
#     書いている返事の文を返す（なければ ""）：Claude Code は最後の「⏺」ブロック（ツール呼び出しは除く）、agy は最後の
#     「●」「○」行の後の文。プログラムが幅で折り返した行はつなぎ直す。形からの推測なので、記録に本物が届くまでだけ表示する。
SPIN = re.compile(r"^\s*[✻✢✳✶✽✺·*⠁-⣿]\s*\S[^\n]*(…|\.\.\.)")
LIST_START = re.compile(r"^\s*([-*•+]\s|\d{1,3}[.)]\s|[|#>]|```|~~~|[─—=-]{3,}\s*$)")


def _disp(s: str) -> int:
    return sum(2 if unicodedata.east_asian_width(ch) in "WF" else 1 for ch in s)


def _unwrap(block: list[str]) -> str:
    """Join lines that were wrapped at the pane width: the next line's first word would not have fitted."""
    wide = max((_disp(l.rstrip()) for l in block), default=0)
    out: list[str] = []
    for l in block:
        l = l.rstrip()
        prev = out[-1] if out else ""
        first = l.split(" ", 1)[0] if l.strip() else ""
        if (prev.strip() and l.strip() and not LIST_START.match(l) and not prev.lstrip().startswith(("```", "|", "───"))
                and l[:1] != " " and wide >= 40 and _disp(prev.split("\n")[-1]) + 1 + _disp(first) > wide):
            out[-1] = prev + " " + l
        else:
            out.append(l)
    return "\n".join(out).strip("\n")


TASK_MARK = re.compile(r"^\s*(?:⎿\s*)?([☐☒☑✔✓◻◼◯□■])\s+(.+)")
RUN_HINT = re.compile(r"^\(?(ctrl\+\S+ .*to (run in background|expand)|esc to )", re.I)


def _run_parts(block: list[str]) -> dict:
    """A tool call on screen → {title, cmd, out}: its header, the command after "⎿ $" and what it has printed so far."""
    title = block[0].strip()
    cmd, out, in_cmd = [], [], False
    for l in block[1:]:
        s = re.sub(r"^\s*⎿\s*", "", l.rstrip()) if l.lstrip().startswith("⎿") else l.strip()
        if not s or RUN_HINT.match(s):
            continue
        if l.lstrip().startswith("⎿"):
            in_cmd = s.startswith("$ ")
            s = s[2:] if in_cmd else s
        m = re.match(r"^(.*?)…?\s*\((\d+(?:\.\d+)?s(?: · [^)]*)?)\)$", s)      # "… (5s)": the timer at the end
        if m and in_cmd:
            s, in_cmd = m.group(1).rstrip() + (" …" if "…" in l else ""), False
            cmd.append(s)
            continue
        (cmd if in_cmd else out).append(s)
        if in_cmd and s.endswith("…"):
            in_cmd = False
    return {"title": title[:200], "cmd": "\n".join(cmd)[:1200], "out": "\n".join(out[-8:])[:1200]}


def live_reply(lines: list[str], agy: bool) -> dict | None:
    """{text, run, status, tasks} for a busy session, or None. text = the words being written; run = the tool call
    now on screen ({title, cmd, out}); status = the spinner line ("Thinking… (12s · …)"); tasks = the to-do list
    shown under it ([{t, d}], d: 0 open, 1 done, 2 in progress) and any other note lines there."""
    tail = lines[-150:]
    if not any(BUSY.search(l) for l in tail[-10:]):
        return None
    sep = [i for i, l in enumerate(tail) if SEP.match(l)]
    # The input box: the last pair of rules with the "❯" / ">" line between them (agy may list its background
    # commands in another box under it). None: a menu or a full-screen view is up.
    box = next((k for k in range(len(sep) - 1, 0, -1) if sep[k] - sep[k - 1] <= 12
                and any(re.match(r"^\s*[❯>]", l) for l in tail[sep[k - 1] + 1:sep[k]])), 0)
    if not box:
        return None
    head = tail[:sep[box - 1]]
    # The spinner line and what hangs under it (a to-do list, a tip, right-aligned notices).
    status, tasks = "", []
    sp = next((i for i in range(len(head) - 1, max(len(head) - 20, -1), -1) if SPIN.match(head[i])), -1)
    if sp >= 0:
        status = head[sp].strip()[:160]
        for l in head[sp + 1:]:
            if not l.strip() or len(l) - len(l.lstrip()) > 30 or l.lstrip().startswith("└"):
                continue
            m = TASK_MARK.match(l)
            if m:
                tasks.append({"t": m.group(2).strip()[:160], "d": 1 if m.group(1) in "☒☑✔✓" else 2 if m.group(1) in "◼■" else 0})
            else:
                s = re.sub(r"^\s*⎿\s*", "", l).strip()
                if s and not s.lower().startswith("tip:"):
                    tasks.append({"t": s[:160], "d": -1})
        head = head[:sp]
    while head and (not head[-1].strip() or len(head[-1]) - len(head[-1].lstrip()) > 30 or head[-1].lstrip().startswith("└")):
        head.pop()
    text, run = [], None
    if agy:
        lu = max((i for i, l in enumerate(head) if re.match(r"^>\s+\S", l)), default=-1)
        st = max((i for i, l in enumerate(head) if i > lu and l.lstrip().startswith(("●", "○", "⎿"))), default=-1)
        if st < 0:                                       # nothing but the echoed message yet: skip its own wrapped lines
            st = next((i for i in range(lu + 1, len(head)) if not head[i].strip()), len(head))
        text = head[st + 1:]
        if any(SEP.match(l) for l in text):
            text = []
        if not any(l.strip() for l in text) and 0 <= st < len(head) and head[st].lstrip().startswith(("●", "○")):
            run = {"title": re.sub(r"\s*\(ctrl\+\S+ to expand\)\s*$", "", head[st].strip().lstrip("●○ "))[:200], "cmd": "", "out": ""}
    else:
        # A block starts at "⏺". While a tool runs its bullet blinks, so half the time the header is just indented
        # ("  Running tests" over "  ⎿ …" after a blank line).
        def starts(i: int) -> bool:
            l = head[i]
            if l.startswith(("⏺", "●")):      # "●" on Windows
                return True
            if not (l.startswith("  ") and l[2:3].strip() != "" and (i == 0 or not head[i - 1].strip())):
                return False
            # "  Reading 3 files…" over "  ⎿ …", or a collapsed group ("  Calling X 4 times… (ctrl+o to expand)")
            # left as the last thing on screen.
            return (i + 1 < len(head) and head[i + 1].lstrip().startswith("⎿")) or (
                bool(re.search(r"\(ctrl\+o to expand\)\s*$|^\s+(Calling|Reading|Searching|Running|Writing|Editing|Listing|Fetching)\b.*…\s*$", l)) and not any(x.strip() for x in head[i + 1:]))
        st = max((i for i in range(len(head)) if starts(i)), default=-1)
        lu = max((i for i, l in enumerate(head) if re.match(r"^❯\s+\S", l)), default=-1)
        if st >= 0 and st > lu and not STATUS_MSG.match(head[st]):
            block = [re.sub(r"^([⏺●]\s?|  )", "", head[st])] + head[st + 1:]
            if any(l.lstrip().startswith("⎿") for l in block) or re.match(r"^[A-Za-z_][\w.-]*\(", block[0]):
                run = _run_parts([l for l in block if l.strip()][:40])
            else:
                text = block
    text = [l[2:] if l.startswith("  ") else l.lstrip() for l in text]
    while text and not text[0].strip():
        text.pop(0)
    out = {"text": _unwrap(text)[-6000:], "run": run, "status": status, "tasks": tasks[:20]}
    return out if any(out.values()) else None


# ── A plain shell as a chat, and any other screen as a card ──
# EN: shell_items() cuts a shell's screen at its prompts: each command is your bubble, what it printed is the reply.
#     The prompt is recognised from the last line (the one waiting for input): everything up to its first "% ", "$ ",
#     "# ", "❯ " or "➜ ". A guess by shape: a program that prints such a line fools it. has_input_box() says whether
#     an agent's normal screen (its input box between two rules) is up; when it is not (/usage, /help, a settings
#     screen), the chat shows the screen itself as a card.
# KO: shell_items() 는 셸 화면을 프롬프트에서 잘라 명령은 내 말풍선, 출력은 답으로 만든다. 프롬프트는 마지막 줄(입력을 기다리는 줄)의
#     첫 "% "·"$ "·"# "·"❯ "·"➜ " 까지로 알아낸다. 모양으로 하는 추측이라 그런 줄을 찍는 프로그램에는 속는다. has_input_box() 는
#     에이전트의 평소 화면(두 줄 사이 입력 상자)이 떠 있는지 알려 준다. 아니면(/usage, /help, 설정 화면) 화면 자체를 카드로 보인다.
# JA: shell_items() はシェルの画面をプロンプトで区切り、コマンドは自分の吹き出し、出力は返事にする。プロンプトは最後の行（入力待ちの
#     行）の最初の「% 」「$ 」「# 」「❯ 」「➜ 」までとみなす。形からの推測なので、そういう行を出すプログラムにはだまされる。
#     has_input_box() はエージェントの通常画面（2 本の線の間の入力欄）が出ているかを返す。出ていなければ画面そのものをカードで出す。
PROMPT_END = re.compile(r"[%$#❯➜](?:\s|$)")


def has_input_box(lines: list[str]) -> bool:
    tail = lines[-60:]
    sep = [i for i, l in enumerate(tail) if SEP.match(l)]
    if any(sep[k] - sep[k - 1] <= 12 and any(re.match(r"^\s*[❯>]", l) for l in tail[sep[k - 1] + 1:sep[k]])
           for k in range(len(sep) - 1, 0, -1)):
        return True
    # A tall box: a long message wrapped over many rows (Claude Code: "❯" right under the upper rule).
    return len(sep) >= 2 and sep[-1] - sep[-2] <= 60 and tail[sep[-2] + 1].lstrip().startswith("❯")


# Windows shells end their prompt in ">" at the start of the line: PowerShell "PS C:\dir> ", cmd "C:\dir>".
# A ">" anywhere else (a redirect in what a command printed) is not taken as a prompt.
WIN_PROMPT = re.compile(r"^(?:PS [^\n>]{1,200}>(?=\s|$)|[A-Za-z]:\\[^\n>]{0,200}>)")   # cmd puts no space after ">"


def _prompt_head(line: str) -> str | None:
    m = WIN_PROMPT.match(line)
    if m:
        return m.group(0)
    m = PROMPT_END.search(line[:200])
    return line[:m.start() + 1] if m else None


def shell_items(lines: list[str], raw: list[str]) -> list[dict]:
    """[{id, role u|a, kind cmd|out, text, run?}] from a shell's screen (plain lines and the same lines with colours)."""
    n = len(lines)
    while n and not lines[n - 1].strip():
        n -= 1
    if not n:
        return []
    head = _prompt_head(lines[n - 1])
    if head is None:                                     # a command is running: take the prompt from the last one above
        head = next((h for h in (_prompt_head(l) for l in reversed(lines[:n - 1])) if h), None)
    if head is None:
        return [{"id": "sh0", "role": "a", "kind": "out", "text": "\n".join(raw[max(0, n - 60):n]), "run": True}]
    end, start6 = head[-1], head[:6]

    def cmd_of(l: str) -> tuple[str, str] | None:
        h = _prompt_head(l)
        if h is None or h[-1] != end or (h != head and h[:6] != start6):
            return None
        return h.strip(), l[len(h):].strip()
    items, out, k = [], [], 0
    def flush(run: bool = False) -> None:
        nonlocal out, k
        while out and not _SGR_ANY.sub("", out[-1]).strip():
            out.pop()
        while out and not _SGR_ANY.sub("", out[0]).strip():
            out.pop(0)
        if out and items:                                # what came before the first prompt on screen is dropped
            k += 1
            items.append({"id": f"sh{k}", "role": "a", "kind": "out", "text": "\n".join(l.rstrip()[:400] for l in out[-200:]), **({"run": True} if run else {})})
        out = []
    for i in range(n):
        c = cmd_of(lines[i])
        if c is None:
            out.append(raw[i] if i < len(raw) else lines[i])
            continue
        flush()
        if c[1]:                                         # "ps": the prompt it was typed at (where you were), shown over the command
            k += 1
            items.append({"id": f"sh{k}", "role": "u", "kind": "cmd", "text": c[1][:2000], "ps": c[0][:200]})
    flush(run=True)
    return items[-120:]


_SGR_ANY = re.compile(r"\x1b\[[0-9;:?]*[A-Za-z]")

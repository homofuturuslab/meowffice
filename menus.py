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
SEP = re.compile(r"^\s*─{8,}")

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
NOISE = re.compile(r"^(✻|⎿|※|\? for shortcuts|⏵|new task\?|✔ Update|Ran \d+ shell|Read \d+|Referenced file|  ⎿)")
STATUS_MSG = re.compile(r"^⏺\s*(Compacted while idle|Task \"|Background|Update installed)")


def sig(*parts) -> str:
    return hashlib.sha1("\n".join(str(p) for p in parts).encode()).hexdigest()[:12]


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
    return ""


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
    out = {"question": m.get("question", ""), "cursor": m.get("cursor", 0), "tabs": tabs(lines),
           "options": [{"n": o["n"], "label": o["label"][:200]} for o in m["options"]],
           "sig": sig(m.get("question", ""), *[o["label"] for o in m["options"]])}
    return out


def input_box(raw: list[str]) -> str:
    """Text already typed in the Claude Code / agy input box (dim suggestions excluded), or "".
    If something is left there, a pasted message would be appended to it, so the page waits."""
    raw = raw[-40:]
    tail = plain(raw)
    sep = [i for i, l in enumerate(tail) if SEP.match(l)]
    if len(sep) < 2 or sep[-1] - sep[-2] > 8:
        return ""
    out = []
    for k in range(sep[-2] + 1, sep[-1]):
        rest, _dim = split_dim(raw[k])
        t = re.sub(r"^\s*[❯>]\s?", "", rest).strip("  ")
        if t:
            out.append(t)
    return " ".join(out)[:200]


def blocked(lines: list[str]) -> bool:
    """True when the Claude Code input box (a '❯' line right under a rule) is not on screen.
    Screens like /usage or /model take its place and swallow whatever is sent meanwhile."""
    tail = lines[-40:]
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
    starts = [i for i, l in enumerate(body) if l.lstrip().startswith("⏺") and not is_status[i]]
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
    msg = [re.sub(r"^⏺\s*", "", l.strip()) for l in keep if not NOISE.match(l.strip())]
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

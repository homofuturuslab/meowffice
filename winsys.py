"""Windows-only helpers (DRAFT, not yet run on a real Windows PC): processes, memory/CPU, Recycle Bin, hidden child windows.

EN: Standard library only (ctypes; no PowerShell or WMI). Imported only when os.name == "nt"; on macOS and Linux
    nothing here is used. See docs/WINDOWS.md.
KO: 표준 라이브러리만 쓴다(ctypes. PowerShell·WMI 는 쓰지 않는다). os.name == "nt" 일 때만 불러 쓴다.
    맥·리눅스에서는 쓰이지 않는다. docs/WINDOWS.md 참고.
JA: 標準ライブラリのみ（ctypes。PowerShell・WMI は使わない）。os.name == "nt" のときだけ使う。
"""
from __future__ import annotations

import ctypes
import os
import time
from ctypes import wintypes

WIN = os.name == "nt"
NO_WINDOW = 0x08000000          # CREATE_NO_WINDOW: a console child must not flash a window
NEW_GROUP = 0x00000200          # CREATE_NEW_PROCESS_GROUP
DETACHED = 0x00000008           # DETACHED_PROCESS


def popen_kw(detach: bool = False) -> dict:
    """Extra subprocess arguments: no console window; `detach` lets the child outlive this process."""
    if not WIN:
        return {"start_new_session": True} if detach else {}
    return {"creationflags": NO_WINDOW | (NEW_GROUP if detach else 0)}


def text(raw: bytes) -> str:
    """Output of a user's command as text. UTF-8 if it is valid UTF-8; on Windows otherwise the console (OEM) code
    page, which is what cmd.exe built-ins such as echo write (CP949 on Korean Windows)."""
    if not raw:
        return ""
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("oem" if WIN else "utf-8", errors="replace")


def shell(cmdline: str) -> list:
    """argv that runs a user-written command line: /bin/sh -c on Unix, cmd.exe /c on Windows
    (write `powershell -NoProfile -Command "..."` in office.json for PowerShell)."""
    if not WIN:
        return ["/bin/sh", "-c", cmdline]
    return [os.environ.get("COMSPEC") or "cmd.exe", "/d", "/s", "/c", cmdline]


# ───────────────────────────────────────── processes
def alive(pid) -> bool:
    """Is that process running? (os.kill(pid, 0) must NOT be used on Windows: it terminates the process.)"""
    try:
        pid = int(pid)
    except (TypeError, ValueError):
        return False
    k = ctypes.windll.kernel32
    k.OpenProcess.restype = wintypes.HANDLE
    h = k.OpenProcess(0x1000, False, pid)             # PROCESS_QUERY_LIMITED_INFORMATION
    if not h:
        return ctypes.get_last_error() == 5 or k.GetLastError() == 5   # access denied: it exists
    try:
        code = wintypes.DWORD()
        return bool(k.GetExitCodeProcess(wintypes.HANDLE(h), ctypes.byref(code))) and code.value == 259   # STILL_ACTIVE
    finally:
        k.CloseHandle(wintypes.HANDLE(h))


class _PE32(ctypes.Structure):
    _fields_ = [("dwSize", wintypes.DWORD), ("cntUsage", wintypes.DWORD), ("th32ProcessID", wintypes.DWORD),
                ("th32DefaultHeapID", ctypes.c_size_t), ("th32ModuleID", wintypes.DWORD), ("cntThreads", wintypes.DWORD),
                ("th32ParentProcessID", wintypes.DWORD), ("pcPriClassBase", ctypes.c_long), ("dwFlags", wintypes.DWORD),
                ("szExeFile", wintypes.WCHAR * 260)]


def table() -> list:
    """[(pid, parent pid, exe name)] of every process (Toolhelp snapshot: fast, no command lines)."""
    k = ctypes.windll.kernel32
    k.CreateToolhelp32Snapshot.restype = wintypes.HANDLE
    snap = k.CreateToolhelp32Snapshot(0x2, 0)         # TH32CS_SNAPPROCESS
    if not snap or snap == wintypes.HANDLE(-1).value:
        return []
    rows, e = [], _PE32()
    e.dwSize = ctypes.sizeof(_PE32)
    try:
        ok = k.Process32FirstW(wintypes.HANDLE(snap), ctypes.byref(e))
        while ok:
            rows.append((int(e.th32ProcessID), int(e.th32ParentProcessID), e.szExeFile))
            ok = k.Process32NextW(wintypes.HANDLE(snap), ctypes.byref(e))
    finally:
        k.CloseHandle(wintypes.HANDLE(snap))
    return rows


QUERY_LIMITED = 0x1000          # PROCESS_QUERY_LIMITED_INFORMATION: enough for times, memory and command line


def _open(pid: int):
    k = ctypes.windll.kernel32
    k.OpenProcess.restype = wintypes.HANDLE
    return k.OpenProcess(QUERY_LIMITED, False, int(pid))


def _close(h):
    ctypes.windll.kernel32.CloseHandle(wintypes.HANDLE(h))


class _USTR(ctypes.Structure):
    _fields_ = [("Length", ctypes.c_ushort), ("MaximumLength", ctypes.c_ushort), ("Buffer", ctypes.c_void_p)]


def _cmdline(h) -> str:
    """Command line of an open process via NtQueryInformationProcess(ProcessCommandLineInformation = 60, Windows 8.1+).
    No PowerShell: antivirus products flag scripted PowerShell/WMI calls as "fileless" behaviour."""
    nt = ctypes.windll.ntdll
    need = ctypes.c_ulong(0)
    nt.NtQueryInformationProcess(wintypes.HANDLE(h), 60, None, 0, ctypes.byref(need))
    if not need.value or need.value > 1 << 20:
        return ""
    buf = ctypes.create_string_buffer(need.value)
    if nt.NtQueryInformationProcess(wintypes.HANDLE(h), 60, buf, need, ctypes.byref(need)) != 0:
        return ""
    us = _USTR.from_buffer(buf)
    if not us.Buffer or not us.Length:
        return ""
    return ctypes.wstring_at(us.Buffer, us.Length // 2)


_CMDS = {"t": 0.0, "rows": []}
CMDS_HOLD = 5.0     # cache: the server asks often, the answer changes slowly


def cmdlines() -> list:
    """[(pid, parent pid, exe name, command line)]; command line is "" where Windows refuses (elevated or system
    processes). Cached for CMDS_HOLD seconds."""
    now = time.time()
    if now - _CMDS["t"] < CMDS_HOLD:
        return _CMDS["rows"]
    rows = []
    for pid, ppid, exe in table():
        line = ""
        h = _open(pid) if pid else None
        if h:
            try:
                line = _cmdline(h)
            except OSError:
                line = ""
            finally:
                _close(h)
        rows.append((pid, ppid, exe, line))
    _CMDS.update(t=now, rows=rows)
    return rows


def descendants(pid, rows=None) -> list:
    """Rows of `rows` (table() or cmdlines()) that are below `pid` in the process tree, nearest first."""
    try:
        pid = int(pid)
    except (TypeError, ValueError):
        return []
    rows = table() if rows is None else rows
    kids: dict = {}
    for r in rows:
        kids.setdefault(r[1], []).append(r)
    out, todo, seen = [], [pid], {pid}
    while todo:
        for r in kids.get(todo.pop(0), []):
            if r[0] not in seen:
                seen.add(r[0])
                out.append(r)
                todo.append(r[0])
    return out


# ───────────────────────────────────────── memory, CPU
class _MEMSTAT(ctypes.Structure):
    _fields_ = [("dwLength", wintypes.DWORD), ("dwMemoryLoad", wintypes.DWORD), ("ullTotalPhys", ctypes.c_ulonglong),
                ("ullAvailPhys", ctypes.c_ulonglong), ("ullTotalPageFile", ctypes.c_ulonglong),
                ("ullAvailPageFile", ctypes.c_ulonglong), ("ullTotalVirtual", ctypes.c_ulonglong),
                ("ullAvailVirtual", ctypes.c_ulonglong), ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]


def memory() -> tuple:
    """(total bytes, percent in use) or (0, None)."""
    m = _MEMSTAT()
    m.dwLength = ctypes.sizeof(_MEMSTAT)
    if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)) or not m.ullTotalPhys:
        return 0, None
    return int(m.ullTotalPhys), round((m.ullTotalPhys - m.ullAvailPhys) / m.ullTotalPhys * 100, 1)


_last_times = None


def cpu() -> float | None:
    """Whole-machine CPU percent since the previous call (GetSystemTimes; kernel time includes idle time)."""
    global _last_times
    idle, kern, user = wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME()
    if not ctypes.windll.kernel32.GetSystemTimes(ctypes.byref(idle), ctypes.byref(kern), ctypes.byref(user)):
        return None

    def n(ft):
        return (ft.dwHighDateTime << 32) | ft.dwLowDateTime
    now = (n(idle), n(kern) + n(user))
    prev, _last_times = _last_times, now
    if not prev or now[1] == prev[1]:
        return None
    return round(max(0.0, min(100.0, 100 * (1 - (now[0] - prev[0]) / (now[1] - prev[1])))), 1)


class _PMC(ctypes.Structure):
    _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD), ("PeakWorkingSetSize", ctypes.c_size_t),
                ("WorkingSetSize", ctypes.c_size_t), ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPagedPoolUsage", ctypes.c_size_t), ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                ("QuotaNonPagedPoolUsage", ctypes.c_size_t), ("PagefileUsage", ctypes.c_size_t),
                ("PeakPagefileUsage", ctypes.c_size_t)]


def _usage() -> dict:
    """{pid: (name, cpu time in 100 ns units, working set bytes)} for every process Windows lets us open."""
    k = ctypes.windll.kernel32
    out = {}
    for pid, _ppid, exe in table():
        h = _open(pid) if pid else None
        if not h:
            continue
        try:
            c, e, kt, ut = wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME()
            if not k.GetProcessTimes(wintypes.HANDLE(h), ctypes.byref(c), ctypes.byref(e), ctypes.byref(kt), ctypes.byref(ut)):
                continue
            t = sum((f.dwHighDateTime << 32) | f.dwLowDateTime for f in (kt, ut))
            m = _PMC()
            m.cb = ctypes.sizeof(_PMC)
            ws = int(m.WorkingSetSize) if k.K32GetProcessMemoryInfo(wintypes.HANDLE(h), ctypes.byref(m), m.cb) else 0
            out[pid] = (exe, t, ws)
        finally:
            _close(h)
    return out


_PREV = {"t": 0.0, "u": {}}


def processes() -> list:
    """[(pid, %cpu of one core, working set bytes, name)] for the process popup. CPU is measured between this call
    and the previous one (or over a short 0.3 s window when there is no recent previous call). No PowerShell/WMI."""
    now, u = time.time(), _usage()
    if now - _PREV["t"] > 30 or not _PREV["u"]:
        _PREV.update(t=now, u=u)
        time.sleep(0.3)
        now, u = time.time(), _usage()
    dt = max(now - _PREV["t"], 1e-3) * 1e7          # wall time in 100 ns units
    prev = _PREV["u"]
    rows = []
    for pid, (exe, t, ws) in u.items():
        p = prev.get(pid)
        pct = max(0.0, (t - p[1]) / dt * 100) if p and p[0] == exe else 0.0
        name = exe[:-4] if exe.lower().endswith(".exe") else exe
        rows.append((pid, round(pct, 1), ws, name))
    _PREV.update(t=now, u=u)
    return rows


# ───────────────────────────────────────── Recycle Bin
class _SHFILEOP(ctypes.Structure):
    _fields_ = [("hwnd", wintypes.HWND), ("wFunc", wintypes.UINT), ("pFrom", wintypes.LPCWSTR), ("pTo", wintypes.LPCWSTR),
                ("fFlags", ctypes.c_ushort), ("fAnyOperationsAborted", wintypes.BOOL), ("hNameMappings", wintypes.LPVOID),
                ("lpszProgressTitle", wintypes.LPCWSTR)]


def recycle(path) -> bool:
    """Move a file or folder to the Recycle Bin (never deletes for good). False if Windows refused."""
    op = _SHFILEOP()
    op.wFunc = 3                                    # FO_DELETE
    op.pFrom = os.path.abspath(str(path)) + "\0"    # the list ends with two NULs (ctypes adds the second)
    op.fFlags = 0x0040 | 0x0010 | 0x0004 | 0x0400   # ALLOWUNDO | NOCONFIRMATION | SILENT | NOERRORUI
    try:
        return ctypes.windll.shell32.SHFileOperationW(ctypes.byref(op)) == 0 and not op.fAnyOperationsAborted
    except OSError:
        return False

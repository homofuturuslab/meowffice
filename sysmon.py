"""CPU / RAM / GPU for the control-room wall monitors, and the process list behind them.

EN: Stdlib plus stock OS tools only. macOS: ps, vm_stat, sysctl hw.memsize, ioreg (GPU "Device Utilization %").
    Linux: /proc/stat and /proc/meminfo, no GPU. A value that can't be read is None and the page hides that
    gauge. Sampled every 3 s in a thread and kept for 3 minutes, so graphs are full right after a reload.
KO: 표준 라이브러리와 기본 OS 도구만 쓴다. macOS: ps·vm_stat·sysctl·ioreg(GPU 사용률). 리눅스: /proc, GPU 없음.
    못 읽은 값은 None 이고 화면은 그 모니터를 뺀다. 3초마다 재서 3분치를 두므로 새로 열어도 그래프가 차 있다.
JA: 標準ライブラリと OS 標準ツールだけを使う。macOS: ps・vm_stat・sysctl・ioreg（GPU 使用率）。Linux: /proc、GPU なし。
    読めない値は None で、画面はそのモニターを出さない。3 秒ごとに測って 3 分ぶん保つので、開き直してもグラフは埋まっている。
"""
from __future__ import annotations

import os
import re
import sys
import threading
import time
from collections import deque

from tmux_io import cmd

INTERVAL = 3.0
HIST = 60          # samples kept (3 minutes), so graphs are full right after a reload

MAC = sys.platform == "darwin"
LINUX = sys.platform.startswith("linux")
WIN = os.name == "nt"           # draft (docs/WINDOWS.md): CPU and RAM through winsys.py, no GPU
if WIN:
    import winsys


def _mem_total() -> int:
    if WIN:
        return winsys.memory()[0]
    if MAC:
        out = cmd("sysctl", "-n", "hw.memsize").stdout.strip()
        return int(out) if out.isdigit() else 0
    if LINUX:
        try:
            with open("/proc/meminfo") as f:
                for line in f:
                    if line.startswith("MemTotal:"):
                        return int(line.split()[1]) * 1024
        except OSError:
            pass
    return 0


def _mem_used(total: int) -> float | None:
    """Percent of RAM in use. On macOS this approximates Activity Monitor's "Memory Used"
    (active + wired + compressed)."""
    if WIN:
        return winsys.memory()[1]
    if MAC:
        out = cmd("vm_stat").stdout
        m = re.search(r"page size of (\d+) bytes", out)
        page = int(m.group(1)) if m else 4096

        def pages(label):
            mm = re.search(rf"^{re.escape(label)}:\s+(\d+)", out, re.M)
            return int(mm.group(1)) if mm else 0
        used = (pages("Pages active") + pages("Pages wired down") + pages("Pages occupied by compressor")) * page
        return round(used / total * 100, 1) if total and out else None
    if LINUX:
        try:
            info = {}
            with open("/proc/meminfo") as f:
                for line in f:
                    k, v = line.split(":", 1)
                    info[k] = int(v.split()[0]) * 1024
            t, a = info.get("MemTotal", 0), info.get("MemAvailable", 0)
            return round((t - a) / t * 100, 1) if t else None
        except (OSError, ValueError):
            return None
    return None


def _gpu() -> float | None:
    if not MAC:
        return None
    out = cmd("ioreg", "-r", "-d", "1", "-c", "IOAccelerator", timeout=4).stdout
    vals = [int(x) for x in re.findall(r'"Device Utilization %"\s*=\s*(\d+)', out)]
    return float(max(vals)) if vals else None


_ncpu = os.cpu_count() or 1
_last_stat = None


def _cpu() -> float | None:
    global _last_stat
    if WIN:
        return winsys.cpu()
    if LINUX:
        try:
            with open("/proc/stat") as f:
                v = [int(x) for x in f.readline().split()[1:]]
            idle, total = v[3] + (v[4] if len(v) > 4 else 0), sum(v)
            prev, _last_stat = _last_stat, (idle, total)
            if not prev or total == prev[1]:
                return None
            return round(100 * (1 - (idle - prev[0]) / (total - prev[1])), 1)
        except (OSError, ValueError, IndexError):
            return None
    # macOS ps %cpu is a short decaying average per process; their sum over all cores is a fair
    # estimate of total load.
    rows = processes()
    if not rows:
        return None
    return round(min(100.0, sum(r[1] for r in rows) / _ncpu), 1)


def processes() -> list[tuple[int, float, int, str]]:
    """[(pid, %cpu, rss bytes, name)] from `ps -Ao pid,pcpu,rss,comm`."""
    if WIN:
        return winsys.processes()
    out = cmd("ps", "-Ao", "pid=,pcpu=,rss=,comm=", timeout=5).stdout
    rows = []
    for line in out.splitlines():
        p = line.split(None, 3)
        if len(p) < 4:
            continue
        try:
            rows.append((int(p[0]), float(p[1]), int(p[2]) * 1024, os.path.basename(p[3].strip()) or p[3].strip()))
        except ValueError:
            continue
    return rows


class SysMon:
    def __init__(self, fake=None):
        self.fake = fake                   # demo mode: a callable returning (cpu, ram, gpu)
        self.total = 0 if fake else _mem_total()
        self.hist: deque = deque(maxlen=HIST)
        self.now: dict = {}
        self.has_gpu = True if fake else _gpu() is not None
        self._lock = threading.Lock()

    def sample(self):
        if self.fake:
            cpu, ram, gpu = self.fake()
            self.total = 16 * 2 ** 30
        else:
            cpu, ram = _cpu(), _mem_used(self.total)
            gpu = _gpu() if self.has_gpu else None
        with self._lock:
            self.now = {"cpu": cpu, "memory": ram, "gpu": gpu, "memory_total": self.total, "t": time.time()}
            self.hist.append([round(time.time()), cpu or 0, ram or 0, gpu or 0])

    def loop(self):
        while True:
            try:
                self.sample()
            except Exception as e:          # one bad sample must not kill the thread
                print("sysmon:", repr(e), flush=True)
            time.sleep(INTERVAL)

    def snapshot(self) -> dict:
        with self._lock:
            return {**self.now, "gpu_available": self.has_gpu, "interval": INTERVAL, "hist": list(self.hist)}

    def procs(self) -> dict:
        """Top processes by CPU and by memory, grouped by name."""
        if self.fake:
            from demo import demo_procs
            return demo_procs()
        rows = processes()
        if not rows:
            return {"ready": True, "cpu": [], "memory": []}
        groups: dict = {}
        for pid, pc, rss, name in rows:
            g = groups.setdefault(name, {"name": name, "cpu": 0.0, "bytes": 0, "count": 0, "pid": pid})
            g["cpu"] += pc
            g["bytes"] += rss
            g["count"] += 1
        total = self.total or 1
        cpu = sorted(groups.values(), key=lambda g: -g["cpu"])
        mem = sorted(groups.values(), key=lambda g: -g["bytes"])

        def row(g, pct):
            return {"name": g["name"], "pct": round(pct, 1), "bytes": g["bytes"], "count": g["count"],
                    "pid": g["pid"] if g["count"] == 1 else None}
        return {"ready": True,
                "cpu": [row(g, g["cpu"]) for g in cpu if g["cpu"] >= 0.5][:30],
                "memory": [row(g, g["bytes"] / total * 100) for g in mem if g["bytes"] / total >= 0.002][:30]}

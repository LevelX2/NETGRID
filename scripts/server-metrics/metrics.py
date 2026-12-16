#!/usr/bin/python3 -I
"""NETGRID VPS monitoring. Run as the netgrid user, outside the game processes."""
import argparse
import csv
import datetime as dt
import os
from pathlib import Path
import shutil
import sqlite3
import sys
import time
from contextlib import closing

GAME = Path("/var/lib/netgrid/runtime/multiplayer/netgrid.sqlite")
HISTORY = Path("/var/lib/netgrid-metrics/history.sqlite")
STEP = 30
KEEP = 60 * 86400
CAP = 64 * 1024**2
MIB = 1024**2
COLUMNS = """cpu_pct wait_pct steal_pct load1 vcpus ram_total_mib ram_used_mib
swap_used_mib disk_total_mib disk_used_mib disk_free_mib db_kib
rx_kib_s tx_kib_s read_kib_s write_kib_s server_cpu_pct server_mib
web_cpu_pct web_mib nginx_cpu_pct nginx_mib active ai_games pvp_games
lobbies connected_seats participating_accounts""".split()

# Only aggregate public match metadata. Avoid loading JSON snapshots, names and tokens.
MATCH_SQL = """
WITH playing AS MATERIALIZED (
  SELECT match_id,mode FROM matches WHERE status='active'
)
SELECT count(*),
 count(*) FILTER (WHERE mode IN ('human_runner_vs_corp_ai','human_corp_vs_runner_ai','ai_vs_ai')),
 count(*) FILTER (WHERE mode='human_vs_human'),
 (SELECT count(*) FROM matches WHERE status IN
   ('pending','waiting_for_runner','waiting_for_corp','waiting_for_joiner_decks','ready_check','countdown')),
 (SELECT count(*) FROM sessions JOIN playing USING(match_id)
    WHERE connected=1 AND (mode='human_vs_human'
    OR (mode='human_runner_vs_corp_ai' AND side='runner')
    OR (mode='human_corp_vs_runner_ai' AND side='corp'))),
 (SELECT count(DISTINCT account_id) FROM account_match_participants JOIN playing USING(match_id))
FROM playing
"""


def readonly(path):
    db = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=0.25)
    db.execute("PRAGMA query_only=ON")
    db.execute("PRAGMA trusted_schema=OFF")
    return db


def games(path):
    with closing(readonly(path)) as db:
        end = time.monotonic() + 0.3
        db.set_progress_handler(lambda: int(time.monotonic() > end), 1000)
        return db.execute(MATCH_SQL).fetchone()


def history(path):
    db = sqlite3.connect(path, timeout=2)
    db.execute("PRAGMA page_size=4096")
    size = db.execute("PRAGMA page_size").fetchone()[0]
    if db.execute(f"PRAGMA max_page_count={CAP // size}").fetchone()[0] * size > CAP:
        raise RuntimeError("metrics_size_limit")
    db.execute("PRAGMA journal_mode=TRUNCATE")
    db.execute("PRAGMA temp_store=MEMORY")
    fields = ", ".join(name + " NUMERIC" for name in COLUMNS)
    db.execute(f"CREATE TABLE IF NOT EXISTS samples (at INTEGER PRIMARY KEY,{fields})")
    names = [r[1] for r in db.execute("PRAGMA table_info(samples)")]
    if names != ["at", *COLUMNS]:
        raise RuntimeError("metrics_schema_invalid")
    return db


def save(db, stamp, values):
    slot = (stamp // STEP) * STEP
    with db:
        db.execute("DELETE FROM samples WHERE at <= ?", (slot - KEEP,))
        db.execute("INSERT OR REPLACE INTO samples VALUES (" +
                   ",".join("?" for _ in range(len(COLUMNS) + 1)) + ")", (slot, *values))


def read_service(unit):
    group = Path("/sys/fs/cgroup/system.slice") / (unit + ".service")
    cpu = dict(line.split() for line in (group / "cpu.stat").read_text().splitlines())
    return group.stat().st_ino, int(cpu["usage_usec"]), int((group / "memory.current").read_text())


def rates(current, old, duration):
    if old is None or not 1 <= duration <= STEP * 2:
        return [None] * len(current)
    return [round((v - u) / (1024 * duration), 2) if v >= u else None
            for v, u in zip(current, old)]


def collect(prev):
    mono = time.monotonic()
    elapsed = mono - prev.get("mono", mono)
    counters = {"mono": mono}
    errors = set()
    lines = Path("/proc/stat").read_text().splitlines()
    cpu = list(map(int, lines[0].split()[1:9]))
    cores = sum(line.startswith("cpu") and line[3].isdigit() for line in lines)
    counters["cpu"] = cpu
    pct = [None] * 3
    if "cpu" in prev and 1 <= elapsed <= STEP * 2:
        delta = [v - u for v, u in zip(cpu, prev["cpu"])]
        if min(delta) >= 0 and sum(delta):
            busy = sum(delta[i] for i in [0, 1, 2, 5, 6])
            pct = [round(v * 100 / sum(delta), 2) for v in (busy, delta[4], delta[7])]
    mem = {p[0].rstrip(":"): int(p[1]) for p in
           (line.split() for line in Path("/proc/meminfo").read_text().splitlines())}
    total = mem["MemTotal"]
    fs = shutil.disk_usage(GAME.parent)
    db_bytes = 0
    for suffix in ("", "-wal", "-shm"):
        try:
            db_bytes += Path(str(GAME) + suffix).stat().st_size
        except FileNotFoundError:
            if not suffix:
                errors.add("database_size")
    values = [*pct, round(os.getloadavg()[0], 2), cores, total // 1024,
              (total - mem["MemAvailable"]) // 1024,
              (mem["SwapTotal"] - mem["SwapFree"]) // 1024,
              fs.total // MIB, fs.used // MIB, fs.free // MIB,
              None if "database_size" in errors else db_bytes // 1024]
    try:
        interface = Path("/sys/class/net/eth0/statistics")
        counters["net"] = [int((interface / f"{side}_bytes").read_text()) for side in ("rx", "tx")]
        values.extend(rates(counters["net"], prev.get("net"), elapsed))
    except OSError:
        errors.add("eth0")
        values.extend([None, None])
    try:
        dev = GAME.parent.stat().st_dev
        disk = Path(f"/sys/dev/block/{os.major(dev)}:{os.minor(dev)}/stat").read_text().split()
        counters["disk"] = [int(disk[i]) * 512 for i in (2, 6)]
        values.extend(rates(counters["disk"], prev.get("disk"), elapsed))
    except OSError:
        errors.add("disk_io")
        values.extend([None, None])
    for unit in ("netgrid-server", "netgrid-web", "nginx"):
        try:
            inode, used, memory = read_service(unit)
        except OSError:
            errors.add(unit)
            values.extend([None, None])
            continue
        counters[unit] = (inode, used)
        before = prev.get(unit)
        share = None
        if before and before[0] == inode and used >= before[1] and 1 <= elapsed <= STEP * 2:
            share = round((used - before[1]) / (elapsed * 10000 * cores), 2)
        values.extend([share, memory // MIB])
    try:
        values.extend(games(GAME))
    except sqlite3.Error as exc:
        errors.add("matches_" + getattr(exc, "sqlite_errorname", "sql_error"))
        values.extend([None] * 6)
    return values, counters, errors


def run():
    prev = {}
    last = None
    with closing(history(HISTORY)) as db:
        while True:
            stamp = int(time.time())
            values, prev, errors = collect(prev)
            save(db, stamp, values)
            if errors != last:
                print("metrics:" + (",".join(sorted(errors)) if errors else "ok"), flush=True)
                last = errors
            time.sleep(max(0.1, STEP - time.time() % STEP))


def local_time(ts):
    return dt.datetime.fromtimestamp(ts).astimezone().isoformat(timespec="seconds")


def report(hours, export, until=None):
    end = int(time.time()) if until is None else int(until.timestamp())
    start = end - int(hours * 3600)
    with closing(readonly(HISTORY)) as db:
        if export:
            rows = db.execute("SELECT * FROM samples WHERE at > ? AND at <= ? ORDER BY at", (start, end))
            writer = csv.writer(sys.stdout)
            writer.writerow(["time", *COLUMNS])
            for row in rows:
                writer.writerow([local_time(row[0]), *row[1:]])
            return
        stats = db.execute("""
            SELECT count(*), min(at), max(at), count(active), max(active), max(ai_games),
              max(connected_seats), max(participating_accounts), round(avg(cpu_pct),2),
              max(cpu_pct), max(ram_used_mib), min(disk_free_mib), max(db_kib)
            FROM samples WHERE at > ? AND at <= ?
        """, (start, end)).fetchone()
        if not stats[0]:
            print("Keine Messwerte im Zeitraum.")
            return
        print(local_time(stats[1]), "bis", local_time(stats[2]))
        print("Messpunkte", stats[0], "davon mit Spielstatus", stats[3])
        print("Maxima | laufende Partien", stats[4], "| mit KI", stats[5],
              "| verbundene Spielplätze", stats[6], "| beteiligte Konten", stats[7])
        print("CPU Ø / max (%)", stats[8], "/", stats[9], "| RAM max (MiB)", stats[10],
              "| Platte frei min (MiB)", stats[11], "| Spieldatenbank max (KiB)", stats[12])
        print("Verbundene Plätze | Messpunkte | CPU Ø % | CPU max % | Spielserver CPU max % | RAM max MiB")
        for r in db.execute("""
            SELECT connected_seats,count(*),round(avg(cpu_pct),2),max(cpu_pct),
              max(server_cpu_pct),max(ram_used_mib)
            FROM samples WHERE at > ? AND at <= ? GROUP BY connected_seats ORDER BY connected_seats
        """, (start, end)):
            print(" | ".join("–" if x is None else str(x) for x in r))
        peak = db.execute("""
            SELECT at,cpu_pct,connected_seats,active,ai_games FROM samples
            WHERE at > ? AND at <= ? AND cpu_pct IS NOT NULL ORDER BY cpu_pct DESC,at DESC LIMIT 1
        """, (start, end)).fetchone()
        if peak:
            print("CPU-Spitze", local_time(peak[0]), peak[1], "% | Plätze, Partien, davon mit KI", *peak[2:])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="NETGRID-Serverauslastung")
    parser.add_argument("--collect", action="store_true")
    parser.add_argument("--hours", type=float, default=24)
    parser.add_argument("--until", type=dt.datetime.fromisoformat, help="ISO 8601, standardmäßig Serverzeit")
    parser.add_argument("--csv", action="store_true")
    args = parser.parse_args()
    if args.collect:
        run()
    elif 0 < args.hours <= KEEP / 3600:
        report(args.hours, args.csv, args.until)
    else:
        parser.error("--hours muss zwischen 0 (exklusiv) und 1440 liegen")

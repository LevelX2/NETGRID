"""Produce public aggregates from the V2 CLI's verified private report."""
import collections
import json
import random
import statistics
import sys


def interval(values, seed=1217):
    if len(values) < 2:
        return None
    r = random.Random(seed)
    means = sorted(statistics.mean(r.choices(values, k=len(values))) for _ in range(4000))
    return [means[100], means[3899]]


def complete(row, key):
    return (row.get(key) or {}).get("status") == "complete"


def winner(row, key):
    return row[key]["winner"] == "corp"


def selected(rows, model):
    return [r for r in rows if (r.get("A" + model) or {}).get("valid")]


def compare(rows, model):
    diffs = [int(winner(r, model)) - int(winner(r, "A")) for r in rows]
    by_deck = collections.defaultdict(list)
    roles = collections.Counter()
    for r, d in zip(rows, diffs):
        by_deck[r["group"]].append(d)
        decision = r["A" + model]["decision"]
        if decision:
            roles[str(decision["a"]["role"]) + " → " + str(decision["b"]["role"])] += 1
    return {
        "paired": len(rows),
        "corpWins": [sum(winner(r, k) for r in rows) for k in ("A", model)],
        "winnerGains": diffs.count(1),
        "winnerLosses": diffs.count(-1),
        "sameWinner": diffs.count(0),
        "points": [
            {
                side: sum(r[k]["points"][side] for r in rows)
                for side in ("corp", "runner")
            }
            for k in ("A", model)
        ],
        "scoringWindows": [sum(r[k]["scoringWindows"] for r in rows) for k in ("A", model)],
        "missingFollowUp": [sum(r[k]["missingFollowUp"] for r in rows) for k in ("A", model)],
        "byDeck": {
            name: {"paired": len(d), "winnerGains": d.count(1), "winnerLosses": d.count(-1), "delta": sum(d)}
            for name, d in sorted(by_deck.items())
        },
        "firstChangedRole": dict(sorted(roles.items())),
        "sameCommandDifferentIntent": sum(r["A" + model]["sameCommandDifferentIntent"] for r in rows),
        "pairedStartCI95": interval(diffs),
        "deckClusterCI95": interval([statistics.mean(v) for v in by_deck.values()]),
    }


def phase(rows):
    triplets = [r for r in selected(rows, "B") if (r.get("AC") or {}).get("valid")]
    gp = {}
    for k in "ABC":
        stats = [r[k] for r in rows if complete(r, k)]
        st = collections.Counter((r[k] or {}).get("status", "pending") for r in rows)
        gp[k] = {
            "status": dict(st),
            "corpWins": sum(s["winner"] == "corp" for s in stats),
            "elapsedMs": sum(s["elapsedMs"] for s in stats),
            "cpuMicroseconds": sum(s["userCPU"] + s["systemCPU"] for s in stats),
            "maxRssKiB": max((s["maxRSS"] for s in stats), default=0),
        }
    return {
        "starts": len(rows),
        "games": gp,
        "pairExclusions": {
            m: dict(collections.Counter(
                r["A" + m]["reason"] for r in rows
                if r.get("A" + m) and not r["A" + m]["valid"]
            ))
            for m in "BC"
        },
        "paired": {m: compare(selected(rows, m), m) for m in "BC"},
        "triplets": {m: compare(triplets, m) for m in "BC"},
    }


def main():
    report = json.load(sys.stdin)
    rows = report["rows"]
    assert len(rows) == 40 and len({r["start"] for r in rows}) == 40
    print(json.dumps({
        "binding": report["binding"],
        "phases": {
            "all": phase(rows),
            **{
                p: phase([r for r in rows if r["phase"] == p])
                for p in ("known", "heldout")
            },
        },
    }, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()

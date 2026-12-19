"""Produce compact public tables only; never export private diagnostics."""
import argparse
import csv
import hashlib
import json
import math
import statistics as st
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).parent
PLAN = json.loads((HERE / "spielplan.json").read_text())
SET = {"UA", "RE", "NT", "ZZ", "GF", "SW"}
GROUPS = "B C D X Y HB HC".split()

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def metric(rows):
    n = len(rows)
    econ = [r["netCredits"] / r["economicClicks"] for r in rows if r["economicClicks"]]
    econ2 = [(r["netCredits"] + r.get("agendaSensitivityCredits", 0)) /
             (r["economicClicks"] + r.get("agendaSensitivityClicks", 0))
             for r in rows if r["economicClicks"] is not None and
             r["economicClicks"] + r.get("agendaSensitivityClicks", 0)]
    flow = [100 * (1 - r["turnsWithoutProgress"] / r["completeTurns"])
            for r in rows if r["completeTurns"]]
    plays = [r["plays"] / r["turns"] for r in rows if r["turns"]]
    tempo = sorted(r["tempo"] if r["tempo"] is not None else math.inf for r in rows)
    def mean(xs):
        return st.mean(xs) if xs else None
    def milestone(f):
        t = f(tempo) if tempo else math.inf
        return t if math.isfinite(t) else None
    rapid = [r for r in rows if r.get("earlyComplete") == 5 and r.get("lateComplete") == 5]
    return dict(n=n, economy=mean(econ), nEconomy=len(econ), economySensitivity=mean(econ2),
                throughput=mean(plays), tempo=milestone(st.median),
                by2=sum(t <= 2 for t in tempo), by5=sum(t <= 5 for t in tempo),
                p75=milestone(lambda a: a[math.ceil(0.75 * len(a)) - 1]),
                never=tempo.count(math.inf), winWithoutTempo=sum(r["win"] and r["tempo"] is None for r in rows),
                flow=mean(flow), nFlow=len(flow), dispersion=st.pstdev(flow) if flow else None,
                wins=sum(r["win"] for r in rows), early=mean([r["earlyProgress"] * 20 for r in rapid]),
                late=mean([r["lateProgress"] * 20 for r in rapid]), nLength=len(rapid))

def reference():
    with (HERE / "referenz-a.csv").open() as f:
        rows = [{k: (v if k in {"seed", "deck", "opponent"} else int(v) if v else None)
                 for k, v in r.items()} for r in csv.DictReader(f)]
    assert len(rows) == 140 and len({r["seed"] for r in rows}) == 100
    expect = {"UA": (40, 1.05, .60, 2, 66.7, 15.7, 26),
              "RE": (40, 1.31, .79, 2, 72.4, 18.6, 33),
              "NT": (30, 1.39, .92, 5.5, 69.7, 17.0, 10),
              "ZZ": (30, 1.61, 1.02, 9, 64.7, 17.1, 8)}
    for d, e in expect.items():
        m = metric([r for r in rows if r["deck"] == d])
        assert (m["n"], round(m["economy"], 2), round(m["throughput"], 2), m["tempo"],
                round(m["flow"], 1), round(m["dispersion"], 1), m["wins"]) == e, (d, m)
    return rows

def write_csv(path, rows):
    fields = list(dict.fromkeys(k for r in rows for k in r))
    with path.open("w", newline="") as out:
        w = csv.DictWriter(out, fields)
        w.writeheader()
        w.writerows(rows)

def render(private, out, script):
    ref = reference()
    out.mkdir(parents=True, exist_ok=True)
    identity = json.loads((private / "identity.json").read_text())
    for name, value in identity["inputs"].items():
        assert digest(HERE / name) == value, name
    for name, value in identity["fileIdentity"].items():
        assert digest(HERE / name) == value, name
    rows, values = [], []
    defs = [(cell, seed) for cell in PLAN["cells"] for seed in cell["seeds"]]
    assert len(defs) == 420
    assert len({(c["group"], c["pair"], s) for c, s in defs}) == 420
    summary = defaultdict(Counter)
    paired = defaultdict(list)
    for r in ref:
        paired[("A", r["deck"], r["opponent"])].append(r)
    for cell, seed in sorted(defs, key=lambda x: (GROUPS.index(x[0]["group"]), x[0]["pair"], x[1])):
        g, pair = cell["group"], cell["pair"]
        p = private / f"{g}_{pair}_{seed}.json"
        r = json.loads(p.read_text()) if p.is_file() else {"status": "pending"}
        if p.is_file():
            assert r["identity"] == identity["identity"] and r["key"] == f"{g}/{pair}/{seed}", p.name
        if r["status"] == "valid":
            assert r["replayOk"] and r["winner"] in {"runner", "corp", "draw"}
            assert not r["fallback"] and not r["timeout"] and not r["replayErrors"] and not r["engineErrors"]
        summary[g][r["status"]] += 1
        rows.append(dict(group=g, pair=pair, seed=seed, runner=cell["runner"], corp=cell["corp"],
                         runnerList=cell["runnerList"], corpList=cell["corpList"],
                         **{k:r.get(k) for k in ("status","winner","endReason","actions","finalHash","replayOk","engineErrors","replayErrors","fallback","timeout","lastStep","sec","rssMiB")},
                         runnerPoints=(r.get("points") or {}).get("runner"), corpPoints=(r.get("points") or {}).get("corp")))
        if r["status"] != "valid":
            continue
        for side, other in [("runner","corp"),("corp","runner")]:
            deck, rival = cell[side], cell[other]
            if deck not in SET:
                continue
            d = r["data"][side]
            assert d["completeTurns"] <= d["turns"] and d["turnsWithoutProgress"] <= d["completeTurns"]
            assert d["bankPositive"] == sum(d[k] for k in ("bankAttributedPositive","bankExcludedPositive","bankUnassignedPositive"))
            row = dict(group=g,pair=pair,seed=seed,deck=deck,opponent=rival,win=int(r["winner"]==side),
                       **{k:v for k,v in d.items() if not isinstance(v,dict)},
                       cards=json.dumps(d["cards"],sort_keys=True,separators=(",",":")))
            # Bound V1 observer misses the native pump_breaker action; zero is unverified.
            row["prometheusPumpCredits"] = None
            if d["bankUnassignedPositive"]:
                row["netCreditsObserved"] = row["netCredits"]
                row["netCredits"] = None
                row["economicClicksObserved"] = row["economicClicks"]
                row["economicClicks"] = None
                row["economyMissing"] = "unattributed_positive_credit_transition"
            values.append(row)
            paired[(g,deck,rival)].append(row)
    write_csv(out / "partien.csv", rows)
    dst = out / "deckwerte.csv"
    if values:
        write_csv(dst,values)
    else:
        dst.write_text("group,pair,seed,deck,opponent,win,turns,completeTurns,plays,turnsWithoutProgress,supplyOnly,longestGap,netCredits,economicClicks,secondInstall,firstAccessOrAdvance,firstAgenda,tempo\n")
    aggregate = []
    for g,d in sorted({(g,d) for g,d,_ in paired}):
        rr=[r for (grp,deck,_),rs in paired.items() if grp==g and deck==d for r in rs]
        aggregate.append(dict(group=g,deck=d,opponent="gesamt",**metric(rr)))
    for (g,d,o),rr in sorted(paired.items()):
        aggregate.append(dict(group=g,deck=d,opponent=o,**metric(rr)))
    for d in sorted(SET):
        rr=[r for (g,deck,_),rs in paired.items() if g in {"C","D"} and deck==d for r in rs]
        if rr: aggregate.append(dict(group="C+D",deck=d,opponent="gesamt",**metric(rr)))
    write_csv(out / "profile.csv", aggregate)
    compare=[]
    for a,b in [("A","B"),("B","C"),("B","X"),("Y","C"),("B","Y"),("X","C"),("HB","HC")]:
        for d in sorted(SET):
            for opponent in sorted({o for _,deck,o in paired if deck==d}|{"gesamt"}):
                match=lambda g: {(r["seed"],r["opponent"]):r for (q,k,o),rs in paired.items()
                                 if k==d and q==g and (o==opponent or opponent=="gesamt") for r in rs}
                left,right=match(a),match(b)
                keys=sorted(left.keys()&right.keys())
                if not keys: continue
                gained=sum(right[k]["win"]>left[k]["win"] for k in keys)
                lost=sum(left[k]["win"]>right[k]["win"] for k in keys)
                x,y=metric([left[k] for k in keys]),metric([right[k] for k in keys])
                deltas={f: y[f]-x[f] if x[f] is not None and y[f] is not None else None
                        for f in ("economy","throughput","tempo","flow","dispersion")}
                trials=gained+lost
                p=min(1.,2*sum(math.comb(trials,k) for k in range(min(lost,gained)+1))/2**trials)
                compare.append(dict(a=a,b=b,deck=d,opponent=opponent,paired=len(keys),onlyA=len(left)-len(keys),
                                    onlyB=len(right)-len(keys),gained=gained,lost=lost,unchanged=len(keys)-trials,
                                    exactExploratoryP=p,**deltas))
    write_csv(out / "paarvergleich.csv",compare or [{"a":"","b":"","paired":""}])
    check=private / "observer-check.json"
    ctrl=private / "control_5_fluss-1812-5-9.json"
    historic=json.loads(ctrl.read_text()) if ctrl.is_file() else None
    if historic:
        assert historic["identity"]==identity["identity"]
        historic={k:historic[k] for k in ("key","status","winner","actions","replayOk","endReason","sec") if k in historic}
    counts={g:dict(summary[g]) for g in GROUPS}
    manifest={**identity,"scriptCommit":script,"historicalControl":historic,"groups":counts,
              "observer":json.loads(check.read_text()) if check.is_file() else None,
              "decks":[{k:d[k] for k in ("key","currentHash","oldHash") if k in d} for d in PLAN["decks"]],
              "outputSha256":{n:digest(out/n) for n in ("partien.csv","deckwerte.csv","profile.csv","paarvergleich.csv")}}
    (out/"pruefung.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
    print(json.dumps(counts))

if __name__ == "__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("private", type=Path, nargs="?")
    cli.add_argument("out", type=Path, nargs="?")
    cli.add_argument("--script",default=None)
    ns=cli.parse_args()
    if ns.private:
        if not ns.out or not ns.script: cli.error("private OUT --script GIT_SHA")
        render(ns.private, ns.out, ns.script)
    else:
        reference()
        print("Referenz A: fünf Kennzahlen für alle vier Decks reproduziert.")

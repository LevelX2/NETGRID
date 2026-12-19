"""Historisch gewichtete Profile und vollständige 2×2-Interaktionen."""
from __future__ import annotations
import argparse
import csv
import json
import math
import statistics
from collections import Counter, defaultdict
from fractions import Fraction
from pathlib import Path
from report import reference, digest

METRICS = ("economy", "throughput", "tempo", "flow", "win")

def export(path, rows, header):
    with path.open("w", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=header)
        writer.writeheader()
        writer.writerows(rows)

def numeric(raw, field):
    val=raw.get(field)
    return float(val) if val not in ("",None) else None

def measure(raw):
    clicks=numeric(raw,"economicClicks")
    played=numeric(raw,"plays")
    turns=numeric(raw,"turns")
    credits=numeric(raw,"netCredits")
    whole=numeric(raw,"completeTurns")
    gaps=numeric(raw,"turnsWithoutProgress")
    return dict(economy=credits/clicks if clicks and credits is not None else None,
      throughput=played/turns if turns and played is not None else None,
      tempo=numeric(raw,"tempo"), flow=100*(1-gaps/whole) if whole and gaps is not None else None,
      win=numeric(raw,"win"))

def weighted(rows):
    by=defaultdict(list)
    for x,w in rows:
        by[x["opponent"]].append((measure(x),w))
    result={}
    for metric in METRICS:
        if metric=="tempo":
            # Tempo ist per Definition ein gewichteter Median, nicht ein Mittel von Zellmedianen.
            # Die kleinste gemeinsame Skalierung auf ganzzahlige Gewichte ist bei 10er-Zellen klein.
            rational=[(math.inf if v[metric] is None else v[metric],Fraction(w)) for a in by.values() for v,w in a]
            scale=math.lcm(*(w.denominator for _,w in rational))
            sample=[]
            for t,w in rational: sample.extend([t]*int(w*scale))
            med=statistics.median(sample) if sample else math.inf
            result[metric]=med if math.isfinite(med) else None
            result["nTempoReached"]=sum(v[metric] is not None for a in by.values() for v,_ in a)
            continue
        adjusted=[]
        for a in by.values():
            present=[v[metric] for v,_ in a if v[metric] is not None]
            weight=sum(w for _,w in a)
            if present: adjusted.extend((x,weight/len(present)) for x in present)
        sw=sum(w for _,w in adjusted)
        avg=sum(x*w for x,w in adjusted)/sw if sw else None
        result[metric]=avg
        result["n"+metric.title()]=len(adjusted)
        result["coverage"+metric.title()]=sw
        if metric=="flow":
            result["dispersion"]=math.sqrt(sum((x-avg)**2*w for x,w in adjusted)/sw) if sw else None
    return result

def render(root):
    with (root/"deckwerte.csv").open() as f:
        rows=list(csv.DictReader(f))
    weights=Counter((r["deck"],r["opponent"]) for r in reference())
    all_rows=defaultdict(list)
    index={}
    for r in rows:
        all_rows[(r["group"],r["deck"],r["opponent"])].append(r)
        k=(r["group"],r["deck"],r["opponent"],r["seed"])
        assert k not in index,k
        index[k]=r
    profiles=[]
    for group in ("B","C"):
        for deck in sorted({d for d,_ in weights}):
            assigned=[]
            expected=0
            included=[]
            absent=[]
            for (d,o),target in sorted(weights.items()):
                if d!=deck: continue
                expected+=target
                cell=all_rows[group,d,o]
                if not cell: absent.append(o);continue
                included.append(f"{o}:{len(cell)}/{target}")
                assigned.extend((r,Fraction(target,len(cell))) for r in cell)
            metrics=weighted(assigned)
            profiles.append(dict(group=group,deck=deck,n=len(assigned),historicalWeight=expected,
                                 included=";".join(included),missingCells=";".join(absent),**metrics))
    export(root/"vierer-gewichtet.csv",profiles,list(profiles[0]))
    contrasts=[]
    for deck,opponent in sorted(weights):
        paired=sorted(k[3] for k in index if k[:3]==("B",deck,opponent)
            and all((g,deck,opponent,k[3]) in index for g in ("C","X","Y")))
        if not paired: continue
        out=dict(deck=deck,opponent=opponent,nComplete=len(paired))
        vals={}
        for seed in paired:
            b,c,x,y=(measure(index[g,deck,opponent,seed]) for g in ("B","C","X","Y"))
            for metric in METRICS:
                v=[a[metric] for a in (b,c,x,y)]
                if any(z is None for z in v): continue
                b1,c1,x1,y1=v
                vals.setdefault(metric,[]).append((x1-b1,c1-y1,y1-b1,c1-x1,c1-x1-y1+b1))
        for metric in METRICS:
            data=vals.get(metric,[])
            out["n"+metric.title()]=len(data)
            for i,desc in enumerate(("runnerAgainstOldCorp","runnerAgainstNewCorp","corpAgainstOldRunner","corpAgainstNewRunner","interaction")):
                out[metric+"_"+desc]=statistics.mean(x[i] for x in data) if data else None
        contrasts.append(out)
    export(root/"wechselwirkung.csv",contrasts,list(contrasts[0]) if contrasts else ["deck","opponent","nComplete"])
    m=root/"pruefung.json"
    manifest=json.loads(m.read_text())
    for name in ("vierer-gewichtet.csv","wechselwirkung.csv"): manifest["outputSha256"][name]=digest(root/name)
    m.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("folder",type=Path)
    render(cli.parse_args().folder)

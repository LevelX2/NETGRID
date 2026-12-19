#!/usr/bin/env python3
"""Aggregate finished, native-verified DOT-001 checkpoint data, without replay or training."""
import argparse
from collections import Counter, defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import math
import re

OFFER_FIELDS = (
    "generatedStrategicCandidates", "generatedPlanRows", "collapsedSameCommand",
    "collapsedEquivalentFacts", "distinctOfferedFirstCommands",
    "boundCommandsWithDifferentTargets", "additionalDefenseOffers",
)
VARIANTS = {"B", "T1", "T2"}
KEY = re.compile(r"[a-zA-Z0-9_:-]{1,100}\Z")

def key(s):
    return s if isinstance(s, str) and KEY.fullmatch(s) else "unknown"

def signature(row):
    return row["identity"]["origin"], row["identity"]["variant"], row["attempt"]

def split_group(start, lane):
    return (
        ("all",), ("lane",lane), ("group",str(start["alternatives"]),lane),
        ("block",str(start["block"]),lane), ("corp-family",key(start["corpFamily"]),lane),
        ("runner-family",key(start["runnerFamily"]),lane),
        ("preference",key(start.get("preference") or "seeded"),lane),
    )

def stage(root):
    listing = [p for p in root.rglob("*") if p.is_file()]
    assert not any(p.is_symlink() for p in root.rglob("*"))
    hashes = {
        str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in listing if p.name != "SHA256SUMS"
    }
    assert "".join(f"{h}  {p}\n" for p,h in sorted(hashes.items())) == (
        root/"SHA256SUMS").read_text()
    idx=json.loads((root/"index.json").read_bytes())
    plan=json.loads((root/"pilot-plan.json").read_bytes())
    assert plan["id"]==idx["id"]=="g2-3c8970b2f5-fortwahl-v1"
    assert idx["openReservations"]==0 and idx["nativeRestoreAtExport"]["completedOrigins"]==idx["completedOrigins"]
    origins={x["id"]:x for x in plan["pilot"]}
    rows=[json.loads(p.read_bytes())["data"] for p in sorted((root/"checkpoints/payloads").glob("*.json"))]
    assert len(rows)==idx["journalNumber"]==idx["nativeRestoreAtExport"]["attempts"]
    assert math.isclose(sum(row["workerSeconds"] for row in rows),idx["workerSeconds"],rel_tol=0,abs_tol=1e-8)
    return idx,origins,rows


def aggregate_replays(path, origins, keys):
    summed=defaultdict(Counter)
    details={}
    for line in path.read_text().splitlines():
        if not line: continue
        r=json.loads(line)
        o,l=r["origin"],r["variant"]
        assert (o,l) in keys and (o,l) not in details
        details[o,l]=r["diagnosis"]
        for group in split_group(origins[o],l):
            sums=summed[group]; sums["games"]+=1
            for k,v in details[o,l].items():
                if isinstance(v,int) and not isinstance(v,bool):
                    sums[k]+=v;sums["observed:"+k]+=1
                else:
                    sums["unobserved:"+k]+=1
            sums["end:"+key(r.get("end"))]+=1
    assert keys==set(details), "per-part replay report missing a verified game"
    return [{"slice":list(g),**summed[g]} for g in sorted(summed)]

def summarise(root, outcomes, replay_details=None):
    idx,origins,rows=stage(root)
    assert outcomes["id"]==idx["id"] and outcomes["origins"]==idx["completedOrigins"]
    completed={}; receipts=defaultdict(Counter); offers=defaultdict(Counter)
    ice=defaultdict(Counter); attempts=defaultdict(Counter); finishes=defaultdict(Counter)
    causes=Counter()
    for row in rows:
        origin,lane,attempt=signature(row); assert lane in VARIANTS
        start=origins[origin]
        for group in split_group(start,lane):
            attempts[group]["workerSeconds"]+=row["workerSeconds"]
            attempts[group]["attempts"]+=1
            attempts[group][key(row["status"])]+=1
        if not (row["status"]=="completed" and row["data"]["ok"]):
            e=row["data"].get("error") or {}
            causes[(lane,key(row["status"]),key(e.get("name")),key(e.get("message")))]+=1
            continue
        file=root/"played"/f"{origin}-{lane.lower()}-{attempt}.json.gz"
        raw=file.read_bytes()
        assert hashlib.sha256(raw).hexdigest()==row["data"]["artifact"]["sha256"]
        g=json.loads(gzip.decompress(raw))
        assert g["start"]==start and g["result"]==row["data"]["result"] and g["result"]["replayOk"] is True
        assert (origin,lane) not in completed
        completed[origin,lane]=g["result"]
        dimensions=split_group(start,lane)
        for group in dimensions:
            finishes[group]["replayed"]+=1
            finishes[group]["winner:"+key(g["result"]["winner"])]+=1
            finishes[group]["end:"+key(g["result"]["reason"])]+=1
        for ri,r in g["receipts"].items():
            if r is None:
                for group in dimensions: receipts[group]["missingReceipt"]+=1
                continue
            i=int(ri); a=g["actions"][i]; assert r["index"]==a["index"]==i
            kind=key(g["kinds"].get(ri))
            opts,bs=r["options"],r["bindings"]
            assert len(opts)==len(bs)
            for group in dimensions:
                counts=receipts[group]; counts["measuredWindows"]+=1
                counts["kind:"+kind]+=1
                counts["offeredOptions"]+=len(opts)
            sel=r["selected"]
            if not isinstance(sel,int) or not 0<=sel<len(opts):
                for group in dimensions: receipts[group]["noResolvedSelection"]+=1
                continue
            chosen=opts[sel]; exact=bs[sel]["action"]==a["actionId"]
            for origin_stats in r.get("origins",[]):
                counts=receipts[("registry-role",key(origin_stats.get("role")),lane)]
                counts["seenWindows"]+=1
                for field in ("instances","ready","routes","materialized","distinct","submitted","beneficiary"):
                    if isinstance(origin_stats.get(field),int):
                        counts[field]+=origin_stats[field];counts["observed:"+field]+=1
            for opt in opts:
                for group in (*dimensions,("role",key(opt["role"]),lane),("provider",key(opt["provider"]),lane)):
                    counts=receipts[group]
                    counts["option-role:"+key(opt["role"])]+=1
                    counts["option-site:"+key(opt["site"])]+=1
            for group in (*dimensions,("role",key(chosen["role"]),lane),("provider",key(chosen["provider"]),lane)):
                counts=receipts[group]
                counts["selected"]+=1
                counts["selected-with-exact-applied-action"]+=int(exact)
                counts["selected-without-exact-applied-action"]+=int(not exact)
        for m in g["measurements"]:
            q=m["offers"]
            for group in dimensions:
                counts=offers[group]; counts["measurements"]+=1
                for f in OFFER_FIELDS:
                    if isinstance(q.get(f),int) and not isinstance(q[f],bool):
                        counts[f]+=q[f];counts["observed:"+f]+=1
            info=m.get("additionalIce")
            if info is None:continue
            i=m["index"]; r=g["receipts"][str(i)]; sel=r["selected"]
            opt=r["options"][sel]; b=r["bindings"][sel];a=g["applied"][i]
            assert a["index"]==i
            prot=opt.get("protection"); protects=prot.get("protectsScore") if isinstance(prot,dict) else None
            category=("requested-score-protection" if protects is True else "defense-provider-no-explicit-score-protection"
                      if opt.get("provider")=="defense" else "other-or-unbound")
            for group in (*dimensions,("ice-site",key(opt["site"]),lane),("ice-class",category,lane),
                         ("ice-role",key(opt["role"]),lane)):
                counts=ice[group]; counts["selected-extra-ice-with-observation"]+=1
                counts["installed-exact-binding"]+=int(bool(a["installedIce"]) and b["action"]==a["actionId"])
                counts["later-rez-observed"]+=int(info.get("firstRezIndex") is not None)
                counts["exact-encounters"]+=info.get("exactEncounterCount") or 0
                counts["exact-ended-encounters"]+=info.get("exactEncounterEndedCount") or 0
                run=info.get("runSucceededAfterEncounter")
                counts["encounter-run-result:"+("unknown" if run is None else str(run).lower())]+=1
    assert len(completed)==idx["nativeRestoreAtExport"]["replayed"]
    contrasts=defaultdict(Counter)
    informative=defaultdict(set)
    wins=defaultdict(set)
    losses=defaultdict(set)
    for c in outcomes["counterexamples"]:
        oid,lane=c["origin"],c["variant"]; g0=completed[oid,"B"];g1=completed[oid,lane]
        assert c["baselineHash"]==g0["finalStateHash"] and c["counterHash"]==g1["finalStateHash"]
        assert c["baselineWinner"]==g0["winner"] and c["counterWinner"]==g1["winner"]
        lab=int(g1["winner"]=="corp")-int(g0["winner"]=="corp")
        assert c["label"]==lab and lane in {"T1","T2"} and lane not in informative[oid]
        informative[oid].add(lane); 
        if lab>0:wins[oid].add(lane)
        if lab<0:losses[oid].add(lane)
        for group in (*split_group(origins[oid],lane),("selected-role",key(c["role"]),lane)):
            contrasts[group]["valid"]+=1; contrasts[group][str(lab)]+=1
    paths=[k for k in attempts if k[0]=="lane"]
    out={
      "assessedStarts":idx["completedOrigins"], "verifiedGames":len(completed),"bookedWorkerSeconds":idx["workerSeconds"],
      "validOrigins":sum(bool(v) for v in informative.values()),
      "informativeOrigins":sum(bool(wins[q] or losses[q]) for q in informative),
      "corpGainOrigins":sum(bool(v) for v in wins.values()),
      "corpLossOrigins":sum(bool(v) for v in losses.values()),
      "unchangedValidOrigins":sum(bool(informative[q]) and not(wins[q] or losses[q]) for q in informative),
      "pairedBothGainAndLoss":sum(bool(wins[q] and losses[q]) for q in informative),
      "t2BookedSeconds":attempts[("lane","T2")]["workerSeconds"],
      "t2OnlyWinnerSignal":sum("T2" in (wins[q]|losses[q]) and "T1" not in (wins[q]|losses[q]) for q in informative),
      "t2OnlyValidComparison":sum(v=={"T2"} for v in informative.values()),
      "technical": [{"lane":a,"status":b,"class":c,"reason":d,"count":v} for (a,b,c,d),v in sorted(causes.items())],
      "unknown": {
        "rejectedIceAtRequestedFort":None,"protectionCausality":None,
        "preciseHiddenRuleOrCauseOfRejectedOffer":None,
        "note":"Only receipts and verified applied actions; omissions or unrecorded risks are not zero."
      }
    }
    for k,obj in (("bookingBySlice",attempts),("finishesBySlice",finishes),("offersBySlice",offers),
                  ("receiptsBySlice",receipts),("extraIceBySlice",ice),("validCounterBySlice",contrasts)):
        out[k]=[{ "slice":list(g),**obj[g]} for g in sorted(obj)]
    assert sum(attempts[g]["attempts"] for g in paths)==len(rows)
    assert out["validOrigins"]==outcomes["groups"]["gesamt"]["valid"]
    assert out["informativeOrigins"]==outcomes["groups"]["gesamt"]["informative"]
    if replay_details is not None:
        out["nativeReplayBySlice"]=aggregate_replays(replay_details,origins,set(completed))
    return out

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("data",type=Path)
    cli.add_argument("outcomes",type=Path)
    cli.add_argument("--replays",type=Path)
    a=cli.parse_args()
    print(json.dumps(summarise(a.data,json.loads(a.outcomes.read_bytes()),a.replays),ensure_ascii=False,indent=2,sort_keys=True))

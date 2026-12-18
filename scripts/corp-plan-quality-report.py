"""Read verified offline seals. Output aggregate counts and private case selection separately."""
from collections import Counter
from importlib.machinery import SourceFileLoader
from pathlib import Path
import itertools
import random
import statistics
import json
import sys

run = SourceFileLoader("run", str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
def interval(values):
    if len(values)<2:return None
    rng=random.Random(817)
    samples=sorted(statistics.fmean(rng.choices(values,k=len(values))) for _ in range(2500))
    return [samples[62],samples[2437]]

def report(rows):
    control = { (r["job"]["id"],r["job"]["path"]):r for r in rows if not r["job"]["extended"]}
    totals = {}
    for lane in "AB":
        group = [r for r in rows if r["job"]["path"] == lane]
        observed = [r for r in group if r["job"]["extended"]]
        valid = [r["out"] for r in observed if r.get("out", {}).get("valid")]
        windows = [w for g in valid for w in g["windows"]]
        free = [w for w in windows if w["free"] is True]
        offered = [o for w in free for o in w["options"]]
        has_choice = any(w["free"] is not None for w in windows)
        con = [(r,control[(r["job"]["id"],lane)]) for r in observed if (r["job"]["id"],lane) in control]
        matrix = Counter()
        for w in free:
            roles = sorted(set(o["role"] for o in w["options"]))
            matrix.update(" / ".join(p) for p in itertools.combinations(roles,2))
        layers = [w["layer"] for w in windows if w.get("layer") is not None]
        totals[lane] = {
            "capturedNativeLayerWindows":len(layers),
            "nativeLayerPlanOfferCounts":dict(Counter(
                o["module"] for l in layers for o in l["offers"])) if layers else None,
            "nativeLayerSearchHeadCounts":dict(Counter(
                h["root"] or h["module"] for l in layers for h in l["front"])) if layers else None,
            "nativeLayerExecutorCounts":dict(Counter(
                h["module"] for l in layers for h in l["front"])) if layers else None,
            "nativeLayerSearchedHeadCounts":dict(Counter(
                h["root"] or h["module"] for l in layers for h in l["front"] if h["searched"])) if layers else None,
            "nativeLayerExclusions":dict(Counter(
                e for l in layers for e in l["exclusions"]+l.get("searchExclusions",[]))) if layers else None,
            "nativeLayerContentionWindows":sum(bool(l["sharedResources"]) for l in layers) if layers else None,
            "attempts":len(observed),"valid":len(valid),
            "failures":dict(Counter(r.get("out",{}).get("termination",r["status"]) for r in observed if not r.get("out",{}).get("valid"))),
            "corpWins":sum(g["winner"]=="corp" for g in valid),
            "windowKinds":dict(Counter(w["kind"] for w in windows)), "freeWindows":len(free) if has_choice else None,
            "non_free_or_unobserved":len(windows)-len(free),
            "missingChoiceReceipt":sum(w["free"] is None for w in windows),
            "freeOfferCount":dict(Counter(len(w["options"]) for w in free)),
            "freeDistinctActions":dict(Counter(len(set(o["action"] for o in w["options"] if o["action"] is not None)) for w in free)),
            "freeOfferRoles":dict(Counter(o["role"] for o in offered)),
            "completeOffers":sum(o["full"] is True for o in offered) if has_choice else None,
            "competingGoals":dict(matrix) if has_choice else None,
            "verifiedControls":sum(bool((x.get("out") or {}).get("equivalent")) and x["out"]["equivalent"]==(y.get("out") or {}).get("equivalent") for x,y in con),
            "controlsCompared":len(con),
            "workerWallSeconds":sum(r["wallSeconds"] for r in group),
            "maximumRssKiB":max((r["out"]["usage"]["maxRSS"] for r in group if r.get("out")),default=0),
            "cpuMicroseconds":sum(r["out"]["usage"]["userCPUTime"]+r["out"]["usage"]["systemCPUTime"] for r in group if r.get("out")),
        }
    paired={}
    for r in rows:
        if not r["job"]["extended"] or not r.get("out",{}).get("valid"):
            continue
        paired.setdefault(r["job"]["id"],{})[r["job"]["path"]]=r["out"]
    both=[v for v in paired.values() if set(v)=={"A","B"}]
    by_corp={}
    by_pair={}
    paired_deltas=[]
    by_result_corp={}
    for r in rows:
        if not r["job"]["extended"]:continue
        job=r["job"]
        for storage,key in ((by_corp,job["corp"]),(by_pair,job["corp"]+"/"+job["runner"])):
            box=storage.setdefault(key,Counter())
            lane=job["path"]
            box[lane+"Attempts"]+=1
            if r.get("out",{}).get("valid"):
                box[lane+"Valid"]+=1
                box[lane+"CorpWins"]+=r["out"]["winner"]=="corp"
        q=paired.get(job["id"],{})
        if job["path"]=="A" and set(q)=={"A","B"}:
            d=int(q["B"]["winner"]=="corp")-int(q["A"]["winner"]=="corp")
            paired_deltas.append(d)
            by_result_corp.setdefault(job["corp"],[]).append(d)
    changes=Counter()
    command_changes=Counter()
    visibility=Counter()
    first_divergences=[]
    for v in both:
        # Proof hashes include the side-safe input and plan/binding as well as the command.
        d=next((i for i,(a,b) in enumerate(zip(v["A"]["actionProofs"],v["B"]["actionProofs"])) if a!=b),None)
        if d is None and len(v["A"]["actionProofs"])!=len(v["B"]["actionProofs"]):
            d=min(len(v["A"]["actionProofs"]),len(v["B"]["actionProofs"]))
        changes.update(["equal_proof" if d is None else "changed_proof"])
        c0,c1=v["A"].get("commandProofs"),v["B"].get("commandProofs")
        if c0 is not None and c1 is not None:
            first=next((i for i,(a,b) in enumerate(zip(c0,c1)) if a!=b),
                       None if len(c0)==len(c1) else min(len(c0),len(c1)))
            command_changes.update(["equal" if first is None else "different"])
            if first is not None:first_divergences.append(first)
            a={w["index"]:w for w in v["A"]["windows"]}
            b={w["index"]:w for w in v["B"]["windows"]}
            for i in set(a)|set(b):
                if first is not None and i>first:
                    visibility["postSplitA"]+=i in a
                    visibility["postSplitB"]+=i in b
                    continue
                visibility["commonCommandPrefixA"]+=i in a
                visibility["commonCommandPrefixB"]+=i in b
                if i not in a or i not in b:continue
                al, bl=a[i].get("layer"),b[i].get("layer")
                if al is None or bl is None:continue
                visibility["samePrefixWithBothNativeLayers"]+=1
                aa={o["module"] for o in al["offers"]}
                bb={o["module"] for o in bl["offers"]}
                if aa!=bb:
                    visibility["differentNativeOfferModules"]+=1
                    for k in aa-bb:visibility["nativeModuleOnlyA:"+k]+=1
                    for k in bb-aa:visibility["nativeModuleOnlyB:"+k]+=1

    return {"lanes":totals,"validPairs":len(both),"pairedActionProof":dict(changes),"pairedCommands":dict(command_changes) if command_changes else None,
            "pairedNativeVisibility":dict(visibility) if command_changes else None,
            "firstDifferentCommandIndexMedian":statistics.median(first_divergences) if first_divergences else None,
            "pairWinner":dict(Counter(v["A"]["winner"]+"/"+v["B"]["winner"] for v in both)),
            "pairedUncertainty":{"startBootstrap95":interval(paired_deltas),
                                 "corpDeckBootstrap95":interval([statistics.fmean(v) for v in by_result_corp.values()]),
                                 "deckGroups":len(by_result_corp)},
            "byCorpDeck":by_corp, "byDeckPair":by_pair}


if __name__=="__main__":
    root, phase=Path(sys.argv[1]),sys.argv[2]
    rows=[run.verify(p) for p in root.glob(f"quality-{phase}-*-result.json")]
    print(json.dumps(report(rows),indent=2,ensure_ascii=False))

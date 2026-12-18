"""Observed training-receipt funnel; not model fitting or native counterfactuals."""
from collections import Counter,defaultdict
from importlib.machinery import SourceFileLoader
from pathlib import Path
import json
import random
import statistics
import sys
run=SourceFileLoader("run",str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
def count(path, phase):
    c=Counter()
    per_start=[]
    per_corp=defaultdict(list)
    seconds=0.
    for f in sorted(path.glob(f"quality-{phase}-*-B-observed-result.json")):
        s=run.verify(f)
        c["attempts"]+=1
        seconds+=s["wallSeconds"]
        window_before=c["eligibleWindows"]
        if not s.get("out",{}).get("valid"):
            per_start.append(0)
            per_corp[s["job"]["corp"]].append(0)
            continue
        c["validGames"]+=1
        reviews={r["index"] for r in s["out"]["positionReviews"] if r["matched"]}
        for w in s["out"]["windows"]:
            c["corpWindowsCaptured"]+=1
            if w["free"] is not True:
                c["windowBlockedOrUnobserved"]+=1
                if w["block"]:c["block:"+w["block"]]+=1
                continue
            c["free"]+=1
            for n in (2,3,4):
                c[f"freeAtLeast{n}Offers"]+=len(w["options"])>=n
            if w["kind"]!="plan" or w["index"] in reviews:
                c["boundOrNonplan"]+=1
                continue
            opts=w["options"]
            a=opts[w["selected"]]
            if not a["full"]:
                c["incompleteIncumbent"]+=1
                continue
            eligible=0
            for i,o in enumerate(opts):
                if i==w["selected"]:continue
                c["challengersBeforeActionAndProjectionChecks"]+=1
                if o["action"]==a["action"]:
                    c["sameFirstCommand"]+=1
                    if (o["role"],o["site"],o["horizon"])!=(a["role"],a["site"],a["horizon"]):
                        c["sameCommandDifferentObservedIntent"]+=1
                    continue
                if not o["full"]:
                    c["incompleteAlternative"]+=1
                    continue
                eligible+=1
                c["eligibleAlternatives"]+=1
                c["eligibleRunnerFive"]+=o["runnerPoints"]==5
                c["eligibleRunnerSix"]+=o["runnerPoints"]==6
                c["eligibleTightCredits"]+=o["free"] is not None and o["free"]<=2
                c["eligibleTightClicks"]+=o["clicks"] is not None and o["clicks"]<=1
                c["eligibleProjectedScoreProxy"]+=o["pointsBefore"] is not None and o["pointsAfter"] is not None and o["pointsAfter"]>o["pointsBefore"]
                c["eligibleSixPointProtectionMaxLowerBound"]+=(o["runnerPoints"]==6 and o["provider"]=="defense"
                     and o["attackBefore"] is not None and o["attackAfter"] is not None and o["attackAfter"]<o["attackBefore"])
            c["eligibleWindows"]+=eligible>0
        captured=c["eligibleWindows"]-window_before
        per_start.append(captured)
        per_corp[s["job"]["corp"]].append(captured)
    def ci(values):
        if len(values)<2:return None
        rng=random.Random(93504)
        m=sorted(statistics.fmean(rng.choices(values,k=len(values))) for _ in range(2500))
        return [m[62],m[2437]]
    with_any=[int(x>0) for x in per_start]
    deck_rates=[statistics.fmean(x>0 for x in g) for g in per_corp.values()]
    rates=ci(with_any)
    deck=ci(deck_rates)
    forecast = {} if not per_start else {
        n:{"atLeastOneEligibleReceiptEstimate":n*statistics.fmean(with_any),
           "pairedStartBootstrap95":[n*x for x in rates] if rates else None,
           "corpDeckBootstrap95":[n*x for x in deck] if deck else None,
           "eligibleWindowsEstimate":n*statistics.fmean(per_start)}
        for n in (1000,2500,5000)
    }
    return {"observedFunnel":dict(c),
            "yield":{"origins":len(per_start),"corpGroups":len(per_corp),"eligibleReceiptOrigins":sum(with_any),
                     "eligibleWindowsPerNativeGame":c["eligibleWindows"]/c["validGames"] if c["validGames"] else None,
                     "eligibleWindowsPerWorkerHour":3600*c["eligibleWindows"]/seconds if seconds else None,
                     "eligibleAlternativesPerWorkerHour":3600*c["eligibleAlternatives"]/seconds if seconds else None,
                     "sameDeckMixExtrapolation":forecast,
                     "notes":"Observed eligibility only. Native counterfactual success and independent future groups are not forecast by this count."},
            "scope":"valid B native planning windows; not all Corp legal responses",
            "projectionNotes":{"eligibleProjectedScoreProxy":"forecast before/after points; not an actual executed score",
              "eligibleSixPointProtectionMaxLowerBound":"max attack reduction only; terminality alone not measured",
              "sameCommandDifferentObservedIntent":"role/site/horizon grouping, not a complete semantic equivalence proof"}}
if __name__=="__main__":
    print(json.dumps(count(Path(sys.argv[1]),sys.argv[2]),indent=2))

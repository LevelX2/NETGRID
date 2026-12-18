"""Publish aggregate evidence only: no individual seal, seed or action trace."""
from collections import Counter
from importlib.machinery import SourceFileLoader
from pathlib import Path
import json
import sys
run=SourceFileLoader("run",str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
def position_key(row):
    return (row["id"], row["index"])


def summarize_panel(deep, initial_keys, supplement_keys):
    panels = {"initial": {"originsWithVerifiedPositions": 0, "positions": []},
              "supplement": {"originsWithVerifiedPositions": 0, "positions": []}}
    for r in deep:
        found = {position_key(p["selection"]) for p in r.get("positions", [])}
        unknown = found - initial_keys - supplement_keys
        if unknown:
            raise ValueError(f"Native search positions outside recorded sample: {len(unknown)}")
        for name, positions in (("initial", initial_keys), ("supplement", supplement_keys)):
            selected = [p for p in r.get("positions", []) if position_key(p["selection"]) in positions]
            if selected:
                panels[name]["originsWithVerifiedPositions"] += 1
                panels[name]["positions"].extend(selected)
    for panel in panels.values():
        positions = panel.pop("positions")
        links = {
            (p["selection"]["id"], link["from"], link["to"], link["event"])
            for p in positions for link in p.get("nativeFollowLinks", [])
        }
        bounds = Counter()
        for r in positions:
            bounds.update(r["limits"])
        panel.update(
            positionsVerified=len(positions),
            nativeEdgesAttempted=sum(r["nativeNodes"] for r in positions),
            positionsWithMissingLegalIceStarts=sum(r["distinctLegalIceInstallStartsNotInSharedOffer"] > 0 for r in positions),
            missingLegalIceStarts=sum(r["distinctLegalIceInstallStartsNotInSharedOffer"] for r in positions),
            positionsWithMissingNativeScoreLine=sum(r["competingNativeScoringPaths"] > 0 for r in positions),
            bounds=dict(bounds),
            distinctFollowEvents=dict(Counter(k[3] for k in sorted(links))),
            followEventScope="Only occurrence windows at selection through index +3, deduplicated per origin/range/event; not all forecasts.",
            strata=dict(Counter(r["selection"]["primary"] for r in positions)),
        )
    return {
        **panels,
        "originsAttempted": len(deep),
        "status": dict(Counter(r["status"] for r in deep)),
        "workerWallSeconds": sum(r["wallSeconds"] for r in deep),
        "iceLimit": "Legal installation entry only; no downstream rez/protection/net strategic value established.",
        "scoreLimit": "Bounded observed action families and information limits; zero is not a completeness proof.",
    }


def analyze_observational_panel(root, items):
    """Evaluate all stratified positions at the sealed observational level."""
    recorded = {}
    by_primary = {}
    for item in items:
        origin, path = item["id"], item["path"]
        key = (origin, path)
        if key not in recorded:
            row = run.verify(root / (origin + "-" + path + "-observed-result.json"))
            assert row["out"]["replay"]
            recorded[key] = (row["out"]["valid"], {w["index"]: w for w in row["out"]["windows"]})
        regular, windows = recorded[key]
        w = windows[item["index"]]
        n = by_primary.setdefault(item["primary"], Counter())
        n["positions"] += 1
        n["terminallyUnscored"] += not regular
        n["path:" + path] += 1
        n["free"] += w["free"] is True
        n["finalPortfolioUnobserved"] += path == "A"
        opts = w["options"]
        if path == "B":
            n["portfolio:0"] += not opts
            n["portfolio:1"] += len(opts) == 1
            n["portfolio:2+"] += len(opts) >= 2
            n["atLeastTwoFullBoundOffers"] += len({o["action"] for o in opts if o["full"] and o["action"]}) >= 2
            n["atLeastTwoDistinctStrategicRoles"] += len({o["role"] for o in opts}) >= 2
        layer = w["layer"] or {}
        n["hasNativeLayer"] += bool(layer)
        n["hasNativeIceEntry"] += bool(layer.get("legalIce"))
        n["hasFinalScoringClaim"] += bool(layer.get("finalScoreClaims"))
        n["hasProtectionClaim"] += bool(layer.get("protectionClaims"))
        n["hasNativeExclusions"] += bool(layer.get("exclusions"))
    return {"positions": len(items), "distinctOriginPaths": len(recorded),
            "byPrimary": {k: dict(v) for k,v in sorted(by_primary.items())},
            "scope": "Same frozen, outcome-blind sample; observational analysis for all selected positions. Only the two independent native panels apply extra legal actions."}


def supplemental_deck_coverage(root, supplement_items):
    by_deck = {}
    by_origin = {}
    for item in supplement_items:
        origin = item["id"]
        if origin not in by_origin:
            baseline = run.verify(root / (origin + "-B-observed-result.json"))
            job = baseline["job"]
            p = root / (origin + "-B-native-deep-result.json")
            result = run.verify(p) if p.exists() else None
            seen = {q["selection"]["index"]: q for q in result.get("positions", [])} if result else {}
            if result:
                status = result["status"]
            elif not baseline.get("out", {}).get("valid"):
                status = "ineligible:" + baseline.get("out", {}).get("termination", baseline["status"])
            else:
                status = None
            by_origin[origin] = (job["corp"], seen, status)
        deck, seen, status = by_origin[origin]
        q = seen.get(item["index"])
        n = by_deck.setdefault(deck, Counter())
        n["selected"] += 1
        n["verified"] += q is not None
        n["pending"] += status is None
        blocked = isinstance(status, str) and status.startswith("ineligible:")
        n["ineligibleBaseline"] += blocked
        n["attemptedNotVerified"] += status is not None and q is None and not blocked
        if blocked:
            n[status] += 1
        n["missingIceEntries"] += q["distinctLegalIceInstallStartsNotInSharedOffer"] if q else 0
        n["additionalScoreLines"] += q["competingNativeScoringPaths"] if q else 0
    return {k: dict(v) for k,v in sorted(by_deck.items())}


def resource_totals(root, deep, cf):
    # The known Phase D worker losses predated per-attempt reservations.
    lost_d_conservative_seconds = 3 * (2 * run.WORKER_SECONDS)
    observed = Counter()
    for label in ("pilot", "broad", "rare"):
        records = [run.verify(p) for p in sorted(root.glob(f"quality-{label}-*-observed-result.json"))]
        if label == "pilot":
            records.extend(run.verify(p) for p in sorted(root.glob("quality-pilot-*-control-result.json")))
        observed[label] = sum(n["wallSeconds"] for n in records)
    observed["nativeDeepCombined"] = sum(n["wallSeconds"] for n in deep)
    observed["counterproof"] = sum(n["wallSeconds"] for n in cf)
    bench = run.verify(root / "parallel-benchmark.json")
    observed["benchmark"] = sum(n["wallSeconds"] for n in bench["lanes"])
    outstanding = 0
    for p in root.glob("*.reservation.json"):
        reservation = run.verify(p)
        sealed = root / reservation["result"]
        if not sealed.exists() or run.verify(sealed).get("reservation") != p.name:
            outstanding += reservation["workerSeconds"]
    measured_seconds = sum(observed.values())
    return {"timeUnit":"seconds","measuredWorkerWallSecondsByPhase":dict(observed),
            "measuredWorkerWallSeconds":measured_seconds,
            "reservedButNotMeasuredSeconds":outstanding+lost_d_conservative_seconds,
            "maximumTotalWorkerSeconds":run.BUDGET_SECONDS,
            "remainingAfterConservativeReservationsSeconds":run.BUDGET_SECONDS-measured_seconds-outstanding-lost_d_conservative_seconds,
            "counterproofPeakRssKiB":max((r["counterproof"]["usage"]["maxRSS"] for r in cf if r["status"]=="executed"),default=0),
            "twoWorkerBenchmarkWallSeconds":bench["wallSeconds"],
            "twoWorkerBenchmarkSummedPeakRssKiB":sum(r["rss"] for r in bench["lanes"])}


def summarize(root):
    deep=[run.verify(p) for p in sorted(root.glob("*-native-deep-result.json"))]
    cf_rows = [(p.name.removesuffix("-B-counterproof-result.json"),run.verify(p))
               for p in sorted(root.glob("*-counterproof-result.json"))]
    cf = [r for _,r in cf_rows]
    positions=[p for r in deep if r["status"]=="verified" for p in r["positions"]]
    selected = json.loads((root / "selected-private.json").read_text())["selected"]
    initial_keys = {position_key(x) for x in selected if x["path"] == "B"}
    supplement = root / "supplement-private.json"
    supplement_items = json.loads(supplement.read_text())["selected"] if supplement.exists() else []
    supplement_keys = {position_key(x) for x in supplement_items}
    # The supplemental panel is drawn from the broad sample; do not count it twice.
    initial_keys -= supplement_keys
    cf_status=Counter(r.get("counterproof",{}).get("result",{}).get("status",r["status"]) for r in cf)
    valid=[r["counterproof"]["result"] for r in cf if r.get("counterproof",{}).get("result",{}).get("status")=="pair"]
    labels=Counter(str(r["pair"]["target"]) for r in valid)
    contrasts=Counter()
    points=Counter()
    for r in valid:
        a,b=r["decision"]["a"],r["decision"]["b"]
        contrasts[(str(a["role"]),str(b["role"]),str(r["pair"]["target"]))]+=1
        points[str(r["counterfactual"]["points"]["corp"]-r["reference"]["points"]["corp"])]+=1
    excluded=Counter(
      f["row"]["job"]["path"]+":"+("runner_coverage_encounter_ice" if "missing_plan_module_coverage" in f["row"].get("diagnosis","") and "run.encounter_ice" in f["row"].get("diagnosis","") else f["row"].get("out",{}).get("termination",f["row"]["status"]))
      for p in root.glob("quality-broad-*-observed-result.json")
      for f in [{"row":run.verify(p)}] if not f["row"].get("out",{}).get("valid"))
    by_deck = {}
    diagnosis = Counter()
    for origin, row in cf_rows:
        corp = run.verify(root / (origin + "-B-observed-result.json"))["job"]["corp"]
        bucket = by_deck.setdefault(corp, Counter())
        result = row.get("counterproof", {}).get("result", {})
        status = result.get("status", row["status"])
        bucket["attempts"] += 1
        bucket["confirmedCompletedGames"] += result.get("completedGames", 0)
        bucket["status:" + status] += 1
        if status == "pair":
            delta = int(result["pair"]["target"])
            assert delta in (-1, 0, 1)
            bucket["winnerDelta:" + str(delta)] += 1
        elif status == "worker_timeout":
            diagnosis["worker_timeout_progress_unknown"] += 1
        else:
            detail = result.get("diagnosis", "")
            diagnostic_class = "action_limit" if status == "counterfactual-rejected" and "action_limit" in detail else status
            diagnosis[diagnostic_class] += 1
    examples=[]
    strata={}
    for p in positions: strata.setdefault(p["selection"]["primary"],[]).append(p)
    for queue in strata.values():
        queue.sort(key=lambda x: run.sha(["study-example-order",x["selection"]]))
    while len(examples)<12 and any(strata.values()):
        for k in sorted(strata):
            if not strata[k] or len(examples)>=12:continue
            p=strata[k].pop(0)
            idx=p["selection"]["index"]
            obs=p.get("actualCorpActionsAtOrWithinThreeIndices",{}).get(str(idx),{})
            opening=p.get("selectedOfferProjection") or {}
            examples.append({"origin":p["selection"]["id"],"index":idx,"primary":k,
                             "actualAction":obs.get("action"),"actualCredits":[obs.get("creditsBefore"),obs.get("creditsAfter")],
                             "actualClicks":[obs.get("clicksBefore"),obs.get("clicksAfter")],
                             "actualCorpPoints":[obs.get("pointsBefore"),obs.get("pointsAfter")],
                             "runnerPointsAtChoice":opening.get("runnerPoints"),"selectedRole":opening.get("role"),
                             "legalIceStartsMissing":p["distinctLegalIceInstallStartsNotInSharedOffer"],
                             "extraScoringPaths":p["competingNativeScoringPaths"]})
    paired_examples=[]
    comparable=[r for r in cf if r.get("counterproof",{}).get("result",{}).get("status")=="pair"]
    comparable.sort(key=lambda r:(r["counterproof"]["result"]["pair"]["target"]==0,r["counterproof"]["start"]))
    for r in comparable[:12]:
        trace=r["counterproof"]["result"]
        paired_examples.append({"origin":r["counterproof"]["start"],"decision":trace["decision"],
                                "CorpWinnerDelta":trace["pair"]["target"],
                                "reference":{k:trace["reference"][k] for k in ("winner","points","actions","scoringWindows")},
                                "alternative":{k:trace["counterfactual"][k] for k in ("winner","points","actions","scoringWindows")}})
    return {
      "base":run.BASE,
      "resourceAccounting": resource_totals(root, deep, cf),
      "broadExclusionClasses":dict(excluded),
      "illustrativeNativeWindows":examples, "illustrativeBoundPairs":paired_examples,
      "observationalDepthPanel": analyze_observational_panel(root, selected),
      "independentSearch": {**summarize_panel(deep, initial_keys, supplement_keys),
                            "supplementalByCorpDeck": supplemental_deck_coverage(root, supplement_items)},
      "boundCounterproofs":{"attemptedOrigins":len(cf),"statuses":dict(cf_status),"validPairs":len(valid),
                           "confirmedCompletedGames":sum(x["confirmedCompletedGames"] for x in by_deck.values()),
                           "exclusionClasses":dict(diagnosis),
                           "byCorpDeck":{key:dict(x) for key,x in sorted(by_deck.items())},
                           "roleContrastAndWinnerDelta":[{"reference":a,"alternative":b,"winnerDelta":int(d),"pairs":n} for (a,b,d),n in sorted(contrasts.items())],
                           "terminalCorpPointDeltaHistogram":dict(points),
                           "winnerChanges":dict(labels),"workerWallSeconds":sum(r["wallSeconds"] for r in cf),
                           "scope":"Targeted same-prefix alternatives already offered by B. Not tests of excluded ICE starts."}
    }
if __name__=="__main__":
    print(json.dumps(summarize(Path(sys.argv[1])),indent=2,ensure_ascii=False,sort_keys=True))

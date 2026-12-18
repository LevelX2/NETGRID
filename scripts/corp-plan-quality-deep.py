"""Native proof for a bounded subset of outcome-blind B positions."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from importlib.machinery import SourceFileLoader
from pathlib import Path
import hashlib
import json
import os
import subprocess
import sys
import time
run=SourceFileLoader("run",str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
def main():
    root, worker, sample=Path(sys.argv[1]),str(Path(sys.argv[2]).resolve()),Path(sys.argv[3])
    data=json.loads(sample.read_text())
    grouped=defaultdict(list)
    for r in data["selected"]:
        if r["path"]=="B":grouped[r["id"]].append(r)
    worker_hash=hashlib.sha256(Path(worker).read_bytes()).hexdigest()
    spent=sum(run.verify(p)["wallSeconds"] for p in root.glob("*-result.json"))
    if (root/"parallel-benchmark.json").exists():
        spent+=sum(r["wallSeconds"] for r in run.verify(root/"parallel-benchmark.json")["lanes"])
    supplemental = len(sys.argv) > 4 and sys.argv[4] == "supplement-auto"
    if supplemental:
        assert len(data["selected"]) <= 72 and len(data["consideredNewDecks"]) == 9
        # Same conservative lost-worker accounting as the D-phase driver.
        spent += 3 * (2 * run.WORKER_SECONDS)
        for marker in root.glob("*.reservation.json"):
            reservation = run.verify(marker)
            recorded = root / reservation["result"]
            if not recorded.exists() or run.verify(recorded).get("reservation") != marker.name:
                spent += reservation["workerSeconds"]

    def execute(id_, path, baseline, selected):
        reservation = None
        if supplemental:
            seq = len(list(root.glob(path.stem + "-*.reservation.json"))) + 1
            reservation = root / (path.stem + f"-{seq:03}.reservation.json")
            run.seal(reservation, {"result": path.name, "workerSeconds": run.WORKER_SECONDS})
        start=time.monotonic()
        control={**baseline["job"],"probeIndices":list(selected)}
        try:
            p=subprocess.run(["node","--max-old-space-size=420",worker,json.dumps(control)],capture_output=True,timeout=run.WORKER_SECONDS,
                             env={**os.environ,"NODE_OPTIONS":"--max-semi-space-size=4"})
            result=json.loads(p.stdout) if p.returncode==0 else None
            if not result or not result["valid"] or result["equivalent"]!=baseline["out"]["equivalent"]:
                row={"status":"no_reproducible_native_play","exit":p.returncode}
            else:
                orig={w["index"]:w for w in baseline["out"]["windows"]}
                rows=[]
                for i, probe in result["probes"].items():
                    w=orig[int(i)]
                    offered={run.sha(o["action"]) for o in w["options"] if o["action"] is not None}
                    missing=[x for x in probe["effects"] if w["free"] is True and x["first"] not in offered and x["points"]>0]
                    current=int(i)
                    actual={k:a for k,a in result.get("actual",{}).items() if current<=int(k)<=current+3}
                    choice=w["options"][w["selected"]] if w["selected"] is not None else None
                    rows.append({"selection":selected[current],"nativeNodes":probe["attempted"],
                                 "actualCorpActionsAtOrWithinThreeIndices":actual,
                                 "selectedOfferProjection":choice,
                                 "nativeFollowLinks":[a for a in result.get("links",[]) if current<=a["from"]<=current+3],
                                 "distinctLegalIceInstallStartsNotInSharedOffer":len({x["first"] for x in probe["effects"] if w["free"] is True and x.get("iceFirst") and x["first"] not in offered}),
                                 "iceProofLimit":"native install / resources only; no assumed rez or Runner survival effect",

                                 "limits":probe["limits"],"competingNativeScoringPaths":len(missing),
                                 "finding":"candidate_not_in_shared_offer" if missing else "not_demonstrated"})
                row={"status":"verified","positions":rows}
        except subprocess.TimeoutExpired:
            row={"status":"worker_timeout"}
        row["workerSha256"]=worker_hash
        row["wallSeconds"]=time.monotonic()-start
        if reservation is not None:
            row["reservation"] = reservation.name
        run.seal(path,row)
        return row

    covered = 0
    done = set()
    requested = 1
    if supplemental:
        # D ran at a stricter memory envelope than the two-lane B benchmark.
        bench = run.verify(root / "parallel-benchmark.json")
        peaks = []
        for f in root.glob("*-counterproof-result.json"):
            row = run.verify(f)
            if row["status"] == "executed":
                peaks.append(row["counterproof"]["usage"]["maxRSS"])
        mem = int(next(s for s in Path("/proc/meminfo").read_text().splitlines() if s.startswith("MemAvailable:")).split()[1])
        if bench["admissible"] and len(peaks) >= 6 and max(peaks) * 2 <= 1550000 and mem >= 2200000:
            requested = 2
        print("supplement worker ceiling", requested, flush=True)
    for id_, windows in sorted(grouped.items()):
        path = root / (id_ + "-B-native-deep-result.json")
        if path.exists():
            previous = run.verify(path)
            assert {p["selection"]["index"] for p in previous.get("positions", [])}.issubset({w["index"] for w in windows})
            done.add(id_)
            covered += len(previous.get("positions", []))
    queue = list((id_, windows) for id_, windows in sorted(grouped.items()) if id_ not in done)
    with ThreadPoolExecutor(max_workers=requested) as pool:
        while queue and covered < 100:
            limit = requested if supplemental else 1
            budget_left = int((run.BUDGET_SECONDS - spent) // run.WORKER_SECONDS)
            take = min(limit, len(queue), budget_left)
            if take < 1:
                print("native search budget stopped", spent, flush=True)
                break
            batch, queue = queue[:take], queue[take:]
            pending = []
            for id_, windows in batch:
                path = root / (id_ + "-B-native-deep-result.json")
                baseline = run.verify(root / (id_ + "-B-observed-result.json"))
                if baseline["status"] != "executed" or not baseline["out"]["valid"]:
                    continue
                selected = {w["index"]: w for w in windows[:20 if supplemental else min(20, 100-covered)]}
                pending.append((id_, pool.submit(execute, id_, path, baseline, selected)))
            for id_, future in pending:
                row = future.result()
                covered += len(row.get("positions", []))
                spent += row["wallSeconds"]
                print(id_, row["status"], covered, flush=True)
                if supplemental and row["status"] != "verified":
                    requested = 1

if __name__=="__main__":
    main()

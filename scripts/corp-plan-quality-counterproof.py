"""Run one verified alternative per available deterministic observed origin."""
from concurrent.futures import ThreadPoolExecutor
from importlib.machinery import SourceFileLoader
from pathlib import Path
import json
import os
import subprocess
import sys
import time
run=SourceFileLoader("run",str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
def main():
    root,worker=Path(sys.argv[1]),str(Path(sys.argv[2]).resolve())
    requested=int(sys.argv[3]) if len(sys.argv)>3 else 1
    assert requested in (1,2)
    resolved=[run.verify(p) for p in root.glob("*-counterproof-result.json")]
    measured=[r["counterproof"]["usage"]["maxRSS"] for r in resolved if r["status"]=="executed"]
    mem=int(next(s for s in Path("/proc/meminfo").read_text().splitlines() if s.startswith("MemAvailable:")).split()[1])
    if requested==2:
        bench=run.verify(root/"parallel-benchmark.json")
        assert bench["admissible"] and len(measured)>=6 and max(measured)*2<=1550000 and mem>=2200000, "two-worker counterproof resource guard"
    done=list(root.glob("*-result.json"))
    spent=sum(run.verify(p)["wallSeconds"] for p in done)
    if (root/"parallel-benchmark.json").exists():spent+=sum(x["wallSeconds"] for x in run.verify(root/"parallel-benchmark.json")["lanes"])
    for marker in root.glob("*.reservation.json"):
        r=run.verify(marker)
        result=root/r["result"]
        if not result.exists() or run.verify(result).get("reservation")!=marker.name:
            spent+=r["workerSeconds"]
    # Conservative planning allowance for three observed process losses before
    # this phase's per-attempt reservations were recorded. Not measured runtime.
    spent+=3*(2*run.WORKER_SECONDS)
    candidates=[]
    for p in root.glob("quality-broad-*-B-observed-result.json"):
        x=run.verify(p)
        if not x.get("out",{}).get("valid"):continue
        w=[w for w in x["out"]["windows"] if w["free"] is True and
           len({o["action"] for o in w["options"] if o["full"]})>=2]
        if not w:continue
        diverse=sum(len({o["role"] for o in k["options"]}) >= 2 for k in w)
        candidates.append(((-diverse,run.sha(["quality-counterproof-v1",x["job"]["seed"]])),x))
    pending=[]
    for _,x in sorted(candidates,key=lambda o:o[0])[:400]:
        j=x["job"]
        path=root/(j["id"]+"-B-counterproof-result.json")
        if path.exists():continue
        pending.append((x,path))
    cap=2*run.WORKER_SECONDS
    def execute(task):
        x,path=task
        j=x["job"]
        seq=len(list(root.glob(path.stem+"-*.reservation.json")))+1
        res=root/(path.stem+f"-{seq:03}.reservation.json")
        run.seal(res,{"result":path.name,"job":j,"workerSeconds":cap})
        start=time.monotonic()
        try:
            param={**j,"simulationRngSeed":j["rng"],"referenceFinalStateHash":x["out"]["final"]}
            p=subprocess.run(["node","--max-old-space-size=420",worker,json.dumps(param)],capture_output=True,timeout=cap,
                             env={**os.environ,"NODE_OPTIONS":"--max-semi-space-size=4"})
            row={"status":"executed","counterproof":json.loads(p.stdout)} if p.returncode==0 else {
                 "status":"worker_error","exit":p.returncode}
        except subprocess.TimeoutExpired:
            row={"status":"worker_timeout"}
        row["wallSeconds"]=time.monotonic()-start
        row["reservation"]=res.name
        run.seal(path,row)
        print(j["id"],row["status"],row.get("counterproof",{}).get("result",{}).get("status"),flush=True)
        return row
    with ThreadPoolExecutor(max_workers=requested) as pool:
        offset=0
        while offset<len(pending):
            if (root/"counterproof.pause-after-seal").is_file():
                print("pause requested; every completed batch was sealed, no worker pending",flush=True)
                return 75
            batch=pending[offset:offset+requested]
            if spent+cap*len(batch)>run.BUDGET_SECONDS:
                print("budget stopped",spent,flush=True)
                break
            rows=list(pool.map(execute,batch))
            offset+=len(batch)
            spent+=sum(r["wallSeconds"] for r in rows)
            if requested==2:
                peaks=[r["counterproof"]["usage"]["maxRSS"] for r in rows if r["status"]=="executed"]
                if len(peaks)!=len(rows) or sum(peaks)>1550000:
                    requested=1
                    print("parallel resource/error guard; continue serial",flush=True)
if __name__=="__main__":
    raise SystemExit(main())

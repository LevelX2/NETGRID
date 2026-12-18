"""Verify two parallel native workers against the first paired pilot origin."""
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
    root=Path(sys.argv[1]).resolve()
    worker=Path(sys.argv[2]).resolve()
    existing=list(root.glob("quality-pilot-*-result.json"))
    assert len(existing)==32, "finish all single-worker pilot attempts before benchmarking"
    assert not (root/"parallel-benchmark.json").exists()
    jobs=[]
    for lane in "AB":
        ref=run.verify(root/f"quality-pilot-001-{lane}-observed-result.json")
        assert ref["status"]=="executed" and ref["out"]["valid"]
        j=ref["job"]
        if lane=="B":
            target=next(w["index"] for w in ref["out"]["windows"] if w["free"] and len(w["options"])>=2)
            j={**j,"probeIndices":[target]}
        jobs.append((j,ref["out"]["equivalent"]))
    def execute(t):
        j,proof=t
        start=time.monotonic()
        completed=subprocess.run(["node","--max-old-space-size=420", str(worker),json.dumps(j)],
            capture_output=True,timeout=run.WORKER_SECONDS,env={**os.environ,"NODE_OPTIONS":"--max-semi-space-size=4"})
        if completed.returncode:
            raise RuntimeError(completed.stderr.decode(errors="replace")[-2000:])
        d=json.loads(completed.stdout)
        return {"lane":j["path"],"same":d["equivalent"]==proof and d["valid"],
                "rss":d["usage"]["maxRSS"],"wallSeconds":time.monotonic()-start,
                "capturedNativeLayers":sum(w.get("layer") is not None for w in d["windows"]),
                "diagnosticProof":{i:{"attempted":p["attempted"],"limits":p["limits"],"effects":len(p["effects"])}
                                   for i,p in d["probes"].items()}}
    wall=time.monotonic()
    with ThreadPoolExecutor(max_workers=2) as pool:
        rows=list(pool.map(execute,jobs))
    run.seal(root/"parallel-benchmark.json",{"lanes":rows,"workerSha256":hashlib.sha256(worker.read_bytes()).hexdigest(),
      "wallSeconds":time.monotonic()-wall,"admissible":all(x["same"] and x["capturedNativeLayers"]>0 for x in rows)
        and sum(x["rss"] for x in rows)<=1500000})
    print(json.dumps(rows))
if __name__=="__main__":
    main()

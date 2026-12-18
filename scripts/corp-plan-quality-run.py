"""Offline, at most two guarded native workers. No model, external service or engine edit."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import itertools
import json
import os
import pathlib
import subprocess
import sys
import time

BASE = "5ef49173bd4cbbbfe69d236dffa0b014e066dfbb"
CORP = [
    "standard_corp_original_speed_v10", "standard_corp_universal_fast_advance",
    "standard_corp_rent_to_own_war_engine", "standard_corp_shadoe_tag_bag",
    "standard_corp_ivory_bastion", "standard_corp_trq10_a3_2",
    "standard_classic_corp_remote_lab_deflection_2026_07_01",
    "standard_proteus_corp_hidden_node_control_2026_05_25",
    "standard_corp_tycho_ice_stack", "standard_proteus_corp_variable_ice_gauntlet_2026_05_25",
    "standard_corp_chrome_rush_bureau", "standard_classic_corp_superserum_control_grid_2026_07_01",
]
RUNNER = [
    "standard_runner_rd_express", "standard_runner_bit_denial_lock",
    "standard_runner_ice_destruction_runner", "standard_classic_runner_prep_economy_pressure_2026_07_01",
    "standard_runner_blink_pressure_rig", "standard_classic_runner_cybernetics_risk_rig_2026_07_01",
    "standard_proteus_runner_breaker_lab_2026_05_25", "standard_runner_stealth_interface_starter",
    "standard_runner_trq15_a3_3", "standard_runner_trq25_p2r_1",
]
RARE_PAIRINGS = [(3,6),(7,6),(6,6),(3,1),(0,2)]  # tag/Bestrafung, Falle, Virus, HQ-Druck, Handdruck
WORKER_SECONDS = 420
BUDGET_SECONDS = 40 * 3600


def encode(x):
    return json.dumps(x, sort_keys=True, separators=(",", ":")).encode()


def sha(x):
    return hashlib.sha256(encode(x)).hexdigest()


def seal(path, row):
    temp = path.with_suffix(".pending")
    with temp.open("wb") as f:
        os.fchmod(f.fileno(), 0o600)
        f.write(encode({"row": row, "sha256": sha(row)}))
        f.flush()
        os.fsync(f.fileno())
    os.link(temp, path)
    temp.unlink()


def verify(path):
    o = json.loads(path.read_bytes())
    assert sha(o["row"]) == o["sha256"], path
    return o["row"]


def jobs(stage):
    pairs = ([(CORP[i], RUNNER[(i * 7 + i // 10) % 10], 0) for i in range(12)]
             if stage == "pilot" else list(itertools.product(CORP, RUNNER, range(2))))
    if stage=="rare":
        pairs=[(CORP[c],RUNNER[r],n) for c,r in RARE_PAIRINGS for n in range(8)]
    for i, (corp, runner, rep) in enumerate(pairs):
        id_ = f"quality-{stage}-{i + 1:03}"
        seed = sha([BASE, stage, corp, runner, rep, "setup"])
        rng = sha([BASE, stage, corp, runner, rep, "simulation"])
        for path in "AB":
            for extended in ([True, False] if stage == "pilot" and i in (0, 3, 6, 9) else [True]):
                yield dict(id=id_, corp=corp, runner=runner, seed=seed, rng=rng, path=path, extended=extended)


def main():
    stage, out, worker, *opts = sys.argv[1:]
    assert stage in ("pilot", "broad", "rare")
    workers = int(opts[0]) if opts else 1
    assert (stage=="broad" and workers in (1,2)) or workers==1
    output = pathlib.Path(out).resolve()
    assert pathlib.Path.cwd() not in output.parents
    output.mkdir(mode=0o700, exist_ok=True)
    lock = output / f"{stage}-manifest.json"
    binding = dict(stage=stage, base=BASE, workerSha256=hashlib.sha256(pathlib.Path(worker).read_bytes()).hexdigest(),
                   workerSeconds=WORKER_SECONDS,budgetSeconds=BUDGET_SECONDS,jobs=list(jobs(stage)))
    assert subprocess.check_output(["git","rev-parse",BASE]).decode().strip() == BASE
    if lock.exists():
        assert verify(lock)==binding
    else:
        seal(lock,binding)
    spent = sum(verify(f)["wallSeconds"] for f in output.glob("*-result.json"))
    for f in output.glob("*.reservation.json"):
        previous=verify(f)
        result=output/previous["result"]
        # A crashed, interrupted or missing worker remains charged at its reservation.
        if not result.exists() or verify(result).get("reservation")!=f.name:
            spent+=previous["workerSeconds"]
    if stage in ("broad","rare"):
        if (output/"parallel-benchmark.json").exists():
            bench=verify(output/"parallel-benchmark.json")
            assert bench["workerSha256"]==binding["workerSha256"]
            spent+=sum(x["wallSeconds"] for x in bench["lanes"])
            assert workers==1 or bench["admissible"], "parallel benchmark not admissible"
        else:
            assert workers==1, "parallel benchmark not available"
        pilot = [verify(x) for x in output.glob("quality-pilot-*-result.json")]
        assert len(pilot)==32, "complete the frozen pilot; do not substitute missing attempts"
        assert all(sum(r["job"]["extended"] and r["job"]["path"]==lane and r.get("out",{}).get("valid",False) for r in pilot)>=10 for lane in "AB"), "too few replay-verified pilot games"
        for r in pilot:
            if not r["job"]["extended"]:
                ref = next(e for e in pilot if e["job"]=={**r["job"],"extended":True})
                assert r.get("out",{}).get("valid") and ref.get("out",{}).get("valid") and r["out"]["equivalent"]==ref["out"]["equivalent"],"control missing, invalid or instrumentation changed decisions"
    pending=[]
    for j in jobs(stage):
        dest = output / (j["id"]+"-"+j["path"]+("-observed" if j["extended"] else "-control")+"-result.json")
        if dest.exists():
            assert verify(dest)["job"]==j
            continue
        pending.append((j,dest))

    def one(task):
        j,dest=task
        prior=len(list(output.glob(dest.stem+"-*.reservation.json")))
        reservation=output/(dest.stem+f"-{prior+1:03}.reservation.json")
        seal(reservation,{"job":j,"result":dest.name,"workerSeconds":WORKER_SECONDS})
        start=time.monotonic()
        try:
            p=subprocess.run(["node","--max-old-space-size=420",worker,json.dumps(j)],capture_output=True,timeout=WORKER_SECONDS,
                             env={**os.environ,"NODE_OPTIONS":"--max-semi-space-size=4"})
            row={"status":"executed","out":json.loads(p.stdout)} if p.returncode==0 else {
                "status":"worker_error","exit":p.returncode,"diagnosis":p.stderr.decode(errors="replace")[-1800:]}
        except subprocess.TimeoutExpired:
            row={"status":"worker_timeout"}
        row.update(job=j,wallSeconds=time.monotonic()-start,reservation=reservation.name)
        seal(dest,row)
        print(j["id"],j["path"],j["extended"],row["status"],row.get("out",{}).get("termination"), round(row["wallSeconds"],1),flush=True)
        return row["wallSeconds"]

    with ThreadPoolExecutor(max_workers=workers) as pool:
        for offset in range(0,len(pending),workers):
            batch=pending[offset:offset+workers]
            if spent+WORKER_SECONDS*len(batch)>BUDGET_SECONDS:
                print("budget stopped",spent,flush=True)
                return
            spent+=sum(pool.map(one,batch))



if __name__=="__main__":
    main()

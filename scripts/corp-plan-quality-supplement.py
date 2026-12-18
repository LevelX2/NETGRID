"""Reuse the outcome-blind sample; stratify only by previously omitted Corp deck."""
from collections import defaultdict
from importlib.machinery import SourceFileLoader
from pathlib import Path
import json
import sys
run=SourceFileLoader("run",str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
root=Path(sys.argv[1])
sample=json.loads((root/"selected-private.json").read_text())["selected"]
def job(id_):
    return run.verify(root/(id_+"-B-observed-result.json"))["job"]
# Freeze by the original 100-position panel, never by the currently sealed
# results: after a restart that would discard all remaining positions from any
# supplemental deck whose first seal already landed.
original={
    "standard_corp_original_speed_v10",
    "standard_corp_rent_to_own_war_engine",
    "standard_corp_universal_fast_advance",
}
pools=defaultdict(list)
for z in sample:
    if z["path"]!="B":continue
    j=job(z["id"])
    if j["corp"] not in original:pools[j["corp"]].append(z)
chosen=[]
for deck,pool in sorted(pools.items()):
    strata=defaultdict(list)
    for z in sorted(pool,key=lambda r:run.sha(["supplement-deck-balance-v1",r["id"],r["index"]])):
        strata[z["primary"]].append(z)
    for i in range(8):
        if not any(strata.values()):break
        queue=list(sorted(k for k in strata if strata[k]))
        chosen.append(strata[queue[i%len(queue)]].pop(0))
print(json.dumps({"method":"up to eight previously sampled B positions per omitted Corp deck; no outcome selection",
                  "originalDecks":sorted(original),"consideredNewDecks":sorted(pools),"selected":chosen},indent=2))

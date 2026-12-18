"""Report independent broad origins covering rare modules before spending extra games."""
from collections import defaultdict
from importlib.machinery import SourceFileLoader
from pathlib import Path
import json
import sys
run=SourceFileLoader("run",str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
modules=("corp.respond_to_virus_pressure","corp.punish_campaign","corp.execute_punish_sequence","corp.ambush_and_bluff")
seen=defaultdict(set)
for p in Path(sys.argv[1]).glob("quality-broad-*-observed-result.json"):
    r=run.verify(p)
    if not r.get("out",{}).get("valid"):continue
    for w in r["out"]["windows"]:
        for h in (w.get("layer") or {}).get("front",[]):
            for key in ("root","module"):
                if h[key] in modules:seen[h[key]].add(r["job"]["id"])
counts={k:len(seen[k]) for k in modules}
print(json.dumps({"independentObservedOrigins":counts,"rareFollowUpNeeded":any(n<10 for n in counts.values()),
                  "limit":"origins with a search head, not independent native applicability proof"},indent=2))

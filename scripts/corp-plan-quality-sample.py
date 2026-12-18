"""Outcome-blind private selection for detailed follow-up; not a score model."""
from importlib.machinery import SourceFileLoader
from pathlib import Path
import json
import sys
run = SourceFileLoader("run", str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
QUOTAS={"economy_defense":75,"score_economy":75,"score_defense":75,"ice_remote":75,
        "tight_resources":50,"runner_near_win":50,"continuation":50,"rare_or_critical":50}
def classes(w):
    opts=w["options"]
    roles={o["role"] for o in opts}
    f=set()
    for label, a, b in (("economy_defense","economy","defense"),("score_economy","score","economy"),
                        ("score_defense","score","defense")):
        if {a,b}<=roles:f.add(label)
    layer=w.get("layer") or {}
    if layer.get("legalIce",0)>=2 and layer.get("finalScoreClaims",0)>=1:
        f.add("ice_remote")
    if any((o["free"] is not None and o["free"]<=2) or
           (o["clicks"] is not None and o["clicks"]<=1) for o in opts):
        f.add("tight_resources")
    if any(o["runnerPoints"] is not None and o["runnerPoints"]>=5 for o in opts):
        f.add("runner_near_win")
    if w["kind"]=="committed":f.add("continuation")
    if roles&{"purge","ambush","punish","execution"}:f.add("rare_or_critical")
    return f

def choose(rows):
    pool={}
    for row in rows:
        if not row.get("out",{}).get("replay") or not row["job"]["extended"]:
            continue
        for w in row["out"]["windows"]:
            f=classes(w)
            if not f:continue
            id_, i, path = row["job"]["id"], w["index"], row["job"]["path"]
            history=row["out"].get("commandProofs")
            key=(id_,i,run.sha(history[:i]) if history is not None else path)
            old=pool.get(key)
            if old:
                # Same origin and exact native command prefix: one position,
                # not one per policy. Prefer the richer B receipt for replays.
                old["strata"]=sorted(set(old["strata"])|f)
                if path=="B":old["path"]="B"
            else:
                pool[key]={"id":id_,"index":i,"path":path,"strata":sorted(f)}
    result=[]
    chosen=set()
    for label, quota in sorted(QUOTAS.items(), key=lambda x:sum(x[0] in w["strata"] for w in pool.values())):
        members=[(k,v) for k,v in pool.items() if label in v["strata"] and k not in chosen]
        members.sort(key=lambda p:run.sha(["corp-quality-sample-v1",p[0]]))
        for k,w in members[:quota]:
            chosen.add(k)
            result.append({**w,"primary":label})
    counts={c:sum(x["primary"]==c for x in result) for c in QUOTAS}
    return {"quotas":QUOTAS,"primaryCounts":counts,"selected":result}
if __name__=="__main__":
    rows=[run.verify(p) for p in Path(sys.argv[1]).glob(f"quality-{sys.argv[2]}-*-result.json")]
    print(json.dumps(choose(rows),indent=2))

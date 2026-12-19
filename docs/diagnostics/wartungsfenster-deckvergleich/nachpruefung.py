import csv, json, hashlib, sys
from pathlib import Path
src, reruns, dst = map(Path, sys.argv[1:])
orig = src.read_bytes()
with src.open(newline="") as f: rows = list(csv.DictReader(f))
doc = json.loads(reruns.read_bytes())
assert doc["label"] == "nach Fix nachgespielt" and doc["verifiedProductCommit"] == "fc87083994d3325ca9000ab3e4ab5ffbac6e3b66"
assert len(rows) == 420 and len(doc["runs"]) == 4
def key(r): return (r["group"],str(r["pair"]),r["seed"])
rep = {key(r): r for r in doc["runs"]}
assert len(rep) == 4
assert set(rep) == {key(r) for r in rows if r["status"] == "runtime_failure"}
fields = [*rows[0], "herkunft", "produktcommit", "ursprungsstatus", "ursprungsaktionen", "ursprungsfehler"]
old = {key(r): dict(r) for r in rows}
for r in rows:
    initial = r["status"]
    x = rep.get(key(r))
    r.update(herkunft="eingefrorene Messung",produktcommit=doc["originalProductCommit"],ursprungsstatus=initial,ursprungsaktionen=r["actions"],ursprungsfehler="")
    if not x: continue
    assert x["replayOk"] and x["result"] == "game_result" and x["status"] == doc["label"]
    assert x["errors"] == x["runtimeFailureCount"] == x["replayErrorCount"] == 0
    assert int(r["actions"]) == x["originalAbort"]["actions"]
    r.update(herkunft=doc["label"],produktcommit=doc["verifiedProductCommit"],ursprungsfehler=x["originalAbort"]["failureCode"],
             status="valid",winner=x["winner"],actions=x["actions"],finalHash=x["finalHash"],endReason=x["endReason"],
             replayOk=True,engineErrors=0,replayErrors=0,fallback="",timeout="",lastStep="",sec="",rssMiB="",
             runnerPoints=x["points"]["runner"],corpPoints=x["points"]["corp"])
assert all(r["status"] == "valid" for r in rows)
assert src.read_bytes() == orig
with dst.open("w",newline="") as f:
    w=csv.DictWriter(f, fieldnames=fields);w.writeheader();w.writerows(rows)
for grp in ("C","D","Y"):
    def corp(rr): return sum(r["group"]==grp and r["winner"]=="corp" for r in rr)
    print(grp, "Korp-Siege vorher/nachher",corp(old.values()),corp(rows))
print("SHA256",hashlib.sha256(dst.read_bytes()).hexdigest())

"""Assemble or restore an audited public DOT-001 checkpoint without modifying game results."""
from __future__ import annotations
import argparse
import gzip
import hashlib
import json
import re
import io
import os
from pathlib import Path

SERIES = "g2-3c8970b2f5-fortwahl-v1"
BASE = "3c8970b2f5331ce51f7b590232f9f694796b2194"
PLAN_SHA = "f8052b2eadd6470f2fb9de7b17849399b5722b76a131d1563cee66e25adcddfc"
GAME_KEYS = set("lane start deckHashes calls actions applied historical measurements receipts kinds matchedReviews reviews replay result".split())
STATUS = {"completed", "timeout", "technical-error", "interrupted"}
ALLOWED_FILE = re.compile(r"(?:pilot-(?:manifest|plan)\.json|checkpoints/experiment\.json|checkpoints/journal/[0-9]{8}-(?:start|end)\.json|checkpoints/payloads/[0-9]{8}\.json|played/[a-z0-9_-]+\.json\.gz)\Z")
SHA = re.compile(r"[a-f0-9]{64}\Z")
GIT = re.compile(r"[a-f0-9]{40}\Z")
FORBIDDEN_KEY = re.compile(r"^(?:external(?:new|starts|seal|admission)|independent(?:starts|matches|evaluation|family|results)?|api[_-]?key|authorization|access[_-]?token|password|secret|private[_-]?key|local[_-]?path|raw[_-]?log|stderr|stdout)$", re.I)
FORBIDDEN_VALUE = re.compile(r"(?:corp-g2-private-checkpoint|g2-independent-|independent-starts-frozen|external-admission\.json|external-seal\.json|BEGIN (?:OPENSSH|RSA|EC) PRIVATE KEY|\b(?:github_pat_|ghp_|sk-proj-)[\w-]{12,}|(?:^|\s)(?:/workspace/|/home/|/tmp/|[A-Za-z]:[\\/]))", re.I)

def sha(data: bytes):
    return hashlib.sha256(data).hexdigest()

def walk_payload(x):
    if isinstance(x, dict):
        for k, v in x.items():
            assert not FORBIDDEN_KEY.search(k), "export:forbidden_field"
            walk_payload(v)
    elif isinstance(x, list):
        for v in x:
            walk_payload(v)
    elif isinstance(x, str):
        assert not FORBIDDEN_VALUE.search(x), "export:forbidden_value"

def parse(data: bytes):
    return json.loads(data, parse_constant=lambda _: (_ for _ in ()).throw(ValueError("nonfinite")))

def secure_files(src: Path):
    ret = {}
    for p in src.rglob("*"):
        rel = p.relative_to(src).as_posix()
        assert not p.is_symlink(), "export:symlink"
        if p.is_dir():
            assert (p.lstat().st_mode & 0o077)==0, "export:unprotected_dir"
            assert rel in {"checkpoints", "checkpoints/journal", "checkpoints/payloads", "played"} or re.fullmatch(r"compiled-[a-f0-9]{12}",rel), "export:unexpected_directory"
            continue
        if re.fullmatch(r"compiled-[a-f0-9]{12}/worker\.cjs",rel):
            continue
        assert p.is_file() and (p.lstat().st_mode & 0o077)==0, "export:unprotected_file"
        assert ALLOWED_FILE.fullmatch(rel), "export:unexpected_file"
        assert p.stat().st_size <= 64 * 1024 * 1024, "export:file_limit"
        ret[rel]=p.read_bytes()
    return ret

def envelope(b: bytes):
    x=parse(b)
    assert set(x)=={"schema","bound","data","sha256"}, "export:envelope"
    assert x["schema"]=="corp-g2-private-storage-v1" and SHA.fullmatch(x["bound"]) and SHA.fullmatch(x["sha256"]), "export:envelope_binding"
    return x

def verify_files(files):
    for n in files:
        assert ALLOWED_FILE.fullmatch(n), "export:unexpected_file"
    plan_bytes=files["pilot-plan.json"]
    assert sha(plan_bytes)==PLAN_SHA, "export:plan_hash"
    plan=parse(plan_bytes)
    assert plan["id"]==SERIES and plan["base"]==BASE and len(plan["pilot"])==80, "export:series"
    origins={x["id"]:x for x in plan["pilot"]}
    decks={d["deckId"]:d["nativeDeckHash"] for g in plan["development"].values() for d in g}
    assert len(origins)==80 and len(decks)==22, "export:development_scope"
    manifest_bytes=files["pilot-manifest.json"]
    manifest=parse(manifest_bytes)
    assert manifest.get("id",manifest.get("binding",{}).get("id"))==SERIES, "export:manifest_series"
    x=envelope(files["checkpoints/experiment.json"])
    bind=x["data"]["binding"]
    assert bind["id"]==SERIES and bind["manifestSha256"]==sha(manifest_bytes), "export:manifest_binding"
    assert x["data"]["workerBudgetSeconds"]==360000, "export:budget"
    for n,b in files.items():
        if n.endswith(".json"): walk_payload(parse(b))
    starts=sorted(k for k in files if k.endswith("-start.json"))
    known={"pilot-manifest.json","pilot-plan.json","checkpoints/experiment.json"}
    spent=0.0
    open_reservations=0
    attempts={}
    statuses={}
    results={}
    for i,n in enumerate(starts,1):
        p=f"checkpoints/journal/{i:08d}"
        assert n==p+"-start.json", "export:journal_gap"
        start=envelope(files[n])
        q=start["data"]; ident=q["identity"]; variant=ident["variant"]; origin=ident["origin"]
        assert start["bound"]==x["bound"] and set(q)=={"identity","attempt","ordinal","limitSeconds"} and set(ident)=={"origin","variant"}, "export:reservation"
        assert origin in origins and variant in {"B","T1","T2"} and q["ordinal"]==i and q["limitSeconds"]==420, "export:origin_or_variant"
        key=(origin,variant)
        assert statuses.get(key) in (None,"interrupted") and q["attempt"]==attempts.get(key,0)+1, "export:attempt_order"
        attempts[key]=q["attempt"]
        known.add(n)
        end=p+"-end.json"
        if end not in files:
            assert key not in statuses or statuses[key]=="interrupted", "export:orphan_attempt"
            spent+=q["limitSeconds"]
            open_reservations+=1
            statuses[key]="open"
            continue
        res=f"checkpoints/payloads/{i:08d}.json"
        pbytes=files[res]
        header=envelope(files[end]); payload=envelope(pbytes)
        assert header["bound"]==payload["bound"]==x["bound"], "export:attempt_envelope"
        h,b=header["data"],payload["data"]
        assert h["payloadSha256"]==sha(pbytes) and {k:v for k,v in b.items() if k!="data"}=={k:v for k,v in h.items() if k!="payloadSha256"}, "export:payload_binding"
        status=b["status"]; seconds=b["workerSeconds"]; data=b["data"]
        assert status in STATUS and b["identity"]==ident and b["attempt"]==q["attempt"], "export:result_scope"
        assert isinstance(seconds,(int,float)) and 0<=seconds<=420 and (status!="interrupted" or seconds==420), "export:worker_seconds"
        known.update({end,res})
        spent+=seconds
        statuses[key]=status
        results[key]=data
        if data and data.get("ok"):
            assert status=="completed", "export:unclosed_played"
            art=data["artifact"]
            name=f"played/{origin}-{variant.lower()}-{q['attempt']}.json.gz"
            assert art["file"]==name.removeprefix("played/"), "export:artifact_name"
            raw=files[name]
            assert art["size"]==len(raw) and art["sha256"]==sha(raw), "export:artifact_bytes"
            with gzip.GzipFile(fileobj=io.BytesIO(raw)) as z:
                decoded=z.read(128 * 1024 * 1024 + 1)
            assert len(decoded)<=128 * 1024 * 1024, "export:gzip_limit"
            game=parse(decoded)
            assert set(game)==GAME_KEYS, "export:unexpected_game_field"
            walk_payload(game)
            assert game["start"]==origins[origin] and game["lane"]==("B" if variant=="B" else "T"), "export:game_binding"
            assert game["result"]==data["result"] and game["result"]["replayOk"] is True, "export:game_result_binding"
            assert game["deckHashes"]=={side:decks[origins[origin][side]] for side in ("corp","runner")}, "export:deck_hash"
            known.add(name)
        else:
            assert status!="completed", "export:missing_played"
            if data is not None:
                assert isinstance(data.get("error"),dict) and set(data["error"])=={"name","message"}, "export:unsafe_failure"
                assert all(isinstance(v,str) and re.fullmatch(r"[a-zA-Z0-9_:-]{1,140}",v) for v in data["error"].values()), "export:failure_text"
    done=[]
    for o in plan["pilot"]:
        origin=o["id"]
        b=results.get((origin,"B"))
        target_count=len((b.get("selection") or {}).get("selected",[])) if b and b.get("ok") and b["result"]["winner"] else 0
        assert target_count <= o["alternatives"], "export:too_many_targets"
        allowed=tuple(f"T{j}" for j in range(1,target_count+1))
        assert not any((origin,k) in statuses and k not in allowed for k in ("T1","T2")), "export:unselected_target"
        final=lambda v: statuses.get((origin,v)) in {"completed","timeout","technical-error"}
        if final("B") and all(final(k) for k in allowed): done.append(origin)
    assert done==[o["id"] for o in plan["pilot"][:len(done)]], "export:not_completed_prefix"
    assert known==files.keys(), "export:unreferenced_file"
    assert spent<=360000, "export:worker_budget"
    return {"id":SERIES,"manifestSha256":sha(manifest_bytes),"binding":x["bound"],
            "journalNumber":len(starts),"completedOrigins":len(done),"workerSeconds":spent,"openReservations":open_reservations,"closedWays":sum(s not in {"open","interrupted"} for s in statuses.values())}

def write_stage(src: Path, out: Path, controller: str, completed: int, restored: bool, next_step: str):
    assert not out.exists() and GIT.fullmatch(controller) and 0<=completed<=80 and re.fullmatch(r"[a-z0-9_-]{1,80}",next_step), "export:stage_options"
    files=secure_files(src)
    index=verify_files(files)
    assert index["completedOrigins"]==completed, "export:unproven_completed_count"
    assert parse(files["pilot-manifest.json"])["controllerCommit"]==controller, "export:controller_mismatch"
    index.update(controllerCommit=controller,firstRestoreVerified=restored,nextStep=next_step)
    files["index.json"]=(json.dumps(index,ensure_ascii=False,indent=2)+"\n").encode()
    files["SHA256SUMS"]="".join(f"{sha(v)}  {k}\n" for k,v in sorted(files.items())).encode()
    out.mkdir(mode=0o700,parents=False)
    for k,v in files.items():
        path=out/k
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(v)
    return index

def restore_stage(src: Path, out: Path):
    assert not out.exists(), "restore:destination_exists"
    fs={}
    for p in src.rglob("*"):
        assert not p.is_symlink(), "restore:symlink"
        if p.is_file(): fs[p.relative_to(src).as_posix()]=p.read_bytes()
    listed=fs.pop("SHA256SUMS")
    assert listed=="".join(f"{sha(v)}  {k}\n" for k,v in sorted(fs.items())).encode(), "restore:sha256sums"
    idx=parse(fs.pop("index.json"))
    derived=verify_files(fs)
    assert all(idx.get(k)==v for k,v in derived.items()), "restore:index_binding"
    assert idx["controllerCommit"]==parse(fs["pilot-manifest.json"])["controllerCommit"], "restore:controller_mismatch"
    out.mkdir(mode=0o700,parents=False)
    for k,v in fs.items():
        p=out/k
        p.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
        with p.open("xb") as f:
            p.chmod(0o600)
            f.write(v)
            f.flush()
            os.fsync(f.fileno())
    for sub in sorted((p for p in out.rglob("*") if p.is_dir()),reverse=True)+[out]:
        sub.chmod(0o700)
        fd=os.open(sub,os.O_RDONLY|os.O_DIRECTORY)
        try: os.fsync(fd)
        finally: os.close(fd)
    return idx

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("mode",choices=("stage","restore"))
    cli.add_argument("source",type=Path)
    cli.add_argument("output",type=Path)
    cli.add_argument("--controller")
    cli.add_argument("--completed",type=int)
    cli.add_argument("--restored",action="store_true")
    cli.add_argument("--next",default="restore")
    a=cli.parse_args()
    if a.mode=="stage":
        assert a.controller is not None and a.completed is not None, "export:stage_required_arguments"
        result=write_stage(a.source,a.output,a.controller,a.completed,a.restored,a.next)
    else:
        result=restore_stage(a.source,a.output)
    print(json.dumps(result,ensure_ascii=False,indent=2))

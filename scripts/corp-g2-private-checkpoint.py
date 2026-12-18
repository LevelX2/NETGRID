#!/usr/bin/env python3
"""Make a consistent read-only backup of the completed prefix of the private G2 ledger."""
import argparse, hashlib, json, os, re, stat, zipfile
from pathlib import Path, PurePosixPath
static_names = (
    "sealed-manifest.json external-seal.json external-admission.json family-plan.json "
    "development-starts.json independent-starts-frozen.json empirical-package-trees.json "
    "diagnostic-accounting.json approved-budget.json frozen-model.json internal-validation.json "
    "zero-control.json restore-verified.json training-feature-rows.json pilot-aggregates.json "
    "training-aggregates.json evaluation-aggregates.json aggregates.json status.json "
    "source-diff.patch reproduction-diff.patch diagnostic-ledger.log seal.log "
    "cloud-loss-accounting.json checkpoints/experiment.json").split()
diag = re.compile(r"(diagnostics/(summary.json|jobs.jsonl|SHA256SUMS|quality-broad-(123|136|231).sealed.json))\Z")
names = re.compile(r"[a-z0-9_-]+-[a-z0-9_-]+-[0-9]+\.json\.gz\Z")
os.umask(0o077)
p = argparse.ArgumentParser(description=__doc__)
p.add_argument("source", type=Path)
p.add_argument("archive", type=Path)
p.add_argument("--readme", type=Path)
p.add_argument("--report", type=Path)
p.add_argument("--restore", type=Path)
a = p.parse_args()
r = a.source.resolve(strict=True)
out = a.archive.resolve()
if out.is_relative_to(r) or out.exists() or any((q/".git"/"HEAD").is_file() or (q/".git").is_file() for q in out.parents):
    raise ValueError("archive must be new and outside a checkout/private input")
def load(rel):
    x = r / rel
    if not x.is_file() or not x.resolve(strict=True).is_relative_to(r) or x.is_symlink():
        raise ValueError("not a bound private file")
    return x.read_bytes()
sha = lambda b: hashlib.sha256(b).hexdigest()
files = {name: load(name) for name in static_names if (r/name).exists()}
for path in sorted((r/"diagnostics").glob("*")):
    rel = str(path.relative_to(r))
    if diag.fullmatch(rel): files[rel] = load(rel)
replays = 0
last = 0
for i in range(1,100000):
    prefix=f"{i:08d}"
    s=f"checkpoints/journal/{prefix}-start.json"
    e=f"checkpoints/journal/{prefix}-end.json"
    d=f"checkpoints/payloads/{prefix}.json"
    if not (r/e).is_file(): break
    for name in s,e,d: files[name]=load(name)
    if sha(files[d]) != json.loads(files[e])['data']['payloadSha256']:
        raise ValueError("invalid ledger payload")
    record=json.loads(files[d])["data"]["data"] or {}
    if "artifact" in record:
        proof=record["artifact"]
        if not names.fullmatch(proof["file"]): raise ValueError("unexpected proof filename")
        name="played/"+proof["file"]
        raw=load(name)
        if len(raw)!=proof["size"] or sha(raw)!=proof["sha256"]: raise ValueError("invalid game proof")
        files[name]=raw; replays+=1
    last=i
fallback_readme=f"""# NETGRID Corporation G2 – private Zwischensicherung
Die Sicherung enthält nur das lückenlos abgeschlossene Ledger-Präfix: {last} Einträge, {replays} Partiebelege. Kein Modellfit und keine Freigabe aufgrund dieser Sicherung behauptet. Der externe Schlüssel ist nicht enthalten. Die empirische Basis ist mit reproduction-diff.patch und sealed-manifest.json gebunden. Aus Git-Basis 8ddc8722618300180bcd44b3a3499eef849d2aac nachbauen; Node 24.24.0 und pnpm 10.33.2. Danach node --import tsx scripts/corp-g2-run.mts restore <Privatverzeichnis>, anschließend status und fortsetzen gemäß Runbook. Einen neueren aktiven Lauf nicht überschreiben.
"""
files["README.md"]=(a.readme.read_bytes() if a.readme else fallback_readme.encode())
files["docs/Berichte/NETGRID-Corp-G2-Bericht.md"]=(a.report.read_bytes() if a.report else b'# Zwischenstand\nKeine Schlussfolgerung zur Spielstaerke. Rohdaten nie in Git veroeffentlichen.\n')
files["SHA256SUMS"]="".join(f"{sha(v)}  {k}\n" for k,v in sorted(files.items())).encode()
tmp=out.with_name(out.name+".partial")
with zipfile.ZipFile(tmp,"x",compression=zipfile.ZIP_DEFLATED) as z:
    for k,v in sorted(files.items()):
        zi=zipfile.ZipInfo(k)
        zi.external_attr=(stat.S_IFREG|0o600)<<16
        zi.compress_type=zipfile.ZIP_DEFLATED
        z.writestr(zi,v)
with zipfile.ZipFile(tmp) as z:
    if z.testzip() is not None or len(z.namelist())!=len(files) or set(z.namelist())!=set(files):
        raise ValueError("ZIP format verification failed")
    if a.restore: a.restore.mkdir(mode=0o700,parents=False,exist_ok=False)
    for k,v in files.items():
        key=PurePosixPath(k)
        if key.is_absolute() or ".." in key.parts or z.read(k)!=v: raise ValueError("ZIP content verification failed")
        if a.restore:
            dst=a.restore.joinpath(*key.parts); dst.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
            with dst.open("xb") as f: f.write(v)
os.link(tmp,out); tmp.unlink()
print(json.dumps({"ledger":last,"games":replays,"sha256":sha(out.read_bytes()),"bytes":out.stat().st_size,"payloads":len(files)-1}))

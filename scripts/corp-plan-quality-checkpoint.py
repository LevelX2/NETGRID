"""Append-only delta backups of verified seals, with no duplicate extracts."""
import hashlib
from importlib.machinery import SourceFileLoader
import json
from pathlib import Path
import re
import sys
from zipfile import ZIP_DEFLATED, ZipFile

run=SourceFileLoader("run",str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
INDEX="delta-index.json"
ALLOWED=re.compile(r"(pilot|broad|rare)-manifest\.json|parallel-benchmark\.json|quality-(pilot|broad|rare)-[0-9]{3}-[AB]-(observed|control|native-deep|counterproof)-result\.json|quality-(broad|rare)-[0-9]{3}-[AB]-(observed|counterproof|native-deep)-result-[0-9]{3}\.reservation\.json")
OBSERVED=re.compile(r"quality-(pilot|broad|rare)-[0-9]{3}-[AB]-(observed|control)-result\.json")
def sha(b):
    return hashlib.sha256(b).hexdigest()
def all_index(path):
    with ZipFile(path) as z:
        names=z.namelist()
        if INDEX in names:return json.loads(z.read(INDEX))["index"]
        return {n:sha(z.read(n)) for n in names if ALLOWED.fullmatch(n)}
def seal_payload(data):
    o=json.loads(data)
    assert run.sha(o["row"])==o["sha256"]
def verify(p, prior):
    baseline=all_index(prior)
    with ZipFile(p) as z:
        m=json.loads(z.read(INDEX))
        assert m["previousArchiveSha256"]==sha(Path(prior).read_bytes())
        assert all(m["index"].get(k)==v for k,v in baseline.items())
        expected=set(m["index"])-set(baseline)
        assert set(z.namelist())==expected|{INDEX} and len(z.namelist())==len(expected)+1
        for n in expected:
            assert ALLOWED.fullmatch(n)
            b=z.read(n)
            assert sha(b)==m["index"][n]
            seal_payload(b)
        return m
def main():
    op=sys.argv[1]
    if op=="pack-full":
        src,dest=map(Path,sys.argv[2:4])
        files=[p for p in sorted(src.iterdir()) if ALLOWED.fullmatch(p.name)]
        with ZipFile(dest,"x",ZIP_DEFLATED,compresslevel=9) as z:
            for p in files:
                b=p.read_bytes();seal_payload(b)
                z.writestr(p.name,b)
        with ZipFile(dest) as z:
            assert z.testzip() is None and not (set(z.namelist())-{p.name for p in files})
        print(sum(bool(OBSERVED.fullmatch(p.name)) for p in files),sha(dest.read_bytes()),len(files))
    elif op=="pack":
        src,dest,prior=map(Path,sys.argv[2:5]); prev_file_id=sys.argv[5]
        baseline=all_index(prior)
        payload={p.name:p.read_bytes() for p in sorted(src.iterdir())
                 if ALLOWED.fullmatch(p.name) and p.name not in baseline}
        idx={**baseline,**{n:sha(b) for n,b in payload.items()}}
        meta={"previousArchiveSha256":sha(prior.read_bytes()),"previousBackingFileId":prev_file_id,"index":idx}
        with ZipFile(dest,"x",ZIP_DEFLATED,compresslevel=9) as z:
            z.writestr(INDEX,json.dumps(meta,sort_keys=True))
            for n,b in payload.items():z.writestr(n,b)
        verify(dest,prior)
        print(sum(bool(OBSERVED.fullmatch(n)) for n in idx),sha(dest.read_bytes()),len(payload))
    elif op=="verify":
        p, prior=map(Path,sys.argv[2:4]); m=verify(p,prior)
        print(sum(bool(OBSERVED.fullmatch(n)) for n in m["index"]))
    elif op=="restore":
        target=Path(sys.argv[2]);target.mkdir(mode=0o700,exist_ok=True)
        previous=None
        for a in map(Path,sys.argv[3:]):
            if previous:verify(a,previous)
            else:
                with ZipFile(a) as z:
                    assert INDEX not in z.namelist()
            with ZipFile(a) as z:
                for n in z.namelist():
                    if n==INDEX:continue
                    assert ALLOWED.fullmatch(n)
                    p=target/n;b=z.read(n);seal_payload(b)
                    if p.exists():assert p.read_bytes()==b
                    else:
                        with p.open("xb") as f:f.write(b)
            previous=a
    else:raise ValueError(op)
if __name__=="__main__":
    main()

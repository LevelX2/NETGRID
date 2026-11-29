"""Materialize only byte-bound inputs for the one C22 P10 R3 countertrial.

No game, registry, server, Studio or integration operation is implemented here.
Run once without arguments, then use --verify for read-only preservation checks.
"""

import hashlib
import json
from pathlib import Path
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parent.parent
EXPECTED_ROOT = Path("C:/Users/Lui/.codex/worktrees/c22-p10-r3-four-game-preparation-r2-20261129/NETGRID")
AUTHOR = Path("C:/Users/Lui/.codex/worktrees/c22-paid-profile-reserve-fix-20261129/NETGRID")
CORE = Path("C:/Users/Lui/.codex/worktrees/c22-maintenance-core/NETGRID")
PEER = Path("C:/Users/Lui/.codex/worktrees/c22-p10-peer-r3-20261129/NETGRID")
BASE = "5b751d47e732f1514978fd5a2717a540ec7225a4"
BRANCH = "codex/c22-p10-r3-four-game-preparation-r2-20261129"
LOCAL = ROOT / "data/local/c22-p10-r3-four-game-preparation-r2"
FREEZE = AUTHOR / "data/local/c22-paid-profile-reserve-fix/freeze-p10-r3"
MANIFEST_SHA = "7340e3a622fa70b4e7aec3c6588c1926ade74dffa4fd909e4649ef23bd25446c"
PEER_SHA = "f84274332abf375ddbee25c502f3e2130b6ca32757ebcadce804320ecc212bb8"
P8 = "docs/Berichte/Setdesign-Floodgate-Maintenance-Countertrial-P8-2026-11-29"


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def digest(path):
    result = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            result.update(chunk)
    return result.hexdigest()


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def bound(path, expected):
    require(path.is_file() and not path.is_symlink(), f"Missing/nonregular input: {path}")
    actual = digest(path)
    require(actual == expected, f"Input drift: {path}: {actual} != {expected}")
    return {"path": str(path), "sha256": actual, "bytes": path.stat().st_size}


def verify_inventory(root, inventory):
    for entry in inventory:
        candidate = (root / entry["path"]).resolve()
        require(candidate.is_relative_to(root.resolve()), f"Unsafe inventory path: {entry['path']}")
        bound(candidate, entry["sha256"])
        require(candidate.stat().st_size == entry["bytes"], f"Size drift: {candidate}")


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


require(ROOT == EXPECTED_ROOT, "Wrong checkout")
require(git("branch", "--show-current") == BRANCH, "Wrong branch")
subprocess.run(["git", "merge-base", "--is-ancestor", BASE, "HEAD"], cwd=ROOT, check=True)
manifest_ref = bound(FREEZE / "manifest.json", MANIFEST_SHA)
manifest = read(FREEZE / "manifest.json")
require(manifest["commit"] == BASE, "Wrong author commit")
inventory_ref = bound(AUTHOR / manifest["productInventory"]["path"], manifest["productInventory"]["sha256"])
inventory = read(Path(inventory_ref["path"]))
require(len(inventory) == 5109, "Wrong product source count")
peer_path = PEER / "data/local/c22-p10-r3-independent/peer-review-r3.json"
peer_ref = bound(peer_path, PEER_SHA)
peer = read(peer_path)
require(peer["status"] == "accepted" and peer["sourceAudit"]["manifestSHA256"] == MANIFEST_SHA,
        "Peer is not accepted for this exact freeze")
require(peer["sourceAudit"]["commit"] == BASE, "Peer commit mismatch")
protected_path = AUTHOR / "data/local/c22-paid-profile-reserve-fix/r2-protected-evidence.json"
protected = read(protected_path)
require(len(protected) == 1107, "Wrong protected original evidence count")
protected_ref = bound(protected_path, next(f["sha256"] for f in manifest["files"]
                                        if f["path"] == "data/local/c22-paid-profile-reserve-fix/r2-protected-evidence.json"))
verify_inventory(CORE, protected)
bound(Path(manifest["originalR2Manifest"]["path"]), manifest["originalR2Manifest"]["sha256"])
bound(Path(manifest["originalR2Peer"]["path"]), manifest["originalR2Peer"]["sha256"])
verify_inventory(AUTHOR, inventory)

if sys.argv[1:] == ["--verify"]:
    provenance = read(LOCAL / "input-provenance.json")
    for entry in provenance["copiedInputs"]:
        bound(Path(entry["source"]["path"]), entry["source"]["sha256"])
        bound(ROOT / entry["destination"], entry["source"]["sha256"])
    verify_inventory(ROOT, inventory)
    print(json.dumps({"status": "verified", "productSources": len(inventory),
                      "protectedOriginals": len(protected), "gamesStarted": 0, "registryOperations": 0}))
    sys.exit(0)

require(not sys.argv[1:], "Only --verify is supported")
require(not LOCAL.exists(), "Preparation inputs already exist; use --verify")
archive_ref = bound(AUTHOR / manifest["archive"]["path"], manifest["archive"]["sha256"])
LOCAL.mkdir(parents=True)
copied = []
materialized = []


def copy_input(source, destination, expected):
    source_ref = bound(source, expected)
    target = ROOT / destination
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("xb") as output:
        output.write(source.read_bytes())
    bound(target, expected)
    copied.append({"source": source_ref, "destination": destination})


with zipfile.ZipFile(Path(archive_ref["path"])) as archive:
    names = archive.namelist()
    require(len(names) == len(set(names)) == 5139, "Duplicate/wrong archive members")
    require(set(names) == {f["path"] for f in manifest["files"]}, "Archive inventory mismatch")
    for entry in manifest["files"]:
        data = archive.read(entry["path"])
        require(len(data) == entry["bytes"] and hashlib.sha256(data).hexdigest() == entry["sha256"],
                f"Frozen archive member drift: {entry['path']}")
    for entry in inventory:
        target = (ROOT / entry["path"]).resolve()
        require(target.is_relative_to(ROOT), "Unsafe materialization path")
        if not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as output:
                output.write(archive.read(entry["path"]))
            materialized.append({**entry, "originArchive": archive_ref,
                                 "originMember": entry["path"]})
        bound(target, entry["sha256"])
verify_inventory(ROOT, inventory)
inputs = "data/local/c22-p10-r3-four-game-preparation-r2/inputs"
for source, name, expected in [
    (FREEZE / "manifest.json", "freeze-p10-r3.manifest.json", MANIFEST_SHA),
    (Path(inventory_ref["path"]), "product-source-inventory.json", inventory_ref["sha256"]),
    (peer_path, "peer-review-r3.json", PEER_SHA),
    (CORE / P8 / "assignment.json", "p8-assignment.json", "f72110697bd62ff71609726e6a78b83001b2283df0732fffcc5f81735b268797"),
    (CORE / P8 / "source-manifest.json", "p8-source-manifest.json", "2bc36d1ea961bf05572dff2f30d0ba7e70af26937d8909713727a209828a95ef"),
    (CORE / "docs/Berichte/Setdesign-Floodgate-Maintenance-2026-11-28/assignment.json", "original-assignment.json", "53f937a8834192a6c8d8a0303e80044c1c6408678353a523ba2de06bffe4ea19"),
    (protected_path, "protected-original-evidence.json", protected_ref["sha256"]),
    (Path(manifest["originalR2Manifest"]["path"]), "freeze-p10-r2.manifest.json", manifest["originalR2Manifest"]["sha256"]),
    (Path(manifest["originalR2Peer"]["path"]), "peer-review-p10-r2.json", manifest["originalR2Peer"]["sha256"]),
]:
    copy_input(source, f"{inputs}/{name}", expected)
provenance = {"schemaVersion": "netgrid.c22-p10-r3-countertrial-input-provenance.v1",
              "baseCommit": BASE, "authorManifest": manifest_ref, "authorArchive": archive_ref,
              "acceptedPeer": peer_ref, "copiedInputs": copied, "materializedProductSources": materialized,
              "all5139FrozenArchiveMembersPhysicallyVerified": True,
              "all5109ProductSourcesExactInOwnCheckout": True,
              "protectedOriginalInventory": protected_ref, "protectedOriginalEvidenceVerified": 1107,
              "protectedOriginalBytes": sum(f["bytes"] for f in protected),
              "originalR2ManifestAndPeerExact": True, "gamesStarted": 0, "registryOperations": 0}
with (LOCAL / "input-provenance.json").open("x", encoding="utf-8", newline="\n") as output:
    output.write(json.dumps(provenance, ensure_ascii=False, indent=2) + "\n")
print(json.dumps({"status": "inputs_prepared", "productSources": len(inventory),
                  "materializedMissingProductSources": len(materialized), "copiedInputs": len(copied),
                  "protectedOriginals": len(protected), "gamesStarted": 0, "registryOperations": 0}))

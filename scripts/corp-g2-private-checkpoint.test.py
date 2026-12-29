import hashlib, json, os, pathlib, subprocess, sys, tempfile, unittest, zipfile

CLI = pathlib.Path(__file__).with_name("corp-g2-private-checkpoint.py")


class CheckpointTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name)
        self.src = self.root / "private"
        self.src.mkdir(mode=0o700)
        self.out = self.root / "checkpoint.zip"
        self.fresh = self.root / "restored"
        self.put("sealed-manifest.json", b"{}")
        self.put("checkpoints/experiment.json", b"{}")
        self.put("checkpoints/journal/00000001-start.json", b"{}")
        proof = self.put("played/example-b-1.json.gz", b"sample")
        artifact = {"file": "example-b-1.json.gz", "size": len(proof), "sha256": self.sha(proof)}
        p = self.put("checkpoints/payloads/00000001.json",
                     json.dumps({"data": {"data": {"artifact": artifact}}}).encode())
        self.put("checkpoints/journal/00000001-end.json",
                 json.dumps({"data": {"payloadSha256": self.sha(p)}}).encode())
        self.put("checkpoints/journal/00000002-start.json", b"{}")
        self.put("experiment-key.json", b"must not be archived")
        self.put("notes.txt", b"unrelated")

    def put(self, rel, raw):
        f = self.src / rel
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(raw)
        return raw

    @staticmethod
    def sha(raw):
        return hashlib.sha256(raw).hexdigest()

    def run_cli(self, *args):
        return subprocess.run([sys.executable, CLI, self.src, self.out, *args],
                              capture_output=True, check=False)

    def test_roundtrip_does_not_include_open_jobs_or_keys(self):
        p = self.run_cli("--restore", self.fresh)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertEqual(json.loads(p.stdout)["ledger"], 1)
        with zipfile.ZipFile(self.out) as f:
            proof_name = "played/example-b-1.json.gz"
            self.assertEqual(
                (f.read(proof_name), (self.fresh / proof_name).read_bytes()),
                (b"sample", b"sample"),
            )
            self.assertNotIn("checkpoints/journal/00000002-start.json", f.namelist())
            self.assertNotIn("experiment-key.json", f.namelist())
            self.assertNotIn("notes.txt", f.namelist())
            self.assertEqual(f.read("SHA256SUMS"), (self.fresh/"SHA256SUMS").read_bytes())

    def test_corrupt_proof_does_not_create_archive(self):
        self.put("played/example-b-1.json.gz", b"changed")
        p = self.run_cli()
        self.assertNotEqual(p.returncode, 0)
        self.assertFalse(self.out.exists())

    def test_existing_archive_not_overwritten(self):
        self.out.write_bytes(b"untouched")
        self.assertNotEqual(self.run_cli().returncode, 0)
        self.assertEqual(self.out.read_bytes(), b"untouched")


if __name__ == "__main__":
    unittest.main()

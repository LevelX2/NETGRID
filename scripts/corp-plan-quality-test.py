from importlib.machinery import SourceFileLoader
from pathlib import Path
import json
import sys
import tempfile
from types import SimpleNamespace
from unittest.mock import patch
import unittest
run=SourceFileLoader("run",str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
class Tests(unittest.TestCase):
    def test_freeze(self):
        p=list(run.jobs("pilot"))
        b=list(run.jobs("broad"))
        self.assertEqual(len(p),32)
        self.assertEqual(len(b),480)
        self.assertEqual(len({j["seed"] for j in b}),240)
        self.assertTrue({j["seed"] for j in p}.isdisjoint({j["seed"] for j in b}))
        for j in (x for x in p if not x["extended"]):
            self.assertIn({**j,"extended":True},p)
    def test_seal(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"seal.json"
            run.seal(p,{"a":1})
            self.assertEqual(run.verify(p),{"a":1})
            with self.assertRaises(FileExistsError):
                run.seal(p,{"a":2})
            self.assertEqual(run.verify(p),{"a":1})
            p.write_bytes(p.read_bytes().replace(b'"a":1',b'"a":9'))
            with self.assertRaises(AssertionError):
                run.verify(p)
    def test_outcome_blind_same_prefix_is_one_position(self):
        sample=SourceFileLoader("sample",str(Path(__file__).with_name("corp-plan-quality-sample.py"))).load_module()
        opts=[{"role":role,"free":3,"clicks":2,"runnerPoints":4} for role in ("economy","defense")]
        rows=[]
        for path in "AB":
            rows.append({"job":{"id":"synthetic-check","path":path,"extended":True},
                         "out":{"replay":True,"winner":"corp","commandProofs":["same"],
                                "windows":[{"index":1,"options":opts,"kind":"plan"}]}})
        a=sample.choose(rows)
        self.assertEqual(len(a["selected"]),1)
        self.assertEqual(a["selected"][0]["path"],"B")
        rows[0]["out"]["winner"]="runner"
        self.assertEqual(a,sample.choose(rows))

    def test_evidence_keeps_initial_and_supplemental_denominators_separate(self):
        evidence=SourceFileLoader("evidence",str(Path(__file__).with_name("corp-plan-quality-evidence.py"))).load_module()
        def position(id_, n):
            return {"selection":{"id":id_,"index":1,"primary":"synthetic"},
                    "nativeNodes":n,"distinctLegalIceInstallStartsNotInSharedOffer":n,
                    "competingNativeScoringPaths":0,"limits":{"nodes":1}}
        initial, supplement = position("first", 2), position("extra", 3)
        result=evidence.summarize_panel([{"status":"verified","positions":[initial,supplement],"wallSeconds":1}],
                                        {("first",1)}, {("extra",1)})
        self.assertEqual(result["initial"]["missingLegalIceStarts"],2)
        self.assertEqual(result["supplement"]["missingLegalIceStarts"],3)
        self.assertEqual(result["originsAttempted"],1)
        with self.assertRaises(ValueError):
            evidence.summarize_panel([{"status":"verified","positions":[supplement],"wallSeconds":1}],
                                     {("first",1)}, set())

    def test_observational_panel_does_not_invent_winner_or_reg_eligibility(self):
        evidence=SourceFileLoader("evidence_panel",str(Path(__file__).with_name("corp-plan-quality-evidence.py"))).load_module()
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            for path, valid in (("A", False), ("B", True)):
                run.seal(root/f"limited-{path}-observed-result.json", {
                    "out":{"valid":valid,"replay":True,"windows":[{"index":4,"free":False,
                           "options":[],"layer":{"legalIce":3}}]}})
            sample=[{"id":"limited","path":path,"index":4,"primary":"p"} for path in "AB"]
            result=evidence.analyze_observational_panel(root,sample)
            self.assertEqual(result["positions"],2)
            p=result["byPrimary"]["p"]
            self.assertEqual(p["terminallyUnscored"],1)
            self.assertEqual(p["finalPortfolioUnobserved"],1)
            self.assertEqual(p["portfolio:0"],1)
            self.assertEqual(p["hasNativeIceEntry"],2)

    def test_supplement_runner_seals_distinct_origins_and_resumes(self):
        deep=SourceFileLoader("deep",str(Path(__file__).with_name("corp-plan-quality-deep.py"))).load_module()
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            sample=root/"supplement-private.json"
            selected=[{"id":i,"index":1,"path":"B","primary":"synthetic"} for i in ("one","two")]
            sample.write_text(json.dumps({"selected":selected,"consideredNewDecks":list(range(9))}))
            run.seal(root/"parallel-benchmark.json", {"admissible":True,"lanes":[]})
            for k in range(6):
                run.seal(root/f"{k}-counterproof-result.json", {"status":"executed","wallSeconds":0,
                         "counterproof":{"usage":{"maxRSS":10}}})
            for s in selected:
                run.seal(root/(s["id"]+"-B-observed-result.json"), {"status":"executed","wallSeconds":0,
                         "job":{"id":s["id"]}, "out":{"valid":True,"equivalent":"same","windows":[
                            {"index":1,"options":[],"free":True,"selected":None}]}})
            def replay(argv, **kwargs):
                selected_indices=json.loads(argv[-1])["probeIndices"]
                return SimpleNamespace(returncode=0,stdout=json.dumps({"valid":True,"equivalent":"same",
                    "probes":{i:{"attempted":1,"effects":[],"limits":[]} for i in selected_indices}}))
            with patch.object(sys,"argv",["deep",d,__file__,str(sample),"supplement-auto"]), patch.object(deep.subprocess,"run",side_effect=replay) as calls:
                deep.main()
                self.assertEqual(calls.call_count,2)
                deep.main()
                self.assertEqual(calls.call_count,2)
            for i in ("one","two"):
                self.assertTrue(run.verify(root/(i+"-B-native-deep-result.json"))["reservation"])
                self.assertEqual(run.verify(root/(i+"-B-native-deep-result.json"))["positions"][0]["selection"]["id"],i)

if __name__=="__main__":
    unittest.main()

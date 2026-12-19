import unittest
from report import metric, reference

class DeckReportChecks(unittest.TestCase):
    def row(self, **kw):
        return dict(dict(netCredits=4,economicClicks=2,completeTurns=2,turnsWithoutProgress=1,
                         plays=3,turns=3,tempo=2,win=0), **kw)

    def test_reference_expected_metrics(self):
        self.assertEqual(len(reference()), 140)

    def test_missing_attribution_removes_only_economic_denominator(self):
        out=metric([self.row(economicClicks=None,netCredits=None,tempo=None,win=1),
                    self.row()])
        self.assertEqual((out["n"],out["nEconomy"],out["economy"],out["economySensitivity"]),(2,1,2,2))
        self.assertEqual((out["nFlow"],out["flow"],out["dispersion"]),(2,50,0))
        self.assertEqual((out["tempo"],out["never"],out["winWithoutTempo"]),(None,1,1))

    def test_sensitivity_handles_separate_agenda_costs(self):
        v=metric([self.row(agendaSensitivityCredits=-1,agendaSensitivityClicks=1)])
        self.assertEqual(v["economy"],2)
        self.assertEqual(v["economySensitivity"],1)

if __name__=="__main__":
    unittest.main()

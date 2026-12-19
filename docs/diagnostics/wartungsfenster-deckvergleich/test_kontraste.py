import unittest
from fractions import Fraction
from kontraste import weighted

class KontrasteTest(unittest.TestCase):
    def row(self,o,flow,tempo):
        return dict(opponent=o,completeTurns=10,turnsWithoutProgress=10-flow/10,turns=11,plays=11,tempo=tempo,win=0)
    def test_cells_have_historical_weight_and_weighted_median(self):
        r=weighted([(self.row("x",20,2),Fraction(10)),(self.row("y",80,None),Fraction(5)),(self.row("y",80,None),Fraction(5))])
        self.assertAlmostEqual(r["flow"],50)
        self.assertAlmostEqual(r["dispersion"],30)
        self.assertEqual(r["coverageFlow"],20)
        self.assertIsNone(r["tempo"])
    def test_empty_denominators_stay_absent(self):
        r=weighted([])
        self.assertIsNone(r["economy"])
        self.assertIsNone(r["dispersion"])
        self.assertEqual(r["coverageFlow"],0)

if __name__=="__main__":
    unittest.main()

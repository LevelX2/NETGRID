import unittest

import numpy as np

from models import boosting, logistic, predict, prepare
from metrics import auc, paired, summary, weights
from study import decide, fit, Positions, digest, run


class ForecastTests(unittest.TestCase):
    def test_equal_game_weights_ties_and_single_class(self):
        y = np.array([0., 0., 0., 1.])
        g = np.array([0, 0, 0, 1])
        w = weights(g)
        self.assertAlmostEqual(w @ y / w.sum(), .5)
        self.assertEqual(auc(y, np.ones(4), w), .5)
        self.assertAlmostEqual(auc(y, np.array([0., 0., .5, .5]), w), 5 / 6)
        self.assertIsNone(auc(np.ones(4), y, w))
        result = summary(y, {"p": np.ones(4)}, g)
        self.assertAlmostEqual(result["scores"]["p"]["brier"], .5)
        self.assertAlmostEqual(result["scores"]["p"]["ece"], .5)

    def test_hidden_and_later_values_do_not_reach_training(self):
        names = ["turnSerial", "runnerPoints", "corpPoints", "corpCredits",
                 "runnerCredits", "remoteEventShare"]
        games = [dict(split="train", corpWin=i % 2, rows=[
            dict(first=True, open=True, x=[0, 0, 0, 1, 2, None]),
            dict(first=False, open=True, x=[0, 0, i % 2, 1, 2, 0])])
                 for i in range(12)]
        data = dict(games=games, predictors=names)
        observed = fit(Positions(data, "train"))
        games.append(dict(split="validation", corpWin=1, rows=[]))
        for game in games[:-1]:
            game["rows"][0]["future"] = 1
            game["rows"][1]["x"][2] = 100
        self.assertEqual(digest(observed), digest(fit(Positions(data, "train"))))
        x = prepare(games[0]["rows"], names, names)
        self.assertEqual(x[:, -1].tolist(), [1., 0.])
        games[0]["rows"][0]["x"][2] = None
        with self.assertRaises(ValueError):
            prepare(games[0]["rows"], names, names)

    def test_empty_assessment_and_stale_lock(self):
        names = ["turnSerial", "runnerPoints", "corpPoints", "corpCredits",
                 "runnerCredits", "remoteEventShare"]
        data = dict(games=[], predictors=names, limit=200)
        for i in range(12):
            data["games"].append(dict(
                split="train", corpWin=i % 2, turnsWithoutMain=0,
                trace={"winner": "corp" if i % 2 else "runner"},
                rows=[dict(first=True, open=True, reason="open", x=[2, 0, 0, 1, 2, None])]))
        for split in ("validation", "known", "final"):
            data["games"].append(dict(
                split=split, corpWin=None, turnsWithoutMain=1, corp="c", runner="r",
                trace={"winner": "action_limit_reached"}, rows=[]))
        assessment = run(data)
        self.assertNotIn("final", assessment)
        self.assertEqual(assessment["selection"]["result"], "insufficient")
        data["locked"] = {k: assessment[k] for k in ("models", "selection")}
        final = run(data)
        self.assertFalse(final["confirmed"])
        self.assertEqual(final["final"]["freeFirst"], {"games": 0, "rows": 0})
        data["locked"]["models"]["linear"] = "stale"
        with self.assertRaisesRegex(ValueError, "original training"):
            run(data)

    def test_both_fits_move_in_the_right_direction(self):
        x = np.arange(60)[:, None]
        y = (x[:, 0] > 29).astype(float)
        for train in (boosting, logistic):
            model = train(x, y, np.ones(60))
            p = predict(model, x)
            self.assertLess(float(p[0]), 0.2)
            self.assertGreater(float(p[-1]), 0.8)
            self.assertLess(float(np.mean((p - y) ** 2)), .1)

    def test_positive_effect_and_family_counterexample(self):
        g = np.arange(100)
        games = [dict(corp="c"+str(i % 3), runner="r"+str(i % 2)) for i in g]
        y = (g % 4 < 2).astype(float)
        baseline = np.full(100, .5)
        passed = paired(games, y, baseline, y, g)
        self.assertEqual(passed["result"], "passed")
        self.assertEqual(passed["interval"], [.25, .25])
        one = np.where(g % 2 == 0, y, baseline)
        self.assertEqual(paired(games, y, baseline, one, g)["result"], "unconfirmed")

    def test_extension_and_preference_for_simpler_model(self):
        val = {"freeFirst": {"scores": {"linear": {"brier": .20}, "trees": {"brier": .1995}}},
               "gain": {"linear": {"gain": .004, "result": "unconfirmed"}}}
        decision = decide(val, 200)
        self.assertEqual(decision["selected"], "linear")
        self.assertEqual(decision["extendTo"], 500)
        self.assertIsNone(decide(val, 1000)["extendTo"])
        val["gain"]["linear"]["gain"] = .001
        self.assertIsNone(decide(val, 200)["extendTo"])


if __name__ == "__main__":
    unittest.main()

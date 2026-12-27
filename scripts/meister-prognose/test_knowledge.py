import unittest

from knowledge import run
from study import Positions, digest, fit


def example():
    data = dict(games=[], shares={}, predictors=["turnSerial", "runnerPoints", "corpPoints",
                                                "corpCredits", "runnerCredits", "remoteEventShare"])
    for split in ("train", "validation", "known", "final"):
        for i in range(24):
            corp = ("train" if split == "known" else split) + str(i % 4)
            data["shares"][corp] = .2 if i % 2 else .1
            data["games"].append(dict(
                split=split, corpWin=i % 2, turnsWithoutMain=0, corp=corp, runner=str(i % 3),
                trace={"winner": "corp" if i % 2 else "runner"},
                rows=[dict(first=True, open=True, reason="open", x=[2, 0, 0, 1, 2, None])]))
    data["linear"] = digest(fit(Positions(data, "train"))["linear"])
    return data


class KnowledgeTests(unittest.TestCase):
    def test_only_the_new_column_distinguishes_the_toy_groups(self):
        data = example()
        good = run(data)
        self.assertTrue(good["confirmed"])
        for corp in data["shares"]:
            if corp.startswith("final"):
                data["shares"][corp] = .3 - data["shares"][corp]
        opposite = run(data)
        self.assertEqual(good["models"], opposite["models"])
        self.assertEqual(good["validation"], opposite["validation"])
        self.assertLess(opposite["final"]["gain"]["plus"]["gain"], 0)
        self.assertFalse(opposite["confirmed"])

    def test_missing_variation_wrong_reference_and_missing_deck(self):
        data = example()
        data["shares"].pop("final0")
        with self.assertRaises(KeyError):
            run(data)
        data["shares"] = {k: .1 for k in data["shares"]}
        self.assertEqual(run(data)["status"], "insufficient")
        data["linear"] = "stale"
        with self.assertRaisesRegex(ValueError, "E6 reference"):
            run(data)


if __name__ == "__main__":
    unittest.main()

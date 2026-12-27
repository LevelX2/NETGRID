"""Train only on first main windows. Score independently of offer execution."""

from collections import Counter
import hashlib
import json
import platform
import sys

import numpy as np

from models import prepare, logistic, boosting, predict
from metrics import weights, summary, paired


BASIC = ["corpPoints", "runnerPoints", "corpCredits", "runnerCredits", "turnSerial"]


def digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, allow_nan=False).encode()).hexdigest()


class Positions:
    def __init__(self, dataset, split):
        self.features = dataset["predictors"]
        self.games = [g for g in dataset["games"] if g["split"] == split]
        self.rows = []
        index = []
        for i, game in enumerate(self.games):
            if game["corpWin"] is None:
                continue
            self.rows.extend(game["rows"])
            index.extend([i] * len(game["rows"]))
        self.g = np.asarray(index, dtype=int)
        self.y = np.array([self.games[i]["corpWin"] for i in index], dtype=float)
        self.first = np.array([r["first"] for r in self.rows], dtype=bool)
        self.open = np.array([r["open"] for r in self.rows], dtype=bool)
        self.turn = np.array([r["x"][0] for r in self.rows], dtype=int)
        self.primary = self.first & self.open

    def inputs(self, basic=False, extra=None):
        x = prepare(self.rows, self.features, BASIC if basic else self.features)
        if extra is None:
            return x
        column = [extra[self.games[i]["corp"]] for i in self.g]
        return np.column_stack((x, column))

    def coverage(self):
        return dict(starts=len(self.games),
                    outcomes=Counter(g["trace"]["winner"] for g in self.games),
                    turnsWithoutMain=sum(g["turnsWithoutMain"] for g in self.games),
                    firstReasons=Counter(r["reason"] for r in self.rows if r["first"]),
                    firstGames=len(np.unique(self.g[self.first])),
                    freeFirstGames=len(np.unique(self.g[self.primary])),
                    freeLaterGames=len(np.unique(self.g[~self.first])))

    def report(self, pred):
        def subset(m):
            return summary(self.y[m], {k: p[m] for k, p in pred.items()}, self.g[m])
        def phases(m):
            return dict(early=subset(m & (self.turn < 8)),
                        middle=subset(m & (self.turn >= 8) & (self.turn < 20)),
                        late=subset(m & (self.turn >= 20)))
        families = {}
        for side in ("corp", "runner"):
            rows = np.array([self.games[i][side] for i in self.g])
            for family in sorted({g[side] for g in self.games}):
                families[side + "/" + family] = subset(self.primary & (rows == family))
        return dict(coverage=self.coverage(), first=subset(self.first),
                    freeFirst=subset(self.primary), freeLater=subset(~self.first),
                    freeFirstByFamily=families, freeFirstByPhase=phases(self.primary),
                    firstByPhase=phases(self.first))

    def gain(self, pred, name, reference="basic"):
        m = self.primary
        return paired(self.games, self.y[m], pred[reference][m], pred[name][m], self.g[m])


def fit(train):
    m = train.first
    y, w = train.y[m], weights(train.g[m])
    x = train.inputs()[m]
    return dict(constant={"mean": float(np.average(y, weights=w))},
                basic=logistic(train.inputs(basic=True)[m], y, w),
                linear=logistic(x, y, w),
                trees=boosting(x, y, w))


def evaluate(sample, models):
    predictions = {k: predict(m, sample.inputs(basic=(k == "basic")))
                   for k, m in models.items()}
    result = sample.report(predictions)
    result["gain"] = {k: sample.gain(predictions, k) for k in ("linear", "trees")}
    return result


def decide(validation, limit):
    primary = validation["freeFirst"]
    scores = primary.get("scores")
    selected = "linear"
    if scores and scores["linear"]["brier"] - scores["trees"]["brier"] >= .001:
        selected = "trees"
    gain = validation["gain"][selected]
    further = None
    if gain["result"] != "passed" and gain.get("gain", 0) >= .002:
        further = {200: 500, 500: 1000}.get(limit)
    return dict(selected=selected, extendTo=further, result=gain["result"])


def run(dataset):
    train = Positions(dataset, "train")
    models = fit(train)
    hashes = {k: digest(v) for k, v in models.items()}
    validation = evaluate(Positions(dataset, "validation"), models)
    selection = decide(validation, dataset["limit"])
    result = dict(software=[platform.python_version(), np.__version__],
                  models=hashes, selection=selection, training=train.coverage(),
                  validation=validation)
    if "locked" in dataset:
        if dataset["locked"] != dict(models=hashes, selection=selection):
            raise ValueError("final scoring requires the original training and model choice")
        if selection["extendTo"] is not None:
            raise ValueError("premature final scoring")
        selected = selection["selected"]
        for split in ("known", "final"):
            result[split] = evaluate(Positions(dataset, split), models)
        confirmation = result["final"]["gain"][selected]["result"]
        result["confirmed"] = selection["result"] == confirmation == "passed"
    return result


if __name__ == "__main__":
    json.dump(run(json.load(sys.stdin)), sys.stdout, allow_nan=False)

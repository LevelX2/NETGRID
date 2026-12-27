"""Paired First Blood comparison. Add one pre-game scalar to the E6 model."""

import json
import sys

import numpy as np

from metrics import weights
from models import logistic, predict
from study import Positions, digest


def run(data):
    train = Positions(data, "train")
    m = train.first
    y, w = train.y[m], weights(train.g[m])
    linear = logistic(train.inputs()[m], y, w)
    if digest(linear) != data["linear"]:
        raise ValueError("different E6 reference model")
    extra = data["shares"]
    x = train.inputs(extra=extra)[m]
    if not np.all((0 <= x[:, -1]) & (x[:, -1] <= 1)):
        raise ValueError("invalid training share")
    if len(np.unique(x[:, -1])) < 2:
        return dict(status="insufficient", reason="constant_training_feature")
    plus = logistic(x, y, w)
    result = dict(status="measured", models=dict(linear=digest(linear), plus=digest(plus)))
    for split in ("validation", "known", "final"):
        sample = Positions(data, split)
        pred = dict(linear=predict(linear, sample.inputs()),
                    plus=predict(plus, sample.inputs(extra=extra)))
        result[split] = sample.report(pred)
        result[split]["gain"] = dict(plus=sample.gain(pred, "plus", "linear"))
    result["confirmed"] = all(result[s]["gain"]["plus"]["result"] == "passed"
                              for s in ("validation", "final"))
    return result


if __name__ == "__main__":
    json.dump(run(json.load(sys.stdin)), sys.stdout, allow_nan=False)

"""Game-weighted scoring and paired uncertainty for the development study."""

import numpy as np


def weights(g):
    return 1.0 / np.bincount(g)[g]


def auc(y, p, w):
    # Sum masses of positives above negatives plus half the exact ties.
    _, group = np.unique(p, return_inverse=True)
    pos = np.bincount(group, weights=y * w)
    neg = np.bincount(group, weights=(1 - y) * w)
    pairs = pos.sum() * neg.sum()
    if pairs == 0:
        return None
    return float(pos @ (np.cumsum(neg) - 0.5 * neg) / pairs)


def metrics(y, p, w):
    means = []
    ece = 0
    edges = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1.01]
    for low, high in zip(edges, edges[1:]):
        m = (p >= low) & (p < high)
        if not m.any():
            continue
        outcome = float(np.average(y[m], weights=w[m]))
        forecast = float(np.average(p[m], weights=w[m]))
        mass = float(w[m].sum() / w.sum())
        ece += mass * abs(outcome - forecast)
        means.append([low, min(high, 1.0), int(m.sum()), mass, forecast, outcome])
    return dict(brier=float(np.average((p - y) ** 2, weights=w)),
                auc=auc(y, p, w), ece=ece, bins=means)


def summary(y, pred, g):
    if not len(g):
        return {"games": 0, "rows": 0}
    w = weights(g)
    return dict(games=len(np.unique(g)), rows=len(g), corpWins=int(round(y @ w)),
                scores={k: metrics(y, p, w) for k, p in pred.items()})


def paired(games, y, baseline, candidate, g):
    """One difference per origin, irrespective of how many windows the game has."""
    if not len(g):
        return {"result": "insufficient", "games": 0}
    ids = np.unique(g)
    delta = (baseline - y) ** 2 - (candidate - y) ** 2
    differences = np.bincount(g, weights=weights(g) * delta)[ids]
    rng = np.random.default_rng(20261227)
    sampled = rng.choice(differences, (2000, len(ids))).mean(axis=1)
    lower, upper = np.quantile(sampled, [0.025, 0.975])
    leave_out = {}
    enough = len(ids) >= 20 and len(np.unique(y)) == 2
    for side in ("corp", "runner"):
        families = np.array([games[i][side] for i in ids])
        if len(set(families)) < 2:
            enough = False
        else:
            for family in sorted(set(families)):
                leave_out[side + "/" + family] = float(differences[families != family].mean())
    gain = float(differences.mean())
    passed = enough and gain >= .005 and lower > 0 and min(leave_out.values()) > 0
    result = "passed" if passed else ("insufficient" if not enough else "unconfirmed")
    return dict(result=result, games=len(ids), gain=gain,
                interval=[float(lower), float(upper)], leaveOut=leave_out)

"""Private, deterministic position forecasting. No action or model export."""

import numpy as np


def prepare(rows, names, selection):
    """Select only the numeric projection. Unknown share has its own indicator."""
    indexes = [names.index(k) for k in selection]
    matrix = np.asarray([[row["x"][j] for j in indexes] for row in rows], dtype=float)
    matrix = matrix.reshape((len(rows), len(indexes)))
    if "remoteEventShare" in selection:
        j = selection.index("remoteEventShare")
        missing = np.isnan(matrix[:, j])
        matrix[missing, j] = 0
        matrix = np.column_stack((matrix, missing))
    if not np.isfinite(matrix).all():
        raise ValueError("invalid predictor")
    return matrix


def logistic(x, y, weight):
    """Weighted logistic ridge. The intercept is free, penalty on normalized inputs."""
    w = weight / weight.sum()
    mean = w @ x
    scale = np.sqrt(w @ (x - mean) ** 2)
    scale[scale < 1e-10] = 1.0
    z = np.column_stack((np.ones(len(y)), (x - mean) / scale))
    beta = np.zeros(z.shape[1])
    ridge = np.full(len(beta), 0.01)
    ridge[0] = 0
    if len(np.unique(y)) < 2:
        raise ValueError("training requires both outcomes")
    for _ in range(50):
        p = sigmoid(z @ beta)
        gradient = z.T @ (w * (p - y)) + ridge * beta
        if np.max(np.abs(gradient)) < 1e-9:
            return dict(mean=mean.tolist(), scale=scale.tolist(), beta=beta.tolist())
        hessian = z.T @ (z * (w * p * (1 - p))[:, None]) + np.diag(ridge)
        beta -= np.linalg.solve(hessian, gradient)
    raise ArithmeticError("logistic fit did not converge")


def sigmoid(z):
    return np.exp(-np.logaddexp(0, -z))


def fit_tree(x, residual, w, depth):
    total = w.sum()
    target = w @ residual
    value = float(target / total)
    if depth == 0 or total < 6:
        return value
    best, split = 1e-12, None
    for j in range(x.shape[1]):
        order = np.argsort(x[:, j], kind="stable")
        values = x[order, j]
        size = np.cumsum(w[order])[:-1]
        possible = np.flatnonzero((values[:-1] < values[1:]) &
                                  (size >= 3) & (total - size >= 3))
        if not len(possible):
            continue
        left = np.cumsum((w * residual)[order])[possible]
        mass = size[possible]
        gain = left**2 / mass + (target - left)**2 / (total - mass) - target**2 / total
        k = int(gain.argmax())
        if gain[k] > best:
            best = gain[k]
            split = j, float(values[possible[k]])
    if split is None:
        return value
    j, threshold = split
    left = x[:, j] <= threshold
    return [j, threshold, *[fit_tree(x[m], residual[m], w[m], depth - 1)
                             for m in (left, ~left)]]


def tree_prediction(tree, x):
    if not isinstance(tree, list):
        return np.full(len(x), tree)
    j, value, left, right = tree
    return np.where(x[:, j] <= value, tree_prediction(left, x), tree_prediction(right, x))


def boosting(x, y, weight):
    """Gradient boosting for Brier loss, minimum leaf mass of three game equivalents."""
    mean = float(np.average(y, weights=weight))
    estimate = np.full(len(y), mean)
    trees = []
    for _ in range(40):
        tree = fit_tree(x, y - estimate, weight, 2)
        estimate += 0.1 * tree_prediction(tree, x)
        trees.append(tree)
    return dict(mean=mean, trees=trees)


def predict(model, x):
    if "trees" in model:
        z = np.full(len(x), model["mean"])
        for tree in model["trees"]:
            z += 0.1 * tree_prediction(tree, x)
        return np.clip(z, 0, 1)
    if "beta" in model:
        z = (x - model["mean"]) / model["scale"]
        return sigmoid(model["beta"][0] + z @ model["beta"][1:])
    return np.full(len(x), model["mean"])

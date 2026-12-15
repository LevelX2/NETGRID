import assert from "node:assert/strict";
import { pairedResult, signTest } from "./corp-strategy-comparison.mjs";

const names = [
  "expectedLoss",
  "hq",
  "clickSlack",
  "creditSlack",
  "ice",
  "agendas",
  "income",
];
const regularization = 1;
const dot = (a, b) => a.reduce((r, x, i) => r + x * b[i], 0);

// Fixed before playing the test families. One difference per game, including ties.
export function vector(x) {
  const z = x.central,
    w = x.score,
    t = w.timing;
  assert(
    t && w.scoreCredits !== null && w.advanceClicks === t.advancesRequired,
    "opening:missing_price",
  );
  const v = [
    z.expectedAgendaLoss.numerator / z.expectedAgendaLoss.denominator,
    Number(z.fort === "hq"),
    w.clicksLeft -
      t.agendaClicks -
      Math.max(0, t.advancesRequired - t.guaranteedNext),
    w.creditsLeft -
      Math.max(w.reserveCredits, w.scoreCredits + t.agendaCredits),
    ...["ice", "agendas", "income"].map((k) => x.tools[k].inHand),
  ];
  assert(
    v.every((n) => Number.isFinite(n) && n >= 0),
    "opening:features",
  );
  return v;
}

export function fitOpening(rows) {
  return fitPaired(rows, names, vector, "corp-opening-v1");
}

export function fitPaired(rows, names, featuresFor, schema) {
  const n = rows.length;
  assert(
    n > 0 && rows.every((r) => [-1, 0, 1].includes(r.delta)),
    "opening:target",
  );
  const features = rows.map((r) => featuresFor(r.input));
  assert(
    features.every(
      (x) => x.length === names.length && x.every(Number.isFinite),
    ),
    "opening:features",
  );
  const average = (f) => features.reduce((s, x, i) => s + f(x, i), 0) / n;
  const means = names.map((_, j) => average((x) => x[j]));
  const scales = means.map((m, j) =>
    Math.sqrt(average((x) => (x[j] - m) ** 2)),
  );
  // A constant training feature contributes zero on every input, including a new family.
  const X = features.map((x) => standardize(x, means, scales));
  const intercept = average((_, i) => rows[i].delta);
  const weights = names.map(() => 0);
  // Cyclic coordinate descent for mean squared error plus L2 on slopes only.
  for (let k = 0; k < 200; k++) {
    for (let j = 0; j < names.length; j++) {
      const slope = average(
        (_, i) =>
          X[i][j] *
          (rows[i].delta -
            intercept -
            dot(weights, X[i]) +
            weights[j] * X[i][j]),
      );
      weights[j] = slope / (regularization + average((_, i) => X[i][j] ** 2));
    }
  }
  assert(weights.every(Number.isFinite));
  return {
    schema,
    n,
    names,
    regularization,
    means,
    scales,
    intercept,
    weights,
  };
}
function standardize(v, m, s) {
  return v.map((x, j) => (s[j] === 0 ? 0 : (x - m[j]) / s[j]));
}
export function predictOpening(model, input) {
  return predictPaired(model, input, names, vector, "corp-opening-v1");
}

export function predictPaired(model, input, names, featuresFor, schema) {
  assert.equal(model.schema, schema);
  assert.deepEqual(model.names, names);
  const { intercept, weights, means, scales } = model;
  const value =
    intercept + dot(weights, standardize(featuresFor(input), means, scales));
  assert(Number.isFinite(value), "opening:prediction");
  return value;
}
export function summarizeOpening(rows, method) {
  const all = rows.map((r) =>
    pairedResult([0, r.predictions[method]], 0, 1, r.reference, r.central),
  );
  const gains = all.filter((m, i) => m.win > rows[i].reference).length;
  const losses = all.filter((m, i) => m.win < rows[i].reference).length;
  return {
    wins: all.reduce((a, m) => a + m.win, 0),
    changes: all.filter((m) => m.change).length,
    gains,
    losses,
    signP: signTest(gains, losses),
  };
}
export function verifyAbortedPair(g, k, evidence, manifest, head) {
  assert.equal(evidence.manifest, manifest);
  assert.equal(evidence.head, head);
  assert.equal(evidence.n, g.n);
  assert.equal(evidence.k, k);
  assert.equal(evidence.termination, "runtime_failure");
  assert.equal(evidence.replay, true);
  assert.equal(evidence.failures.length, 1);
  const failure = evidence.failures[0];
  assert.equal(failure.side, "runner");
  assert.equal(failure.code, "missing_plan_module_coverage");
  assert.equal(failure.timingPoint, "run.encounter_ice");
  assert(Number.isSafeInteger(evidence.actions) && evidence.actions >= 7);
  assert.equal(failure.stateVersion, evidence.actions);
  return { n: g.n, k, reason: failure.code, actions: evidence.actions };
}
export function checkGroups(starts) {
  assert(starts.length > 0);
  for (const key of ["seed", "simulationRngSeed", "matchId"]) {
    assert(starts.every((g) => typeof g[key] === "string" && g[key]));
    assert.equal(
      new Set(starts.map((g) => g[key])).size,
      starts.length,
      "opening:reused_origin",
    );
  }
  const train = starts.filter((g) => g.stage === "train");
  const valid = starts.filter((g) => g.stage === "validation");
  assert(
    train.length &&
      valid.length &&
      train.length + valid.length === starts.length,
    "opening:groups",
  );
  for (const key of ["corp", "runner"]) {
    const seen = new Set(train.map((g) => g[key]));
    assert(
      valid.every((g) => !seen.has(g[key])),
      "opening:overlap",
    );
  }
}

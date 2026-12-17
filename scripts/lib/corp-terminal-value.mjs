import assert from "node:assert/strict";

// Offline only. The caller supplies side-safe aggregates and the existing
// deterministic values. No action, card, game or deck identifier is a feature.
const schema = "corp-terminal-value-v1";
const names = [
  "points",
  "opponent",
  "draws",
  "free",
  "runnerCash",
  "threat",
  "exposure",
  "hq",
  "rd",
  "remote",
  "active",
  "hqAgendas",
  "advancements",
  "oneTurn",
  "twoTurns",
  "breakers",
  "fast",
  "glacier",
  "remoteScore",
  "assets",
];
const width = 6;
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const trim = (x, k) => Math.max(-1, Math.min(1, x / k));
export function vector(context, b) {
  const p = context.position,
    r = b.attack;
  assert(
    r && b.clicks === 0 && b.futureBudget && context.pointsToWin > 0,
    "corp_value:open",
  );
  const role = (x) =>
    Number(context.deck.automatic.primary.includes("corp." + x));
  const x = [
    b.points / context.pointsToWin,
    b.runnerPoints / context.pointsToWin,
    trim(p.rdCards, 30),
    trim(b.free, 12),
    trim(p.runnerCredits, 15),
    Number(r.terminal),
    trim(r.exposure, 5),
    r.hq * p.hqPressure,
    r.rd * p.rdPressure,
    r.remote * p.remotePressure,
    trim(b.activeIce, 6),
    trim(b.pressureHQ, 3),
    trim(b.progress, 6),
    Number(p.rdCards >= 1 && b.nextTurn > 0),
    Number(p.rdCards >= 2 && b.secondTurn > 0),
    trim(p.visibleBreakers, 4),
    role("fast_advance"),
    role("ice_tax_glacier"),
    role("remote_scoring"),
    role("asset_economy"),
  ];
  assert(
    x.length === names.length &&
      x.every(Number.isFinite) &&
      typeof r.terminal === "boolean" &&
      Number.isInteger(b.nextTurn) &&
      Number.isInteger(b.secondTurn),
    "corp_value:features",
  );
  return x;
}
function forward(model, x) {
  const hidden = model.layers.map((w) => Math.tanh(dot(w, [...x, 1])));
  return { hidden, p: sigmoid(dot(model.output, [...hidden, 1])) };
}
export function fit(rows) {
  assert(rows.length > 0, "corp_value:empty");
  const counts = new Map();
  const data = rows.map(({ context, board, group, label }) => {
    assert(
      Number.isSafeInteger(group) && (label === 0 || label === 1),
      "corp_value:sample",
    );
    counts.set(group, (counts.get(group) ?? 0) + 1);
    return { x: vector(context, board), label, group };
  });
  // Full batch cross entropy, normalized per start, with L2 on slopes.
  // Fixed trigonometric initialization makes this an entirely deterministic fit.
  const init = (i, j) => 0.22 * Math.sin(17 * (i + 1) + 31 * (j + 1));
  const layers = Array.from({ length: width }, (_, i) => [
    ...names.map((_, j) => init(i, j)),
    0,
  ]);
  const output = [...layers.map((_, j) => init(width, j)), 0];
  const model = {
    schema,
    names: [...names],
    starts: counts.size,
    samples: rows.length,
    layers,
    output,
  };
  const weights = [...layers, output];
  for (let epoch = 0; epoch < 240; epoch++) {
    const grad = weights.map((w) =>
      w.map((v, j) => (j === w.length - 1 ? 0 : 0.005 * v)),
    );
    for (const { x, group, label } of data) {
      const { hidden, p } = forward(model, x);
      const error = (p - label) / (counts.size * counts.get(group));
      for (let i = 0; i < width; i++) {
        grad[width][i] += error * hidden[i];
        const d = error * output[i] * (1 - hidden[i] ** 2);
        for (let j = 0; j < x.length; j++) grad[i][j] += d * x[j];
        grad[i][x.length] += d;
      }
      grad[width][width] += error;
    }
    weights.forEach((w, i) =>
      w.forEach((v, j) => {
        w[j] = v - 0.18 * grad[i][j];
      }),
    );
  }
  return model;
}
export function predict(model, context, board) {
  assert.equal(model.schema, schema);
  assert.deepEqual(model.names, names);
  const valid = (w, n) =>
    Array.isArray(w) && w.length === n && Array.from(w).every(Number.isFinite);
  assert(
    model.layers.length === width &&
      Array.from(model.layers).every((w) => valid(w, names.length + 1)) &&
      valid(model.output, width + 1),
    "corp_value:weights",
  );
  return forward(model, vector(context, board)).p;
}

export function hybrid(model, input, values) {
  const { alternatives, context } = input;
  assert(
    values.length === alternatives.length &&
      values.length > 1 &&
      Array.from(values).every(Number.isFinite),
    "corp_value:comparison",
  );
  // Never bridge an unknown horizon, change a terminal choice, or use
  // yesterday's clock for an unobserved draw.
  if (
    !alternatives.every(
      ({ outlook: o }) =>
        o?.stop === "turn_complete" &&
        o.goalPressure &&
        o.review &&
        o.after.attack &&
        o.after.futureBudget &&
        o.after.horizon.draws === context.position.rdCards,
    )
  )
    return values;
  const predictions = alternatives.map((o) =>
    predict(model, context, o.outlook.after),
  );
  const best = Math.max(...predictions);
  return values.map(
    (value, i) => value - Math.round(12 * (best - predictions[i])),
  );
}

// Private simulator experiment. No engine state, branch identity or choice
// enters the per-offer map. The same map is used in training and inference.
import assert from "node:assert/strict";
import { checkCorpTrainingInput } from "./corp-training-input.mjs";
import { scoreSlack, displacesScore } from "./corp-task-timing.mjs";
const TASKS = "corp-task-estimator-v1";
const SCHEMA = "corp-strategic-estimator-v1";
export const METHODS = ["rule", "linear", "network", "hybrid"];
const HIDDEN = 8,
  EPOCHS = 300,
  RATE = 0.04,
  L2 = 0.045;
const goals = {
  score: "protected_score",
  remote: "protected_score",
  defense: "central_protection",
  economy: "fund_setup",
  hand: "find_material",
};
const roles = [
  "score",
  "remote",
  "defense",
  "economy",
  "hand",
  "ambush",
  "purge",
  "punish",
];
const bounded = (x, n) => Math.max(-1, Math.min(1, x / n));
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const vector = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
function features(c, o) {
  const p = c.position,
    role = o.role,
    cost = o.immediate;
  const hq = o.site === "hq",
    rd = o.site === "rd",
    fort = o.site === "remote" || o.site === "new";
  const pressure = hq
    ? p.hqPressure
    : rd
      ? p.rdPressure
      : fort
        ? p.remotePressure
        : 0;
  const goal =
    role === "score" && c.intent.active === "corp.fast_advance"
      ? "accelerated_score"
      : goals[role];
  const automatic = c.deck.automatic;
  const offer = goal && automatic.opportunities.find((g) => g.goal === goal);
  const stock = goal && c.tools.find((g) => g.goal === goal);
  if (goal) assert(offer && stock, "corp_model:deck_goal");
  const a = o.score,
    f = o.funding,
    q = o.protection;
  const ready =
    !!stock &&
    stock.groups.length > 0 &&
    stock.groups.every((g) => g.inHand > 0);
  const reserve =
    c.intent.reserve.kind === "credits" ? c.intent.reserve.required : 0;
  const cash = o.forecast.remainingCredits.minimum;
  const economy = role === "economy",
    scoring = role === "score" || role === "remote";
  const urgent = p.runnerPoints >= c.pointsToWin - 2;
  const closing = p.corpPoints >= c.pointsToWin - 2;
  const danger = Math.max(p.hqPressure, p.rdPressure);
  // A missing conditional term has zero contribution. Presence bits distinguish
  // an unknown protection or funding quote from a quoted zero cost.
  const v = [
    ...roles.map((r) => role === r),
    hq,
    rd,
    fort,
    o.site === "new",
    o.provider !== role,
    o.investment === "draw_card",
    o.investment === "install_card",
    bounded(cost.credits, 8),
    bounded(cost.clicks, 3),
    bounded(cost.agendaPoints, 3),
    bounded(cash - p.corpCredits, 8),
    bounded(cash - reserve, 8),
    bounded(o.forecast.remainingClicks.minimum, 3),
    bounded(o.forecast.steps.length, 4),
    !!a,
    !!a?.direct,
    a ? bounded(a.points, 5) : 0,
    !!a && a.points + p.corpPoints >= c.pointsToWin,
    !!q,
    !!q?.funded,
    !!q?.protectsScore,
    q ? q.access.numerator / q.access.denominator : 0,
    !!f,
    f ? bounded(f.gain, 6) : 0,
    !!f && f.remaining === 0,
    pressure,
    pressure * Number(urgent),
    hq ? bounded(p.hqAgendas, 3) : 0,
    rd ? bounded(10 - p.rdCards, 10) : 0,
    fort ? bounded(p.installedAgendas, 2) : 0,
    economy ? bounded(reserve - p.corpCredits, 6) : 0,
    economy && p.corpCredits < 4,
    scoring && closing,
    scoring ? danger : 0,
    role === "defense" && urgent,
    !!offer && offer.missing.length === 0,
    ready,
    !!offer && offer.scarce.length > 0,
    !!goal && !!c.deck.external?.hypotheses.some((h) => h.goal === goal),
    scoring && c.intent.active === "corp.fast_advance",
    fort && c.intent.active === "corp.remote_scoring",
    role === "defense" && c.intent.active === "corp.ice_tax_glacier",
    bounded(p.corpCredits, 15),
    bounded(p.runnerCredits, 15),
    bounded(p.runnerRunStarts, 12),
    bounded(p.visibleBreakers, 4),
    bounded(p.hqAgendas, 3),
    urgent,
    closing,
    p.hqPressure,
    p.rdPressure,
    p.remotePressure,
  ].map(Number);
  assert(v.every(Number.isFinite), "corp_model:nonfinite_features");
  return v;
}
function dimension(schema) {
  assert(schema === SCHEMA || schema === TASKS, "corp_model:invalid_model");
  return schema === TASKS ? 62 : 60;
}
function encode(x, schema) {
  checkCorpTrainingInput(x);
  if (schema === TASKS)
    assert.equal(
      new Set(x.alternatives.map((o) => o.role)).size,
      x.alternatives.length,
      "corp_model:duplicate_task",
    );
  return x.alternatives.map((o) => {
    const v = features(x.context, o);
    if (schema === TASKS)
      v.push(Number(scoreSlack(o) === 0), Number(displacesScore(x, o)));
    assert.equal(v.length, dimension(schema), "corp_model:dimension");
    return v;
  });
}
function forward(net, x) {
  const hidden = net.w.map((row, i) => Math.tanh(dot(row, x) + net.bias[i]));
  return { hidden, value: dot(net.out, hidden) };
}
function predict(m, v) {
  return [dot(m.linear, v), forward(m.net, v).value];
}
function gradient(net, grad, x, h, factor) {
  for (let j = 0; j < HIDDEN; j++) {
    grad.out[j] += factor * h[j];
    const d = factor * net.out[j] * (1 - h[j] * h[j]);
    grad.bias[j] += d;
    for (let k = 0; k < x.length; k++) grad.w[j][k] += d * x[k];
  }
}
function shape(init, DIM) {
  return {
    w: vector(HIDDEN, (j) => vector(DIM, (k) => init(j * DIM + k))),
    bias: vector(HIDDEN, (j) => init(HIDDEN * DIM + j)),
    out: vector(HIDDEN, (j) => init(HIDDEN * (DIM + 1) + j)),
  };
}
function update(w, g) {
  for (let i = 0; i < w.length; i++) w[i] -= RATE * (g[i] + L2 * w[i]);
}
// Full-batch gradients for 1/2 mean((s(left)-s(right)-y)^2).
// The fixed, asymmetric initialization consumes no game randomness.
export function fitTaskModel(rows, rule) {
  return fitCorpModel(rows, rule, TASKS);
}
export function fitCorpModel(rows, rule, schema = SCHEMA) {
  const DIM = dimension(schema);
  assert(rows.length > 0, "corp_model:no_examples");
  const samples = rows.map(({ input, target }) => {
    const vs = encode(input, schema);
    const { pair, value, weight } = target;
    assert(
      Array.isArray(pair) &&
        pair.length === 2 &&
        pair[0] !== pair[1] &&
        pair.every((i) => Number.isSafeInteger(i) && vs[i]) &&
        [-1, 0, 1].includes(value) &&
        weight === 1,
      "corp_model:invalid_pair",
    );
    const [i, j] = pair;
    const baseline = rule(input);
    assert(
      baseline.length === vs.length && baseline.every(Number.isFinite),
      "corp_model:rule",
    );
    return { a: vs[i], b: vs[j], truth: value, d: baseline[i] - baseline[j] };
  });
  const linear = vector(DIM, () => 0),
    net = shape((i) => 0.18 * Math.sin((i + 1) * (i + 13) * 0.317), DIM);
  const n = samples.length;
  for (let epoch = 0; epoch < EPOCHS; epoch++) {
    const g = shape(() => 0, DIM),
      lg = vector(DIM, () => 0);
    for (const { a, b, truth } of samples) {
      const l = (dot(linear, a) - dot(linear, b) - truth) / n;
      for (let k = 0; k < DIM; k++) lg[k] += l * (a[k] - b[k]);
      const u = forward(net, a),
        v = forward(net, b),
        delta = (u.value - v.value - truth) / n;
      gradient(net, g, a, u.hidden, delta);
      gradient(net, g, b, v.hidden, -delta);
    }
    update(linear, lg);
    update(net.out, g.out);
    update(net.bias, g.bias);
    net.w.forEach((row, j) => update(row, g.w[j]));
  }
  // Scale utility units from the rule to the network's observed RMS margin.
  // Never estimate the scale on validation inputs or on subsequent games.
  let sqRule = 0,
    sqNet = 0;
  for (const { a, b, d } of samples) {
    sqRule += d * d;
    sqNet += (forward(net, a).value - forward(net, b).value) ** 2;
  }
  assert(sqRule > 0 && sqNet > 0, "corp_model:undefined_scale");
  const m = {
    schema,
    linear,
    net,
    scale: Math.sqrt(sqNet / sqRule),
    blend: 0.5,
  };
  validateModel(m);
  return m;
}
function validateModel(m) {
  const DIM = dimension(m?.schema);
  const valid = (v, n) =>
    Array.isArray(v) && v.length === n && Array.from(v).every(Number.isFinite);
  assert(
    m.blend === 0.5 &&
      Number.isFinite(m.scale) &&
      m.scale > 0 &&
      valid(m.linear, DIM) &&
      valid(m.net?.out, HIDDEN) &&
      valid(m.net?.bias, HIDDEN) &&
      Array.isArray(m.net?.w) &&
      m.net.w.length === HIDDEN &&
      Array.from(m.net.w).every((v) => valid(v, DIM)),
    "corp_model:invalid_model",
  );
}
export function corpEvaluator(model, rule) {
  const m = structuredClone(model);
  validateModel(m);
  return (input) => {
    const vectors = encode(input, m.schema);
    const base = rule(input);
    assert(
      base.length === vectors.length && base.every(Number.isFinite),
      "corp_model:rule",
    );
    const estimates = vectors.map((v) => predict(m, v));
    const result = {
      rule: base.map((s) => s * m.scale),
      linear: estimates.map((t) => t[0]),
      network: estimates.map((t) => t[1]),
      hybrid: estimates.map(
        (t, i) => m.blend * t[1] + (1 - m.blend) * base[i] * m.scale,
      ),
    };
    for (const key of METHODS)
      assert(
        result[key].every(Number.isFinite),
        "corp_model:invalid_prediction",
      );
    return result;
  };
}

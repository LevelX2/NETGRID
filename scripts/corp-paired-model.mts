import assert from "node:assert/strict";
import type { CorpStrategicInput } from "../packages/ai/src/simulation";

const roles = [
  "defense",
  "score",
  "economy",
  "remote",
  "hand",
  "ambush",
  "purge",
  "punish",
];
const rolesToGoal = [
  "central_protection",
  "protected_score",
  "fund_setup",
  "protected_score",
  "find_material",
  "protected_score",
  "central_protection",
  "central_protection",
];
const clamp = (x: number, n: number) => Math.max(-1, Math.min(1, x / n));
export const featureNames = [
  ...roles.map((x) => "role:" + x),
  "central",
  "remote",
  "credits",
  "clicks",
  "risk:quoted",
  "risk",
  "protection:credits",
  "protection:clicks",
  "protected:score",
  "runner:credits",
  "runner:breakers",
  "runner:matchpoint",
  "runner:sitePressure",
  "score:immediate",
  "score:turn",
  "score:advances",
  "score:next",
  "score:twoTurns",
  "funding:gain",
  "funding:deadline",
  "resources:free",
  "deck:eligible",
  "deck:hand",
  "deck:pressure",
  "score:underPressure",
] as const;

export const complete = (o: CorpStrategicInput["alternatives"][number]) =>
  !!o.outlook &&
  (o.outlook.stop === "game_over" ||
    (o.outlook.stop === "turn_complete" && !!o.outlook.after.attack));

// Keep an explicit allowlist at the learned evaluator boundary. No opaque
// input vectors, raw state, offers' original rank, identifiers or outcomes.
export function features(x: CorpStrategicInput, i: number): number[] {
  const { context: c } = x,
    o = x.alternatives[i]!,
    p = c.position;
  assert(x.schema === "corp-strategy-options-v2" && x.portfolio && complete(o));
  const index = roles.indexOf(o.role);
  assert(index >= 0);
  const goal =
    o.role === "score" && c.intent.active === "corp.fast_advance"
      ? "accelerated_score"
      : rolesToGoal[index];
  const deck = c.deck.automatic.opportunities.find((g) => g.goal === goal);
  const hand = c.tools.find((g) => g.goal === goal);
  const central = o.site === "hq" || o.site === "rd";
  const remote = o.site === "remote" || o.site === "new";
  const pressure =
    o.site === "hq"
      ? p.hqPressure
      : o.site === "rd"
        ? p.rdPressure
        : remote
          ? p.remotePressure
          : 0;
  const q = o.protection,
    a = o.outlook!.after,
    matchpoint = p.runnerPoints === c.pointsToWin - 1;
  const v = [
    ...roles.map((r) => Number(r === o.role)),
    Number(central),
    Number(remote),
    clamp(o.immediate.credits, 12),
    clamp(o.immediate.clicks, 3),
    Number(!!q),
    q ? q.access.numerator / q.access.denominator : 0,
    clamp(q?.requiredCredits ?? 0, 12),
    clamp(q?.requiredClicks ?? 0, 3),
    Number(!!q?.protectsScore && q.funded),
    clamp(p.runnerCredits, 18),
    clamp(p.visibleBreakers, 5),
    Number(matchpoint),
    pressure,
    clamp(o.score?.points ?? 0, 7),
    clamp(a.points - p.corpPoints, 7),
    clamp(o.score?.timing?.advancesRequired ?? 0, 6),
    clamp(a.horizon?.nextPoints ?? 0, 7),
    clamp(a.horizon?.secondPoints ?? 0, 7),
    clamp(o.funding?.gain ?? 0, 10),
    Number(o.creditUse?.onTime === true && o.creditUse.closes),
    clamp(a.free, 18),
    Number(!!deck && !deck.missing.length),
    Number(!!hand?.groups.length && hand.groups.every((g) => g.inHand > 0)),
    Number(!!deck?.scarce.length),
    (o.role === "score" ? pressure : 0) * Number(matchpoint),
  ];
  assert(v.length === featureNames.length && v.every(Number.isFinite));
  return v;
}

export type Pair = {
  a: number[];
  b: number[];
  target: -1 | 0 | 1;
  group: string;
};
export type Model = {
  method: "linear" | "neural";
  w: number[];
  hidden: number[][];
  bias: number[];
};
const dot = (a: readonly number[], b: readonly number[]) =>
  a.reduce((s, v, i) => s + v * b[i]!, 0);
export function predict(model: Model, x: number[]) {
  assert.equal(x.length, featureNames.length);
  return model.method === "linear"
    ? dot(model.w, x)
    : dot(
        model.w,
        model.hidden.map((w, i) => Math.tanh(dot(w, x) + model.bias[i]!)),
      );
}
const vector = (n: number, f: (i: number) => number = () => 0) =>
  Array.from({ length: n }, (_, i) => f(i));
export function train(rows: readonly Pair[], method: Model["method"]): Model {
  assert(
    rows.length && rows.some((r) => r.target !== 0),
    "training:no_differing_outcomes",
  );
  const dim = featureNames.length,
    width = 6,
    rate = 0.07,
    l2 = 0.015;
  // Fixed hyperparameters are pre-registered; no pilot/holdout tuning.
  const m: Model =
    method === "linear"
      ? { method, w: vector(dim), hidden: [], bias: [] }
      : {
          method,
          w: vector(width, (i) => 0.05 * Math.cos(i + 1)),
          hidden: vector(width).map((_, i) =>
            vector(dim, (j) => 0.1 * Math.sin((i + 1) * (j + 1))),
          ),
          bias: vector(width),
        };
  for (let epoch = 0; epoch < 400; epoch++) {
    const gw = vector(m.w.length),
      gh = m.hidden.map(() => vector(dim)),
      gb = vector(m.bias.length);
    for (const { a, b, target } of rows) {
      const error = (predict(m, b) - predict(m, a) - target) / rows.length;
      if (method === "linear") {
        gw.forEach((v, i) => {
          gw[i] = v + error * (b[i]! - a[i]!);
        });
      } else {
        for (const [sign, x] of [
          [1, b],
          [-1, a],
        ] as const) {
          m.hidden.forEach((w, i) => {
            const h = Math.tanh(dot(w, x) + m.bias[i]!),
              d = sign * error * m.w[i]! * (1 - h * h);
            gw[i]! += sign * error * h;
            gb[i]! += d;
            w.forEach((_, j) => {
              gh[i]![j]! += d * x[j]!;
            });
          });
        }
      }
    }
    const step = (w: number[], g: number[]) =>
      w.forEach((v, i) => {
        w[i] = v - rate * (g[i]! + l2 * v);
      });
    step(m.w, gw);
    step(m.bias, gb);
    m.hidden.forEach((w, i) => step(w, gh[i]!));
  }
  return m;
}
export function validation(rows: Pair[], method: Model["method"]) {
  const groups = [...new Set(rows.map((r) => r.group))];
  const losses = groups.flatMap((group) => {
    const others = rows.filter((r) => r.group !== group);
    if (!others.some((r) => r.target !== 0)) return [];
    const m = train(others, method);
    return rows
      .filter((r) => r.group === group)
      .map(({ a, b, target }) => ({
        error: (predict(m, b) - predict(m, a) - target) ** 2,
        zeroError: target ** 2,
      }));
  });
  const mse = (key: "error" | "zeroError") =>
    losses.length
      ? losses.reduce((a, b) => a + b[key], 0) / losses.length
      : null;
  return {
    groups: groups.length,
    scored: losses.length,
    mse: mse("error"),
    zeroMse: mse("zeroError"),
  };
}

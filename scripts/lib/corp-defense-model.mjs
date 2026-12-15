import assert from "node:assert/strict";
import { fitPaired, predictPaired } from "./corp-opening-model.mjs";
import { turnVector, turnDoctrine } from "./corp-turn-model.mjs";

const names = [
  "expectedLoss",
  "hq",
  "clickSlack",
  "creditSlack",
  "ice",
  "agendas",
  "income",
  "hqLayers",
  "rdLayers",
  "fortLayers",
  "cash",
  "sharedRez",
  "unprotectedExposure",
  "residualExposure",
  "terminalRisk",
  "reserveForDefense",
  "reserveForScoring",
  "exposureWithScore",
  "agendaAccess",
  "safePoints",
  "defenseFit",
  "fortFit",
  "fastFit",
];
const schema = "corp-defense-linear-v1";

function exact(value, fields) {
  assert.deepEqual(
    Object.keys(value).sort(),
    [...fields].sort(),
    "defense:fields",
  );
}
function count(n) {
  return Number.isSafeInteger(n) && n >= 0;
}
function features(line, profile, doctrine, strategy) {
  exact(profile, [
    "runnerClicks",
    "runnerCredits",
    "defenseFirst",
    "keepingScore",
    "withoutRez",
  ]);
  const { defenseFirst: d, withoutRez: w, keepingScore: k } = profile,
    a = line.agenda;
  assert(
    count(profile.runnerCredits) &&
      count(profile.runnerClicks) &&
      profile.runnerClicks > 0,
  );
  const score = a?.requiredBeforeNextTurn ?? 0;
  assert.equal(k === null, score > line.cash, "defense:score_reserve");
  for (const q of k === null ? [d, w] : [d, w, k]) {
    exact(q, ["exposure", "maximumPoints", "terminal", "agendaAccess", "rez"]);
    assert(
      count(q.rez) &&
        q.rez <= line.rez &&
        q.rez <= line.cash &&
        count(q.maximumPoints),
    );
    assert(
      typeof q.terminal === "boolean" &&
        Number.isFinite(q.exposure) &&
        q.exposure >= 0 &&
        q.exposure <= q.maximumPoints + 1e-9,
    );
    assert(
      a
        ? Number.isFinite(q.agendaAccess) &&
            q.agendaAccess >= 0 &&
            q.agendaAccess <= 1
        : q.agendaAccess === null,
    );
  }
  assert.equal(w.rez, 0);
  if (k) assert(k.rez + score <= line.cash, "defense:double_spend");
  if (score === 0) assert.deepEqual(k, d);
  const safe =
    a && k && k.agendaAccess === 0 && a.clicks <= a.nextClicks ? a.points : 0;
  const focus = (id) => 1 + Number(strategy === id);
  return [
    line.hq,
    line.rd,
    line.remote,
    line.cash,
    d.rez,
    w.exposure,
    d.exposure,
    Number(d.terminal),
    line.cash - d.rez,
    line.cash - score - (k ? k.rez : 0),
    k ? k.exposure : d.exposure,
    a ? (k ? k.agendaAccess : d.agendaAccess) : 0,
    safe,
    doctrine.ice * focus("corp.ice_tax_glacier") * (w.exposure - d.exposure),
    doctrine.remote * focus("corp.remote_scoring") * safe,
    doctrine.fast *
      focus("corp.fast_advance") *
      doctrine.shortShare *
      Number(!a?.planned),
  ];
}

export function defenseVector({ input, doctrine }) {
  exact(input, ["schema", "turn", "score", "central"]);
  assert.equal(input.schema, "corp-opening-defense-v1");
  exact(doctrine, ["ice", "remote", "fast", "shortShare"]);
  assert(
    Object.values(doctrine).every((n) => Number.isFinite(n) && n >= 0) &&
      doctrine.shortShare <= 1,
  );
  const opening = turnVector(input.turn).slice(0, 7);
  const side = (key) =>
    features(
      input.turn[key],
      input[key],
      doctrine,
      input.turn.opening.situation.strategy,
    );
  const a = side("central"),
    b = side("score");
  return [...opening, ...a.map((v, i) => v - b[i])];
}

export const fitDefense = (rows) =>
  fitPaired(rows, names, defenseVector, schema);
export const predictDefense = (model, x) =>
  predictPaired(model, x, names, defenseVector, schema);
export function defenseTurnEvaluator(model, automatic) {
  const doctrine = turnDoctrine(automatic);
  return (input) => ({
    central: predictDefense(model, { input, doctrine }),
    score: 0,
  });
}

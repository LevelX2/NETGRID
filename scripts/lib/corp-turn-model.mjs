import assert from "node:assert/strict";
import { vector, fitPaired, predictPaired } from "./corp-opening-model.mjs";

const names = [
  "expectedLoss",
  "hq",
  "clickSlack",
  "creditSlack",
  "ice",
  "agendas",
  "income",
  "protectedHQ",
  "protectedRD",
  "protectedRemotes",
  "liquid",
  "reserve",
  "agenda",
  "protectedAgenda",
  "fundedPoints",
  "missingCredits",
];
const schema = "corp-turn-linear-v1";

function exact(value, keys) {
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), "turn:fields");
}
function features(line, opening, first) {
  exact(line, [
    "steps",
    "hq",
    "rd",
    "remote",
    "cash",
    "rez",
    "afterRez",
    "agenda",
  ]);
  const { steps, agenda: a } = line;
  assert.equal(steps.length, 3);
  let cash = opening.situation.credits;
  const sites = { hq: 0, rd: 0, remote: 0 };
  assert.equal(steps[0].use, "ice");
  assert.equal(
    steps[0].site,
    first === "score" ? "remote" : opening.central.fort,
  );
  assert.equal(steps[0].rezAfter, opening[first].rezCredits);
  assert.equal(steps[0].paid, opening[first].installCredits);
  for (const [i, s] of steps.entries()) {
    exact(s, [
      "use",
      "site",
      "paid",
      "clicks",
      "income",
      "cashAfter",
      "clicksAfter",
      "rezAfter",
    ]);
    assert(
      [s.paid, s.rezAfter, s.cashAfter].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ),
    );
    assert.equal(s.clicks, 1);
    assert.equal(s.clicksAfter, 2 - i);
    assert.equal(s.income, Number(s.use === "income"));
    cash += s.income - s.paid;
    assert.equal(s.cashAfter, cash);
    if (s.use === "ice") {
      assert(Object.hasOwn(sites, s.site));
      sites[s.site]++;
    } else if (s.use === "income") assert.equal(s.site, null);
    else {
      assert(["advance", "agenda"].includes(s.use));
      assert.equal(s.site, "remote");
    }
  }
  for (const key of Object.keys(sites)) assert.equal(line[key], sites[key]);
  assert.equal(line.cash, cash);
  assert.equal(line.rez, steps.at(-1).rezAfter);
  assert.equal(line.afterRez, cash - line.rez);
  assert.equal(
    steps.filter((s) => s.use === "agenda").length,
    Number(a !== null),
  );
  if (a !== null) {
    exact(a, [
      "planned",
      "protected",
      "points",
      "credits",
      "clicks",
      "nextClicks",
      "requiredBeforeNextTurn",
      "gapAfterRez",
      "onTime",
    ]);
    assert.equal(typeof a.planned, "boolean");
    assert.equal(typeof a.protected, "boolean");
    assert(!a.protected || line.remote > 0);
    assert(
      [
        a.credits,
        a.clicks,
        a.points,
        a.nextClicks,
        a.requiredBeforeNextTurn,
      ].every((x) => Number.isSafeInteger(x) && x >= 0),
    );
    assert(a.requiredBeforeNextTurn <= a.credits);
    assert.equal(
      a.gapAfterRez,
      Math.max(0, a.requiredBeforeNextTurn - line.afterRez),
    );
    assert.equal(a.onTime, a.gapAfterRez === 0 && a.clicks <= a.nextClicks);
  }
  return [
    line.hq,
    line.rd,
    line.remote,
    line.cash,
    line.rez,
    Number(!!a),
    Number(!!a?.protected),
    a?.onTime ? a.points : 0,
    a?.gapAfterRez ?? Math.max(0, -line.afterRez),
  ];
}
export function turnVector(x) {
  exact(x, ["schema", "opening", "central", "score"]);
  assert.equal(x.schema, "corp-opening-turn-v1");
  const a = features(x.central, x.opening, "central");
  const b = features(x.score, x.opening, "score");
  return [...vector(x.opening), ...a.map((v, i) => v - b[i])];
}

export const fitTurn = (rows) => fitPaired(rows, names, turnVector, schema);
export const predictTurn = (model, x) =>
  predictPaired(model, x, names, turnVector, schema);

// A continuous profile of the player's own deck. The active strategy is a
// runtime intention, not a deck key. A blocked high score is unusable.
export function turnDoctrine(automatic) {
  const { cardCount, strategies, playbook } = automatic;
  const short = playbook.counts.shortAgendas;
  assert(
    Number.isSafeInteger(cardCount) &&
      cardCount > 0 &&
      Number.isSafeInteger(short) &&
      short >= 0 &&
      short <= cardCount,
  );
  function strength(id) {
    const matches = strategies.filter((s) => s.strategyId === id);
    assert.equal(matches.length, 1, "turn:strategy_binding");
    const [s] = matches;
    assert(
      ["productive", "blocked", "supporting", "diagnostic_only"].includes(
        s.status,
      ) &&
        Number.isFinite(s.score) &&
        s.score >= 0,
      "turn:strategy",
    );
    return s.status === "productive" ? s.score : 0;
  }
  return {
    ice: strength("corp.ice_tax_glacier"),
    remote: strength("corp.remote_scoring"),
    fast: strength("corp.fast_advance"),
    shortShare: short / cardCount,
  };
}

const doctrineNames = [
  ...names,
  "fundedCentralDefense",
  "protectedScoring",
  "heldFastAgenda",
];
const doctrineSchema = "corp-turn-deck-v1";
export function doctrineVector({ input, doctrine }) {
  exact(doctrine, ["ice", "remote", "fast", "shortShare"]);
  const active = input.opening.situation.strategy;
  assert(typeof active === "string" && active.length);
  assert(
    Object.values(doctrine).every((n) => Number.isFinite(n) && n >= 0) &&
      doctrine.shortShare <= 1,
  );
  const delta = (f) => f(input.central) - f(input.score);
  const focus = (id) => 1 + Number(active === id);
  return [
    ...turnVector(input),
    doctrine.ice *
      focus("corp.ice_tax_glacier") *
      delta((x) => (x.afterRez < 0 ? 0 : Number(x.hq > 0) + Number(x.rd > 0))),
    doctrine.remote *
      focus("corp.remote_scoring") *
      delta((x) => Number((x.agenda?.protected && x.agenda.onTime) || false)),
    doctrine.fast *
      focus("corp.fast_advance") *
      doctrine.shortShare *
      delta((x) => Number(!x.agenda?.planned)),
  ];
}
export const fitDoctrine = (rows) =>
  fitPaired(rows, doctrineNames, doctrineVector, doctrineSchema);
export const predictDoctrine = (model, x) =>
  predictPaired(model, x, doctrineNames, doctrineVector, doctrineSchema);
export function confirmDeckTurn(
  forecast,
  receipt,
  fort,
  central,
  method = "deckLinear",
) {
  const score = forecast.predictions[method];
  assert(Number.isFinite(score));
  assert.equal(receipt.n, forecast.n);
  assert.deepEqual(receipt.values, { central: score, score: 0 });
  assert.equal(receipt.confirmed, score > 0 ? "central" : "score");
  assert.equal(receipt.hashes.length, 7);
  assert.deepEqual(
    receipt.hashes,
    (score > 0 ? central : fort).slice(0, 7),
    "turn:unconfirmed_prediction",
  );
}

export function deckTurnEvaluator(model, automatic) {
  const doctrine = turnDoctrine(automatic);
  return (input) => ({
    central: predictDoctrine(model, { input, doctrine }),
    score: 0,
  });
}

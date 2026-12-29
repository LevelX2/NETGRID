import assert from "node:assert/strict";
import test from "node:test";
import {
  fitOpening,
  predictOpening,
  verifyAbortedPair,
  checkGroups,
  summarizeOpening,
  vector,
} from "./lib/corp-opening-model.mjs";

test("only a replay-confirmed interruption at this runner encounter can remove a pair", () => {
  const failure = {
    side: "runner",
    code: "missing_plan_module_coverage",
    timingPoint: "run.encounter_ice",
    stateVersion: 194,
  };
  const evidence = {
    manifest: "series",
    head: "engine",
    n: 20,
    k: "R",
    termination: "runtime_failure",
    actions: 194,
    replay: true,
    failures: [failure],
  };
  const verify = (patch) =>
    verifyAbortedPair(
      { n: 20 },
      "R",
      { ...evidence, ...patch },
      "series",
      "engine",
    );
  const { n, k, reason, actions } = verify({});
  assert.deepEqual(
    { n, k, reason, actions },
    {
      n: evidence.n,
      k: evidence.k,
      reason: failure.code,
      actions: evidence.actions,
    },
  );
  for (const patch of [
    { manifest: "other" },
    { head: "other" },
    { n: 21 },
    { k: "A" },
    { termination: "game_result" },
    { actions: 193 },
    { replay: false },
    { failures: [] },
    { failures: [{ ...failure, side: "corp" }] },
    { failures: [{ ...failure, code: "invalid_action" }] },
  ])
    assert.throws(() => verify(patch));
});
function input(inHand) {
  return {
    central: {
      fort: "hq",
      expectedAgendaLoss: { numerator: 1, denominator: 2 },
    },
    score: {
      timing: {
        advancesRequired: 4,
        agendaClicks: 1,
        agendaCredits: 0,
        guaranteedNext: 3,
      },
      advanceClicks: 4,
      scoreCredits: 4,
      creditsLeft: 4,
      reserveCredits: 4,
      clicksLeft: 2,
    },
    tools: { ice: { inHand }, income: { inHand: 0 }, agendas: { inHand: 1 } },
  };
}
test("a stopped opening pays the score floor only once and needs an exact price", () => {
  const x = input(1);
  assert.deepEqual(vector(x).slice(2, 4), [0, 0]);
  x.score.scoreCredits = null;
  assert.throws(() => vector(x), /missing_price/);
});
test("ridge uses the train scale, keeps a zero label and ignores constants", () => {
  const rows = [-1, 0, 1].map((delta) => ({ delta, input: input(2 + delta) }));
  const model = fitOpening(rows);
  assert.equal(model.n, 3);
  assert.equal(predictOpening(model, input(2)), 0);
  assert(Math.abs(predictOpening(model, input(3)) - 0.5) < 1e-10);
  const other = input(1);
  other.tools.income.inHand = 7;
  assert.equal(predictOpening(model, input(1)), predictOpening(model, other));
  assert.deepEqual(model, fitOpening(rows));
});
test("origin and both family keys stay apart even for the same opening features", () => {
  const a = {
    stage: "train",
    corp: "C",
    runner: "R",
    seed: "1",
    matchId: "a",
    simulationRngSeed: "a1",
  };
  const b = {
    stage: "validation",
    corp: "V",
    runner: "W",
    seed: "2",
    matchId: "b",
    simulationRngSeed: "b2",
  };
  checkGroups([a, b]);
  for (const k of ["corp", "runner", "seed", "simulationRngSeed", "matchId"])
    assert.throws(() => checkGroups([a, { ...b, [k]: a[k] }]));
});
test("ties keep the scoring fort and gains and losses stay paired", () => {
  const rows = [
    [1, 0, 0],
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
  ].map(([reference, central, v]) => ({
    reference,
    central,
    predictions: { linear: v },
  }));
  assert.deepEqual(summarizeOpening(rows, "linear"), {
    wins: 3,
    changes: 3,
    gains: 1,
    losses: 1,
    signP: 1,
  });
});

import { fitTurn, predictTurn, turnVector } from "./lib/corp-turn-model.mjs";

function turns(reserve) {
  const opening = input(2);
  opening.situation = { credits: 5 };
  for (const branch of ["score", "central"])
    Object.assign(opening[branch], { rezCredits: 1, installCredits: 0 });
  function route(fort) {
    const rez = fort ? reserve : 2;
    const steps = [fort ? "remote" : "hq", "rd", "remote"].map((site, i) => ({
      site,
      use: i === 2 ? "agenda" : "ice",
      clicks: 1,
      income: 0,
      paid: 0,
      clicksAfter: 2 - i,
      cashAfter: 5,
      rezAfter: i === 0 ? 1 : rez,
    }));
    return {
      steps,
      remote: Number(fort),
      hq: Number(!fort),
      rd: 1,
      cash: 5,
      rez,
      afterRez: 5 - rez,
      agenda: {
        planned: true,
        protected: fort,
        points: 2,
        credits: 3,
        clicks: 3,
        nextClicks: 3,
        requiredBeforeNextTurn: 3,
        gapAfterRez: Math.max(0, rez - 2),
        onTime: rez <= 2,
      },
    };
  }
  return {
    schema: "corp-opening-turn-v1",
    opening,
    central: route(false),
    score: route(true),
  };
}

test("the turn model can distinguish identical openings by their follow-up bill", () => {
  const a = turns(2),
    b = turns(4);
  assert.deepEqual(vector(a.opening), vector(b.opening));
  assert.notDeepEqual(turnVector(a), turnVector(b));
  const m = fitTurn([
    { input: a, delta: -1 },
    { input: b, delta: 1 },
  ]);
  assert(predictTurn(m, a) < 0 && predictTurn(m, b) > 0);
  const frozen = structuredClone(m);
  predictTurn(m, turns(6));
  assert.deepEqual(m, frozen);
});

test("incomplete or mispriced continuations and evidence fields are refused", () => {
  for (const change of [
    (r) => r.steps.pop(),
    (r) => r.rez++,
    (r) => r.steps[1].paid++,
    (r) => (r.steps[0].site = "hq"),
    (r) => (r.agenda.onTime = false),
    (r) => (r.agenda.credits = null),
    (r) => (r.winner = "corp"),
    (r) => (r.steps[2].id = "hidden"),
  ]) {
    const x = turns(2);
    change(x.score);
    assert.throws(() => turnVector(x));
  }
});

import {
  fitDefense,
  defenseVector,
  predictDefense,
} from "./lib/corp-defense-model.mjs";

function defenseCase() {
  const turn = turns(4);
  turn.opening.situation.strategy = "corp.remote_scoring";
  const empty = {
    rez: 0,
    maximumPoints: 2,
    exposure: 2,
    terminal: false,
    agendaAccess: 1,
  };
  const stop = {
    rez: 1,
    maximumPoints: 0,
    exposure: 0,
    terminal: false,
    agendaAccess: 0,
  };
  const site = (choice) => ({
    runnerClicks: 4,
    runnerCredits: 5,
    withoutRez: empty,
    defenseFirst: choice,
    keepingScore: choice,
  });
  return {
    doctrine: { ice: 60, remote: 60, fast: 0, shortShare: 0 },
    input: {
      schema: "corp-opening-defense-v1",
      turn,
      score: site(stop),
      central: site(empty),
    },
  };
}
test("a cheaper joint stop can protect a score despite the full bill; a reachable agenda cannot", () => {
  const a = defenseCase(),
    b = defenseCase();
  b.input.score.defenseFirst = b.input.score.keepingScore =
    b.input.score.withoutRez;
  assert.deepEqual(turnVector(a.input.turn), turnVector(b.input.turn));
  assert.notDeepEqual(defenseVector(a), defenseVector(b));
  const m = fitDefense([
    { input: a, delta: -1 },
    { input: b, delta: 1 },
  ]);
  assert(predictDefense(m, a) < 0 && predictDefense(m, b) > 0);
  const clone = structuredClone(a);
  clone.input.turn.score.rez = 5;
  clone.input.turn.score.steps[2].rezAfter = 5;
  clone.input.turn.score.afterRez = 0;
  clone.input.turn.score.agenda.gapAfterRez = 3;
  assert.deepEqual(defenseVector(a), defenseVector(clone));
});
test("rejects duplicated cash, unbound observations, partial quotes and hidden labels", () => {
  for (const change of [
    (x) => (x.keepingScore.rez = 3),
    (x) => (x.keepingScore = null),
    (x) => (x.withoutRez.rez = 1),
    (x) => (x.defenseFirst.agendaAccess = null),
    (x) => (x.defenseFirst.exposure = NaN),
    (x) => (x.winner = "runner"),
    (x) => (x.runnerHand = []),
  ]) {
    const a = defenseCase();
    change(a.input.score);
    assert.throws(() => defenseVector(a));
  }
});
import {
  confirmDeckTurn,
  doctrineVector,
  turnDoctrine,
  deckTurnEvaluator,
  fitDoctrine,
} from "./lib/corp-turn-model.mjs";
test("a deck forecast must reproduce the chosen turn, including the last click", () => {
  const forecast = { n: 11, predictions: { deckLinear: 1 } };
  const a = [1, 2, 3, 4, 5, 6, 7],
    b = [1, 2, 3, 14, 15, 16, 17];
  const trial = {
    n: 11,
    confirmed: "central",
    values: { score: 0, central: 1 },
    hashes: b,
  };
  confirmDeckTurn(forecast, trial, a, b);
  assert.throws(
    () => confirmDeckTurn(forecast, { ...trial, hashes: a }, a, b),
    /unconfirmed_prediction/,
  );
  assert.throws(
    () =>
      confirmDeckTurn(
        forecast,
        { ...trial, hashes: [1, 2, 3, 14, 15, 6, 17] },
        a,
        b,
      ),
    /unconfirmed_prediction/,
  );
});

test("deck fit depends on productive tools and active intent, never a deck fingerprint", () => {
  const automatic = {
    cardCount: 45,
    playbook: { counts: { shortAgendas: 4 } },
    strategies: [
      "corp.ice_tax_glacier",
      "corp.remote_scoring",
      "corp.fast_advance",
    ].map((strategyId) => ({ strategyId, status: "productive", score: 90 })),
  };
  const a = turns(2),
    b = turns(4);
  for (const x of [a, b]) x.opening.situation.strategy = "corp.ice_tax_glacier";
  const doctrine = turnDoctrine(automatic);
  const f = () => doctrineVector({ input: a, doctrine }).slice(-3);
  assert.deepEqual(f(), [180, -90, 0]);
  a.opening.situation.strategy = "corp.remote_scoring";
  assert.deepEqual(f(), [90, -180, 0]);
  const model = fitDoctrine([
    { input: { input: a, doctrine }, delta: -1 },
    { input: { input: b, doctrine }, delta: 1 },
  ]);
  const score = deckTurnEvaluator(model, automatic)(a);
  assert.deepEqual(
    deckTurnEvaluator(model, {
      ...automatic,
      deckHash: "unknown",
      name: "custom",
    })(a),
    score,
  );
  automatic.strategies[0].status = "blocked";
  assert.equal(turnDoctrine(automatic).ice, 0);
  automatic.strategies.pop();
  assert.throws(() => turnDoctrine(automatic), /turn:strategy_binding/);
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  fitOpening,
  predictOpening,
  checkGroups,
  summarizeOpening,
  vector,
} from "./lib/corp-opening-model.mjs";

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

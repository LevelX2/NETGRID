import { test } from "node:test";
import assert from "node:assert/strict";
import { compareG2, type ActionProof, type G2Game } from "./corp-g2-native.mts";

const command = (index: number, name: string): ActionProof => ({
  index,
  command: name,
  input: "visible-" + index,
  legal: "legal-" + index,
  randomness: "rng-" + index,
  history: "event-" + index,
  stateBefore: "before-" + index,
  after: "after-" + index,
  actionId: name,
  direct: true,
  side: "corp",
  type: "gain_credit",
  turn: 1,
  pointsBefore: { corp: 0, runner: 0 },
  pointsAfter: { corp: 0, runner: 0 },
});
const start = {
  id: "g2-test",
  phase: "pilot",
  corp: "c",
  runner: "r",
  corpFamily: "cf",
  runnerFamily: "rf",
  seed: "s",
  simulationRngSeed: "t",
  alternatives: 1,
  block: 1,
  sampling: "seeded",
};
function evidence(
  lane: G2Game["lane"],
  name: string,
  selected = 0,
  values = [4, 3],
) {
  return {
    lane,
    start,
    deckHashes: { corp: "c", runner: "r" },
    actions: [command(0, "start"), command(1, name)],
    calls: {
      1: {
        input: "x",
        options: "hash",
        vectors: [[1], [2]],
        scores: [4, 3],
        used: values,
      },
    },
    receipts: {
      1: {
        selected,
        values,
        options: [{}, {}],
        bindings: [{ action: "act" }, { action: "alt" }],
      },
    },
    result: { winner: "corp" },
  } as unknown as G2Game;
}
test("G2 allows score changes, requires ordered offers, RNG, LegalActions and true difference", () => {
  const a = evidence("B", "act"),
    b = evidence("C", "alt", 1, [4, 5]);
  const p = compareG2(a, b);
  assert.equal(p.valid, true);
  assert.equal(p.split, 1);
  assert.equal(p.scoreChanges, 1);
  b.actions[0]!.randomness = "wrong";
  assert.throws(() => compareG2(a, b), /g2:prefix/u);
  b.actions[0]!.randomness = a.actions[0]!.randomness;
  b.actions[1]!.legal = "wrong";
  assert.throws(() => compareG2(a, b), /g2:split_input/u);
  b.actions[1]!.legal = a.actions[1]!.legal;
  b.receipts[1]!.bindings.reverse();
  assert.throws(() => compareG2(a, b), /g2:ordered_offers_and_bindings/u);
});
test("zero strength must preserve commands and plan selection; later deviation is not the selected counterfactual", () => {
  const a = evidence("B", "act"),
    same = evidence("C0", "act");
  assert.equal(compareG2(a, same).valid, true);
  assert.throws(
    () => compareG2(a, evidence("C0", "alt", 1, [4, 5])),
    /nonidentical_zero_control/u,
  );
  const t = {
    index: 1,
    baseline: 0,
    alternative: 1,
    actionId: "alt",
    input: "x",
    role: "defense",
    site: null,
    tier: 0,
    rank: "0",
    effectiveProtection: true,
    reachablePoints: 0,
    runnerSix: true,
  };
  assert.equal(compareG2(a, evidence("T", "act"), t).valid, false);
  assert.equal(compareG2(a, evidence("T", "alt", 1, [4, 1004]), t).valid, true);
});

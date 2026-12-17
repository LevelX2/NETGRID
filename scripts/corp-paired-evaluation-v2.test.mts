import { test } from "node:test";
import assert from "node:assert/strict";
import {
  neutral,
  proveEvaluation,
  type Evidence,
} from "./corp-paired-evaluation-v2-native.mts";
const action = (command: string, actionId: string) => ({
  command,
  actionId,
  input: "visible",
  stateBefore: "same",
  after: "after",
  randomness: "rng",
  history: "events",
});
const receipt = {
  options: [{ role: "defense" }, { role: "economy" }],
  bindings: [{ action: "x" }, { action: "x" }],
  rejected: ["illegal"],
  selected: 0,
  values: [1, 2],
};
const fixture = () =>
  ({
    actions: [action("equal", "x"), action("ref", "r")],
    receipts: [
      [0, structuredClone(receipt)],
      [1, structuredClone(receipt)],
    ],
    calls: [
      [0, { input: "same" }],
      [1, { input: "target" }],
    ],
    decisionSummaries: {},
  }) as unknown as Evidence;
test("policy values and equal-command intent are separate from neutral proof", () => {
  const a = fixture(),
    b = fixture();
  b.receipts[0]![1]!.selected = 1;
  b.receipts[0]![1]!.values = [2, 3];
  b.actions[1]!.command = "alternative";
  const p = proveEvaluation(a, b);
  assert.equal(p.index, 1);
  assert.equal(p.changedValues, 1);
  assert.equal(p.sameCommandDifferentIntent, 1);
  assert.deepEqual(neutral({ values: [1], selected: 0, origins: ["x"] }), {
    origins: ["x"],
  });
});
test("rejects order, commands, RNG, inputs, rejected offers and unbound intent", () => {
  const corruptions: ((b: Evidence) => void)[] = [
    (b) => (b.receipts[0]![1]!.options as unknown as unknown[]).reverse(),
    (b) => {
      b.actions[0]!.randomness = "wrong";
    },
    (b) => {
      b.actions[0]!.history = "wrong";
    },
    (b) => {
      b.actions[0]!.input = "wrong";
    },
    (b) => {
      b.actions[0]!.after = "wrong";
    },
    (b) => {
      b.receipts[0]![1]!.selected = 7;
    },
    (b) => {
      b.receipts[0]![1]!.rejected.reverse();
      b.receipts[0]![1]!.rejected.length = 0;
    },
    (b) => {
      b.calls.pop();
    },
  ];
  for (const change of corruptions) {
    const a = fixture(),
      b = fixture();
    b.actions[1]!.command = "alternative";
    change(b);
    assert.throws(() => proveEvaluation(a, b));
  }
});

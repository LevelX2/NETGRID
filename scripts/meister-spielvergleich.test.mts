import assert from "node:assert/strict";
import { test } from "node:test";
import { pairedScore95, winSummary } from "./meister-spielvergleich.mts";

const corp = { kind: "game_result", winner: "corp" } as const;
const runner = { kind: "game_result", winner: "runner" } as const;
const draw = { kind: "game_result", winner: "draw" } as const;
const limit = { kind: "action_limit", winner: "action_limit_reached" } as const;

function pairs(plus: number, minus: number, n: number) {
  return Array.from({ length: n }, (_, i) => ({
    pre_stage_2: i < plus ? runner : corp,
    uniform: i >= plus && i < plus + minus ? runner : corp,
  }));
}

function close(actual: number, expected: number) {
  assert(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);
}

test("no switches and unanimous switches have nondegenerate boundary intervals", () => {
  // For zero switches q=|d|. For all switches q=1. Solve each quadratic directly.
  const tail = (100 * 3.841458820694125) / (192 + 3.841458820694125);
  const same = winSummary(pairs(0, 0, 192), -2);
  assert.deepEqual(same.corpWins, { pre_stage_2: 192, uniform: 192 });
  close(same.score95!.lowerPp, -tail);
  close(same.score95!.upperPp, tail);
  const all = pairedScore95({ plus: 192, zero: 0, minus: 0 })!;
  close(all.lowerPp, 100 - 2 * tail);
  assert.equal(all.upperPp, 100);
  assert.equal(pairedScore95({ plus: 0, zero: 0, minus: 0 }), null);
  assert.throws(() => pairedScore95({ plus: 0, zero: -1, minus: 1 }));
});

test("inverting the paired score uses the restricted nuisance estimate and preserves arm direction", () => {
  const x = winSummary(pairs(17, 9, 192), -2);
  assert.deepEqual(x.counts, { plus: 17, zero: 166, minus: 9 });
  assert.deepEqual(x.corpWins, { pre_stage_2: 175, uniform: 183 });
  const ci = x.score95!;
  close(ci.differencePp, (100 * 8) / 192);
  // Independently solve the likelihood quadratic and verify the score on both endpoints.
  for (const d of [ci.lowerPp / 100, ci.upperPp / 100]) {
    const b = 26 + 8 * d,
      c = 8 * d - 166 * d * d;
    const q = (b + Math.sqrt(b * b - 4 * 192 * c)) / (2 * 192);
    close((192 * (8 / 192 - d) ** 2) / (q - d * d), 3.841458820694125);
  }
  const swapped = winSummary(pairs(9, 17, 192), -2).score95!;
  close(swapped.lowerPp, -ci.upperPp);
  close(swapped.upperPp, -ci.lowerPp);
});

test("loss stops use the upper bound at −2 overall and −5 per development list", () => {
  assert.equal(winSummary(pairs(5, 17, 192), -2).stopForLoss, false);
  assert.equal(winSummary(pairs(5, 18, 192), -2).stopForLoss, true);
  assert.equal(winSummary(pairs(0, 5, 24), -5).stopForLoss, false);
  assert.equal(winSummary(pairs(0, 6, 24), -5).stopForLoss, true);
  assert.equal(winSummary(pairs(0, 6, 48), -5).stopForLoss, false);
  assert.equal(winSummary(pairs(0, 7, 48), -5).stopForLoss, true);
});

test("a limit on either arm excludes the whole pair. Draws are not Corp wins", () => {
  const limited = [
    { pre_stage_2: limit, uniform: corp },
    { pre_stage_2: runner, uniform: limit },
  ];
  // Malformed input at the JSON boundary is outside the validated Run type.
  const failed = JSON.parse(
    '{"kind":"runtime_failure","winner":"runtime_failure"}',
  );
  assert.throws(
    () => winSummary([{ pre_stage_2: failed, uniform: corp }], -5),
    /technical_failure/,
  );
  const empty = winSummary(limited, -5);
  assert.equal(empty.scored, 0);
  assert.equal(empty.stopForLoss, null);
  const x = winSummary(
    [
      ...limited,
      { pre_stage_2: draw, uniform: corp },
      { pre_stage_2: runner, uniform: draw },
    ],
    -5,
  );
  assert.equal(x.excludedAtLimit, 2);
  assert.equal(x.scored, 2);
  assert.equal(x.score95!.differencePp, 50);
});

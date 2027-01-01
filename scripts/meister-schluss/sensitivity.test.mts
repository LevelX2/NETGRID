import assert from "node:assert/strict";
import { test } from "node:test";
import { pairedScore95 } from "../meister-spielvergleich.mts";
import { sensitivity, verdict } from "./sensitivity.mts";
import { schedule } from "./design.mts";

test("the historical H is the baseline. Both gain conditions must hold before family checks", () => {
  const overall = (plus: number, minus: number, n: number) =>
    verdict({ plus, minus, zero: n - plus - minus }, "all");
  assert.equal(overall(0, 0, 0), "no_data");
  assert.equal(overall(3, 0, 100), "inconclusive");
  assert.equal(overall(29, 0, 1000), "inconclusive");
  assert.equal(overall(30, 0, 1000), "gain");
  // At -2 pp with no gains, 20 + 1.96 * sqrt(19.6) lies between 28 and 29.
  assert.equal(overall(0, 28, 1000), "inconclusive");
  assert.equal(overall(0, 29, 1000), "stop");
  assert.equal(
    verdict({ plus: 0, minus: 5, zero: 19 }, "family"),
    "inconclusive",
  );
  assert.equal(verdict({ plus: 0, minus: 6, zero: 18 }, "family"), "stop");
});

test("conditional switch calculation agrees with enumerating three possible outcomes per pair", () => {
  for (const [q, d] of [
    [0.25, 0.04],
    [0.25, -0.1],
    [1, -1],
    [1, 1],
  ] as const) {
    const n = 8;
    let aboveZero = 0,
      gain = 0,
      stop = 0;
    for (let plus = 0; plus <= n; plus++)
      for (let minus = 0; minus <= n - plus; minus++) {
        const zero = n - plus - minus;
        const factorial = (x: number): number =>
          x === 0 ? 1 : x * factorial(x - 1);
        const p =
          (factorial(n) /
            (factorial(plus) * factorial(minus) * factorial(zero))) *
          ((q + d) / 2) ** plus *
          ((q - d) / 2) ** minus *
          (1 - q) ** zero;
        const score = pairedScore95({ plus, minus, zero })!;
        if (score.lowerPp > 0) aboveZero += p;
        if (score.lowerPp > 0 && score.differencePp >= 3) gain += p;
        if (score.upperPp < -2) stop += p;
      }
    const result = sensitivity(n, q, d, "all");
    for (const [a, b] of [
      [aboveZero, result.aboveZero],
      [gain, result.gain],
      [stop, result.stop],
    ] as const) {
      assert(Math.abs(a - b) < 1e-12);
    }
  }
  assert.throws(() => sensitivity(8, 0.01, 0.03, "all"));
});

test("a known development family cannot enter the final roster", () => {
  assert.throws(
    () =>
      schedule(
        { corp: Array(4).fill("standard_corp_ivory_bastion"), runner: [] },
        "development-test-only",
      ),
    /overlapping family/,
  );
});

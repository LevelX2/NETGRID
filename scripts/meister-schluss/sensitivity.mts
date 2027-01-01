// Count possible paired outcomes, never simulate a game or draw a seed.
// The probability model assumes independent starts with a fixed switch
// rate q and true win difference d. No inference about unobserved families.
import assert from "node:assert/strict";
import { pairedScore95 } from "../meister-spielvergleich.mts";
import { families, size } from "./design.mts";

type Counts = Parameters<typeof pairedScore95>[0];

export function verdict(counts: Counts, group: "all" | "family") {
  const score = pairedScore95(counts);
  if (!score) return "no_data";
  if (score.upperPp < (group === "all" ? -2 : -5)) return "stop";
  const { plus, zero, minus } = counts;
  if (
    group === "all" &&
    score.lowerPp > 0 &&
    100 * (plus - minus) >= 3 * (plus + zero + minus)
  )
    return "gain";
  return "inconclusive";
}

// Normalize around the mode to avoid underflow in P(X=0) for large n.
function binomial(n: number, p: number) {
  const mode = Math.min(n, Math.floor((n + 1) * p));
  const weights = new Float64Array(n + 1);
  weights[mode] = 1;
  for (let i = mode; i > 0; i--)
    weights[i - 1] = (weights[i]! * i * (1 - p)) / ((n - i + 1) * p);
  for (let i = mode; i < n; i++)
    weights[i + 1] = (weights[i]! * (n - i) * p) / ((i + 1) * (1 - p));
  const sum = weights.reduce((s, x) => s + x, 0);
  return weights.map((w) => w / sum);
}

export function sensitivity(
  n: number,
  q: number,
  d: number,
  group: "all" | "family",
) {
  assert(
    Number.isSafeInteger(n) && n > 0 && q > 0 && q <= 1 && Math.abs(d) <= q,
  );
  let aboveZero = 0,
    gain = 0,
    stop = 0;
  // K changed winners. Conditional on K, X favored the candidate.
  for (const [k, pk] of binomial(n, q).entries()) {
    if (!pk) continue;
    const px = binomial(k, (q + d) / (2 * q));
    // With K fixed, both score bounds increase in X. Find the first
    // passing count at each boundary using the project's actual interval.
    function first(pass: (c: Counts) => boolean) {
      let lo = 0,
        hi = k + 1;
      while (lo < hi) {
        const plus = Math.floor((lo + hi) / 2);
        if (pass({ plus, zero: n - k, minus: k - plus })) hi = plus;
        else lo = plus + 1;
      }
      return lo;
    }
    const noLoss = first((c) => verdict(c, group) !== "stop");
    const positive = first((c) => pairedScore95(c)!.lowerPp > 0);
    const success =
      group === "all" ? first((c) => verdict(c, group) === "gain") : k + 1;
    for (const [x, p] of px.entries()) {
      if (x < noLoss) stop += pk * p;
      if (x >= positive) aboveZero += pk * p;
      if (x >= success) gain += pk * p;
    }
  }
  return { group, n, q, d, aboveZero, gain, stop };
}

if (import.meta.main) {
  // The earlier comparison lost eight pairs at the action limit.
  const n = Math.round((size * 184) / 192),
    family = Math.round(n / families);
  const q = 24 / 184;
  console.log(
    JSON.stringify(
      [
        ...[0.06, q, 0.15].map((rate) => sensitivity(n, rate, 0.03, "all")),
        sensitivity(n, q, 0.04, "all"),
        sensitivity(n, q, 0, "all"),
        sensitivity(n, q, -0.05, "all"),
        sensitivity(family, q, -0.075, "family"),
        sensitivity(family, q, -0.1, "family"),
      ],
      null,
      2,
    ),
  );
}

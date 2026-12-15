import assert from "node:assert/strict";
import { METHODS } from "./corp-strategy-model.mjs";
export function pairedResult(scores, i, j, regular, other) {
  assert(
    Number.isSafeInteger(i) &&
      Number.isSafeInteger(j) &&
      i !== j &&
      Number.isFinite(scores[i]) &&
      Number.isFinite(scores[j]),
    "corp_model:pair_scores",
  );
  assert([regular, other].every((v) => v === 0 || v === 1));
  const delta = scores[j] - scores[i],
    change = delta > 0;
  return {
    delta,
    change,
    win: change ? other : regular,
    error2: (delta - (other - regular)) ** 2,
  };
}
// Exact two-sided sign test conditional on the number of changed outcomes.
// Games, not individual decision windows, are the units.
export function signTest(gains, losses) {
  const n = gains + losses;
  let term = 2 ** -n,
    p = term;
  for (let k = 1; k <= Math.min(gains, losses); k++) {
    term *= (n - k + 1) / k;
    p += term;
  }
  return Math.min(1, p * 2);
}
export function summarize(rows) {
  const n = rows.length;
  const wins = rows.filter((r) => r.ref).length;
  const signals = rows.filter((r) => r.ref !== r.alt).length;
  const byMethod = {};
  for (const m of METHODS) {
    const gains = rows.filter((r) => r.results[m].win > r.ref).length;
    const losses = rows.filter((r) => r.results[m].win < r.ref).length;
    const correct = rows.filter(
      (r) => r.ref !== r.alt && r.results[m].win,
    ).length;
    const chosen = wins + gains - losses;
    const mse = n
      ? rows.reduce((s, r) => s + r.results[m].error2, 0) / n
      : null;
    byMethod[m] = {
      changes: rows.filter((r) => r.results[m].change).length,
      gains,
      losses,
      correct,
      wins: chosen,
      effect: n ? (gains - losses) / n : null,
      mse,
      signP: signTest(gains, losses),
    };
  }
  return { n, wins, signals, zeroMse: n ? signals / n : null, byMethod };
}

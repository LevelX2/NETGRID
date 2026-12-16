import assert from "node:assert/strict";
import { vectors } from "./corp-midgame-model.mjs";
import { fitPaired, predictPaired } from "./corp-opening-model.mjs";

// Overlapping synonyms count a physical copy once within a function.
// Shares describe a deck, never an executable play or a stop against a rig.
export function cardProfile(deck, hints) {
  assert.equal(deck.side, "corp");
  let total = 0;
  const sums = [0, 0, 0, 0, 0, 0];
  for (const { cardId, quantity } of deck.cards) {
    const h = hints.get(cardId);
    assert(
      h &&
        h.cardId === cardId &&
        h.side === "corp" &&
        h.quality?.hintReviewed === true &&
        h.quality.needsHumanReview === false,
      "midgame:unreviewed_hint",
    );
    assert(Number.isSafeInteger(quantity) && quantity > 0);
    const signals = new Set(h.functionSignals);
    const roles = new Set(h.planRoles);
    const tests = [
      signals.has("corp_ice.end_run") || signals.has("ice.etr"),
      signals.has("corp_ice.encounter_tax") ||
        signals.has("corp_ice.runner_pay_or_end_run"),
      signals.has("score.fast_advance_support"),
      roles.has("score_next_turn") || roles.has("score_now"),
      signals.has("economy.controller_credit_burst"),
      roles.has("remote_asset_economy") ||
        signals.has("economy.turn_start_credit"),
    ];
    for (const [j, test] of tests.entries()) if (test) sums[j] += quantity;
    total += quantity;
  }
  assert(total > 0);
  return sums.map((n) => n / total);
}
function expanded(x, profile) {
  assert(
    profile.length === 6 &&
      profile.every((a) => Number.isFinite(a) && a >= 0 && a <= 1),
  );
  return vectors(x).map((v, j) => {
    const o = x.alternatives[j];
    return [
      ...v,
      ...profile.map((n, i) =>
        ["defense", "score", "economy"][Math.floor(i / 2)] === o.role ? n : 0,
      ),
    ];
  });
}
const schema = "corp-midgame-roles-v1";
function names(base) {
  assert.equal(base.schema, "corp-midgame-linear-v1");
  return [
    ...base.names,
    "endRunShare",
    "taxShare",
    "fastSupportShare",
    "scoringShare",
    "creditBurstShare",
    "installedIncomeShare",
  ];
}
export function fitHints(base, samples, profiles) {
  assert.equal(samples.length, profiles.length);
  const rows = samples.flatMap(({ input, left, right, delta }, i) => {
    const v = expanded(input, profiles[i]);
    const diff = v[left].map((n, j) => n - v[right][j]);
    return [
      { input: diff, delta },
      { input: diff.map((x) => -x), delta: -delta },
    ];
  });
  return fitPaired(rows, names(base), (x) => x, schema);
}
export function withHints(base, model, profile, x) {
  return expanded(x, profile).map((v) =>
    predictPaired(model, v, names(base), (a) => a, schema),
  );
}

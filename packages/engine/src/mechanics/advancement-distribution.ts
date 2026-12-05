import type { CardInstanceId, GameState } from "@netgrid/shared";
import type { DistributeAdvancementCountersEffectImplementation } from "../ability-engine/definition-types";
import { advancementTargetIds } from "./corp-development";

export type AdvancementPlacement = readonly [CardInstanceId, number];

export function assertAdvancementDistributionEffect(
  effect: DistributeAdvancementCountersEffectImplementation,
): void {
  const keys = new Set([
    "kind",
    "amount",
    "target",
    "distribution",
    "installedSinceTurnStart",
    "visibility",
  ]);
  if (
    Object.keys(effect).some((key) => !keys.has(key)) ||
    effect.kind !== "distribute_advancement_counters" ||
    effect.target !== "installed_advanceable_cards" ||
    effect.visibility !== "public" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount <= 0 ||
    (effect.installedSinceTurnStart !== undefined &&
      effect.installedSinceTurnStart !== true) ||
    ![
      "single_target",
      "exactly_two_targets",
      "any_combination",
      "up_to_distinct_targets_one_each",
    ].includes(effect.distribution)
  )
    throw Error("advancement_distribution_effect_invalid_or_unsupported");
}

/** One mechanical quote for on-play, activated offers and paid continuations. */
export function quoteAdvancementDistribution(
  state: GameState,
  effect: DistributeAdvancementCountersEffectImplementation,
) {
  assertAdvancementDistributionEffect(effect);
  const targetIds = advancementTargetIds(state, effect.installedSinceTurnStart);
  const placements: AdvancementPlacement[][] = [];
  if (effect.distribution === "single_target") {
    for (const id of targetIds) placements.push([[id, effect.amount]]);
  } else {
    const visit = (
      index: number,
      remaining: number,
      current: AdvancementPlacement[],
    ) => {
      if (effect.distribution === "exactly_two_targets" && current.length > 2)
        return;
      if (index === targetIds.length) {
        if (
          effect.distribution === "up_to_distinct_targets_one_each" ||
          (remaining === 0 &&
            current.length > 0 &&
            (effect.distribution !== "exactly_two_targets" ||
              current.length === 2))
        ) {
          placements.push(current);
        }
        return;
      }
      const maximum =
        effect.distribution === "up_to_distinct_targets_one_each"
          ? Math.min(1, remaining)
          : remaining;
      for (let amount = maximum; amount >= 0; amount--) {
        visit(
          index + 1,
          remaining - amount,
          amount ? [...current, [targetIds[index]!, amount]] : current,
        );
      }
    };
    visit(0, effect.amount, []);
  }
  return { targetIds, placements };
}

export function validateAdvancementPlacements(
  state: GameState,
  effect: DistributeAdvancementCountersEffectImplementation,
  placements: readonly AdvancementPlacement[],
): void {
  assertAdvancementDistributionEffect(effect);
  const targets = new Set(
    advancementTargetIds(state, effect.installedSinceTurnStart),
  );
  const seen = new Set<CardInstanceId>();
  let total = 0;
  for (const [id, amount] of placements) {
    if (
      !targets.has(id) ||
      seen.has(id) ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      (effect.distribution === "up_to_distinct_targets_one_each" &&
        amount !== 1)
    )
      throw Error("advancement_distribution_target_or_amount_invalid");
    seen.add(id);
    total += amount;
  }
  if (
    (effect.distribution === "single_target" && placements.length !== 1) ||
    (effect.distribution === "exactly_two_targets" &&
      placements.length !== 2) ||
    (effect.distribution === "up_to_distinct_targets_one_each"
      ? total > effect.amount
      : total !== effect.amount)
  )
    throw Error("advancement_distribution_incomplete");
}

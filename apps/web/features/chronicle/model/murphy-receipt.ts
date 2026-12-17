import type { PublicResolvedGameEffect } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

export function murphyChronicleText(
  effect: PublicResolvedGameEffect,
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): string | undefined {
  if (effect.visibility !== "public" || effect.counterType !== "murphy") return;
  const target = publicCardTitle(effect.targetCardDefinitionId, catalog) ?? effect.cardTitle;
  if (!target) throw Error("chronicle_murphy_target_unbound");
  if (effect.reason === "murphy_program_counter_assigned" || effect.reason === "murphy_program_counter_removed") {
    if (effect.remainingCounters === undefined) throw Error("chronicle_murphy_counter_result_missing");
    return t(
      effect.reason === "murphy_program_counter_assigned" ? "details.murphyAssigned" : "details.murphyRemoved",
      { target, total: effect.remainingCounters, credits: effect.paidCredits ?? 0 },
    );
  }
  if (effect.reason !== "murphy_program_paid_ability_roll") return;
  const outcome = effect.randomEffectOutcome;
  const rolls = effect.dieRolls?.split(",").map(Number);
  if (!rolls || rolls.length !== effect.amount || rolls.some((n) => !Number.isInteger(n) || n < 1 || n > 6))
    throw Error("chronicle_murphy_rolls_invalid");
  const keys = {
    safe: "murphySafe",
    source_left: "murphySourceLeft",
    prevention_open: "murphyPreventionOpen",
    trashed: "murphyTrashed",
    not_trashed: "murphyNotTrashed",
  } as const;
  if (!outcome || !Object.hasOwn(keys, outcome)) throw Error("chronicle_murphy_roll_outcome_invalid");
  return t(`details.${keys[outcome as keyof typeof keys]}`, {
    target,
    dice: rolls.join(", "),
  });
}

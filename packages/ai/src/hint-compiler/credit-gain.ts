import { stateDependentCreditEffect } from "@netgrid/cards/planning";
import type { PlanningEffect } from "./types";

/** A printed formula is descriptive; only the Engine supplies its current payout. */
export function creditGainHintAmount(
  effect: Extract<PlanningEffect, { kind: "gain_credits" }>,
): { amount: number } | { amountKind: "dynamic" } {
  if (stateDependentCreditEffect(effect)) return { amountKind: "dynamic" };
  return { amount: effect.amount };
}

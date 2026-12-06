import type {
  GameState,
  LegalAction,
  ResolvedGameEffect,
} from "@netgrid/shared";
import {
  executeCreditLoss,
  type CreditLossCause,
} from "../../ability-engine/credit-loss";
import { addHostedCreditsForEffect } from "../../ability-engine/card-implementation-effect-adapters";
import { addCardCounter, cardCounter } from "../state/turn-flags-counters";

/** All run/turn loss entry points retain the original card cause and actual loss. */
export function loseCorpCreditsFromCard(
  state: GameState,
  requested: number,
  cause: CreditLossCause,
  action?: LegalAction,
  effects?: ResolvedGameEffect[],
): number {
  const result = executeCreditLoss(
    state,
    "corp",
    requested,
    cause,
    (id, amount) =>
      addHostedCreditsForEffect(
        { addCardCounter, cardCounter },
        state,
        id,
        amount,
      ),
  );
  if (effects) effects.push(...result.resolvedEffects);
  else if (action)
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      ...result.resolvedEffects,
    ];
  else if (result.resolvedEffects.length)
    throw Error("credit_loss_result_collector_missing");
  return result.amount;
}

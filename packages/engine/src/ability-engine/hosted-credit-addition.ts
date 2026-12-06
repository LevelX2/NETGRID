import type { GameState } from "@netgrid/shared";
import type { AddHostedCreditsEffectImplementation } from "./definition-types";
import type {
  CardEffectExecutionContext,
  CardEffectExecutionResult,
} from "./effect-execution-types";
import { hostedCreditAdditionAmount } from "./hosted-credit-amount";
import {
  assertPublicVisibility,
  publicEffectId,
  effectReason,
} from "./effect-runtime-helpers";

/** One effect/result owner for normal interpreter calls and causal credit-loss triggers. */
export function executeHostedCreditAddition(
  state: GameState,
  context: CardEffectExecutionContext,
  effect: AddHostedCreditsEffectImplementation,
  index: number,
): Pick<CardEffectExecutionResult, "publicPayload" | "resolvedEffects"> {
  const amount = hostedCreditAdditionAmount(
    effect,
    state[context.controller].credits,
  );
  assertPublicVisibility("add_hosted_credits", effect.visibility);
  if (effect.target !== "source")
    throw Error("hosted_credit_add_target_invalid");
  if (!context.addHostedCredits) throw Error("hosted_credit_add_owner_missing");
  const result = context.addHostedCredits(context.sourceCardId, amount);
  return {
    publicPayload: result.publicPayload ?? {},
    resolvedEffects: [
      {
        effectId: publicEffectId(context, index, "add_hosted_credits"),
        kind: "add_hosted_credits",
        visibility: effect.visibility,
        side: context.controller,
        amount: result.amount,
        counterType: "bit",
        addedCounterAmount: result.amount,
        remainingCounters: result.hostedCreditsAfter,
        reason: effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      },
    ],
  };
}

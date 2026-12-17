import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import {
  hostedPaymentCounterTypeForSource,
  hostedPaymentCredits,
  loseHostedPaymentCredits,
} from "./run-duration-payment";

/** One loss per active, public installed Stealth source; not a payment or a choice. */
export function quoteStealthLossPerSource(
  state: GameState,
  amountPerSource: number | "all" | undefined,
) {
  if (
    amountPerSource !== "all" &&
    (typeof amountPerSource !== "number" ||
      !Number.isSafeInteger(amountPerSource) ||
      amountPerSource <= 0)
  )
    throw Error("stealth_loss_per_source_unbound");
  return runnerInstalledCardIds(state)
    .sort()
    .flatMap((cardId) => {
      const card = state.cardInstances[cardId];
      const definition = card && CARD_DEFINITIONS_BY_ID[card.definitionId];
      if (
        !card ||
        card.controller !== "runner" ||
        !card.faceup ||
        (amountPerSource !== "all" && card.maintenance) ||
        !definition?.subtypes.includes("stealth")
      )
        return [];
      const before = hostedPaymentCredits(state, cardId);
      const amount =
        amountPerSource === "all" ? before : Math.min(before, amountPerSource);
      return amount > 0 ? [{ cardId, definition, before, amount }] : [];
    });
}

export function resolveStealthLossPerSource(
  state: GameState,
  sourceId: CardInstanceId,
  source: CardDefinition,
  amountPerSource: number | "all" | undefined,
  action: LegalAction,
): number {
  const losses = quoteStealthLossPerSource(state, amountPerSource);
  const effects = losses.map(({ cardId, definition, before, amount }) => {
    const counterType = hostedPaymentCounterTypeForSource(state, cardId);
    loseHostedPaymentCredits(state, cardId, amount);
    const after = hostedPaymentCredits(state, cardId);
    return {
      effectId: `stealth_loss:${cardId}:${action.resolvedEffects?.length ?? 0}`,
      kind: "counter_change" as const,
      visibility: "public" as const,
      side: "runner" as const,
      reason:
        amountPerSource === "all"
          ? "breaker_stealth_source_drain"
          : "ice_stealth_source_loss",
      sourceDefinitionId: source.id,
      sourceTitle: source.title,
      sourceCardInstanceId: sourceId,
      cardDefinitionId: definition.id,
      cardTitle: definition.title,
      targetCardInstanceId: cardId,
      counterType,
      amount,
      removedCounterAmount: amount,
      remainingCounters: after,
      counterMutation: publicCounterMutation({
        operation: "remove",
        counterType,
        scope: { kind: "public_card", side: "runner", cardInstanceId: cardId },
        before,
        after,
      }),
    };
  });
  action.resolvedEffects = [...(action.resolvedEffects ?? []), ...effects];
  return losses.reduce((sum, loss) => sum + loss.amount, 0);
}

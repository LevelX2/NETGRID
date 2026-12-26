import type { PublicEventPayload } from "@netgrid/shared";

/** Public part of a free Swiss Bank activation for synthetic run groups. */
export function freeBankSupport(): PublicEventPayload {
  return {
    actor: "runner",
    actionType: "activated_card_ability",
    publicRevealDefinitionId: 210,
    hiddenRunnerResourceRevealed: true,
    cardImplementationAbility: "activated",
    cardImplementationAbilityTiming: "runner_cost_penalty_support",
    cardDefinitionId: 210,
    title: "Swiss Bank Account",
    sourceDefinitionId: 210,
    sourceTrashed: true,
    trashedCardDefinitionId: 210,
    gainedCredits: 2,
    paymentSupport: { gainEffectId: 0, paidCredits: 0 },
    resolvedEffects: [
      {
        effectId: 0,
        sourceDefinitionId: 210,
        side: "runner",
        kind: "gain_credits",
        visibility: "hidden_info_barrier",
        reason: "card_resolver",
        amount: 2,
      },
    ],
  };
}

import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import type { RuntimeIcebreakerAbility } from "../../ability-engine/icebreaker-abilities";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { executeHostedCreditAddition } from "../../ability-engine/hosted-credit-addition";
import { addHostedCreditsForEffect } from "../../ability-engine/card-implementation-effect-adapters";
import { addCardCounter, cardCounter } from "../state/turn-flags-counters";

/** Called once per confirmed break, including each member of a paid group. */
export function recordRunEndBreakerCreditAward(
  state: GameState,
  sourceCardId: CardInstanceId,
  ability: RuntimeIcebreakerAbility | undefined,
): void {
  const amount = ability?.runEndHostedCreditsPerSuccessfulBreak;
  if (amount === undefined) return;
  const source = state.cardInstances[sourceCardId];
  if (!state.run || !source)
    throw new Error("breaker_run_end_credit_source_missing");
  // Paying may exhaust and trash the source. Its former installation earns no receipt.
  if (!state.runner.rig.programs.includes(sourceCardId)) return;
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw new Error("breaker_run_end_credit_amount_invalid");
  const awards = (state.run.pendingBreakerHostedCredits ??= []);
  const existing = awards.find(
    (record) => record.sourceCardId === sourceCardId,
  );
  if (existing) {
    if (!Number.isSafeInteger(existing.amount + amount))
      throw new Error("breaker_run_end_credit_amount_invalid");
    existing.amount += amount;
  } else
    awards.push({
      sourceCardId,
      sourceDefinitionId: source.definitionId,
      amount,
    });
}

/** One-shot run receipt; successful and unsuccessful runs use the same result owner. */
export function resolveRunEndBreakerCreditAwards(
  state: GameState,
  action?: LegalAction,
): void {
  const awards = state.run?.pendingBreakerHostedCredits;
  if (!awards?.length) return;
  if (!action)
    throw new Error("breaker_run_end_credit_result_collector_missing");
  delete state.run!.pendingBreakerHostedCredits;
  for (const record of awards
    .slice()
    .sort((a, b) => a.sourceCardId.localeCompare(b.sourceCardId))) {
    const source = state.cardInstances[record.sourceCardId];
    if (
      !source ||
      source.definitionId !== record.sourceDefinitionId ||
      !state.runner.rig.programs.includes(record.sourceCardId)
    )
      throw new Error("breaker_run_end_credit_receipt_binding_invalid");
    const definition = CARD_DEFINITIONS_BY_ID[record.sourceDefinitionId]!;
    const result = executeHostedCreditAddition(
      state,
      {
        sourceCardId: record.sourceCardId,
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
        controller: "runner",
        reason: "successful_break_run_end",
        addHostedCredits: (id, amount) =>
          addHostedCreditsForEffect(
            { addCardCounter, cardCounter },
            state,
            id,
            amount,
          ),
      },
      {
        kind: "add_hosted_credits",
        target: "source",
        amount: record.amount,
        visibility: "public",
      },
      0,
    );
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      ...result.resolvedEffects.map((effect) => ({
        ...effect,
        sourceCardInstanceId: record.sourceCardId,
      })),
    ];
  }
}

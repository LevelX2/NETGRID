import { restoreRewardChoice } from "../damage/first-damage-rewards";
import { returnActingSide } from "../../mechanics/acting-side";
import type { ChoiceRequest, GameState, LegalAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { applyCreditGain } from "./credit-gain";

/** Resolve the cost's automatic income before the next offered action. Ordinary
 * credit replacements retain the exact underlying choice, never overwrite it.
 * Return the restored choice to the action owner for domain-specific refresh. */
export function resolveMaintenanceEntryCreditRewards(
  state: GameState,
  action: Pick<LegalAction, "resolvedEffects">,
): ChoiceRequest | undefined {
  const pending = state.pendingMaintenanceEntryCreditRewards;
  if (!pending || state.pendingCorpCreditGainReplacement) return;
  pending.returnActiveSide ??= state.activeSide;
  if (state.pendingChoice) {
    if (pending.suspendedChoice)
      throw new Error("maintenance_reward_choice_continuation_conflict");
    pending.suspendedChoice = state.pendingChoice;
    delete state.pendingChoice;
  }
  while (pending.remaining.length) {
    const reward = pending.remaining.shift()!;
    const definition = CARD_DEFINITIONS_BY_ID[reward.sourceDefinitionId];
    if (
      !definition ||
      !Number.isSafeInteger(reward.amount) ||
      reward.amount <= 0
    )
      throw new Error("maintenance_reward_source_binding_invalid");
    const result = applyCreditGain(state, {
      side: "corp",
      baseAmount: reward.amount,
      source: {
        kind: "card_effect",
        sourceCardId: reward.sourceCardId,
        sourceDefinitionId: reward.sourceDefinitionId,
        gainOrdinal: 1,
        reason: "first_own_maintenance_entry",
      },
    });
    if (state.pendingCorpCreditGainReplacement) {
      state.activeSide = "corp";
      return;
    }
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `maintenance_entry:${state.stateVersion}:${reward.sourceCardId}`,
        kind: "gain_credits",
        visibility: "public",
        side: "corp",
        amount: result.creditedAmount,
        sourceCardInstanceId: reward.sourceCardId,
        sourceDefinitionId: reward.sourceDefinitionId,
        sourceTitle: definition.title,
        reason: "first_own_maintenance_entry",
      },
    ];
  }
  if (pending.suspendedChoice) restoreRewardChoice(state, pending.suspendedChoice);
  returnActingSide(state, pending.returnActiveSide);
  delete state.pendingMaintenanceEntryCreditRewards;
  return pending.suspendedChoice;
}

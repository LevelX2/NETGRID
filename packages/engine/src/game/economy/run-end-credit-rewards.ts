import { restoreRewardChoice } from "../damage/first-damage-rewards";
import { returnActingSide } from "../../mechanics/acting-side";
import type { GameState, LegalAction } from "@netgrid/shared";
import { applyCreditGain } from "./credit-gain";

/** Run closure captures sources; the common action checkpoint resolves gains
 * before another action, preserving any already opened follow-up window. */
export function resolveRunEndCreditRewards(
  state: GameState,
  action: LegalAction,
): void {
  const pending = state.pendingRunEndCreditRewards;
  if (!pending || state.pendingCorpCreditGainReplacement) return;
  pending.returnActiveSide ??= state.activeSide;
  if (state.pendingChoice) {
    if (pending.suspendedChoice) throw Error("run_end_reward_choice_conflict");
    pending.suspendedChoice = state.pendingChoice;
    delete state.pendingChoice;
  }
  while (pending.remaining.length) {
    const reward = pending.remaining.shift()!;
    const result = applyCreditGain(state, {
      side: "corp",
      baseAmount: reward.amount,
      source: {
        kind: "run_effect",
        sourceCardId: reward.sourceCardId,
        sourceDefinitionId: reward.sourceDefinitionId,
        reason: "unsuccessful_run",
      },
    });
    // applyCreditGain can create a replacement window after the entry guard.
    const replacement =
      state.pendingCorpCreditGainReplacement as GameState["pendingCorpCreditGainReplacement"];
    if (replacement) {
      replacement.serverId = reward.serverId;
      if (reward.serverLabel) replacement.serverLabel = reward.serverLabel;
      state.activeSide = "corp";
      return;
    }
    action.payload = {
      ...action.payload,
      unsuccessfulRunCorpCreditBonus: true,
      sourceCardId: reward.sourceCardId,
      sourceDefinitionId: reward.sourceDefinitionId,
      serverId: reward.serverId,
      corpCreditsGained: result.creditedAmount,
      corpCreditsAfter: result.creditsAfter,
    };
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `${reward.runId}.${reward.sourceCardId}.unsuccessful_run.gain_credits`,
        kind: "gain_credits",
        visibility: "public",
        side: "corp",
        amount: result.creditedAmount,
        reason: "unsuccessful_run",
        sourceCardInstanceId: reward.sourceCardId,
        sourceDefinitionId: reward.sourceDefinitionId,
        sourceTitle: reward.sourceTitle,
        serverId: reward.serverId,
        ...(reward.serverLabel ? { serverLabel: reward.serverLabel } : {}),
      },
    ];
  }
  if (pending.suspendedChoice) restoreRewardChoice(state, pending.suspendedChoice);
  returnActingSide(state, pending.returnActiveSide);
  delete state.pendingRunEndCreditRewards;
}

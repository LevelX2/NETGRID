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
  if (!pending) return;
  // Capture is not execution. A lethal repayment can end the game before
  // this checkpoint reaches the queued unsuccessful-run rewards.
  if (state.winner) {
    delete state.pendingRunEndCreditRewards;
    return;
  }
  if (state.pendingCorpCreditGainReplacement) return;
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
      replacement.runId = reward.runId;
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

// The run has already ended. Eligibility (including first-per-fort) was
// decided by captureUnsuccessfulRunCreditRewards, not by the current board.
// Record the issued allocation and the exact still-unpaid suffix together.
export function runEndCreditProgress(state: GameState) {
  const pending = state.pendingRunEndCreditRewards;
  if (!pending) return;
  const current = state.pendingCorpCreditGainReplacement;
  return JSON.stringify([
    pending.suspendedChoice?.choiceId,
    state.pendingChoice?.choiceId,
    state.pendingChoice?.stateVersion,
    current && [
      current.runId,
      current.serverId,
      current.serverLabel,
      current.sourceKind,
      current.sourceReason,
      current.sourceCardId,
      current.sourceDefinitionId,
      current.baseAmount,
      current.bonusAmount,
      current.requestedAmount,
      current.modifierSourceDefinitionIds,
      current.investmentFirmSourceIds,
    ],
    pending.remaining.map((r) => [
      r.runId,
      r.serverId,
      r.serverLabel,
      r.sourceCardId,
      r.sourceDefinitionId,
      r.sourceTitle,
      r.amount,
    ]),
  ]);
}

export function runEndCreditBindingError(state: GameState) {
  const last = state.eventLog.at(-1);
  const pending = state.pendingRunEndCreditRewards;
  if (!pending && last?.runEndCreditProgress === undefined) return;
  const current = state.pendingCorpCreditGainReplacement;
  if (
    !pending ||
    !last ||
    last.stateVersionAfter !== state.stateVersion ||
    !current ||
    !Array.isArray(pending.remaining) ||
    (current.sourceReason === "unsuccessful_run" &&
      (!current.sourceCardId ||
        current.runId === undefined ||
        state.cardInstances[current.sourceCardId]?.definitionId !==
          current.sourceDefinitionId)) ||
    pending.remaining.some(
      (r) =>
        !r ||
        state.cardInstances[r.sourceCardId]?.definitionId !==
          r.sourceDefinitionId,
    ) ||
    last.runEndCreditProgress !== runEndCreditProgress(state)
  )
    return "run_end_credit_progress_invalid";
}

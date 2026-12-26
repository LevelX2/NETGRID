import { appendResourceControlDrawReceipts } from "../corp/resource-control-draw";
import { advanceExecution } from "./advance-execution";
import { MissingChoiceResolverError } from "./choice-validation";
import { resumeFirstDamageRewards } from "../damage/first-damage-rewards";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import type { PendingChoiceResolutionHost } from "./pending-choice-resolution-host";
import { resumeTagDamageReactions } from "../damage/damage-core";
import {
  publishPendingRevealedStackInstall,
  resumeRevealedStackInstallAfterTrash,
} from "../hidden-zone/revealed-stack-install-trash";

export function resolveReplacementChoiceAndResume(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const state = host.state;
  host.replacement.resolveReplacementChoice(state, legalAction, playerAction);
  if (resumeTagDamageBeforeContinuations(host, legalAction)) return;
  resumeAccessDamageIfReady(host, state, legalAction);
  resumeRunStartDamageIfReady(host, state, legalAction);
}

export function resolveEventModificationAndResume(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const state = host.state;
  publishPendingRevealedStackInstall(state, legalAction);
  host.replacement.resolveEventModificationChoice(
    state,
    legalAction,
    playerAction,
  );
  if (resumeTagDamageBeforeContinuations(host, legalAction)) return;
  resumeRevealedStackInstallAfterTrash(host, legalAction);
  if (
    !state.pendingChoice &&
    !state.eventModificationWindow &&
    state.pendingAddTagContinuation
  )
    host.replacement.resumeAddTagContinuation(state, legalAction);
  if (
    !state.pendingChoice &&
    !state.eventModificationWindow &&
    state.pendingTraceProgramTrashContinuation
  )
    host.run.resumeTraceProgramTrashContinuation(state, legalAction);
  if (
    !state.pendingChoice &&
    !state.eventModificationWindow &&
    state.pendingPreventableTrashCostContinuation
  )
    host.cardImplementation.resumePreventableTrashCostContinuation(
      state,
      legalAction,
    );
  if (
    !state.pendingChoice &&
    !state.eventModificationWindow &&
    state.pendingTraceHardwareWreckerContinuation?.stage === "trash_prevention"
  )
    host.run.resumeTraceHardwareWreckerAfterTrash(state, legalAction);
  if (
    !state.pendingChoice &&
    !state.eventModificationWindow &&
    state.pendingRunEndTrashContinuation
  )
    host.run.resumeRunEndTrashUsedBreakers(state, legalAction);
  resumeRunStartDamageIfReady(host, state, legalAction);
  resumeDamageFollowupIfReady(host, state, legalAction);
  resumeAccessDamageIfReady(host, state, legalAction);
}

export function resolveDamageReplacementAndResume(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const state = host.state;
  host.replacement.resolvePdcaDamageReplacementChoice(
    state,
    legalAction,
    playerAction,
  );
  if (resumeTagDamageBeforeContinuations(host, legalAction)) return;
  resumeRunStartDamageIfReady(host, state, legalAction);
  resumeDamageFollowupIfReady(host, state, legalAction);
  resumeAccessDamageIfReady(host, state, legalAction);
}

function resumeTagDamageBeforeContinuations(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
): boolean {
  const state = host.state;
  const suspended = resumeTagDamageReactions(state, legalAction);
  if (suspended) return true;
  advanceExecution(host, legalAction);
  // The access owner records the completed damage and clears its continuation
  // even when that damage already ended the run. It never executes later steps
  // after a winner, so terminal finalization must still reach that owner.
  if (state.winner) resumeAccessDamageIfReady(host, state, legalAction);
  return suspended || Boolean(state.winner);
}

/** A reaction may end in the choice itself or in an automatic substep. */
export function resumeDamageExecution(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
): void {
  const state = host.state;
  const rewards = state.pendingFirstDamageRewards;
  if (rewards) {
    // The draw's roll precedes any effects of its returning caller.
    appendResourceControlDrawReceipts(state, legalAction);
    resumeFirstDamageRewards(state, legalAction);
  }
  advanceExecution(host, legalAction);
  if (!rewards || state.pendingFirstDamageRewards || state.winner) return;
  resumeRunStartDamageIfReady(host, state, legalAction);
  resumeDamageFollowupIfReady(host, state, legalAction);
  resumeAccessDamageIfReady(host, state, legalAction);
  if (state.winner || state.pendingChoice) return;
  if (rewards.resumeTurn === "runner_start")
    host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
  if (rewards.resumeTurn === "runner_end") {
    if (!host.turn.resumeRunnerEndTurnAfterDamage)
      throw new MissingChoiceResolverError("runner.end.damage_continuation");
    host.turn.resumeRunnerEndTurnAfterDamage(state, legalAction);
  }
}

function resumeDamageFollowupIfReady(
  host: PendingChoiceResolutionHost,
  state: GameState,
  legalAction: LegalAction,
): void {
  const followup = state.pendingDamageFollowup;
  if (!followup || state.pendingChoice || state.eventModificationWindow) return;
  delete state.pendingDamageFollowup;
  if (state.winner) return;
  const source = state.cardInstances[followup.sourceCardInstanceId];
  const stillInstalled = state.corp.servers.some((server) =>
    server.root.includes(followup.sourceCardInstanceId),
  );
  if (!source || !stillInstalled) return;
  host.lifecycle.trashCorpInstalledCardToArchives(
    state,
    followup.sourceCardInstanceId,
    legalAction,
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    sourceDefinitionId: followup.sourceDefinitionId,
    selfTrashed: true,
  };
}

function resumeAccessDamageIfReady(
  host: PendingChoiceResolutionHost,
  state: GameState,
  legalAction: LegalAction,
): void {
  const continuation = state.pendingAccessEffectDamageContinuation;
  if (!continuation) return;
  const completedDamageBeforeReward =
    !!state.pendingFirstDamageRewards &&
    !continuation.damageResolved &&
    legalAction.payload?.damageResolved === true;
  if (
    (state.pendingChoice && !completedDamageBeforeReward) ||
    state.eventModificationWindow ||
    state.replacementWindow
  )
    return;
  host.access.resumeAccessEffectAfterDamagePrevention(state, legalAction);
}

function resumeRunStartDamageIfReady(
  host: PendingChoiceResolutionHost,
  state: GameState,
  legalAction: LegalAction,
): void {
  if (
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    !state.pendingRunStartDamageContinuation
  )
    return;
  const suspended = host.run.resumeRunnerTraceCounterRunStartEffects(
    state,
    legalAction,
  );
  if (!suspended && !state.winner && state.run)
    host.run.resumeRunStart(state, legalAction);
}

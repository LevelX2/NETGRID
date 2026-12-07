import type {
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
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

export function tryResolveDamageChoice(
  host: PendingChoiceResolutionHost,
  choice: ChoiceRequest,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): boolean {
  const state = host.state;
  const source = choice.source;
  if (source.startsWith("v120.event_modification")) {
    publishPendingRevealedStackInstall(state, legalAction);
    host.replacement.resolveEventModificationChoice(
      state,
      legalAction,
      playerAction,
    );
    if (resumeTagDamageBeforeContinuations(host, legalAction)) return true;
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
      state.pendingTraceHardwareWreckerContinuation?.stage ===
        "trash_prevention"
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
    return true;
  }
  if (source.startsWith("damage_replacement:")) {
    host.replacement.resolvePdcaDamageReplacementChoice(
      state,
      legalAction,
      playerAction,
    );
    if (resumeTagDamageBeforeContinuations(host, legalAction)) return true;
    resumeRunStartDamageIfReady(host, state, legalAction);
    resumeDamageFollowupIfReady(host, state, legalAction);
    resumeAccessDamageIfReady(host, state, legalAction);
    return true;
  }
  return false;
}

function resumeTagDamageBeforeContinuations(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
): boolean {
  const state = host.state;
  const suspended = resumeTagDamageReactions(state, legalAction);
  if (suspended) return true;
  resumeOnPlayDamageIfReady(host, state, legalAction);
  // The access owner records the completed damage and clears its continuation
  // even when that damage already ended the run. It never executes later steps
  // after a winner, so terminal finalization must still reach that owner.
  if (state.winner) resumeAccessDamageIfReady(host, state, legalAction);
  return suspended || Boolean(state.winner);
}

function resumeOnPlayDamageIfReady(
  host: PendingChoiceResolutionHost,
  state: GameState,
  legalAction: LegalAction,
): void {
  const continuation = state.pendingOnPlayDamageContinuation;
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
  host.cardImplementation.resumeOnPlayAfterDamage(state, legalAction);
}

export function resumeDamageContinuations(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
): void {
  resumeOnPlayDamageIfReady(host, host.state, legalAction);
  resumeRunStartDamageIfReady(host, host.state, legalAction);
  resumeDamageFollowupIfReady(host, host.state, legalAction);
  resumeAccessDamageIfReady(host, host.state, legalAction);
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

import type { SessionInfo } from "../../app/session-recovery";
import { isCurrentPlay } from "./current-play";
import { useEffectEvent, useEffect } from "react";
import type { ApiSidePayload } from "@netgrid/shared";
import {
  aiAdvanceRequestMode,
  aiPacingDelayMs,
} from "../../app/action-board-ui";
import { type ConnectionState } from "../app-shell/AppShell";
import { type AiPacingMode } from "../settings/settings-model";

type PacingInput = {
  session: SessionInfo | null;
  payload: ApiSidePayload | null;
  connection: ConnectionState;
  canAdvance: boolean;
  priorityWindowHoldEnabled: boolean;
  humanCorpRunServerActionBlocksAiPacing: boolean;
  aiDecisionDebugShouldWaitForPreparation: boolean;
  interactionPresentationBlocked: boolean;
  traceTagConfirmationRequired: boolean;
  localAiPacingMode: AiPacingMode;
  hasPendingCue: boolean;
  actionCueAutoDismissMs: number;
  pendingAiAdvanceKeyRef: { current: string | null };
  advanceAi: (mode: "single_step" | "until_human") => boolean;
  isAiVsAiMatch: boolean;
  aiPacingFallbackDelay: number | null;
  setAiPacingFallbackVisible: (visible: boolean) => void;
};

export function sendAiAdvance(send: () => boolean, onSent: () => void) {
  if (!send()) return false;
  onSent();
  return true;
}
export function scheduleAiAdvance(
  delay: number,
  pending: { current: string | null },
  key: string,
  send: () => boolean,
) {
  if (pending.current === key) return;
  pending.current = key;
  const clear = () => {
    if (pending.current === key) pending.current = null;
  };
  let sent = false;
  const timeout = setTimeout(() => {
    if (pending.current !== key) return;
    sent = send();
    if (!sent) clear();
  }, delay);
  return () => {
    clearTimeout(timeout);
    if (!sent) clear();
  };
}
export function useAiPacing({
  payload,
  session,
  connection,
  canAdvance,
  priorityWindowHoldEnabled,
  humanCorpRunServerActionBlocksAiPacing,
  aiDecisionDebugShouldWaitForPreparation,
  interactionPresentationBlocked,
  traceTagConfirmationRequired,
  localAiPacingMode,
  hasPendingCue,
  actionCueAutoDismissMs,
  pendingAiAdvanceKeyRef,
  advanceAi,
  isAiVsAiMatch,
  aiPacingFallbackDelay,
  setAiPacingFallbackVisible,
}: PacingInput) {
  const ready =
    canAdvance &&
    isCurrentPlay(session, payload) &&
    connection === "online" &&
    !payload?.winner;
  const send = useEffectEvent(() =>
    advanceAi(aiAdvanceRequestMode(localAiPacingMode, isAiVsAiMatch)),
  );
  useEffect(() => {
    if (
      !payload ||
      !ready ||
      priorityWindowHoldEnabled ||
      humanCorpRunServerActionBlocksAiPacing ||
      aiDecisionDebugShouldWaitForPreparation ||
      interactionPresentationBlocked ||
      traceTagConfirmationRequired
    )
      return;
    const delay = aiPacingDelayMs(
      localAiPacingMode,
      hasPendingCue,
      actionCueAutoDismissMs,
    );
    if (delay === null) return;
    const key = JSON.stringify([
      payload.matchId,
      payload.side,
      payload.matchVersion,
      payload.playerView.stateVersion,
      localAiPacingMode,
    ]);
    return scheduleAiAdvance(delay, pendingAiAdvanceKeyRef, key, () => send());
  }, [
    ready,
    priorityWindowHoldEnabled,
    humanCorpRunServerActionBlocksAiPacing,
    aiDecisionDebugShouldWaitForPreparation,
    interactionPresentationBlocked,
    traceTagConfirmationRequired,
    localAiPacingMode,
    hasPendingCue,
    actionCueAutoDismissMs,
    payload?.matchId,
    payload?.side,
    payload?.matchVersion,
    payload?.playerView.stateVersion,
    session?.sessionToken,
    isAiVsAiMatch,
    pendingAiAdvanceKeyRef,
  ]);
  useEffect(() => {
    if (!ready || aiPacingFallbackDelay === null) {
      setAiPacingFallbackVisible(false);
      return;
    }
    if (aiPacingFallbackDelay === 0) {
      setAiPacingFallbackVisible(true);
      return;
    }
    setAiPacingFallbackVisible(false);
    const timeout = window.setTimeout(
      () => setAiPacingFallbackVisible(true),
      aiPacingFallbackDelay,
    );
    return () => window.clearTimeout(timeout);
  }, [
    aiPacingFallbackDelay,
    ready,
    payload?.matchId,
    payload?.matchVersion,
    payload?.playerView.stateVersion,
    payload?.winner,
  ]);
}

import type { Dispatch, SetStateAction } from "react";
import type { ApiAiFailureNotice, ApiServerMessage } from "@netgrid/shared";
import { type RecentSessionInfo } from "../../app/session-recovery";
import type { MatchNoticeEvent } from "./match-notice";
import { mergeAiFailure } from "./ai-failure";
import type { MatchFeedback } from "./match-transitions";
import type {
  MatchSessionBinding,
  MatchSessionState,
} from "./match-session-state";
import type { MatchSessionStorage } from "./match-session-storage";

type MessageContext = Pick<MatchFeedback, "localizedUserError"> & {
  sessionState: MatchSessionState;
  storage: MatchSessionStorage;
  source: MatchSessionBinding;
  onMatchNotice(event: MatchNoticeEvent): void;
  setAiFailure: Dispatch<SetStateAction<ApiAiFailureNotice | null>>;
  presentMatchStartLogo: (matchId: string) => void;
  setRecentSession: (recent: RecentSessionInfo | null) => void;
  setUndoNotice: (text: string) => void;
  setUndoPanelOpen: (open: boolean) => void;
  clearPayments: () => void;
  clearContinuation: () => void;
  clearAiAdvance: () => void;
};
export function applyMatchMessage(
  message: ApiServerMessage,
  {
    sessionState,
    storage,
    source,
    onMatchNotice,
    setAiFailure,
    presentMatchStartLogo,
    setRecentSession,
    setUndoNotice,
    setUndoPanelOpen,
    localizedUserError,
    clearPayments,
    clearContinuation,
    clearAiAdvance,
  }: MessageContext,
) {
  const activeSession = source.session;
  if (!activeSession || !sessionState.isCurrent(source)) return;
  const previousView = sessionState.getSnapshot().view;
  if (message.type === "random_side_assigned") {
    const { matchId, side } = message.payload;
    if (
      matchId !== activeSession.matchId ||
      side === activeSession.side ||
      (side !== "runner" && side !== "corp") ||
      (previousView &&
        ("playerView" in previousView ||
          previousView.startLobby?.sideAssignmentMode !== "random_pending"))
    )
      return;
    const assigned = { ...activeSession, side };
    sessionState.setSession(assigned);
    storage.removeRecent(activeSession, activeSession);
    storage.persist(assigned);
    presentMatchStartLogo(matchId);
    return;
  }
  if (message.type === "card_order_update") {
    sessionState.updateCardOrder(message.payload, source);
    return;
  }
  if (message.type === "card_order_rejected") {
    onMatchNotice({ kind: "cardOrderRejected", matchId: activeSession.matchId, side: activeSession.side, code: message.payload.code, text: localizedUserError(message.payload) });
    return;
  }
  if (message.type === "lobby_update" || message.type === "state_update") {
    if (!sessionState.acceptView(message.payload, source)) return;
  }
  if (message.type === "lobby_update") {
    const next = message.payload;

    storage.update(activeSession, next);
    return;
  }
  if (message.type === "state_update") {
    const next = message.payload;

    onMatchNotice({ kind: "state", matchId: next.matchId, side: next.side, stateVersion: next.playerView.stateVersion });
    clearAiAdvance();

    if (
      previousView &&
      !("playerView" in previousView) &&
      previousView.matchId === next.matchId &&
      previousView.side === next.side
    )
      presentMatchStartLogo(previousView.matchId);
    if (next.pendingUndo) clearPayments();
    if (
      next.matchStatus !== "active" ||
      storage.getSnapshot().issues.length > 0
    ) {
      storage.update(activeSession, next);
      const recent = storage.readRecent();
      if (recent.ok) setRecentSession(recent.value);
    }
    return;
  }
  if (message.type === "opponent_status") {
    sessionState.updateOpponentStatus(message.payload, source);
    return;
  }
  if (message.type === "action_receipt") {
    const receipt = message.payload;
    if (receipt.matchId === activeSession.matchId && receipt.side === activeSession.side) {
      onMatchNotice({ kind: "receipt", matchId: receipt.matchId, side: receipt.side,
        accepted: receipt.accepted, stateVersion: receipt.stateVersionAfter,
        ...(receipt.errorCode ? { code: receipt.errorCode } : {}) });
    }
    return;
  }
  if (message.type === "ai_failure") {
    const failure = message.payload;
    if (
      failure.matchId === activeSession.matchId &&
      failure.side === activeSession.side
    )
      setAiFailure((current) => mergeAiFailure(current, failure));
    return;
  }
  if (message.type === "error") {
    clearAiAdvance();
    clearContinuation();
    const localizedError = localizedUserError(message.payload);
    onMatchNotice({ kind: "error", matchId: activeSession.matchId, side: activeSession.side,
      code: message.payload.code, text: localizedError,
      area: previousView && "playerView" in previousView ? "game" : "lobby",
      ...(message.payload.currentStateVersion !== undefined
        ? { minVersion: message.payload.currentStateVersion } : {}) });
    if (message.payload.code.startsWith("undo_")) {
      setUndoNotice(localizedError);
      setUndoPanelOpen(true);
    }
  }
}

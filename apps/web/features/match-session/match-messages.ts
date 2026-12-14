import type { Dispatch, SetStateAction } from "react";
import type { ApiServerMessage } from "@netgrid/shared";
import {
  updateSessionRecovery,
  loadRecentSession,
  type RecentSessionInfo,
} from "../../app/session-recovery";
import {
  noticeAfterActionReceipt,
  noticeAfterServerError,
  noticeAfterStateUpdate,
  type MatchNotice,
} from "./match-notice";
import type { MatchFeedback } from "./match-transitions";
import type {
  MatchSessionBinding,
  MatchSessionState,
} from "./match-session-state";

type MessageContext = Pick<MatchFeedback, "localizedUserError"> & {
  sessionState: MatchSessionState;
  source: MatchSessionBinding;
  setMatchNotice: Dispatch<SetStateAction<MatchNotice>>;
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
    source,
    setMatchNotice,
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
  if (message.type === "lobby_update" || message.type === "state_update") {
    if (!sessionState.acceptView(message.payload, source)) return;
  }
  if (message.type === "lobby_update") {
    const next = message.payload;

    updateSessionRecovery(activeSession, next);
    return;
  }
  if (message.type === "state_update") {
    const next = message.payload;

    setMatchNotice((current) =>
      noticeAfterStateUpdate(current, {
        matchId: next.matchId,
        side: next.side,
        stateVersion: next.playerView.stateVersion,
      }),
    );
    clearAiAdvance();

    if (
      previousView &&
      !("playerView" in previousView) &&
      previousView.matchId === next.matchId &&
      previousView.side === next.side
    )
      presentMatchStartLogo(previousView.matchId);
    if (next.pendingUndo) clearPayments();
    if (next.matchStatus !== "active") {
      updateSessionRecovery(activeSession, next);
      setRecentSession(loadRecentSession());
    }
    return;
  }
  if (message.type === "opponent_status") {
    sessionState.updateOpponentStatus(message.payload, source);
    return;
  }
  if (message.type === "action_receipt") {
    setMatchNotice((current) =>
      noticeAfterActionReceipt(current, message.payload),
    );
    return;
  }
  if (message.type === "error") {
    clearAiAdvance();
    clearContinuation();
    const localizedError = localizedUserError(message.payload);
    setMatchNotice((current) =>
      noticeAfterServerError(
        current,
        message.payload.code,
        localizedError,
        message.payload.currentStateVersion !== undefined
          ? {
              matchId: activeSession.matchId,
              side: activeSession.side,
              stateVersion: message.payload.currentStateVersion,
            }
          : undefined,
      ),
    );
    if (message.payload.code.startsWith("undo_")) {
      setUndoNotice(localizedError);
      setUndoPanelOpen(true);
    }
  }
}

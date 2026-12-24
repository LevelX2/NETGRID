import type { Dispatch, SetStateAction } from "react";
import type { ApiAiFailureNotice, ApiServerMessage } from "@netgrid/shared";
import { type RecentSessionInfo } from "../../app/session-recovery";
import {
  noticeAfterActionReceipt,
  noticeAfterServerError,
  noticeAfterStateUpdate,
  type MatchNotice,
} from "./match-notice";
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
  setMatchNotice: Dispatch<SetStateAction<MatchNotice>>;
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
    setMatchNotice,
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
    setMatchNotice({ text: localizedUserError(message.payload) });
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
    setMatchNotice((current) =>
      noticeAfterActionReceipt(current, message.payload),
    );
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

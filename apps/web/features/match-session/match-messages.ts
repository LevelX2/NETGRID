import type { Dispatch, SetStateAction } from "react";
import type {
  ApiLobbyPayload,
  ApiServerMessage,
  ApiSidePayload,
} from "@netgrid/shared";
import {
  updateSessionRecovery,
  loadRecentSession,
  type SessionInfo,
  type RecentSessionInfo,
} from "../../app/session-recovery";
import { latestSideUpdate } from "./client-payload-helpers";
import {
  noticeAfterActionReceipt,
  noticeAfterServerError,
  noticeAfterStateUpdate,
  type MatchNotice,
} from "./match-notice";
import type { MatchFeedback } from "./match-transitions";

type MessageContext = Pick<MatchFeedback, "localizedUserError"> & {
  activeSession: SessionInfo | null;
  activeLobby: ApiLobbyPayload | null;
  payload: ApiSidePayload | null;
  setLobby: Dispatch<SetStateAction<ApiLobbyPayload | null>>;
  setPayload: Dispatch<SetStateAction<ApiSidePayload | null>>;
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
    activeSession,
    activeLobby,
    payload,
    setLobby,
    setPayload,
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
  if (!activeSession) return;
  if (message.type === "lobby_update" || message.type === "state_update") {
    const next = message.payload;
    if (
      activeSession.matchId !== next.matchId ||
      activeSession.side !== next.side
    )
      return;
    const current = payload ?? activeLobby;
    if (
      current?.matchId === next.matchId &&
      current.side === next.side &&
      current.matchVersion > next.matchVersion
    )
      return;
  }
  if (message.type === "lobby_update") {
    const next = message.payload;

    setLobby(next);
    setPayload(null);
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

    if (activeLobby?.matchId === next.matchId && activeLobby.side === next.side)
      presentMatchStartLogo(activeLobby.matchId);
    if (next.pendingUndo) clearPayments();
    setPayload((current) => latestSideUpdate(current, next));
    setLobby(null);
    if (next.matchStatus !== "active") {
      updateSessionRecovery(activeSession, next);
      setRecentSession(loadRecentSession());
    }
    return;
  }
  if (message.type === "opponent_status") {
    setPayload((current) =>
      current ? { ...current, opponentStatus: message.payload } : current,
    );
    setLobby((current) =>
      current ? { ...current, opponentStatus: message.payload } : current,
    );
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

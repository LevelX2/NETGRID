import type {
  ApiCreateMatchResponse as CreateMatchResponse,
  ApiUserErrorPayload,
  ApiLobbyPayload as LobbyClientPayload,
  ApiSidePayload as ClientPayload,
} from "@netgrid/shared";
import { postJson } from "../../lib/client-api";
import { copyTextToClipboard } from "../../lib/clipboard";
import { reconnectUrlForSession } from "../../lib/session-url";
import type { ConfirmationDialogRequest } from "../app-shell/ConfirmationDialog";
import {
  isInvalidatingTerminalStatus,
  playerSlotForSide,
} from "../match-start/lobby-format";
import {
  clearStoredSession,
  loadRecentSession,
  removeRecentSession,
  updateSessionRecovery,
  type SessionInfo,
  type RecentSessionInfo,
} from "../../app/session-recovery";
import type {
  MatchFeedback,
  MatchTransitions,
  MatchView,
} from "./match-transitions";
type LifecycleActionResponse =
  | {
      ok: true;
      actorPayload: ClientPayload | LobbyClientPayload;
      opponentPayload?: ClientPayload | LobbyClientPayload;
      newMatch?: CreateMatchResponse;
    }
  | { ok?: false; error: ApiUserErrorPayload };

type RetentionProtectionResponse =
  | { ok: true; payload: ClientPayload | LobbyClientPayload }
  | { ok?: false; error: ApiUserErrorPayload };
export function matchLifecycle({
  feedback,
  transitions,
  session,
  sessionRef,
  lobby,
  payload,
  closeSocket,
  setConnection,
  setRecentSession,
  setSeriesTransitioning,
  setDismissedResultKey,
  selectStartTab,
  setEntryTab,
  setOptionsDialogOpen,
  setConfirmationDialog,
  updateLocalAiPacingMode,
  presentMatchStartLogo,
  canStartNextSeriesGame,
  seriesTransitioning,
  canCancelSimulation,
  isAiVsAiMatch,
}: {
  feedback: MatchFeedback;
  transitions: MatchTransitions;
  session: SessionInfo | null;
  sessionRef: { current: SessionInfo | null };
  lobby: LobbyClientPayload | null;
  payload: ClientPayload | null;
  closeSocket: () => void;
  setConnection: (state: "offline") => void;
  setRecentSession: (recent: RecentSessionInfo | null) => void;
  setSeriesTransitioning: (value: boolean) => void;
  setDismissedResultKey: (key: null) => void;
  selectStartTab: (tab: "host" | "resume") => void;
  setEntryTab: (tab: "play") => void;
  setOptionsDialogOpen: (value: boolean) => void;
  setConfirmationDialog: (dialog: ConfirmationDialogRequest) => void;
  updateLocalAiPacingMode: (mode: "manual") => void;
  presentMatchStartLogo: (id: string) => void;
  canStartNextSeriesGame: boolean;
  seriesTransitioning: boolean;
  canCancelSimulation: boolean;
  isAiVsAiMatch: boolean;
}) {
  const { noticeT, setNotice, localizedUserError } = feedback;
  const { showView, setSession, openHost } = transitions;
  function applyRemotePayload(remotePayload: MatchView) {
    if (
      "playerView" in remotePayload &&
      lobby?.matchId === remotePayload.matchId
    )
      presentMatchStartLogo(remotePayload.matchId);
    showView(remotePayload);
    if (session) {
      updateSessionRecovery(session, remotePayload);
      setRecentSession(loadRecentSession());
    }
    if (isInvalidatingTerminalStatus(remotePayload.matchStatus)) {
      if (!session) clearStoredSession();
      closeSocket();
      setConnection("offline");
    }
  }
  const startNextSeriesGame = async () => {
    if (!session || !canStartNextSeriesGame || seriesTransitioning) return;
    setSeriesTransitioning(true);
    setNotice("");
    try {
      const next = await postJson<CreateMatchResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/series-next`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
          displayName: session.displayName,
        },
      );
      if (sessionRef.current !== session) return;
      if (next.error) {
        setNotice(localizedUserError(next.error));
        return;
      }
      openHost(next, session.displayName);
      removeRecentSession(session);
      setDismissedResultKey(null);
      setNotice(
        noticeT(next.joinUrl ? "nextSeriesCreatedShare" : "nextSeriesCreated"),
      );
    } catch {
      if (sessionRef.current === session)
        setNotice(noticeT("nextSeriesFailed"));
    } finally {
      setSeriesTransitioning(false);
    }
  };

  async function finish(
    action: "cancel" | "leave" | "forfeit",
    failure: "matchCancelFailed" | "lobbyLeaveFailed" | "forfeitFailed",
  ) {
    if (!session || sessionRef.current !== session) return;
    let result: LifecycleActionResponse;
    try {
      result = await postJson<LifecycleActionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/${action}`,
        { side: session.side, sessionToken: session.sessionToken },
      );
    } catch {
      if (sessionRef.current === session) setNotice(noticeT(failure));
      return;
    }
    if (sessionRef.current !== session) return;
    if (!result.ok) {
      setNotice(localizedUserError(result.error));
      return;
    }
    applyRemotePayload(result.actorPayload);
    return result.actorPayload;
  }
  const cancelMatchLifecycle = async () => {
    if (!(await finish("cancel", "matchCancelFailed"))) return;
    setNotice(
      noticeT(isAiVsAiMatch ? "simulationCancelled" : "matchCancelled"),
    );
  };

  const leaveMatchLifecycle = async () => {
    if (!session) {
      leaveMatch();
      return;
    }
    const actor = await finish("leave", "lobbyLeaveFailed");
    if (!actor) return;
    if (actor.matchStatus === "pending") {
      leaveMatch();
      setEntryTab("play");
      setNotice(noticeT("lobbyLeftInactive"));
      return;
    }
    setNotice(noticeT("lobbyLeftTerminal"));
  };

  const forfeitMatch = async () => {
    if (
      !session ||
      !payload ||
      payload.matchStatus !== "active" ||
      payload.winner
    )
      return;
    if (!(await finish("forfeit", "forfeitFailed"))) return;
    setNotice(noticeT("forfeited"));
  };

  const requestForfeitMatch = () => {
    if (
      !session ||
      !payload ||
      payload.matchStatus !== "active" ||
      payload.winner
    )
      return;
    setConfirmationDialog({
      title: noticeT("forfeitTitle"),
      message: noticeT("forfeitMessage"),
      confirmLabel: noticeT("forfeitConfirm"),
      tone: "danger",
      onConfirm: forfeitMatch,
    });
  };

  const requestCancelSimulation = () => {
    if (!canCancelSimulation) return;
    updateLocalAiPacingMode("manual");
    setConfirmationDialog({
      title: noticeT("cancelSimulationTitle"),
      message: noticeT("cancelSimulationMessage"),
      confirmLabel: noticeT("cancelSimulationConfirm"),
      tone: "danger",
      onConfirm: cancelMatchLifecycle,
    });
  };

  const setRetentionProtection = async (protectedValue: boolean) => {
    if (!session) return;
    let result: RetentionProtectionResponse;
    try {
      result = await postJson<RetentionProtectionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/retention-protection`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
          protected: protectedValue,
        },
      );
    } catch {
      if (sessionRef.current === session) setNotice(noticeT("retentionFailed"));
      return;
    }
    if (sessionRef.current !== session) return;
    if (!result.ok) {
      setNotice(
        "error" in result
          ? localizedUserError(result.error)
          : noticeT("retentionFailed"),
      );
      return;
    }
    applyRemotePayload(result.payload);
    setNotice(
      noticeT(protectedValue ? "retentionProtected" : "retentionUnprotected"),
    );
  };

  const recreateMatch = async () => {
    if (!session) return;
    let recreated: CreateMatchResponse | LifecycleActionResponse;
    try {
      recreated = await postJson<CreateMatchResponse | LifecycleActionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/recreate`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
          displayName: session.displayName,
        },
      );
    } catch {
      if (sessionRef.current === session) setNotice(noticeT("recreateFailed"));
      return;
    }
    if (sessionRef.current !== session) return;
    if ("error" in recreated && recreated.error) {
      setNotice(localizedUserError(recreated.error));
      return;
    }
    if (!("matchId" in recreated)) {
      setNotice(noticeT("recreateUnavailable"));
      return;
    }
    openHost(recreated, session.displayName);
    setDismissedResultKey(null);
    setEntryTab("play");
    setNotice(noticeT(recreated.joinUrl ? "recreatedShare" : "recreated"));
  };

  const returnToSetupFromLobby = () => {
    if (!session || !lobby) {
      leaveMatch();
      setEntryTab("play");
      return;
    }
    const isHost = lobby.startLobby
      ? playerSlotForSide(lobby.startLobby, lobby.side) === "player_a"
      : true;
    if (isHost) void cancelMatchLifecycle();
    else void leaveMatchLifecycle();
  };
  const clearMatchView = () => {
    closeSocket();
    setSession(null);
    showView(null);
    setConnection("offline");
    setSeriesTransitioning(false);
    setDismissedResultKey(null);
    setNotice("");
  };

  const leaveMatch = () => {
    clearStoredSession(session ?? undefined);
    if (session) removeRecentSession(session);
    setRecentSession(loadRecentSession());
    clearMatchView();
  };

  const returnToMatchCreation = () => {
    leaveMatch();
    setEntryTab("play");
    selectStartTab("host");
  };

  const returnToStartFromGame = () => {
    if (!session || !payload || !canStartNextSeriesGame) {
      returnToMatchCreation();
      return;
    }
    updateSessionRecovery(session, payload);
    setRecentSession(loadRecentSession());
    clearMatchView();
    setEntryTab("play");
    selectStartTab("resume");
  };

  const copyJoinLink = async () => {
    if (!session?.joinUrl) return;
    const copied = await copyTextToClipboard(session.joinUrl);
    setNotice(noticeT(copied ? "joinLinkCopied" : "copyFailed"));
  };

  const copyReconnectLink = async () => {
    if (!session?.reconnectToken) return;
    const copied = await copyTextToClipboard(reconnectUrlForSession(session));
    setNotice(noticeT(copied ? "reconnectLinkCopied" : "copyFailed"));
  };

  const discardLocalActiveSession = () => {
    setConfirmationDialog({
      title: noticeT("discardSessionTitle"),
      message: noticeT("discardSessionMessage"),
      confirmLabel: noticeT("discardSessionConfirm"),
      tone: "danger",
      onConfirm: () => {
        setOptionsDialogOpen(false);
        leaveMatch();
      },
    });
  };
  return {
    startNextSeriesGame,
    cancelMatchLifecycle,
    leaveMatchLifecycle,
    recreateMatch,
    leaveMatch,
    returnToSetupFromLobby,
    copyJoinLink,
    copyReconnectLink,
    discardLocalActiveSession,
    returnToStartFromGame,
    requestForfeitMatch,
    requestCancelSimulation,
    returnToMatchCreation,
    setRetentionProtection,
  };
}

import type {
  ApiCreateMatchResponse as CreateMatchResponse,
  ApiUserErrorPayload,
  ApiLobbyPayload as LobbyClientPayload,
  ApiSidePayload as ClientPayload,
} from "@netgrid/shared";
import type { PauseAction } from "./MatchInterruptionNotice";
import { postJson } from "../../lib/client-api";
import { copyTextToClipboard } from "../../lib/clipboard";
import { reconnectUrlForSession } from "../../lib/session-url";
import type { ConfirmationDialogRequest } from "../app-shell/ConfirmationDialog";
import {
  isInvalidatingTerminalStatus,
  playerSlotForSide,
} from "../match-start/lobby-format";
import {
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
  | { ok?: false; error: ApiUserErrorPayload; payload?: MatchView };

type RetentionProtectionResponse =
  | { ok: true; payload: ClientPayload | LobbyClientPayload }
  | { ok?: false; error: ApiUserErrorPayload };
export function matchLifecycle({
  feedback,
  transitions,
  session,
  payload,
  accountCsrfToken,
  closeSocket,
  setConnection,
  setRecentSession,
  setSeriesTransitioning,
  setDismissedResultKey,
  selectStartTab,
  setEntryTab,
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
  payload: ClientPayload | null;
  accountCsrfToken?: string;
  closeSocket: (reason?: "leave") => void;
  setConnection: (state: "offline") => void;
  setRecentSession: (recent: RecentSessionInfo | null) => void;
  setSeriesTransitioning: (value: boolean) => void;
  setDismissedResultKey: (key: null) => void;
  selectStartTab: (tab: "host" | "resume") => void;
  setEntryTab: (tab: "play" | "recent") => void;
  setConfirmationDialog: (dialog: ConfirmationDialogRequest) => void;
  updateLocalAiPacingMode: (mode: "manual") => void;
  presentMatchStartLogo: (id: string) => void;
  canStartNextSeriesGame: boolean;
  seriesTransitioning: boolean;
  canCancelSimulation: boolean;
  isAiVsAiMatch: boolean;
}) {
  const { noticeT, setNotice, confirmNotice, localizedUserError } = feedback;
  const { showView, setSession, openHost, sessionState, storage } = transitions;
  const refreshRecentSession = () => {
    const recent = storage.readRecent();
    if (recent.ok) setRecentSession(recent.value);
  };
  const binding = sessionState.captureSession();
  const isCurrentSession = () =>
    session !== null &&
    binding.session === session &&
    sessionState.isCurrent(binding);
  function completeLobbyCancellation() {
    const { view } = sessionState.getSnapshot();
    if (!isCurrentSession() || view?.matchStatus !== "cancelled") return;
    const reason = view.lifecycleResult?.reason;
    const unratedEnd =
      reason === "match_aborted" || reason === "match_offline_timeout";
    if ("playerView" in view && !unratedEnd) return;
    returnToMatchCreation();
    if (unratedEnd) {
      setNotice(
        noticeT(
          reason === "match_aborted" ? "matchAborted" : "matchOfflineTimeout",
        ),
        "information",
      );
      return view;
    }
    if (reason === "ai_failure") {
      setNotice(noticeT("aiFailureEnded"), "information");
      return view;
    }
    if (reason === "series_abandoned") {
      setNotice(noticeT("seriesAbandoned"), "information");
      return view;
    }
    if (reason === "series_timeout" || reason === "series_forfeit") {
      setNotice(
        noticeT(
          reason === "series_timeout"
            ? "seriesWonByTimeout"
            : view.lifecycleResult?.actorSide === view.side
              ? "seriesForfeited"
              : "seriesWonByForfeit",
        ),
        "information",
      );
      return view;
    }
    setNotice(
      noticeT(
        view.lifecycleResult?.reason === "host_timeout"
          ? "lobbyHostTimedOut"
          : view.lifecycleResult && view.lifecycleResult.actorSide !== view.side
            ? "hostCancelledLobby"
            : "lobbyCancelled",
      ),
      "information",
    );
    return view;
  }
  function applyRemotePayload(remotePayload: MatchView) {
    if (!session || !isCurrentSession()) return false;
    if (
      remotePayload.matchId !== session.matchId ||
      remotePayload.side !== session.side
    ) {
      setNotice(localizedUserError({ code: "wrong_session" }));
      return false;
    }
    const previousView = sessionState.getSnapshot().view;
    const accepted = showView(remotePayload, binding);
    // A successful action remains acknowledged if its snapshot was overtaken.
    // Recovery and terminal effects always use the accepted current view.
    const currentView = sessionState.getSnapshot().view;
    if (
      accepted &&
      "playerView" in remotePayload &&
      previousView &&
      !("playerView" in previousView) &&
      previousView.matchId === remotePayload.matchId
    )
      presentMatchStartLogo(remotePayload.matchId);
    if (completeLobbyCancellation()) return true;
    if (currentView) {
      storage.update(session, currentView);
      refreshRecentSession();
    }
    if (currentView && isInvalidatingTerminalStatus(currentView.matchStatus)) {
      closeSocket();
      setConnection("offline");
    }
    return true;
  }
  const startNextSeriesGame = async () => {
    if (
      !session ||
      !isCurrentSession() ||
      !canStartNextSeriesGame ||
      seriesTransitioning
    )
      return;
    await openNextSeriesGame();
  };

  const openNextSeriesGame = async (replay = false) => {
    if (!session || !isCurrentSession()) return;
    setSeriesTransitioning(true);
    setNotice("");
    try {
      const sealedId = replay
        ? (payload?.seriesGame?.sealedSessionId ??
          payload?.resultSummary?.series?.sealedSessionId)
        : undefined;
      const next = sealedId
        ? await postJson<CreateMatchResponse>(
            `/api/account/sealed/${encodeURIComponent(sealedId)}/next`,
            {},
            accountCsrfToken,
          )
        : await postJson<CreateMatchResponse>(
            `/api/matches/${encodeURIComponent(session.matchId)}/series-next`,
            {
              side: session.side,
              sessionToken: session.sessionToken,
              displayName: session.displayName,
            },
          );
      if (!isCurrentSession()) return;
      if (next.error) {
        setNotice(localizedUserError(next.error));
        return;
      }
      const view = openHost(next, session.displayName);
      storage.removeRecent(session);
      setDismissedResultKey(null);
      if ("playerView" in view)
        setNotice(
          noticeT(
            replay
              ? "aiFailureReplayed"
              : next.joinUrl
                ? "nextSeriesCreatedShare"
                : "nextSeriesCreated",
          ),
          "information",
        );
    } catch {
      if (isCurrentSession()) setNotice(noticeT("nextSeriesFailed"));
    } finally {
      setSeriesTransitioning(false);
    }
  };

  async function finish(
    action: "cancel" | "leave" | "forfeit" | "ai-void",
    failure:
      | "matchCancelFailed"
      | "lobbyLeaveFailed"
      | "forfeitFailed"
      | "aiFailureEndFailed",
    scope?: "game" | "series" | "between_games",
  ) {
    if (!session || !isCurrentSession()) return;
    let result: LifecycleActionResponse;
    try {
      result = await postJson<LifecycleActionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/${action}`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
          ...(scope && { scope }),
        },
      );
    } catch {
      // The server broadcasts the committed cancellation before replying over HTTP.
      if (action === "cancel" || action === "ai-void") {
        const confirmed = completeLobbyCancellation();
        if (confirmed) return confirmed;
      }
      if (isCurrentSession()) setNotice(noticeT(failure));
      return;
    }
    if (!isCurrentSession()) return;
    if (!result.ok) {
      setNotice(localizedUserError(result.error));
      return;
    }
    if (applyRemotePayload(result.actorPayload)) return result.actorPayload;
  }
  const endAfterAiFailure = async () => {
    if (!isCurrentSession() || seriesTransitioning) return;
    setSeriesTransitioning(true);
    try {
      const actor = await finish("ai-void", "aiFailureEndFailed");
      // An observed simulation keeps its board; every other game is closed.
      if (actor && "playerView" in actor) setNotice(noticeT("aiFailureEnded"), "information");
    } finally {
      if (isCurrentSession()) setSeriesTransitioning(false);
    }
  };
  // The server first voids the game. The seat stays valid until its replay.
  const replayAfterAiFailure = async () => {
    if (!session || !isCurrentSession() || seriesTransitioning) return;
    if (
      (payload?.seriesGame?.sealedSessionId ||
        payload?.resultSummary?.series?.sealedSessionId) &&
      !accountCsrfToken
    ) {
      setNotice(noticeT("nextSeriesFailed"));
      return;
    }
    setSeriesTransitioning(true);
    let replay = false;
    try {
      const voided = await postJson<LifecycleActionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/ai-void`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
          continueSeries: true,
        },
      );
      if (!isCurrentSession()) return;
      if (voided.ok) replay = true;
      else setNotice(localizedUserError(voided.error));
    } catch {
      if (isCurrentSession()) setNotice(noticeT("aiFailureEndFailed"));
    } finally {
      if (!replay) setSeriesTransitioning(false);
    }
    if (replay) await openNextSeriesGame(true);
  };
  const forfeitBetweenGames = async () => {
    if (!isCurrentSession() || seriesTransitioning) return;
    setSeriesTransitioning(true);
    try {
      await finish("forfeit", "forfeitFailed", "between_games");
    } finally {
      if (isCurrentSession()) setSeriesTransitioning(false);
    }
  };

  const cancelMatchLifecycle = async () => {
    const { view } = sessionState.getSnapshot();
    if (
      view &&
      !("playerView" in view) &&
      (view.seriesJoinDeadline || view.seriesWaitPaused)
    ) {
      setConfirmationDialog({
        title: noticeT("forfeitSeriesTitle"),
        message: noticeT("betweenGamesConfirm"),
        confirmLabel: noticeT("forfeitSeriesLabel"),
        tone: "danger",
        onConfirm: forfeitBetweenGames,
      });
      return;
    }
    const actor = await finish("cancel", "matchCancelFailed");
    if (!actor || !("playerView" in actor)) return;
    setNotice(
      noticeT(isAiVsAiMatch ? "simulationCancelled" : "matchCancelled"),
      "information",
    );
  };

  // The host tab alone owns the session. Recheck the live snapshot before
  // sending a request from the other tab, even between React renders.
  async function cancelPracticeLobby(matchId: string, version: number) {
    const { view } = sessionState.getSnapshot();
    if (
      !isCurrentSession() ||
      !view ||
      "playerView" in view ||
      view.matchId !== matchId ||
      view.matchVersion !== version ||
      (view.matchStatus !== "pending" && view.matchStatus !== "ready_check") ||
      !view.startLobby ||
      playerSlotForSide(view.startLobby, view.side) !== "player_a"
    )
      return false;
    const actor = await finish("cancel", "matchCancelFailed");
    return actor?.matchStatus === "cancelled";
  }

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
      setNotice(noticeT("lobbyLeftInactive"), "information");
      return;
    }
    setNotice(noticeT("lobbyLeftTerminal"), "information");
  };

  const forfeitMatch = async (scope: "game" | "series") => {
    if (
      !session ||
      !payload ||
      payload.matchStatus !== "active" ||
      payload.winner
    )
      return;
    const result = await finish("forfeit", "forfeitFailed", scope);
    if (!result || result.lifecycleResult?.actorSide !== session.side) return;
    const conceded =
      "playerView" in result &&
      result.resultSummary?.series?.seriesDecision === "forfeit";
    setNotice(noticeT(conceded ? "seriesForfeited" : "forfeited"), "information");
  };

  const matchInterruptionAction = async (
    action: PauseAction | "activity",
    requestId?: string,
  ) => {
    const { view } = sessionState.getSnapshot();
    if (
      !session ||
      !isCurrentSession() ||
      !view ||
      !("playerView" in view) ||
      view.matchStatus !== "active" ||
      view.matchResumePending ||
      view.winner
    )
      return false;
    if (
      action !== "activity" &&
      action !== "request" &&
      view.matchPauseRequest?.requestId !== requestId
    )
      return false;
    if (
      action === "request" &&
      (view.matchPauseRequest || view.matchInterruption)
    )
      return false;
    if (
      action === "activity" &&
      view.matchInactivityWarning?.side !== view.side
    )
      return false;
    try {
      const result = await postJson<LifecycleActionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/${action === "activity" ? "activity" : "pause"}`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
          knownMatchVersion: view.matchVersion,
          ...(action !== "activity"
            ? { action, ...(requestId ? { requestId } : {}) }
            : {}),
        },
      );
      if (!isCurrentSession()) return false;
      if (!result.ok) {
        if (result.payload) applyRemotePayload(result.payload);
        if (isCurrentSession()) setNotice(localizedUserError(result.error));
        return false;
      }
      applyRemotePayload(result.actorPayload);
      return true;
    } catch {
      if (isCurrentSession()) setNotice(noticeT("gameResumeFailed"));
      return false;
    }
  };

  const requestAbortMatch = () => {
    const { view } = sessionState.getSnapshot();
    if (
      !isCurrentSession() ||
      !view ||
      !("playerView" in view) ||
      view.matchStatus !== "active" ||
      view.canAbortWithoutRating !== true ||
      view.winner
    )
      return;
    const knownMatchVersion = view.matchVersion;
    setConfirmationDialog({
      title: noticeT("abortMatchTitle"),
      message: noticeT("abortMatchMessage"),
      confirmLabel: noticeT("abortMatchConfirm"),
      tone: "danger",
      onConfirm: async () => {
        if (!session || !isCurrentSession()) return;
        const { view: current } = sessionState.getSnapshot();
        if (
          !current ||
          !("playerView" in current) ||
          current.matchStatus !== "active" ||
          current.winner ||
          current.canAbortWithoutRating !== true ||
          current.matchVersion !== knownMatchVersion
        ) {
          setNotice(noticeT("matchAbortUnavailable"));
          return;
        }
        try {
          const result = await postJson<LifecycleActionResponse>(
            `/api/matches/${encodeURIComponent(session.matchId)}/abort`,
            {
              side: session.side,
              sessionToken: session.sessionToken,
              knownMatchVersion,
            },
          );
          if (!isCurrentSession()) return;
          if (!result.ok) {
            if (result.payload) applyRemotePayload(result.payload);
            if (isCurrentSession()) setNotice(localizedUserError(result.error));
            return;
          }
          applyRemotePayload(result.actorPayload);
        } catch {
          if (completeLobbyCancellation()) return;
          if (isCurrentSession()) setNotice(noticeT("matchAbortFailed"));
        }
      },
    });
  };

  const requestForfeitMatch = () => {
    if (
      !session ||
      !payload ||
      payload.matchStatus !== "active" ||
      payload.winner
    )
      return;
    const game = payload.seriesGame;
    if (!game) {
      setConfirmationDialog({
        title: noticeT("forfeitTitle"),
        message: noticeT("forfeitMessage"),
        confirmLabel: noticeT("forfeitConfirm"),
        tone: "danger",
        onConfirm: () => forfeitMatch("game"),
      });
      return;
    }
    setConfirmationDialog({
      title: noticeT("forfeitChoiceTitle", {
        game: game.gameNumber,
        total: game.gamesPlanned,
      }),
      message: noticeT(
        game.gameNumber === game.gamesPlanned
          ? "forfeitLastGame"
          : "forfeitCurrentGame",
      ),
      confirmLabel: noticeT("forfeitGameLabel"),
      tone: "danger",
      onConfirm: () => forfeitMatch("game"),
      alternative: {
        label: noticeT("forfeitSeriesLabel"),
        onSelect: () =>
          setConfirmationDialog({
            title: noticeT("forfeitSeriesTitle"),
            message: noticeT("forfeitSeriesMessage"),
            confirmLabel: noticeT("forfeitSeriesLabel"),
            tone: "danger",
            onConfirm: () => forfeitMatch("series"),
          }),
      },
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
    if (!session || !isCurrentSession()) return;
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
      if (isCurrentSession()) setNotice(noticeT("retentionFailed"));
      return;
    }
    if (!isCurrentSession()) return;
    if (!result.ok) {
      setNotice(
        "error" in result
          ? localizedUserError(result.error)
          : noticeT("retentionFailed"),
      );
      return;
    }
    if (!applyRemotePayload(result.payload)) return;
    confirmNotice(
      noticeT(protectedValue ? "retentionProtected" : "retentionUnprotected"),
    );
  };

  const recreateMatch = async () => {
    if (!session || !isCurrentSession()) return;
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
      if (isCurrentSession()) setNotice(noticeT("recreateFailed"));
      return;
    }
    if (!isCurrentSession()) return;
    if ("error" in recreated && recreated.error) {
      setNotice(localizedUserError(recreated.error));
      return;
    }
    if (!("matchId" in recreated)) {
      setNotice(noticeT("recreateUnavailable"));
      return;
    }
    const view = openHost(recreated, session.displayName);
    setDismissedResultKey(null);
    setEntryTab("play");
    setNotice(
      "playerView" in view
        ? noticeT(recreated.joinUrl ? "recreatedShare" : "recreated")
        : "",
      "information",
    );
  };

  const clearMatchView = () => {
    closeSocket("leave");
    setSession(null);
    setConnection("offline");
    setSeriesTransitioning(false);
    setDismissedResultKey(null);
    setNotice("");
  };

  const leaveMatch = () => {
    storage.clear(session ?? undefined);
    if (session) storage.removeRecent(session);
    refreshRecentSession();
    clearMatchView();
  };

  const returnToSavedGames = () => {
    if (!isCurrentSession()) return;
    leaveMatch();
    setEntryTab("recent");
  };

  const returnToMatchCreation = () => {
    leaveMatch();
    setEntryTab("play");
    selectStartTab("host");
  };

  const returnToStartFromGame = () => {
    if (
      !session ||
      !payload ||
      (!canStartNextSeriesGame && !payload.matchChatAvailable)
    ) {
      returnToMatchCreation();
      return;
    }
    storage.update(session, payload);
    refreshRecentSession();
    clearMatchView();
    setEntryTab("play");
    selectStartTab("resume");
  };

  const renewJoinLink = async (): Promise<string | undefined> => {
    if (!session || session.joinUrl || !isCurrentSession()) return;
    setNotice("");
    try {
      const result = await postJson<
        { joinUrl: string } | { error: ApiUserErrorPayload }
      >(
        `/api/matches/${encodeURIComponent(session.matchId)}/renew-invitation`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
        },
      );
      if (
        !isCurrentSession() ||
        sessionState.getSnapshot().view?.matchStatus !== "pending"
      )
        return;
      if ("error" in result) {
        setNotice(localizedUserError(result.error));
        return;
      }
      return result.joinUrl;
    } catch {
      if (isCurrentSession()) setNotice(noticeT("renewJoinLinkFailed"));
    }
  };

  const copyJoinLink = async (url: string) => {
    if (!isCurrentSession()) return;
    const copied = await copyTextToClipboard(url);
    if (!isCurrentSession()) return;
    if (copied) confirmNotice(noticeT("joinLinkCopied"));
    else setNotice(noticeT("copyFailed"));
  };

  const copyReconnectLink = async () => {
    if (!session?.reconnectToken) return;
    const copied = await copyTextToClipboard(reconnectUrlForSession(session));
    if (copied) confirmNotice(noticeT("reconnectLinkCopied"));
    else setNotice(noticeT("copyFailed"));
  };

  return {
    startNextSeriesGame,
    forfeitBetweenGames,
    endAfterAiFailure,
    replayAfterAiFailure,
    cancelMatchLifecycle,
    completeLobbyCancellation,
    cancelPracticeLobby,
    leaveMatchLifecycle,
    recreateMatch,
    leaveMatch,
    copyJoinLink,
    renewJoinLink,
    copyReconnectLink,
    returnToStartFromGame,
    requestForfeitMatch,
    requestAbortMatch,
    matchInterruptionAction,
    returnToSavedGames,
    requestCancelSimulation,
    returnToMatchCreation,
    setRetentionProtection,
  };
}

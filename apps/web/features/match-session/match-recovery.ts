import type { ApiJoinMatchResponse as JoinMatchResponse } from "@netgrid/shared";
import { postJson, bootstrap } from "../../lib/client-api";
import {
  loadAccountActiveMatches,
  rejoinAccountMatch,
} from "../account/account-client";
import type { MatchEntryRequests } from "./match-entry-request";
import { readLocalStorage } from "../../lib/local-storage";
import { DISPLAY_NAME_STORAGE_KEY } from "../../lib/storage-keys";
import {
  type SessionInfo,
  type RecentSessionInfo,
} from "../../app/session-recovery";
import {
  joinedView,
  type MatchFeedback,
  type MatchTransitions,
  type MatchView,
} from "./match-transitions";

export function matchRecovery({
  feedback,
  transitions,
  session,
  recentSession,
  setRecentSession,
  setConnection,
  reconnectSocket,
  setRecoveryTabSelected,
  selectStartTab,
  setEntryTab,
  setJoinLinkInput,
  setJoinMatchId,
  setJoinToken,
  setDisplayName,
  reconnectInFlightRef,
  accountRecovery,
}: {
  feedback: MatchFeedback;
  transitions: MatchTransitions;
  session: SessionInfo | null;
  recentSession: RecentSessionInfo | null;
  setRecentSession: (recent: RecentSessionInfo | null) => void;
  setConnection: (state: "offline") => void;
  reconnectSocket: () => void;
  setRecoveryTabSelected: (selected: boolean) => void;
  selectStartTab: (tab: "join" | "host") => void;
  setEntryTab: (tab: "play" | "recent") => void;
  setJoinLinkInput: (link: string) => void;
  setJoinMatchId: (id: string) => void;
  setJoinToken: (token: string) => void;
  setDisplayName: (name: string) => void;
  reconnectInFlightRef: { current: boolean };
  accountRecovery?: { requests: MatchEntryRequests; displayName: string };
}) {
  const { noticeT, setNotice, localizedUserError } = feedback;
  const { setSession, showView, sessionState, storage } = transitions;
  const renderedSession = sessionState.captureSession();
  const reconnectSession = async (
    baseSession: SessionInfo,
    fallbackNotice = noticeT("reconnectFailed"),
    recovery = false,
  ) => {
    if (reconnectInFlightRef.current) return false;
    reconnectInFlightRef.current = true;
    const previous = sessionState.captureSession();
    try {
      let reconnected: JoinMatchResponse;
      try {
        reconnected = await postJson<JoinMatchResponse>(
          `/api/matches/${encodeURIComponent(baseSession.matchId)}/reconnect`,
          {
            side: baseSession.side,
            ...(recovery
              ? { reconnectToken: baseSession.reconnectToken, recovery: true }
              : {
                  sessionToken: baseSession.sessionToken,
                  reconnectToken: baseSession.reconnectToken,
                }),
            displayName: baseSession.displayName,
          },
        );
      } catch {
        if (sessionState.isCurrent(previous)) setNotice(fallbackNotice);
        return false;
      }
      if (!sessionState.isCurrent(previous)) return false;
      if (reconnected.error) {
        if (
          accountRecovery &&
          reconnected.error.code === "match_resume_unavailable"
        ) {
          setSession(null);
          setRecentSession(null);
          setRecoveryTabSelected(false);
          setConnection("offline");
          setEntryTab("recent");
          setNotice(localizedUserError(reconnected.error));
          return false;
        }
        if (
          previous.session === baseSession &&
          !recovery &&
          (reconnected.error.code === "invalid_token" ||
            reconnected.error.code === "not_found")
        ) {
          // A newer login in another tab may already own the same match and side.
          storage.removeRecent(baseSession, baseSession);
          storage.clear(baseSession, baseSession);
          setSession(null);
          setRecentSession(null);
          setRecoveryTabSelected(false);
          setConnection("offline");
          setNotice(noticeT("sessionExpired"));
          return false;
        }
        setNotice(localizedUserError(reconnected.error));
        const binding = setSession(
          baseSession.sessionToken.trim() && baseSession.webSocketUrl.trim()
            ? baseSession
            : null,
        );
        showView(null, binding);
        setConnection("offline");
        return false;
      }
      if (
        reconnected.matchId !== baseSession.matchId ||
        (reconnected.side !== baseSession.side &&
          reconnected.previousLobbySide !== baseSession.side)
      ) {
        setNotice(localizedUserError({ code: "wrong_session" }));
        return false;
      }
      if (reconnected.side !== baseSession.side)
        storage.removeRecent(baseSession, baseSession);
      const nextSession = {
        ...baseSession,
        side: reconnected.side,
        sessionToken: reconnected.sessionToken,
        reconnectToken: reconnected.reconnectToken,
        webSocketUrl: reconnected.webSocketUrl,
        ...(reconnected.mode ? { mode: reconnected.mode } : {}),
      };
      const view = joinedView(reconnected);
      const binding = setSession(nextSession);
      showView(view, binding);
      const acceptedView = sessionState.getSnapshot().view;
      storage.persist(nextSession, acceptedView ?? undefined);
      reconnectSocket();
      return true;
    } finally {
      reconnectInFlightRef.current = false;
    }
  };

  const reconnect = async () => {
    if (
      !session ||
      !session.reconnectToken ||
      renderedSession.session !== session ||
      !sessionState.isCurrent(renderedSession)
    )
      return;
    await reconnectSession(session);
  };

  async function restore(stored: SessionInfo, source: "startup" | "recent") {
    if (accountRecovery) {
      const { requests, displayName } = accountRecovery;
      const binding = requests.capture();
      const request = requests.begin(
        { kind: "rejoin", matchId: stored.matchId },
        binding,
      );
      if (!request) return;
      try {
        const owned = await loadAccountActiveMatches();
        if (!request.isCurrent()) return;
        const listed = owned.matches.find(
          (match) => match.matchId === stored.matchId,
        );
        if (!listed) {
          setRecentSession(null);
          setRecoveryTabSelected(false);
          return;
        }
        // Long/saved interruptions require explicit, version-bound joint resume
        // from My Games. Short native reconnects remain automatic.
        if (
          listed.matchInterruption?.status === "interrupted" ||
          listed.matchResumePending
        ) {
          setRecentSession(null);
          setRecoveryTabSelected(false);
          setEntryTab("recent");
          return;
        }
        const joined = await rejoinAccountMatch({
          matchId: stored.matchId,
          csrfToken: binding.account.csrfToken,
        });
        if (!request.isCurrent()) return;
        if (joined.error) {
          if (joined.error.code === "match_resume_unavailable") {
            setRecentSession(null);
            setRecoveryTabSelected(false);
            setEntryTab("recent");
          }
          setNotice(localizedUserError(joined.error));
          return;
        }
        transitions.openJoined(joined, displayName);
        setRecoveryTabSelected(true);
        reconnectSocket();
      } catch {
        if (request.isCurrent()) {
          // The owned-games panel owns this request error and its retry action.
          // Keep the stored session for a later successful recovery.
          setNotice("");
          setRecoveryTabSelected(false);
          setEntryTab("recent");
        }
      } finally {
        request.finish();
      }
      return;
    }
    const binding = setSession(stored);
    let view: MatchView | null;
    try {
      view = await bootstrap(stored);
    } catch {
      return failed();
    }
    if (!view) return failed();
    if (!showView(view, binding)) return;
    storage.persist(stored, view);
    function failed() {
      if (!sessionState.isCurrent(binding)) return;
      // The parallel WebSocket may already have supplied an authoritative view.
      if (sessionState.getSnapshot().view) return;
      if (source === "startup" && stored.reconnectToken)
        return reconnectSession(stored, noticeT("sessionLoadFailed"));
      setNotice(
        noticeT(
          source === "startup" ? "sessionLoadFailed" : "recentLoadFailed",
        ),
      );
    }
  }
  function restoreOnStart(url: URL) {
    const params = url.searchParams;
    const matchId = params.get("matchId");
    const token = params.get("joinToken");
    const reconnectToken = params.get("reconnectToken");
    const reconnectSessionToken = params.get("sessionToken");
    const reconnectSide = params.get("side");
    const recovery = params.get("recovery") === "1";
    let storedDisplayName: string | undefined;
    let storedSession: SessionInfo | null;
    let storedRecentSession: RecentSessionInfo | null;
    let stage: "display-name" | "session" | "recent-sessions" = "display-name";
    try {
      storedDisplayName = readLocalStorage(DISPLAY_NAME_STORAGE_KEY)?.trim();
      stage = "session";
      const saved = storage.readStored();
      if (!saved.ok) return storageReadFailed(saved.issue.name);
      storedSession = saved.value;
      stage = "recent-sessions";
      const recent = storage.readRecent();
      if (!recent.ok) return storageReadFailed(recent.issue.name);
      storedRecentSession = recent.value;
    } catch (error) {
      return storageReadFailed(
        error instanceof Error ? error.name : "StorageError",
      );
    }
    function storageReadFailed(name: string) {
      // No selection or session transition may use partially loaded recovery data.
      setNotice(noticeT("sessionStorageReadFailed"));
      return {
        kind: "storage-error" as const,
        owner: "match-session-startup" as const,
        operation: "load" as const,
        stage,
        name,
      };
    }
    if (
      matchId &&
      reconnectToken &&
      (reconnectSide === "runner" || reconnectSide === "corp")
    ) {
      setEntryTab("play");
      selectStartTab("join");
      return reconnectSession(
        {
          matchId,
          side: reconnectSide,
          sessionToken:
            reconnectSessionToken ||
            (storedSession?.matchId === matchId &&
            storedSession.side === reconnectSide
              ? storedSession.sessionToken
              : ""),
          reconnectToken,
          webSocketUrl:
            storedSession?.matchId === matchId &&
            storedSession.side === reconnectSide
              ? storedSession.webSocketUrl
              : "",
          displayName: storedDisplayName || noticeT("you"),
        },
        noticeT("sessionLoadFailed"),
        recovery,
      );
    }
    if (matchId && token) {
      if (storedSession && storedSession.matchId === matchId) {
        setRecoveryTabSelected(true);
        return restore(storedSession, "startup");
      }
      setEntryTab("play");
      selectStartTab("join");
      setJoinLinkInput(url.href);
      setJoinMatchId(matchId);
      setJoinToken(token);
      setDisplayName(storedDisplayName || noticeT("participantB"));
      return;
    }
    if (storedDisplayName) setDisplayName(storedDisplayName);
    if (!storedSession) {
      setRecentSession(storedRecentSession);
      return;
    }
    setRecoveryTabSelected(true);
    return restore(storedSession, "startup");
  }
  const resumeRecentSession = async () => {
    if (!recentSession) return;
    const saved = storage.readStored();
    if (!saved.ok) {
      setNotice(noticeT("sessionStorageReadFailed"));
      return;
    }
    const nextSession = saved.value;
    if (
      !nextSession ||
      nextSession.matchId !== recentSession.matchId ||
      nextSession.side !== recentSession.side
    ) {
      setEntryTab("play");
      selectStartTab("join");
      setJoinMatchId(recentSession.matchId);
      setJoinToken("");
      setNotice(noticeT("recentNeedsToken"));
      return;
    }
    setRecentSession(null);
    setNotice(noticeT("recentResuming"));
    await restore(nextSession, "recent");
  };
  const reconnectFromRecentSession = () => {
    if (!recentSession) return;
    setEntryTab("play");
    selectStartTab("join");
    setJoinMatchId(recentSession.matchId);
    setJoinToken("");
    setNotice(noticeT("joinPrepared"));
  };

  const discardRecentSession = () => {
    if (!recentSession) return;
    const discardedSession = recentSession;
    const removed = storage.removeRecent(discardedSession);
    const cleared = storage.clear(discardedSession);
    const recent = storage.readRecent();
    if (!removed.ok || !cleared.ok || !recent.ok) return;
    const nextRecentSession = recent.value;
    setRecentSession(nextRecentSession);
    if (nextRecentSession) {
      setRecoveryTabSelected(true);
      setNotice(noticeT("storedDiscardedNext"));
    } else {
      selectStartTab("host");
      setNotice(noticeT("storedDiscardedNone"));
    }
  };
  return {
    restoreOnStart,
    reconnect,
    resumeRecentSession,
    reconnectFromRecentSession,
    discardRecentSession,
  };
}

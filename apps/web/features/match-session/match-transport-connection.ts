import {
  MATCH_LEAVE_CLOSE_CODE,
  applyMatchChronicleDelta,
  applyMatchViewDeltaV1,
  type ApiLobbyPayload,
  type ApiServerMessage,
  type ApiServerWireMessage,
  type ApiSidePayload,
  type MatchActionSubmission,
} from "@netgrid/shared";
import type { SessionInfo } from "../../app/session-recovery";
import { normalizeWebSocketUrl } from "../../lib/client-api";
import type { ConnectionState } from "../app-shell/AppShell";

export type MatchTransportNoticeKey =
  | "webSocketStartFailed"
  | "reconnectCompleted"
  | "reconnectServerFailed"
  | "reconnecting"
  | "serverOffline";

export type MatchTransportConnection = {
  canRetry(): boolean;
  isJoined(): boolean;
  observeView(view: ApiLobbyPayload | ApiSidePayload): void;
  send(type: string, payload: unknown): boolean;
  submitAction(
    payload: MatchActionSubmission,
    onAccepted?: () => void,
  ): boolean;
  close(reason?: "leave"): void;
  dispose(): void;
};

type PendingAction = {
  submission: MatchActionSubmission;
  onAccepted?: () => void;
  stateVersionAfter?: number;
};

export function openMatchConnection(
  options: {
    session: SessionInfo;
    windowHoldMode?: import("@netgrid/shared").WindowHoldMode;
    reconnecting: boolean;
    isLeavingPage?(): boolean;
    onMessage(message: ApiServerMessage): void;
    setConnection(connection: ConnectionState): void;
    setActionPending(pending: boolean): void;
    notice(key: MatchTransportNoticeKey): void;
    onAttemptSettled(): void;
  },
  createSocket: (url: string) => WebSocket = (url) => new WebSocket(url),
): MatchTransportConnection | undefined {
  const { session } = options;
  const url = normalizeWebSocketUrl(session.webSocketUrl);
  if (!session.sessionToken.trim() || !url) {
    options.setConnection("offline");
    options.notice("webSocketStartFailed");
    options.onAttemptSettled();
    return undefined;
  }
  options.setConnection("connecting");
  let socket: WebSocket;
  try {
    socket = createSocket(url);
  } catch {
    options.setConnection("offline");
    options.notice("webSocketStartFailed");
    options.onAttemptSettled();
    return undefined;
  }
  let disposed = false;
  let interrupted = false;
  let replaced = false;
  let joined = false;
  let settled = false;
  let pendingAction: PendingAction | undefined;
  // A lobby snapshot advances the match version but cannot serve as a delta base.
  let latestMatchVersion: number | undefined;
  let latestState: ApiSidePayload | undefined;
  // UI or HTTP overlays may advance action eligibility, but are never a
  // baseline for transport fields that were deliberately omitted on the wire.
  let wireState: ApiSidePayload | undefined;
  let resync:
    | {
        requestedVersion: number;
        newestVersion: number;
        timer: ReturnType<typeof setTimeout>;
      }
    | undefined;
  const clearPendingAction = () => {
    if (!pendingAction) return;
    pendingAction = undefined;
    options.setActionPending(false);
  };
  const releaseAcceptedAction = () => {
    // A UI submission has a fresh idempotency key and is never rebased here.
    // applySubmittedAction checks its exact matchVersion under the match lock
    // on first acceptance and advances it. A higher accepted matchVersion is
    // therefore after the action, even when undo has lowered stateVersion again.
    if (
      pendingAction?.stateVersionAfter !== undefined &&
      latestState &&
      latestState.matchVersion >
        pendingAction.submission.clientKnownMatchVersion
    )
      clearPendingAction();
  };
  const matchesSession = (binding: { matchId?: string; side?: string }) =>
    binding.matchId === session.matchId && binding.side === session.side;
  let joinTimer: ReturnType<typeof setTimeout> | undefined;
  const settle = () => {
    if (settled) return;
    settled = true;
    clearTimeout(joinTimer);
    options.onAttemptSettled();
  };
  const fail = () => {
    joined = false;
    clearTimeout(resync?.timer);
    clearPendingAction();
    options.setConnection("offline");
    if (!settled && options.reconnecting)
      options.notice("reconnectServerFailed");
    settle();
  };
  const rejectConnection = (message: ApiServerMessage) => {
    fail();
    options.onMessage(message);
    disposed = true;
    socket.close();
  };
  const sendFullStateRequest = () =>
    socket.send(JSON.stringify({ type: "request_state_update", payload: {} }));
  const requestFullState = (matchVersion: number) => {
    options.setConnection("connecting");
    resync = {
      requestedVersion: matchVersion,
      newestVersion: matchVersion,
      timer: setTimeout(() => {
        rejectConnection({
          type: "error",
          payload: { code: "server_operation_failed" },
        });
      }, 10_000),
    };
    sendFullStateRequest();
  };
  const acceptSnapshot = (view: ApiLobbyPayload | ApiSidePayload) => {
    if (disposed || !matchesSession(view)) return false;
    if (resync && view.matchVersion < resync.newestVersion) {
      if (resync.requestedVersion < resync.newestVersion) {
        resync.requestedVersion = resync.newestVersion;
        sendFullStateRequest();
      }
      return false;
    }
    if (
      latestMatchVersion !== undefined &&
      view.matchVersion < latestMatchVersion
    )
      return false;
    latestMatchVersion = view.matchVersion;
    latestState = "playerView" in view ? view : undefined;
    if (resync) {
      clearTimeout(resync.timer);
      resync = undefined;
      if (joined) options.setConnection("online");
    }
    if (latestState) releaseAcceptedAction();
    return true;
  };
  joinTimer = setTimeout(() => {
    if (!disposed && !joined)
      rejectConnection({ type: "error", payload: { code: "not_joined" } });
  }, 10_000);
  socket.onopen = () => {
    if (disposed) return;
    socket.send(
      JSON.stringify({
        type: "join_match",
        payload: {
          matchId: session.matchId,
          side: session.side,
          sessionToken: session.sessionToken,
          stateDeltaVersion: 1,
          ...(options.windowHoldMode
            ? { windowHoldMode: options.windowHoldMode }
            : {}),
        },
      }),
    );
  };
  socket.onclose = (event) => {
    if (disposed) return;
    if (event?.code === 1001 && event.wasClean && options.isLeavingPage?.()) {
      disposed = true;
      joined = false;
      clearTimeout(resync?.timer);
      clearPendingAction();
      settle();
      return;
    }
    interrupted = !replaced && event?.code !== 4000 && event?.code !== 4001;
    if (
      event?.code === 4001 &&
      document.documentElement.dataset.netgridAccountRequired === "true"
    ) {
      disposed = true;
      window.location.replace("/");
      return;
    }
    if (interrupted && (settled || !options.reconnecting)) options.notice("serverOffline");
    fail();
    disposed = true;
  };
  socket.onerror = () => {
    if (disposed) return;
    interrupted = !replaced;
    if (interrupted && (settled || !options.reconnecting)) options.notice("serverOffline");
    fail();
    disposed = true;
    socket.close();
  };
  socket.onmessage = (event) => {
    if (disposed) return;
    let message = JSON.parse(event.data as string) as ApiServerWireMessage;
    if (
      message.type === "error" &&
      message.payload.code === "reconnected_elsewhere"
    )
      replaced = true;
    if (message.type === "match_chat") {
      if (
        joined &&
        matchesSession(message.payload) &&
        latestState?.matchChatAvailable
      )
        options.onMessage(message);
      return;
    }
    if (message.type === "card_order_update") {
      if (!matchesSession(message.payload)) return;
      const { matchVersion } = message.payload;
      if (resync) {
        resync.newestVersion = Math.max(resync.newestVersion, matchVersion);
        return;
      }
      if (
        latestMatchVersion === undefined ||
        matchVersion > latestMatchVersion
      ) {
        requestFullState(matchVersion);
        return;
      }
    }
    if (message.type === "state_update_delta" ||
        message.type === "state_update_view_delta_v1") {
      if (!matchesSession(message.payload)) return;
      if (resync) {
        resync.newestVersion = Math.max(
          resync.newestVersion,
          message.payload.matchVersion,
        );
        return;
      }
      if (
        latestMatchVersion !== undefined &&
        message.payload.matchVersion <= latestMatchVersion
      )
        return;
      const payload = message.type === "state_update_view_delta_v1"
        ? wireState && applyMatchViewDeltaV1(wireState, message)
        : latestState && applyMatchChronicleDelta(latestState, message);
      if (!payload) {
        requestFullState(message.payload.matchVersion);
        return;
      }
      message = { type: "state_update", payload };
    }
    if (message.type === "match_joined") {
      if (!message.payload || !matchesSession(message.payload)) {
        rejectConnection({ type: "error", payload: { code: "wrong_session" } });
        return;
      }
      if (!joined) {
        joined = true;
        if (!resync) options.setConnection("online");
        if (!settled && options.reconnecting)
          options.notice("reconnectCompleted");
        settle();
      }
      return;
    }
    if (message.type === "error" && !joined) {
      rejectConnection(message);
      return;
    }
    if (message.type === "state_update" || message.type === "lobby_update") {
      if (!acceptSnapshot(message.payload)) return;
      wireState = message.type === "state_update" ? message.payload : undefined;
    }
    if (
      message.type === "action_receipt" &&
      ((message.payload.side !== undefined &&
        message.payload.side !== session.side) ||
        (message.payload.matchId !== undefined &&
          message.payload.matchId !== session.matchId))
    )
      return;
    if (
      message.type === "action_receipt" &&
      pendingAction &&
      message.payload.idempotencyKey ===
        pendingAction.submission.idempotencyKey &&
      matchesSession(message.payload)
    ) {
      if (!message.payload.accepted) clearPendingAction();
      else if (pendingAction.stateVersionAfter === undefined) {
        const { onAccepted } = pendingAction;
        pendingAction.stateVersionAfter = message.payload.stateVersionAfter;
        releaseAcceptedAction();
        onAccepted?.();
      }
    }
    if (
      message.type === "error" &&
      pendingAction &&
      message.actionIdempotencyKey === pendingAction.submission.idempotencyKey
    )
      clearPendingAction();
    options.onMessage(message);
  };
  const isJoined = () =>
    !disposed && joined && !resync && socket.readyState === socket.OPEN;
  const send = (type: string, payload: unknown) => {
    if (!isJoined()) {
      options.notice("serverOffline");
      return false;
    }
    socket.send(JSON.stringify({ type, payload }));
    return true;
  };
  return {
    canRetry: () => interrupted,
    isJoined,
    observeView: acceptSnapshot,
    send,
    submitAction(submission, onAccepted) {
      if (
        pendingAction ||
        !matchesSession(submission) ||
        latestState?.matchVersion !== submission.clientKnownMatchVersion ||
        latestState.playerView.stateVersion !==
          submission.clientKnownStateVersion ||
        !send("submit_action", submission)
      )
        return false;
      pendingAction = { submission, ...(onAccepted ? { onAccepted } : {}) };
      options.setActionPending(true);
      return true;
    },
    close(reason) {
      if (disposed) return;
      disposed = true;
      joined = false;
      clearTimeout(resync?.timer);
      clearPendingAction();
      options.setConnection("offline");
      settle();
      if (reason === "leave" && latestState?.matchChatAvailable)
        socket.close(MATCH_LEAVE_CLOSE_CODE);
      else socket.close();
    },
    dispose() {
      disposed = true;
      joined = false;
      clearPendingAction();
      clearTimeout(resync?.timer);
      clearTimeout(joinTimer);
      socket.close();
    },
  };
}

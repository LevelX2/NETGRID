import { useEffect, useMemo, useRef, useState } from "react";
import { MatchChatClient } from "./match-chat-client";

import {
  PLAYER_CLOCK_VISIBILITY_RENEW_MS,
  type ApiServerMessage,
  type BoardCardOrderSubmission,
  type MatchActionSubmission,
} from "@netgrid/shared";

import type { SessionInfo } from "../../app/session-recovery";
import {
  openMatchConnection,
  type MatchTransportConnection,
  type MatchTransportNoticeKey,
} from "./match-transport-connection";
export type { MatchTransportNoticeKey } from "./match-transport-connection";
import type { ConnectionState } from "../app-shell/AppShell";
import { createPlayerClockUpdates } from "./player-clock-updates";
import type {
  MatchSessionBinding,
  MatchSessionState,
} from "./match-session-state";

type MatchTransportOptions = {
  windowHoldMode: import("@netgrid/shared").WindowHoldMode;
  gameplaySettingsInitialized: boolean;
  gameplaySettingsLoaded: boolean;
  session: SessionInfo | null;
  sessionState: MatchSessionState;
  connectionState: ConnectionState;
  playerClockPresenceEnabled: boolean;
  chatAvailable: boolean;
  onMessage(message: ApiServerMessage, source: MatchSessionBinding): void;
  setConnection(connection: ConnectionState): void;
  setNotice(key: MatchTransportNoticeKey, notice: string): void;
  translateNotice(key: MatchTransportNoticeKey): string;
};

export function useMatchTransport({
  windowHoldMode,
  gameplaySettingsInitialized,
  gameplaySettingsLoaded,
  session,
  sessionState,
  connectionState,
  playerClockPresenceEnabled,
  chatAvailable,
  onMessage,
  setConnection,
  setNotice,
  translateNotice,
}: MatchTransportOptions) {
  const socketRef = useRef<MatchTransportConnection | null>(null);
  const desiredHold = useRef(windowHoldMode);
  desiredHold.current = windowHoldMode;
  const [confirmedHold, setConfirmedHold] = useState<
    typeof windowHoldMode | null
  >(null);
  const socketSessionRef = useRef<MatchSessionBinding | null>(null);
  const onMessageRef = useRef(onMessage);
  const translateNoticeRef = useRef(translateNotice);
  const manualReconnectRef = useRef(false);
  const [reconnectGeneration, setReconnectGeneration] = useState(0);
  const [actionPending, setActionPending] = useState(false);
  const [pendingOrder, setPendingOrder] =
    useState<BoardCardOrderSubmission | null>(null);
  const [playerClockUpdates] = useState(createPlayerClockUpdates);
  const matchId = session?.matchId;
  const side = session?.side;
  const chat = useMemo(
    () => (matchId && side ? new MatchChatClient(matchId, side) : null),
    [matchId, side],
  );

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    translateNoticeRef.current = translateNotice;
  }, [translateNotice]);

  useEffect(() => {
    playerClockUpdates.publish(null);
    setActionPending(false);
    setPendingOrder(null);
    setConfirmedHold(null);
    if (!session || !gameplaySettingsInitialized) return;
    const source = sessionState.captureSession();
    if (source.session !== session) return;
    // Firefox closes the socket before pagehide. A cancelled navigation must
    // still allow a later server-initiated Going Away to be reported.
    let navigation: BeforeUnloadEvent | undefined;
    const leaving = (event: BeforeUnloadEvent) => { navigation = event; };
    const restored = () => { navigation = undefined; };
    window.addEventListener("beforeunload", leaving);
    window.addEventListener("pageshow", restored);
    const connection = openMatchConnection({
      isLeavingPage: () => navigation !== undefined && !navigation.defaultPrevented && !navigation.returnValue,
      session,
      windowHoldMode: desiredHold.current,
      reconnecting: manualReconnectRef.current,
      onMessage: (message) => {
        if (!sessionState.isCurrent(source)) return;
        if (message.type === "window_hold_updated") {
          if (
            message.payload.matchId === session.matchId &&
            message.payload.side === session.side
          )
            setConfirmedHold(message.payload.mode);
          return;
        }
        if (message.type === "window_hold_rejected") {
          setConfirmedHold(null);
          onMessageRef.current(
            { type: "error", payload: message.payload },
            source,
          );
          return;
        }
        if (message.type === "match_chat") {
          chat?.receive(message.payload);
          return;
        }
        if (
          message.type === "card_order_update" &&
          message.payload.matchId === session.matchId &&
          message.payload.side === session.side
        ) {
          const { zone } = message.payload;
          setPendingOrder((pending) =>
            pending?.zone === zone ? null : pending,
          );
        }
        if (message.type === "card_order_rejected") setPendingOrder(null);
        if (message.type === "player_clock_update") {
          playerClockUpdates.publish(message.payload);
          return;
        }
        if (
          message.type === "state_update" &&
          message.payload.playerClock?.pausesWhenHidden
        ) {
          const { matchId, matchVersion, side, playerClock } = message.payload;
          playerClockUpdates.publish({
            matchId,
            matchVersion,
            side,
            clock: playerClock,
          });
        }
        onMessageRef.current(message, source);
      },
      setConnection: (value) => {
        if (!sessionState.isCurrent(source)) return;
        if (value !== "online") setPendingOrder(null);
        setConnection(value);
      },
      setActionPending: (value) => {
        if (sessionState.isCurrent(source)) setActionPending(value);
      },
      notice: (key) => {
        if (sessionState.isCurrent(source))
          setNotice(key, translateNoticeRef.current(key));
      },
      onAttemptSettled: () => {
        if (sessionState.isCurrent(source)) manualReconnectRef.current = false;
      },
    });
    socketRef.current = connection ?? null;
    socketSessionRef.current = source;
    // Accepted HTTP views are also valid full delta/action bases for this socket.
    const observeView = () => {
      if (!sessionState.isCurrent(source)) return;
      const view = sessionState.getSnapshot().view;
      if (view) connection?.observeView(view);
    };
    observeView();
    const unsubscribe = sessionState.subscribe(observeView);
    return () => {
      window.removeEventListener("beforeunload", leaving);
      window.removeEventListener("pageshow", restored);
      unsubscribe();
      if (socketRef.current === connection) {
        socketRef.current = null;
        socketSessionRef.current = null;
      }
      connection?.dispose();
    };
  }, [
    session,
    sessionState,
    reconnectGeneration,
    setConnection,
    setNotice,
    playerClockUpdates,
    chat,
    gameplaySettingsInitialized,
  ]);

  useEffect(() => {
    if (
      connectionState !== "online" ||
      !gameplaySettingsLoaded ||
      confirmedHold === windowHoldMode
    )
      return;
    const source = socketSessionRef.current;
    if (source && sessionState.isCurrent(source))
      socketRef.current?.send("set_window_hold", { mode: windowHoldMode });
  }, [
    windowHoldMode,
    confirmedHold,
    connectionState,
    gameplaySettingsLoaded,
    sessionState,
  ]);

  useEffect(() => {
    const transport = socketRef.current;
    const binding = socketSessionRef.current;
    if (
      !chatAvailable ||
      !chat ||
      !binding ||
      connectionState !== "online" ||
      !transport?.isJoined()
    )
      return;
    return chat.connect(
      ({ type, payload }) =>
        sessionState.isCurrent(binding) &&
        socketRef.current === transport &&
        transport.isJoined() &&
        transport.send(type, payload),
    );
  }, [
    chat,
    chatAvailable,
    sessionState,
    session,
    connectionState,
    reconnectGeneration,
  ]);

  useEffect(() => {
    if (!session || connectionState !== "offline") return;
    const binding = socketSessionRef.current;
    const transport = socketRef.current;
    if (!binding || !transport?.canRetry()) return;
    const retry = (event: Event) => {
      if (
        document.visibilityState !== "visible" ||
        !sessionState.isCurrent(binding) ||
        socketRef.current !== transport ||
        manualReconnectRef.current
      )
        return;
      const view = sessionState.getSnapshot().view;
      if (
        !view ||
        ![
          "pending",
          "ready_check",
          "countdown",
          "active",
          "waiting_for_joiner_decks",
          "waiting_for_runner",
          "waiting_for_corp",
        ].includes(view.matchStatus)
      )
        return;
      if (event.type === "click") {
        if (
          event.target instanceof Element &&
          event.target.closest("[data-manual-reconnect], .informationAccess, .informationDialogOverlay, .informationNoticeSurface, .informationCompactSlot")
        )
          return;
        if (
          !(
            event.target instanceof Element &&
            event.target.closest("a, input, textarea, select, nav")
          )
        ) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }
      manualReconnectRef.current = true;
      setNotice("reconnecting", translateNoticeRef.current("reconnecting"));
      setReconnectGeneration((generation) => generation + 1);
    };
    window.addEventListener("click", retry, true);
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener("click", retry, true);
      window.removeEventListener("online", retry);
    };
  }, [session, sessionState, connectionState, reconnectGeneration, setNotice]);

  useEffect(() => {
    if (!session || !playerClockPresenceEnabled) return;
    let renewal: number | undefined;
    let lastVisible: boolean | undefined;
    const isVisible = () => document.visibilityState === "visible";
    const report = (visible: boolean, returning = false) => {
      if (!returning && visible === lastVisible) return;
      lastVisible = visible;
      window.clearInterval(renewal);
      renewal = undefined;
      const transport =
        socketSessionRef.current &&
        sessionState.isCurrent(socketSessionRef.current)
          ? socketRef.current
          : null;
      if (!transport?.isJoined()) {
        if (
          returning &&
          visible &&
          connectionState === "offline" &&
          transport?.canRetry() &&
          !manualReconnectRef.current
        )
          setReconnectGeneration((generation) => generation + 1);
        return;
      }
      transport.send("player_clock_presence", { visible });
      if (visible) {
        renewal = window.setInterval(() => {
          if (
            isVisible() &&
            socketRef.current === transport &&
            socketSessionRef.current &&
            sessionState.isCurrent(socketSessionRef.current) &&
            transport.isJoined()
          )
            transport.send("player_clock_presence", { visible: true });
        }, PLAYER_CLOCK_VISIBILITY_RENEW_MS);
      }
    };
    const onVisibilityChange = () => report(isVisible(), isVisible());
    const onPageShow = () => report(isVisible(), true);
    const onPageHide = () => report(false);
    report(isVisible());
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("online", onPageShow);
    return () => {
      window.clearInterval(renewal);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("online", onPageShow);
    };
  }, [
    session?.matchId,
    session?.side,
    session?.sessionToken,
    playerClockPresenceEnabled,
    connectionState,
    sessionState,
  ]);

  const reconnectSocket = () => {
    manualReconnectRef.current = true;
    setNotice("reconnecting", translateNoticeRef.current("reconnecting"));
    setReconnectGeneration((generation) => generation + 1);
  };

  const ensureSocketConnected = () => {
    if (
      socketSessionRef.current &&
      sessionState.isCurrent(socketSessionRef.current) &&
      socketRef.current?.isJoined()
    )
      return true;
    setNotice("serverOffline", translateNoticeRef.current("serverOffline"));
    return false;
  };

  const sendSocketMessage = (type: string, payload: unknown): boolean => {
    if (!ensureSocketConnected()) return false;
    return socketRef.current?.send(type, payload) ?? false;
  };

  const submitMatchAction = (
    payload: MatchActionSubmission,
    onAccepted?: () => void,
  ): boolean => {
    if (!ensureSocketConnected()) return false;
    const connection = socketRef.current;
    const source = socketSessionRef.current;
    if (!connection || !source) return false;
    return connection.submitAction(
      payload,
      onAccepted
        ? () => {
            if (
              socketRef.current === connection &&
              sessionState.isCurrent(source)
            )
              onAccepted();
          }
        : undefined,
    );
  };

  const closeSocket = (reason?: "leave") => {
    socketRef.current?.close(reason);
  };

  return {
    windowHoldReady: gameplaySettingsLoaded && confirmedHold === windowHoldMode,
    closeSocket,
    ensureSocketConnected,
    reconnectSocket,
    sendSocketMessage,
    pendingOrder,
    submitCardOrder(order: BoardCardOrderSubmission) {
      if (sendSocketMessage("set_card_order", order)) setPendingOrder(order);
    },
    submitMatchAction,
    actionPending,
    playerClockUpdates,
    chat: chatAvailable ? chat : null,
  };
}

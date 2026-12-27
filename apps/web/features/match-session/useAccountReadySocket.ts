"use client";

import { useEffect, useRef } from "react";
import type { ApiJoinMatchResponse, Side } from "@netgrid/shared";
import { configuredServerHttp } from "../../lib/server-endpoint";

type ResumePayload = ApiJoinMatchResponse & {
  resumedBy: Side;
  resumedFromMatchId?: string;
};
type Readiness = {
  accountId: string;
  sessionId: string;
  waitingMatchId?: string;
  requestedMatchId?: string;
  /** Local prep scope rotates the lease when leaving/changing the agreed encounter. */
  preparationScope?: string;
  /** Keep preparation presence during editing, but never acknowledge a live start while dirty. */
  preparationBusy?: boolean;
};

function editableFocus() {
  const focused = document.activeElement;
  return Boolean(
    focused instanceof HTMLElement &&
    focused.closest("input,textarea,select,[contenteditable=true]"),
  );
}

/** Only an eligible, visible app tab can acknowledge the server's live resume probe. */
export function canAcknowledgeResume(
  readiness: Readiness | null,
  matchId: string,
  visible: boolean,
  editing: boolean,
) {
  return (
    !!readiness &&
    visible &&
    !editing &&
    !readiness.preparationBusy &&
    (!readiness.waitingMatchId || readiness.waitingMatchId === matchId) &&
    (!readiness.requestedMatchId || readiness.requestedMatchId === matchId)
  );
}

export function useAccountReadySocket(
  readiness: Readiness | null,
  onResume: (payload: ResumePayload) => void,
) {
  const current = useRef({ readiness, onResume });
  const readyLease = useRef<{
    socket: WebSocket;
    readyId: string;
    accountId: string;
    sessionId: string;
    waitingMatchId: string | undefined;
    preparationScope: string | undefined;
  } | null>(null);
  current.current = { readiness, onResume };
  const accountId = readiness?.accountId;
  const sessionId = readiness?.sessionId;
  const waitingMatchId = readiness?.waitingMatchId;
  const preparationScope = readiness?.preparationScope;
  useEffect(() => {
    if (!accountId || !sessionId) return;
    let socket: WebSocket | undefined;
    let retry: number | undefined;
    let disposed = false;
    let delivered = false;
    let acknowledged: { nonce: string; matchId: string } | undefined;
    const eligible = () => {
      const value = current.current.readiness;
      return (
        !disposed &&
        !delivered &&
        value?.accountId === accountId &&
        value.sessionId === sessionId &&
        value.waitingMatchId === waitingMatchId &&
        value.preparationScope === preparationScope &&
        document.visibilityState === "visible" &&
        (Boolean(preparationScope) || !editableFocus())
      );
    };
    const close = () => {
      acknowledged = undefined;
      const previous = socket;
      if (readyLease.current?.socket === previous) readyLease.current = null;
      socket = undefined;
      if (previous && previous.readyState < WebSocket.CLOSING) previous.close();
      if (retry !== undefined) window.clearTimeout(retry);
      retry = undefined;
    };
    const connect = () => {
      if (!eligible()) {
        close();
        return;
      }
      if (socket) return;
      const url = new URL("/ws", configuredServerHttp());
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const opened = new WebSocket(url.toString());
      socket = opened;
      opened.onopen = () => {
        if (socket !== opened || !eligible()) {
          opened.close();
          return;
        }
        opened.send(
          JSON.stringify({
            type: "account_ready",
            payload: waitingMatchId ? { waitingMatchId } : {},
          }),
        );
      };
      opened.onmessage = (event) => {
        if (socket !== opened) return;
        let message: { type: string; payload?: unknown };
        try {
          message = JSON.parse(String(event.data));
        } catch {
          return;
        }
        if (message.type === "account_ready") {
          const ready = message.payload as { readyId?: string } | undefined;
          if (
            !eligible() ||
            typeof ready?.readyId !== "string" ||
            !ready.readyId
          ) {
            close();
            return;
          }
          readyLease.current = {
            socket: opened,
            readyId: ready.readyId,
            accountId,
            sessionId,
            waitingMatchId,
            preparationScope,
          };
        } else if (message.type === "account_resume_probe") {
          const probe = message.payload as
            | { nonce?: string; matchId?: string }
            | undefined;
          if (
            !eligible() ||
            typeof probe?.nonce !== "string" ||
            typeof probe.matchId !== "string" ||
            !canAcknowledgeResume(
              current.current.readiness,
              probe.matchId,
              true,
              editableFocus(),
            )
          ) {
            if (!preparationScope) close();
            return;
          }
          acknowledged = { nonce: probe.nonce, matchId: probe.matchId };
          opened.send(
            JSON.stringify({
              type: "account_resume_probe_ack",
              payload: acknowledged,
            }),
          );
        } else if (message.type === "account_match_resumed") {
          const payload = message.payload as ResumePayload | undefined;
          if (
            !eligible() ||
            !payload ||
            (payload.resumedFromMatchId ?? payload.matchId) !==
              acknowledged?.matchId ||
            (payload.resumedFromMatchId !== undefined &&
              (!preparationScope ||
                payload.resumedFromMatchId !== waitingMatchId)) ||
            !canAcknowledgeResume(
              current.current.readiness,
              payload.resumedFromMatchId ?? payload.matchId,
              true,
              editableFocus(),
            ) ||
            payload.matchStatus !== "active" ||
            !payload.playerView ||
            payload.matchInterruption ||
            (payload.side !== "corp" && payload.side !== "runner") ||
            typeof payload.sessionToken !== "string" ||
            !Number.isSafeInteger(payload.matchVersion)
          ) {
            close();
            return;
          }
          delivered = true;
          close();
          current.current.onResume(payload);
        }
      };
      opened.onclose = (event) => {
        if (socket !== opened) return;
        close();
        if (eligible() && event.code !== 4000 && event.code !== 1008)
          retry = window.setTimeout(connect, 2000);
      };
    };
    const onFocusChange = () => queueMicrotask(connect);
    document.addEventListener("visibilitychange", connect);
    document.addEventListener("focusin", onFocusChange);
    document.addEventListener("focusout", onFocusChange);
    window.addEventListener("online", connect);
    window.addEventListener("offline", close);
    connect();
    return () => {
      disposed = true;
      close();
      document.removeEventListener("visibilitychange", connect);
      document.removeEventListener("focusin", onFocusChange);
      document.removeEventListener("focusout", onFocusChange);
      window.removeEventListener("online", connect);
      window.removeEventListener("offline", close);
    };
  }, [accountId, sessionId, waitingMatchId, preparationScope]);
  return (matchId: string): string | undefined => {
    const lease = readyLease.current;
    const value = current.current.readiness;
    if (
      !lease ||
      lease.socket.readyState !== WebSocket.OPEN ||
      lease.accountId !== value?.accountId ||
      lease.sessionId !== value.sessionId ||
      lease.waitingMatchId !== value.waitingMatchId ||
      lease.preparationScope !== value.preparationScope ||
      !canAcknowledgeResume(
        value,
        matchId,
        document.visibilityState === "visible",
        editableFocus(),
      )
    )
      return undefined;
    return lease.readyId;
  };
}

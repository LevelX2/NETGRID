"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  subscribeToRecoverableSessionChanges,
  shouldRefreshPlayerSession,
} from "../../app/session-recovery";
import { createMatchSessionState } from "./match-session-state";

export function usePlayerSession() {
  const [sessionState] = useState(createMatchSessionState);
  const { sessionRef, setSession } = sessionState;
  const { session, view } = useSyncExternalStore(
    sessionState.subscribe,
    sessionState.getSnapshot,
    sessionState.getSnapshot,
  );
  useEffect(
    () =>
      subscribeToRecoverableSessionChanges((storedSession) => {
        if (!shouldRefreshPlayerSession(sessionRef.current, storedSession))
          return;
        setSession(storedSession);
      }),
    [sessionRef, setSession],
  );
  return {
    session,
    setSession,
    sessionRef,
    sessionState,
    payload: view && "playerView" in view ? view : null,
    lobby: view && !("playerView" in view) ? view : null,
  };
}

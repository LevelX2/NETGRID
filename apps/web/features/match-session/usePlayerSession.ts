"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  subscribeToRecoverableSessionChanges,
  shouldRefreshPlayerSession,
} from "../../app/session-recovery";
import { createMatchSessionState } from "./match-session-state";
import { createMatchSessionStorage } from "./match-session-storage";

export function usePlayerSession() {
  const [sessionState] = useState(createMatchSessionState);
  const [sessionStorage] = useState(() =>
    createMatchSessionStorage(sessionState),
  );
  const storageSnapshot = useSyncExternalStore(
    sessionStorage.subscribe,
    sessionStorage.getSnapshot,
    sessionStorage.getSnapshot,
  );
  const { sessionRef, setSession } = sessionState;
  const { session, view } = useSyncExternalStore(
    sessionState.subscribe,
    sessionState.getSnapshot,
    sessionState.getSnapshot,
  );
  useEffect(
    () =>
      subscribeToRecoverableSessionChanges((storedSession) => {
        sessionStorage.readStored();
        if (!shouldRefreshPlayerSession(sessionRef.current, storedSession))
          return;
        setSession(storedSession);
      }, sessionStorage.reportReadFailure),
    [sessionRef, setSession, sessionStorage],
  );
  useEffect(() => {
    sessionStorage.readStored();
  }, [sessionStorage]);
  return {
    session,
    setSession,
    sessionRef,
    sessionState,
    sessionStorage,
    storageSnapshot,
    payload: view && "playerView" in view ? view : null,
    lobby: view && !("playerView" in view) ? view : null,
  };
}

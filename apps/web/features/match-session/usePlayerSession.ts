"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  subscribeToRecoverableSessionChanges,
  shouldRefreshPlayerSession,
  type SessionInfo,
} from "../../app/session-recovery";

export function usePlayerSession() {
  const [session, setCurrent] = useState<SessionInfo | null>(null);
  const sessionRef = useRef<SessionInfo | null>(null);
  const setSession = useCallback((next: SessionInfo | null) => {
    sessionRef.current = next;
    setCurrent(next);
  }, []);
  useEffect(
    () =>
      subscribeToRecoverableSessionChanges((storedSession) => {
        if (!shouldRefreshPlayerSession(sessionRef.current, storedSession))
          return;
        setSession(storedSession);
      }),
    [setSession],
  );
  return { session, setSession, sessionRef };
}

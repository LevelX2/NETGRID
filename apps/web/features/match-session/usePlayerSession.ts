"use client";
import { useEffect, useRef, useState } from "react";
import {
  subscribeToRecoverableSessionChanges,
  shouldRefreshPlayerSession,
  type SessionInfo,
} from "../../app/session-recovery";

export function usePlayerSession() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const sessionRef = useRef<SessionInfo | null>(null);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  useEffect(
    () =>
      subscribeToRecoverableSessionChanges((storedSession) => {
        if (!shouldRefreshPlayerSession(sessionRef.current, storedSession))
          return;
        sessionRef.current = storedSession;
        setSession(storedSession);
      }),
    [],
  );
  return { session, setSession, sessionRef };
}

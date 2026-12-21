"use client";

import { useEffect, useRef, useState } from "react";
import {
  createMatchEntryRequests,
  type MatchEntryAccountBinding,
  type MatchEntryOperation,
} from "./match-entry-request";
import type { MatchSessionState } from "./match-session-state";

export function useMatchEntryRequests({
  sessionState,
  accountId,
  csrfToken,
}: {
  sessionState: MatchSessionState;
  accountId: string | null;
  csrfToken: string;
}) {
  const accountRef = useRef<MatchEntryAccountBinding>({ accountId, csrfToken });
  if (
    accountRef.current.accountId !== accountId ||
    accountRef.current.csrfToken !== csrfToken
  ) {
    accountRef.current = { accountId, csrfToken };
  }
  const [pending, setPending] = useState<MatchEntryOperation | null>(null);
  const [requests] = useState(() =>
    createMatchEntryRequests({
      sessionState,
      account: () => accountRef.current,
      setPending,
    }),
  );
  const sessionRevision = sessionState.getSnapshot().revision;
  useEffect(() => {
    requests.discardStale();
  }, [requests, sessionRevision, accountId, csrfToken]);
  useEffect(() => () => requests.invalidate(), [requests]);
  return { requests, pending };
}

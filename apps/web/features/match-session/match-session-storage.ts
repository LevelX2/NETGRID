import {
  clearStoredSession,
  loadRecentSession,
  loadStoredSession,
  persistSession,
  removeRecentSession,
  retrySessionStorageIssue,
  SessionStorageError,
  shouldForgetSession,
  updateSessionRecovery,
  type RecentSessionInfo,
  type SessionInfo,
  type SessionStorageIssue,
  type SessionStorageResult,
} from "../../app/session-recovery";
import type { MatchSessionState } from "./match-session-state";

type Identity = Pick<SessionInfo, "matchId" | "side">;
type Summary = Parameters<typeof persistSession>[1];
type ReadResult<T> =
  | { ok: true; value: T }
  | { ok: false; issue: SessionStorageIssue };
type ReadState<T> =
  | { status: "unread" | "error" }
  | { status: "ready"; value: T };
type Request =
  | { kind: "persist"; session: SessionInfo; summary: Summary }
  | { kind: "update"; session: SessionInfo; summary: Summary }
  | {
      kind: "clear";
      expected?: SessionInfo;
      session: Identity | undefined;
      revision: number;
    }
  | {
      kind: "remove";
      expected?: SessionInfo;
      session: Identity;
      revision: number;
    }
  | { kind: "read-stored" }
  | { kind: "read-recent" };
type Pending = { request: Request; issues: readonly SessionStorageIssue[] };
type Snapshot = {
  issues: readonly SessionStorageIssue[];
  storedSession: ReadState<Identity | null>;
};
const sameSession = (left: Identity, right: Identity) =>
  left.matchId === right.matchId && left.side === right.side;
const requestKey = (request: Request): string =>
  "session" in request && request.session
    ? `${request.kind}:${request.session.matchId}:${request.session.side}`
    : request.kind;

/** Local recovery persistence has its own outcome; it never owns the live view. */
export function createMatchSessionStorage(sessionState: MatchSessionState) {
  const pending = new Map<string, Pending>();
  const listeners = new Set<() => void>();
  let storedSession: Snapshot["storedSession"] = { status: "unread" };
  let snapshot: Snapshot = { issues: [], storedSession };
  function publish() {
    const issues = new Map<string, SessionStorageIssue>();
    for (const entry of pending.values())
      for (const issue of entry.issues)
        issues.set(`${issue.target}:${issue.operation}:${issue.name}`, issue);
    snapshot = { issues: [...issues.values()], storedSession };
    for (const listener of listeners) listener();
  }
  function record(request: Request, result: SessionStorageResult) {
    const key = requestKey(request);
    if (
      (request.kind === "persist" || request.kind === "update") &&
      shouldForgetSession(request.summary)
    ) {
      pending.delete(key);
      const session = {
        matchId: request.session.matchId,
        side: request.session.side,
      };
      const revision = sessionState.getSnapshot().revision;
      const issues = result.ok ? [] : result.issues;
      const credentialIssues = issues.filter(
        (issue) => issue.target !== "recent-sessions",
      );
      const recentIssues = issues.filter(
        (issue) => issue.target === "recent-sessions",
      );
      record(
        { kind: "clear", session, revision },
        credentialIssues.length
          ? { ok: false, issues: credentialIssues }
          : { ok: true },
      );
      record(
        { kind: "remove", session, revision },
        recentIssues.length
          ? { ok: false, issues: recentIssues }
          : { ok: true },
      );
      return;
    }
    if (result.ok) pending.delete(key);
    else pending.set(key, { request, issues: result.issues });
  }
  function read<T>(
    kind: "read-stored" | "read-recent",
    load: () => T,
  ): ReadResult<T> {
    try {
      const value = load();
      pending.delete(kind);
      return { ok: true, value };
    } catch (error) {
      const issue: SessionStorageIssue =
        error instanceof SessionStorageError
          ? error.issue
          : {
              owner: "match-session-storage",
              target:
                kind === "read-stored" ? "recovery-session" : "recent-sessions",
              operation: "read",
              name: error instanceof Error ? error.name : "StorageError",
            };
      pending.set(kind, { request: { kind }, issues: [issue] });
      return { ok: false, issue };
    }
  }
  function readStored(): ReadResult<SessionInfo | null> {
    const result = read("read-stored", loadStoredSession);
    storedSession = result.ok
      ? {
          status: "ready",
          value: result.value
            ? { matchId: result.value.matchId, side: result.value.side }
            : null,
        }
      : { status: "error" };
    publish();
    return result;
  }
  function readRecent(): ReadResult<RecentSessionInfo | null> {
    const result = read("read-recent", loadRecentSession);
    publish();
    return result;
  }
  function run(
    request: Exclude<Request, { kind: "read-stored" | "read-recent" }>,
  ) {
    let result: SessionStorageResult;
    switch (request.kind) {
      case "persist":
        result = persistSession(request.session, request.summary);
        break;
      case "update":
        result = updateSessionRecovery(request.session, request.summary);
        break;
      case "clear":
        result = request.expected
          ? clearStoredSession(request.session, request.expected)
          : clearStoredSession(request.session);
        break;
      case "remove":
        result = request.expected
          ? removeRecentSession(request.session, request.expected)
          : removeRecentSession(request.session);
        break;
    }
    record(request, result);
    readStored();
    return result;
  }
  function supersede(predicate: (request: Request) => boolean) {
    for (const [key, entry] of pending)
      if (predicate(entry.request)) pending.delete(key);
  }
  function persist(session: SessionInfo, summary?: Summary) {
    // A newly accepted session replaces old save intentions, including old tokens.
    supersede(
      (request) =>
        request.kind === "persist" ||
        request.kind === "update" ||
        ((request.kind === "clear" || request.kind === "remove") &&
          (!request.session || sameSession(request.session, session))),
    );
    return run({ kind: "persist", session, summary });
  }
  function update(session: SessionInfo, summary: Summary) {
    const unsaved = [...pending.values()].some(
      ({ request }) =>
        request.kind === "persist" && sameSession(request.session, session),
    );
    const pendingCleanup = [...pending.values()].some(
      ({ request }) =>
        (request.kind === "clear" || request.kind === "remove") &&
        request.session &&
        sameSession(request.session, session),
    );
    // Retry an incomplete save with the current authoritative outcome. A terminal
    // outcome therefore replaces saving credentials with their removal.
    if (unsaved || (pendingCleanup && !shouldForgetSession(summary)))
      return persist(session, summary);
    supersede((request) => request.kind === "update");
    return run({ kind: "update", session, summary });
  }
  function clear(session?: Identity, expected?: SessionInfo) {
    supersede(
      (request) =>
        (request.kind === "persist" || request.kind === "update") &&
        (!session || sameSession(request.session, session)),
    );
    return run({
      kind: "clear",
      ...(expected ? { expected } : {}),
      session,
      revision: sessionState.getSnapshot().revision,
    });
  }
  function removeRecent(session: Identity, expected?: SessionInfo) {
    supersede(
      (request) =>
        (request.kind === "persist" || request.kind === "update") &&
        sameSession(request.session, session),
    );
    return run({
      kind: "remove",
      ...(expected ? { expected } : {}),
      session,
      revision: sessionState.getSnapshot().revision,
    });
  }
  function retry() {
    for (const [key, entry] of [...pending]) {
      if (pending.get(key) !== entry) continue;
      let request = entry.request;
      if (request.kind === "read-stored") {
        readStored();
        continue;
      }
      if (request.kind === "read-recent") {
        readRecent();
        continue;
      }
      const current = sessionState.getSnapshot();
      if (request.kind === "persist" || request.kind === "update") {
        if (current.session) {
          if (!sameSession(request.session, current.session)) {
            pending.delete(key);
            continue;
          }
          request = {
            ...request,
            session: current.session,
            summary: current.view ?? request.summary,
          };
        }
      } else if (
        current.session &&
        current.revision !== request.revision &&
        (!request.session || sameSession(request.session, current.session))
      ) {
        // A later opening of this match supersedes a previous deletion request.
        pending.delete(key);
        continue;
      }
      if (request.kind === "clear" || request.kind === "remove") {
        // Each failed target retains the stored record actually observed before
        // deletion, which can differ from live credentials after a partial save.
        const issues: SessionStorageIssue[] = [];
        for (const issue of entry.issues) {
          const result = retrySessionStorageIssue(issue);
          if (!result.ok) issues.push(...result.issues);
        }
        record(request, issues.length ? { ok: false, issues } : { ok: true });
        readStored();
      } else {
        run(request);
      }
    }
    readStored();
  }
  return {
    persist,
    update,
    clear,
    removeRecent,
    readStored,
    readRecent,
    retry,
    reportReadFailure(issue: SessionStorageIssue) {
      const kind =
        issue.target === "recent-sessions" ? "read-recent" : "read-stored";
      pending.set(kind, { request: { kind }, issues: [issue] });
      if (kind === "read-stored") storedSession = { status: "error" };
      publish();
    },
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type MatchSessionStorage = ReturnType<typeof createMatchSessionStorage>;

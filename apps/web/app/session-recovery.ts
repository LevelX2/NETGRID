import { currentPracticeLobby } from "../features/match-start/practice-context";
import type {
  ApiMatchMode,
  ApiSeriesResultSummary,
  Side,
} from "@netgrid/shared";

import { isInvalidatingTerminalStatus } from "../features/match-start/lobby-format";

export type MatchStatus =
  | "pending"
  | "waiting_for_runner"
  | "waiting_for_corp"
  | "waiting_for_joiner_decks"
  | "ready_check"
  | "countdown"
  | "active"
  | "finished"
  | "cancelled"
  | "abandoned"
  | "forfeited";

export type SessionInfo = {
  matchId: string;
  side: Side;
  sessionToken: string;
  reconnectToken: string;
  webSocketUrl: string;
  joinUrl?: string;
  displayName: string;
  mode?: ApiMatchMode;
  pendingDeckHandshake?: boolean;
};

export type RecentSessionInfo = {
  matchId: string;
  side: Side;
  displayName: string;
  opponentDisplayName?: string;
  matchStatus?: MatchStatus;
  savedAt: string;
};

export type RemoteSessionSummary = {
  opponentStatus?: {
    displayName?: string;
  };
  matchStatus?: MatchStatus;
  resultSummary?: {
    series?: Pick<ApiSeriesResultSummary, "nextAvailable">;
  };
};

type RecoverableSessionRecord = {
  v: 1;
  m: string;
  s: Side;
  a: string;
  r: string;
  w: string;
  d: string;
  o?: ApiMatchMode;
  p?: boolean;
};

export const SESSION_STORAGE_KEY = "netgrid-mvp-0-3-session";
export const RECENT_SESSIONS_KEY = "netgrid.recentSessions";
const RECOVERY_STORAGE_KEY = "netgrid.recovery.v1";

export type SessionStorageIssue = {
  owner: "match-session-storage";
  target: "tab-session" | "recovery-session" | "recent-sessions";
  operation: "read" | "write" | "remove" | "parse";
  name: string;
};

export type SessionStorageResult =
  | { ok: true }
  | { ok: false; issues: SessionStorageIssue[] };

type StorageTarget = SessionStorageIssue["target"];
type SessionIdentity = Pick<SessionInfo, "matchId" | "side">;
type StorageObservation = { raw: string | null };
type StorageRetry = () => SessionStorageResult;

// Credentials stay private and are bound to the browser in which they were
// actually observed. A live session may already have newer, unsaved tokens.
const observedStorage = new WeakMap<
  Window,
  Map<StorageTarget, StorageObservation>
>();
const storageRetries = new WeakMap<
  SessionStorageIssue,
  { scope: Window | undefined; retry: StorageRetry }
>();

export function retrySessionStorageIssue(
  issue: SessionStorageIssue,
): SessionStorageResult {
  const pending = storageRetries.get(issue);
  if (!pending || pending.scope !== storageScope())
    return { ok: false, issues: [issue] };
  return pending.retry();
}

/** Read failures carry only their storage boundary, never stored credentials. */
export class SessionStorageError extends Error {
  constructor(readonly issue: SessionStorageIssue) {
    super(`session_storage_${issue.operation}_failed`);
    this.name = "SessionStorageError";
  }
}

export function persistSession(
  session: SessionInfo,
  remotePayload?: RemoteSessionSummary,
): SessionStorageResult {
  if (shouldForgetSession(remotePayload))
    return updateSessionRecovery(session, remotePayload);
  return combineStorageResults([
    writeStorage("tab-session", SESSION_STORAGE_KEY, () =>
      JSON.stringify(session),
    ),
    writeStorage("recovery-session", RECOVERY_STORAGE_KEY, () =>
      serializeRecoverableSessionForStorage(session),
    ),
    rememberRecentSession(session, remotePayload),
  ]);
}

export function updateSessionRecovery(
  session: SessionInfo,
  remotePayload?: RemoteSessionSummary,
): SessionStorageResult {
  if (shouldForgetSession(remotePayload)) {
    return combineStorageResults([
      clearStoredSession(session),
      removeRecentSession(session),
    ]);
  }
  return rememberRecentSession(session, remotePayload);
}

export function shouldForgetSession(
  remotePayload?: RemoteSessionSummary,
): boolean {
  const status = remotePayload?.matchStatus;
  if (!status) return false;
  return (
    isInvalidatingTerminalStatus(status) ||
    ((status === "finished" || status === "forfeited") &&
      !remotePayload?.resultSummary?.series?.nextAvailable)
  );
}

export function clearStoredSession(
  session?: Pick<SessionInfo, "matchId" | "side">,
  expectedCredentials?: Pick<SessionInfo, "sessionToken" | "reconnectToken">,
): SessionStorageResult {
  return combineStorageResults([
    clearMatchingStoredSession(
      "tab-session",
      SESSION_STORAGE_KEY,
      (raw) => parseStoredValue("tab-session", () => decodeTabSession(raw)),
      session,
      expectedCredentials,
    ),
    clearMatchingStoredSession(
      "recovery-session",
      RECOVERY_STORAGE_KEY,
      (raw) =>
        parseStoredValue("recovery-session", () =>
          decodeRecoverableSession(raw),
        ),
      session,
      expectedCredentials,
    ),
  ]);
}

function clearMatchingStoredSession(
  target: SessionStorageIssue["target"],
  key: string,
  decode: (raw: string) => SessionInfo,
  session?: Pick<SessionInfo, "matchId" | "side">,
  expectedCredentials?: Pick<SessionInfo, "sessionToken" | "reconnectToken">,
): SessionStorageResult {
  let raw: string | null;
  try {
    raw = readStorage(target, key);
    if (!matchesCleanup(raw, decode, session, expectedCredentials))
      return { ok: true };
  } catch (error) {
    const failure = failedStorageResult(target, "read", error);
    const observed = lastObservedStorage(target);
    if (observed) {
      try {
        if (matchesCleanup(observed.raw, decode, session, expectedCredentials))
          return registerStorageRetry(
            failure,
            boundRecordCleanup(target, key, observed.raw!),
          );
      } catch {
        // An unparseable observation cannot authorize a later deletion.
      }
    }
    const retry: StorageRetry = () => {
      try {
        const current = readStorage(target, key);
        if (!matchesCleanup(current, decode, session, expectedCredentials))
          return { ok: true };
        // The original record was never identified. A matching record that
        // appears later cannot safely be assumed to be the original one.
        return registerStorageRetry(failure, retry);
      } catch (retryError) {
        return registerStorageRetry(
          failedStorageResult(target, "read", retryError),
          retry,
        );
      }
    };
    return registerStorageRetry(failure, retry);
  }
  const retry = boundRecordCleanup(target, key, raw!);
  return registerStorageRetry(removeStorageKey(target, key), retry);
}

function matchesCleanup(
  raw: string | null,
  decode: (raw: string) => SessionInfo,
  session?: SessionIdentity,
  expectedCredentials?: Pick<SessionInfo, "sessionToken" | "reconnectToken">,
): boolean {
  if (raw === null) return false;
  if (!session && !expectedCredentials) return true;
  const stored = decode(raw);
  return (
    (!session || sameSession(stored, session)) &&
    (!expectedCredentials || sameCredentials(stored, expectedCredentials))
  );
}

function boundRecordCleanup(
  target: StorageTarget,
  key: string,
  expectedRaw: string,
): StorageRetry {
  const retry: StorageRetry = () => {
    try {
      if (readStorage(target, key) !== expectedRaw) return { ok: true };
    } catch (error) {
      return registerStorageRetry(
        failedStorageResult(target, "read", error),
        retry,
      );
    }
    return registerStorageRetry(removeStorageKey(target, key), retry);
  };
  return retry;
}

function rememberRecentSession(
  session: SessionInfo,
  remotePayload?: RemoteSessionSummary,
): SessionStorageResult {
  let recent: RecentSessionInfo[];
  try {
    recent = loadRecentSessions().filter(
      (candidate) =>
        !(
          candidate.matchId === session.matchId &&
          candidate.side === session.side
        ),
    );
  } catch (error) {
    return failedStorageResult("recent-sessions", "read", error);
  }
  const next: RecentSessionInfo[] = [
    safeRecentSession(session, remotePayload),
    ...recent,
  ].slice(0, 4);
  return writeStorage("recent-sessions", RECENT_SESSIONS_KEY, () =>
    JSON.stringify(next),
  );
}

export function loadRecentSession(): RecentSessionInfo | null {
  return loadRecentSessions()[0] ?? null;
}

export function loadRecentSessions(): RecentSessionInfo[] {
  return loadRecentSnapshot().recent;
}

type RecentSnapshot = { entries: unknown[]; recent: RecentSessionInfo[] };

function loadRecentSnapshot(): RecentSnapshot {
  return decodeRecentSnapshot(
    readStorage("recent-sessions", RECENT_SESSIONS_KEY),
  );
}

function decodeRecentSnapshot(raw: string | null): RecentSnapshot {
  if (raw === null) return { entries: [], recent: [] };
  return parseStoredValue("recent-sessions", () => {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new TypeError("recent_sessions_invalid");
    const recent = parsed
      .map(sanitizeRecentSession)
      .filter((session): session is RecentSessionInfo => Boolean(session))
      .sort((left, right) => right.savedAt.localeCompare(left.savedAt))
      .slice(0, 4);
    return { entries: parsed, recent };
  });
}

export function loadStoredSession(): SessionInfo | null {
  const recoverable = loadRecoverableSession();
  const sessionStored = loadCurrentTabSession();
  if (!recoverable || !sessionStored) return recoverable ?? sessionStored;
  if (
    recoverable.matchId !== sessionStored.matchId ||
    recoverable.side !== sessionStored.side
  )
    return sessionStored;
  return recoverable;
}

export function loadCurrentTabSession(): SessionInfo | null {
  return loadSessionStorageSession();
}

export function subscribeToRecoverableSessionChanges(
  onChange: (session: SessionInfo | null) => void,
  onError: (issue: SessionStorageIssue) => void,
): () => void {
  if (currentPracticeLobby()) return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key !== RECOVERY_STORAGE_KEY) return;
    let session: SessionInfo | null;
    try {
      if (event.storageArea !== window.localStorage) return;
      session = parseStoredValue("recovery-session", () =>
        event.newValue ? decodeRecoverableSession(event.newValue) : null,
      );
    } catch (error) {
      onError(storageIssue("recovery-session", "read", error));
      return;
    }
    onChange(session);
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export function storedSessionMatches(
  recent: RecentSessionInfo | null,
): boolean {
  if (!recent) return false;
  const stored = loadStoredSession();
  return Boolean(
    stored && stored.matchId === recent.matchId && stored.side === recent.side,
  );
}

export function removeRecentSession(
  session: Pick<RecentSessionInfo | SessionInfo, "matchId" | "side">,
  expectedCredentials?: Pick<SessionInfo, "sessionToken" | "reconnectToken">,
): SessionStorageResult {
  let recent: RecentSnapshot;
  try {
    recent = loadRecentSnapshot();
  } catch (error) {
    const failure = failedStorageResult("recent-sessions", "read", error);
    return registerStorageRetry(
      failure,
      boundRecentCleanup(
        session,
        observedRecentRows(session),
        observedRecoverableSession(),
        failure,
      ),
    );
  }
  const rows = recentRows(recent, session);
  if (rows === "[]") return { ok: true };
  let recoverable: SessionInfo | null | undefined;
  let recoveryFailure: SessionStorageResult = { ok: true };
  try {
    recoverable = loadRecoverableSession();
  } catch (error) {
    recoverable = observedRecoverableSession();
    recoveryFailure = failedStorageResult("recovery-session", "read", error);
  }
  if (
    expectedCredentials &&
    recoverable &&
    sameSession(recoverable, session) &&
    !sameCredentials(recoverable, expectedCredentials)
  )
    return recoveryFailure;
  const retry = boundRecentCleanup(session, rows, recoverable, recoveryFailure);
  if (expectedCredentials && !recoveryFailure.ok)
    return registerStorageRetry(recoveryFailure, retry);
  // Recent metadata can still be removed when the independent credential read
  // is unavailable. Any observed read failure remains an explicit result.
  return registerStorageRetry(
    combineStorageResults([
      recoveryFailure,
      writeRecentWithout(recent, session),
    ]),
    retry,
  );
}

function boundRecentCleanup(
  session: SessionIdentity,
  expectedRows: string | undefined,
  expectedRecovery: SessionInfo | null | undefined,
  originalFailure: SessionStorageResult,
): StorageRetry {
  const unresolved: SessionStorageResult = originalFailure.ok
    ? {
        ok: false,
        issues: [
          {
            owner: "match-session-storage",
            target: "recent-sessions",
            operation: "read",
            name: "UnobservedStorageRecord",
          },
        ],
      }
    : originalFailure;
  const retry: StorageRetry = () => {
    let recent: RecentSnapshot;
    try {
      recent = loadRecentSnapshot();
    } catch (error) {
      return registerStorageRetry(
        failedStorageResult("recent-sessions", "read", error),
        retry,
      );
    }
    const rows = recentRows(recent, session);
    if (rows === "[]" || (expectedRows !== undefined && rows !== expectedRows))
      return { ok: true };
    if (expectedRows === undefined)
      return registerStorageRetry(unresolved, retry);
    let recoverable: SessionInfo | null;
    try {
      recoverable = loadRecoverableSession();
    } catch (error) {
      return registerStorageRetry(
        failedStorageResult("recovery-session", "read", error),
        retry,
      );
    }
    if (recoverable && sameSession(recoverable, session)) {
      if (expectedRecovery === undefined)
        return registerStorageRetry(unresolved, retry);
      if (
        !expectedRecovery ||
        !sameSession(expectedRecovery, session) ||
        !sameCredentials(recoverable, expectedRecovery)
      )
        return { ok: true };
    }
    return registerStorageRetry(writeRecentWithout(recent, session), retry);
  };
  return retry;
}

function recentRows(recent: RecentSnapshot, session: SessionIdentity): string {
  return JSON.stringify(
    recent.entries.filter((entry) => {
      if (!entry || typeof entry !== "object") return false;
      const candidate = entry as Record<string, unknown>;
      return (
        candidate.matchId === session.matchId && candidate.side === session.side
      );
    }),
  );
}

function observedRecentRows(session: SessionIdentity): string | undefined {
  const observed = lastObservedStorage("recent-sessions");
  if (!observed) return undefined;
  try {
    return recentRows(decodeRecentSnapshot(observed.raw), session);
  } catch {
    // Invalid cached data cannot identify a cleanup target.
    return undefined;
  }
}

function observedRecoverableSession(): SessionInfo | null | undefined {
  const observed = lastObservedStorage("recovery-session");
  if (!observed) return undefined;
  if (observed.raw === null) return null;
  return parseRecoverableSessionFromStorage(observed.raw) ?? undefined;
}

function writeRecentWithout(
  recent: RecentSnapshot,
  session: SessionIdentity,
): SessionStorageResult {
  const next = recent.recent.filter(
    (candidate) => !sameSession(candidate, session),
  );
  return next.length > 0
    ? writeStorage("recent-sessions", RECENT_SESSIONS_KEY, () =>
        JSON.stringify(next),
      )
    : removeStorageKey("recent-sessions", RECENT_SESSIONS_KEY);
}

function sameSession(left: SessionIdentity, right: SessionIdentity): boolean {
  return left.matchId === right.matchId && left.side === right.side;
}

function sameCredentials(
  stored: SessionInfo,
  expected: Pick<SessionInfo, "sessionToken" | "reconnectToken">,
): boolean {
  return (
    stored.sessionToken === expected.sessionToken &&
    stored.reconnectToken === expected.reconnectToken
  );
}

export function serializeRecoverableSessionForStorage(
  session: SessionInfo,
): string {
  const record: RecoverableSessionRecord = {
    v: 1,
    m: session.matchId,
    s: session.side,
    a: session.sessionToken,
    r: session.reconnectToken,
    w: session.webSocketUrl,
    d: session.displayName,
    ...(session.mode ? { o: session.mode } : {}),
    ...(session.pendingDeckHandshake ? { p: true } : {}),
  };
  return JSON.stringify(record);
}

export function parseRecoverableSessionFromStorage(
  raw: string | null,
): SessionInfo | null {
  if (!raw) return null;
  try {
    return decodeRecoverableSession(raw);
  } catch {
    return null;
  }
}

function decodeRecoverableSession(raw: string): SessionInfo {
  const parsed = JSON.parse(raw) as Partial<RecoverableSessionRecord>;
  if (
    parsed.v !== 1 ||
    !parsed.m ||
    !parsed.a ||
    !parsed.r ||
    !parsed.w ||
    (parsed.s !== "runner" && parsed.s !== "corp")
  )
    throw new TypeError("recovery_session_invalid");
  return {
    matchId: parsed.m,
    side: parsed.s,
    sessionToken: parsed.a,
    reconnectToken: parsed.r,
    webSocketUrl: parsed.w,
    displayName: parsed.d?.trim() || "Du",
    ...(isKnownMatchMode(parsed.o) ? { mode: parsed.o } : {}),
    ...(parsed.p ? { pendingDeckHandshake: true } : {}),
  };
}

function isKnownMatchMode(mode: unknown): mode is ApiMatchMode {
  return (
    mode === "human_vs_human" ||
    mode === "human_runner_vs_corp_ai" ||
    mode === "human_corp_vs_runner_ai" ||
    mode === "ai_vs_ai"
  );
}

function loadRecoverableSession(): SessionInfo | null {
  const raw = readStorage("recovery-session", RECOVERY_STORAGE_KEY);
  return raw
    ? parseStoredValue("recovery-session", () => decodeRecoverableSession(raw))
    : null;
}

function loadSessionStorageSession(): SessionInfo | null {
  const stored = readStorage("tab-session", SESSION_STORAGE_KEY);
  if (!stored) return null;
  return parseStoredValue("tab-session", () => decodeTabSession(stored));
}

function decodeTabSession(raw: string): SessionInfo {
  const parsed = JSON.parse(raw) as SessionInfo;
  if (
    !parsed.matchId ||
    !parsed.sessionToken ||
    !parsed.reconnectToken ||
    (parsed.side !== "runner" && parsed.side !== "corp")
  )
    throw new TypeError("tab_session_invalid");
  return parsed;
}

function storageScope(): Window | undefined {
  return typeof window === "undefined" ? undefined : window;
}

function observeStorage(target: StorageTarget, raw: string | null): void {
  const scope = storageScope();
  if (!scope) return;
  let observed = observedStorage.get(scope);
  if (!observed) {
    observed = new Map();
    observedStorage.set(scope, observed);
  }
  observed.set(target, { raw });
}

function lastObservedStorage(
  target: StorageTarget,
): StorageObservation | undefined {
  const scope = storageScope();
  return scope ? observedStorage.get(scope)?.get(target) : undefined;
}

function registerStorageRetry(
  result: SessionStorageResult,
  retry: StorageRetry,
): SessionStorageResult {
  if (!result.ok)
    for (const issue of result.issues)
      storageRetries.set(issue, { scope: storageScope(), retry });
  return result;
}

function storageForTarget(target: SessionStorageIssue["target"]): Storage {
  return target === "tab-session" || currentPracticeLobby()
    ? window.sessionStorage
    : window.localStorage;
}

function scopedKey(key: string) {
  const id = currentPracticeLobby();
  return id ? "netgrid.practice." + id + "." + key : key;
}

function readStorage(
  target: SessionStorageIssue["target"],
  key: string,
): string | null {
  try {
    const raw = storageForTarget(target).getItem(scopedKey(key));
    observeStorage(target, raw);
    return raw;
  } catch (error) {
    throw new SessionStorageError(storageIssue(target, "read", error));
  }
}

function parseStoredValue<T>(
  target: SessionStorageIssue["target"],
  parse: () => T,
): T {
  try {
    return parse();
  } catch (error) {
    throw new SessionStorageError(storageIssue(target, "parse", error));
  }
}

function writeStorage(
  target: SessionStorageIssue["target"],
  key: string,
  serialize: () => string,
): SessionStorageResult {
  try {
    const raw = serialize();
    storageForTarget(target).setItem(scopedKey(key), raw);
    observeStorage(target, raw);
    return { ok: true };
  } catch (error) {
    return failedStorageResult(target, "write", error);
  }
}

function removeStorageKey(
  target: SessionStorageIssue["target"],
  key: string,
): SessionStorageResult {
  try {
    storageForTarget(target).removeItem(scopedKey(key));
    observeStorage(target, null);
    return { ok: true };
  } catch (error) {
    return failedStorageResult(target, "remove", error);
  }
}

function storageIssue(
  target: SessionStorageIssue["target"],
  operation: SessionStorageIssue["operation"],
  error: unknown,
): SessionStorageIssue {
  if (error instanceof SessionStorageError) return error.issue;
  return {
    owner: "match-session-storage",
    target,
    operation,
    name: error instanceof Error ? error.name : "StorageError",
  };
}

function failedStorageResult(
  target: SessionStorageIssue["target"],
  operation: SessionStorageIssue["operation"],
  error: unknown,
): SessionStorageResult {
  return { ok: false, issues: [storageIssue(target, operation, error)] };
}

function combineStorageResults(
  results: SessionStorageResult[],
): SessionStorageResult {
  const issues = results.flatMap((result) => (result.ok ? [] : result.issues));
  return issues.length > 0 ? { ok: false, issues } : { ok: true };
}

function safeRecentSession(
  session: SessionInfo,
  remotePayload?: RemoteSessionSummary,
): RecentSessionInfo {
  return {
    matchId: session.matchId,
    side: session.side,
    displayName: session.displayName,
    ...(remotePayload?.opponentStatus?.displayName
      ? { opponentDisplayName: remotePayload.opponentStatus.displayName }
      : {}),
    ...(remotePayload?.matchStatus
      ? { matchStatus: remotePayload.matchStatus }
      : {}),
    savedAt: new Date().toISOString(),
  };
}

function sanitizeRecentSession(value: unknown): RecentSessionInfo | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.matchId !== "string") return null;
  if (candidate.side !== "runner" && candidate.side !== "corp") return null;
  const savedAt =
    typeof candidate.savedAt === "string"
      ? candidate.savedAt
      : new Date().toISOString();
  const displayName =
    typeof candidate.displayName === "string" && candidate.displayName.trim()
      ? candidate.displayName
      : "Du";
  const matchStatus =
    typeof candidate.matchStatus === "string" &&
    isKnownMatchStatus(candidate.matchStatus)
      ? candidate.matchStatus
      : undefined;
  const opponentDisplayName =
    typeof candidate.opponentDisplayName === "string" &&
    candidate.opponentDisplayName.trim()
      ? candidate.opponentDisplayName
      : undefined;
  return {
    matchId: candidate.matchId,
    side: candidate.side,
    displayName,
    ...(opponentDisplayName ? { opponentDisplayName } : {}),
    ...(matchStatus ? { matchStatus } : {}),
    savedAt,
  };
}

function isKnownMatchStatus(status: string): status is MatchStatus {
  return (
    status === "pending" ||
    status === "waiting_for_runner" ||
    status === "waiting_for_corp" ||
    status === "waiting_for_joiner_decks" ||
    status === "ready_check" ||
    status === "countdown" ||
    status === "active" ||
    status === "finished" ||
    status === "cancelled" ||
    status === "abandoned" ||
    status === "forfeited"
  );
}

export function shouldRefreshPlayerSession(
  current: SessionInfo | null,
  stored: SessionInfo | null,
): stored is SessionInfo {
  return Boolean(
    current &&
    stored &&
    current.matchId === stored.matchId &&
    current.side === stored.side &&
    (current.sessionToken !== stored.sessionToken ||
      current.reconnectToken !== stored.reconnectToken ||
      current.webSocketUrl !== stored.webSocketUrl),
  );
}

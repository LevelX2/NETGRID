import { afterEach, describe, expect, it, vi } from "vitest";
import {
  shouldRefreshPlayerSession,
  clearStoredSession,
  loadCurrentTabSession,
  loadRecentSession,
  loadRecentSessions,
  loadStoredSession,
  parseRecoverableSessionFromStorage,
  persistSession,
  RECENT_SESSIONS_KEY,
  removeRecentSession,
  retrySessionStorageIssue,
  SESSION_STORAGE_KEY,
  SessionStorageError,
  serializeRecoverableSessionForStorage,
  subscribeToRecoverableSessionChanges,
  updateSessionRecovery,
  type SessionInfo,
  type SessionStorageResult,
} from "./session-recovery";

const session: SessionInfo = {
  matchId: "match_pc_restart",
  side: "runner",
  sessionToken: "session_secret_for_restart",
  reconnectToken: "reconnect_secret_for_restart",
  webSocketUrl: "ws://127.0.0.1:8787/ws",
  displayName: "Meister",
  mode: "ai_vs_ai",
};

describe("session recovery storage", () => {
  it("isolates practice even if the browser copied the opener's entire session storage", () => {
    const local = memoryStorage();
    const tab = memoryStorage();
    stubWindow(local, tab);
    const host = {
      ...session,
      matchId: "match_wait",
      mode: "human_vs_human" as const,
    };
    expect(persistSession(host).ok).toBe(true);
    const recovery = local.getItem("netgrid.recovery.v1");
    const history = local.getItem(RECENT_SESSIONS_KEY);
    vi.stubGlobal("window", {
      localStorage: local,
      sessionStorage: tab,
      location: { search: "?practiceFor=match_wait" },
    });
    expect(loadStoredSession()).toBeNull();
    expect(loadRecentSessions()).toEqual([]);
    const practice = {
      ...session,
      matchId: "match_ai",
      mode: "human_runner_vs_corp_ai" as const,
    };
    expect(persistSession(practice).ok).toBe(true);
    expect(loadStoredSession()?.matchId).toBe(practice.matchId);
    expect(clearStoredSession(practice).ok).toBe(true);
    expect(loadStoredSession()).toBeNull();
    expect(local.getItem("netgrid.recovery.v1")).toBe(recovery);
    expect(local.getItem(RECENT_SESSIONS_KEY)).toBe(history);
    stubWindow(local, tab);
    expect(loadStoredSession()?.matchId).toBe(host.matchId);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("roundtrips the recoverable session after a browser or PC restart", () => {
    const serialized = serializeRecoverableSessionForStorage(session);
    const parsed = parseRecoverableSessionFromStorage(serialized);

    expect(parsed).toEqual(session);
  });

  it("keeps persisted field names out of generic token leak scans", () => {
    const serialized = serializeRecoverableSessionForStorage(session);

    expect(serialized).not.toMatch(
      /sessionToken|reconnectToken|joinToken|hostSessionToken|hostReconnectToken|tokenHash/i,
    );
    expect(serialized).toContain(session.sessionToken);
    expect(serialized).toContain(session.reconnectToken);
  });

  it("drops malformed recovery entries", () => {
    expect(parseRecoverableSessionFromStorage(null)).toBeNull();
    expect(parseRecoverableSessionFromStorage("{not-json")).toBeNull();
    expect(
      parseRecoverableSessionFromStorage(
        JSON.stringify({ v: 1, m: "match", s: "runner" }),
      ),
    ).toBeNull();
  });

  it("loads and normalizes recent-session storage", () => {
    const localStorage = memoryStorage({
      "netgrid.recentSessions": JSON.stringify([
        {
          matchId: "match_recent",
          side: "runner",
          displayName: "Runner",
          savedAt: "2026-05-07T00:00:00.000Z",
        },
      ]),
    });
    stubWindow(localStorage, memoryStorage());

    expect(loadRecentSessions()).toEqual([
      {
        matchId: "match_recent",
        side: "runner",
        displayName: "Runner",
        savedAt: "2026-05-07T00:00:00.000Z",
      },
    ]);
    expect(localStorage.getItem("netgrid.recentSessions")).toBeTruthy();
  });

  it("uses the persisted recovery session for a tab with stale credentials", () => {
    const staleTabSession = {
      ...session,
      sessionToken: "stale_session_secret",
      reconnectToken: "stale_reconnect_secret",
    };
    const serializedSession = JSON.stringify(staleTabSession);
    const serializedRecovery = serializeRecoverableSessionForStorage(session);
    const sessionStorage = memoryStorage({
      "netgrid-mvp-0-3-session": serializedSession,
    });
    const localStorage = memoryStorage({
      "netgrid.recovery.v1": serializedRecovery,
    });
    stubWindow(localStorage, sessionStorage);

    expect(loadStoredSession()).toEqual(session);
    expect(sessionStorage.getItem("netgrid-mvp-0-3-session")).toBe(
      serializedSession,
    );

    sessionStorage.removeItem("netgrid-mvp-0-3-session");
    expect(loadStoredSession()).toEqual(session);
    expect(localStorage.getItem("netgrid.recovery.v1")).toBe(
      serializedRecovery,
    );
  });

  it.each(["match", "side"] as const)(
    "restores the original tab session when browser recovery belongs to a different %s",
    (scope) => {
      const browser = memoryStorage();
      const originalTab = memoryStorage();
      const otherTab = memoryStorage();
      const tabSession: SessionInfo = {
        ...session,
        ...(scope === "match"
          ? { matchId: "other-test-match" }
          : { side: "corp" }),
        sessionToken: "original-tab-fixture-session",
        reconnectToken: "original-tab-fixture-reconnect",
        displayName: "Original tab",
      };
      stubWindow(browser, originalTab);
      expect(persistSession(tabSession).ok).toBe(true);
      stubWindow(browser, otherTab);
      expect(persistSession(session).ok).toBe(true);

      function expectSession(
        actual: SessionInfo | null,
        expected: SessionInfo,
      ) {
        expect(actual?.matchId).toBe(expected.matchId);
        expect(actual?.side).toBe(expected.side);
        expect(actual?.displayName).toBe(expected.displayName);
        // Booleans make a storage regression report safe to display.
        expect(actual?.sessionToken === expected.sessionToken).toBe(true);
        expect(actual?.reconnectToken === expected.reconnectToken).toBe(true);
      }

      stubWindow(browser, originalTab);
      expectSession(loadCurrentTabSession(), tabSession);
      expectSession(loadStoredSession(), tabSession);
      stubWindow(browser, memoryStorage());
      expect(loadCurrentTabSession()).toBeNull();
      expectSession(loadStoredSession(), session);
    },
  );

  it.each(["finished", "forfeited"] as const)(
    "recovers a %s game with a pending series continuation after reopening",
    (matchStatus) => {
      const localStorage = memoryStorage();
      stubWindow(localStorage, memoryStorage());
      persistSession(session);

      const result = {
        matchStatus,
        resultSummary: { series: { nextAvailable: true } },
      };
      updateSessionRecovery(session, result);
      stubWindow(localStorage, memoryStorage());

      expect(loadStoredSession()).toEqual(session);
      expect(loadRecentSessions()).toMatchObject([
        { matchId: session.matchId, matchStatus },
      ]);
      persistSession(session, result);
      expect(loadStoredSession()).toEqual(session);
    },
  );

  it.each([
    { matchStatus: "finished" },
    { matchStatus: "forfeited" },
    {
      matchStatus: "finished",
      resultSummary: { series: { nextAvailable: false } },
    },
    { matchStatus: "cancelled" },
    { matchStatus: "abandoned" },
  ] as const)(
    "clears recovery on terminal results without a continuation (%j)",
    (result) => {
      stubWindow(memoryStorage(), memoryStorage());
      persistSession(session);
      updateSessionRecovery(session, result);
      expect(loadStoredSession()).toBeNull();
      expect(loadRecentSessions()).toEqual([]);
      persistSession(session, result);
      expect(loadStoredSession()).toBeNull();
      expect(loadRecentSessions()).toEqual([]);
    },
  );

  it("does not discard a different match's credentials for a terminal snapshot", () => {
    const otherSession: SessionInfo = { ...session, matchId: "match_other" };
    const tabStorage = memoryStorage({
      [SESSION_STORAGE_KEY]: JSON.stringify(otherSession),
    });
    stubWindow(memoryStorage(), tabStorage);
    updateSessionRecovery(session, { matchStatus: "finished" });
    expect(loadStoredSession()).toEqual(otherSession);
  });
});

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const entries = new Map(Object.entries(initial));
  return {
    get length() {
      return entries.size;
    },
    clear: () => entries.clear(),
    getItem: (key: string) => entries.get(key) ?? null,
    key: (index: number) => Array.from(entries.keys())[index] ?? null,
    removeItem: (key: string) => {
      entries.delete(key);
    },
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
  };
}

function stubWindow(localStorage: Storage, sessionStorage: Storage): void {
  vi.stubGlobal("window", { localStorage, sessionStorage });
}

function failedIssues(result: SessionStorageResult) {
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error("expected_storage_failure");
  return result.issues;
}

describe("session updates from another tab", () => {
  it("only refreshes the same running match and side", () => {
    const updated = { ...session, sessionToken: "renewed" };
    expect(shouldRefreshPlayerSession(null, updated)).toBe(false);
    expect(shouldRefreshPlayerSession(session, null)).toBe(false);
    expect(
      shouldRefreshPlayerSession(session, { ...updated, side: "corp" }),
    ).toBe(false);
    expect(
      shouldRefreshPlayerSession(session, { ...updated, matchId: "other" }),
    ).toBe(false);
    expect(
      shouldRefreshPlayerSession(session, { ...session, displayName: "other" }),
    ).toBe(false);
    for (const key of [
      "sessionToken",
      "reconnectToken",
      "webSocketUrl",
    ] as const)
      expect(
        shouldRefreshPlayerSession(session, {
          ...session,
          [key]: session[key] + "-changed",
        }),
      ).toBe(true);
  });
});

describe("session storage failure boundaries", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("reports a denied tab getter while still saving browser recovery and recent metadata", () => {
    const localStorage = memoryStorage();
    vi.stubGlobal("window", {
      localStorage,
      get sessionStorage(): Storage {
        throw new DOMException(session.sessionToken, "SecurityError");
      },
    });

    const result = persistSession(session, { matchStatus: "active" });

    expect(result).toEqual({
      ok: false,
      issues: [
        {
          owner: "match-session-storage",
          target: "tab-session",
          operation: "write",
          name: "SecurityError",
        },
      ],
    });
    expect(
      parseRecoverableSessionFromStorage(
        localStorage.getItem("netgrid.recovery.v1"),
      ),
    ).toEqual(session);
    expect(loadRecentSessions()).toMatchObject([
      { matchId: session.matchId, matchStatus: "active" },
    ]);
    expect(JSON.stringify(result)).not.toContain(session.sessionToken);
  });

  it("collects all blocked storage getters without leaking credentials or throwing from mutations", () => {
    const blocked = () => {
      throw new DOMException(session.reconnectToken, "SecurityError");
    };
    vi.stubGlobal(
      "window",
      Object.defineProperties(
        {},
        {
          localStorage: { get: blocked },
          sessionStorage: { get: blocked },
        },
      ),
    );

    const saved = persistSession(session);
    const removed = updateSessionRecovery(session, {
      matchStatus: "cancelled",
    });

    expect(saved).toEqual({
      ok: false,
      issues: [
        {
          owner: "match-session-storage",
          target: "tab-session",
          operation: "write",
          name: "SecurityError",
        },
        {
          owner: "match-session-storage",
          target: "recovery-session",
          operation: "write",
          name: "SecurityError",
        },
        {
          owner: "match-session-storage",
          target: "recent-sessions",
          operation: "read",
          name: "SecurityError",
        },
      ],
    });
    expect(removed).toEqual({
      ok: false,
      issues: [
        {
          owner: "match-session-storage",
          target: "tab-session",
          operation: "read",
          name: "SecurityError",
        },
        {
          owner: "match-session-storage",
          target: "recovery-session",
          operation: "read",
          name: "SecurityError",
        },
        {
          owner: "match-session-storage",
          target: "recent-sessions",
          operation: "read",
          name: "SecurityError",
        },
      ],
    });
    expect(JSON.stringify([saved, removed])).not.toContain(
      session.reconnectToken,
    );
  });

  it("reports a partially saved credential renewal and succeeds when the same storage operation is retried", () => {
    const previous = {
      ...session,
      sessionToken: "previous-session",
      reconnectToken: "previous-reconnect",
    };
    const localStorage = memoryStorage({
      "netgrid.recovery.v1": serializeRecoverableSessionForStorage(previous),
    });
    const tabStorage = memoryStorage();
    stubWindow(localStorage, tabStorage);
    const originalSet = localStorage.setItem;
    const deniedWrite = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation((key, value) => {
        if (key === "netgrid.recovery.v1")
          throw new DOMException("full", "QuotaExceededError");
        originalSet(key, value);
      });

    expect(persistSession(session)).toEqual({
      ok: false,
      issues: [
        {
          owner: "match-session-storage",
          target: "recovery-session",
          operation: "write",
          name: "QuotaExceededError",
        },
      ],
    });
    expect(loadCurrentTabSession()).toEqual(session);
    expect(
      parseRecoverableSessionFromStorage(
        localStorage.getItem("netgrid.recovery.v1"),
      ),
    ).toEqual(previous);
    expect(loadRecentSessions()).toMatchObject([{ matchId: session.matchId }]);

    deniedWrite.mockRestore();
    expect(persistSession(session)).toEqual({ ok: true });
    expect(loadStoredSession()).toEqual(session);
  });

  it("attempts every terminal cleanup target and retains explicit failures until removal succeeds", () => {
    const localStorage = memoryStorage();
    const tabStorage = memoryStorage();
    stubWindow(localStorage, tabStorage);
    expect(persistSession(session)).toEqual({ ok: true });
    const originalRemove = localStorage.removeItem;
    const localFailure = vi
      .spyOn(localStorage, "removeItem")
      .mockImplementation((key) => {
        if (key === "netgrid.recovery.v1")
          throw new DOMException("denied", "SecurityError");
        originalRemove(key);
      });
    const tabFailure = vi
      .spyOn(tabStorage, "removeItem")
      .mockImplementation(() => {
        throw new DOMException("denied", "SecurityError");
      });

    expect(updateSessionRecovery(session, { matchStatus: "finished" })).toEqual(
      {
        ok: false,
        issues: [
          {
            owner: "match-session-storage",
            target: "tab-session",
            operation: "remove",
            name: "SecurityError",
          },
          {
            owner: "match-session-storage",
            target: "recovery-session",
            operation: "remove",
            name: "SecurityError",
          },
        ],
      },
    );
    expect(localStorage.getItem(RECENT_SESSIONS_KEY)).toBeNull();
    expect(loadStoredSession()).toEqual(session);

    localFailure.mockRestore();
    tabFailure.mockRestore();
    expect(updateSessionRecovery(session, { matchStatus: "finished" })).toEqual(
      { ok: true },
    );
    expect(loadStoredSession()).toBeNull();
  });

  it.each([
    { ...session, matchId: "another-match" },
    { ...session, side: "corp" as const },
  ])("does not remove another match or side during cleanup", (otherSession) => {
    const localStorage = memoryStorage({
      "netgrid.recovery.v1":
        serializeRecoverableSessionForStorage(otherSession),
    });
    const tabStorage = memoryStorage({
      [SESSION_STORAGE_KEY]: JSON.stringify(otherSession),
    });
    stubWindow(localStorage, tabStorage);
    const localRemove = vi.spyOn(localStorage, "removeItem");
    const tabRemove = vi.spyOn(tabStorage, "removeItem");

    expect(clearStoredSession(session)).toEqual({ ok: true });
    expect(loadStoredSession()).toEqual(otherSession);
    expect(localRemove).not.toHaveBeenCalled();
    expect(tabRemove).not.toHaveBeenCalled();
  });

  it.each([
    {
      label: "original credentials",
      record: session,
      removeRecent: true,
      clearRecovery: true,
    },
    {
      label: "renewed session token",
      record: { ...session, sessionToken: "renewed-session" },
      removeRecent: false,
      clearRecovery: false,
    },
    {
      label: "renewed reconnect token",
      record: { ...session, reconnectToken: "renewed-reconnect" },
      removeRecent: false,
      clearRecovery: false,
    },
    {
      label: "another match",
      record: { ...session, matchId: "current-match", side: "corp" as const },
      removeRecent: true,
      clearRecovery: false,
    },
  ])(
    "binds delayed cleanup to the intended credentials: $label",
    ({ record, removeRecent, clearRecovery }) => {
      const currentSession = {
        ...session,
        matchId: "current-match",
        side: "corp" as const,
      };
      const recent = [session, currentSession].map(
        ({ matchId, side, displayName }) => ({
          matchId,
          side,
          displayName,
          savedAt: "2026-12-14T20:00:00Z",
        }),
      );
      const localStorage = memoryStorage({
        "netgrid.recovery.v1": serializeRecoverableSessionForStorage(record),
        [RECENT_SESSIONS_KEY]: JSON.stringify(recent),
      });
      stubWindow(
        localStorage,
        memoryStorage({
          [SESSION_STORAGE_KEY]: JSON.stringify(currentSession),
        }),
      );
      const expectedCredentials = {
        sessionToken: session.sessionToken,
        reconnectToken: session.reconnectToken,
      };

      expect(removeRecentSession(session, expectedCredentials)).toEqual({
        ok: true,
      });
      expect(
        loadRecentSessions().some((entry) => entry.matchId === session.matchId),
      ).toBe(!removeRecent);
      expect(loadRecentSessions()).toContainEqual(
        expect.objectContaining({ matchId: currentSession.matchId }),
      );
      expect(clearStoredSession(session, expectedCredentials)).toEqual({
        ok: true,
      });
      expect(loadCurrentTabSession()).toEqual(currentSession);
      expect(
        parseRecoverableSessionFromStorage(
          localStorage.getItem("netgrid.recovery.v1"),
        ),
      ).toEqual(clearRecovery ? null : record);
    },
  );

  it("retries terminal cleanup against stored credentials after a live renewal could not be saved", () => {
    const localStorage = memoryStorage();
    const tabStorage = memoryStorage();
    stubWindow(localStorage, tabStorage);
    expect(persistSession(session)).toEqual({ ok: true });
    const renewed = {
      ...session,
      sessionToken: "new-live-session",
      reconnectToken: "new-live-reconnect",
    };
    const writeFailures = [localStorage, tabStorage].map((storage) =>
      vi.spyOn(storage, "setItem").mockImplementation(() => {
        throw new DOMException("full", "QuotaExceededError");
      }),
    );
    failedIssues(persistSession(renewed));
    for (const failure of writeFailures) failure.mockRestore();
    const removalFailures = [localStorage, tabStorage].map((storage) =>
      vi.spyOn(storage, "removeItem").mockImplementation(() => {
        throw new DOMException("blocked", "SecurityError");
      }),
    );

    const issues = failedIssues(
      updateSessionRecovery(renewed, { matchStatus: "finished" }),
    );
    const stillFailed = issues.flatMap((issue) =>
      failedIssues(retrySessionStorageIssue(issue)),
    );
    expect(JSON.stringify(stillFailed)).not.toContain(session.sessionToken);
    expect(JSON.stringify(stillFailed)).not.toContain(renewed.sessionToken);
    for (const failure of removalFailures) failure.mockRestore();
    for (const issue of stillFailed)
      expect(retrySessionStorageIssue(issue)).toEqual({ ok: true });

    expect(loadStoredSession()).toBeNull();
    expect(loadRecentSessions()).toEqual([]);
  });

  it("preserves a renewed same-match record and its unchanged recent row during an old cleanup retry", () => {
    const localStorage = memoryStorage();
    const tabStorage = memoryStorage();
    stubWindow(localStorage, tabStorage);
    expect(persistSession(session)).toEqual({ ok: true });
    const recentRaw = localStorage.getItem(RECENT_SESSIONS_KEY);
    const removalFailures = [localStorage, tabStorage].map((storage) =>
      vi.spyOn(storage, "removeItem").mockImplementation(() => {
        throw new DOMException("blocked", "SecurityError");
      }),
    );
    const issues = failedIssues(
      updateSessionRecovery(session, { matchStatus: "finished" }),
    );
    for (const failure of removalFailures) failure.mockRestore();
    const renewed = { ...session, sessionToken: "other-tab-renewed" };
    localStorage.setItem(
      "netgrid.recovery.v1",
      serializeRecoverableSessionForStorage(renewed),
    );
    tabStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(renewed));

    for (const issue of issues)
      expect(retrySessionStorageIssue(issue)).toEqual({ ok: true });

    expect(loadStoredSession()).toEqual(renewed);
    expect(localStorage.getItem(RECENT_SESSIONS_KEY)).toBe(recentRaw);
  });

  it("merges a recent cleanup retry with entries another tab added after the failed write", () => {
    const other = { ...session, matchId: "other-match" };
    const newest = { ...session, matchId: "newest-match" };
    const localStorage = memoryStorage();
    stubWindow(localStorage, memoryStorage());
    expect(persistSession(other)).toEqual({ ok: true });
    expect(persistSession(session)).toEqual({ ok: true });
    const recentBefore = loadRecentSessions();
    const blocked = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const issues = failedIssues(removeRecentSession(session));
    blocked.mockRestore();
    localStorage.setItem(
      RECENT_SESSIONS_KEY,
      JSON.stringify([
        {
          matchId: newest.matchId,
          side: newest.side,
          displayName: newest.displayName,
          savedAt: "2099-01-01T00:00:00Z",
        },
        ...recentBefore,
      ]),
    );

    for (const issue of issues)
      expect(retrySessionStorageIssue(issue)).toEqual({ ok: true });

    expect(loadRecentSessions().map((entry) => entry.matchId)).toEqual([
      newest.matchId,
      other.matchId,
    ]);
  });

  it.each([false, true])(
    "binds blocked-getter cleanup to earlier successful storage observations (external renewal: %s)",
    (externalRenewal) => {
      const localStorage = memoryStorage();
      const tabStorage = memoryStorage();
      let blocked = false;
      vi.stubGlobal("window", {
        get localStorage() {
          if (blocked) throw new DOMException("blocked", "SecurityError");
          return localStorage;
        },
        get sessionStorage() {
          if (blocked) throw new DOMException("blocked", "SecurityError");
          return tabStorage;
        },
      });
      expect(persistSession(session)).toEqual({ ok: true });
      blocked = true;
      const issues = failedIssues(
        updateSessionRecovery(session, { matchStatus: "finished" }),
      );
      const renewed = { ...session, reconnectToken: "external-reconnect" };
      if (externalRenewal)
        localStorage.setItem(
          "netgrid.recovery.v1",
          serializeRecoverableSessionForStorage(renewed),
        );
      blocked = false;

      for (const issue of issues)
        expect(retrySessionStorageIssue(issue)).toEqual({ ok: true });

      expect(loadCurrentTabSession()).toBeNull();
      expect(loadStoredSession()).toEqual(externalRenewal ? renewed : null);
      expect(loadRecentSessions()).toHaveLength(externalRenewal ? 1 : 0);
    },
  );

  it.each(["absent", "other-match", "other-side"] as const)(
    "keeps an initially unknown cleanup target and resolves it only after it becomes %s",
    (replacement) => {
      const localStorage = memoryStorage();
      const tabStorage = memoryStorage();
      let blocked = true;
      vi.stubGlobal("window", {
        get localStorage() {
          if (blocked) throw new DOMException("blocked", "SecurityError");
          return localStorage;
        },
        get sessionStorage() {
          if (blocked) throw new DOMException("blocked", "SecurityError");
          return tabStorage;
        },
      });
      const issues = failedIssues(
        updateSessionRecovery(session, { matchStatus: "finished" }),
      );
      blocked = false;
      // These records were never observed by the failing cleanup request.
      localStorage.setItem(
        "netgrid.recovery.v1",
        serializeRecoverableSessionForStorage(session),
      );
      tabStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      localStorage.setItem(
        RECENT_SESSIONS_KEY,
        JSON.stringify([{ ...session, savedAt: "2026-12-14T20:00:00Z" }]),
      );
      const localRemove = vi.spyOn(localStorage, "removeItem");
      const tabRemove = vi.spyOn(tabStorage, "removeItem");
      for (const issue of issues) failedIssues(retrySessionStorageIssue(issue));
      expect(localRemove).not.toHaveBeenCalled();
      expect(tabRemove).not.toHaveBeenCalled();

      if (replacement === "absent") {
        localStorage.clear();
        tabStorage.clear();
      } else {
        const foreign = {
          ...session,
          ...(replacement === "other-match"
            ? { matchId: "foreign-match" }
            : { side: "corp" as const }),
        };
        localStorage.setItem(
          "netgrid.recovery.v1",
          serializeRecoverableSessionForStorage(foreign),
        );
        tabStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(foreign));
        localStorage.setItem(
          RECENT_SESSIONS_KEY,
          JSON.stringify([{ ...foreign, savedAt: "2026-12-14T20:00:00Z" }]),
        );
      }
      for (const issue of issues)
        expect(retrySessionStorageIssue(issue)).toEqual({ ok: true });
      expect(localRemove).not.toHaveBeenCalled();
      expect(tabRemove).not.toHaveBeenCalled();
    },
  );

  it("does not reuse observations from another browser window", () => {
    stubWindow(memoryStorage(), memoryStorage());
    expect(persistSession(session)).toEqual({ ok: true });
    const localStorage = memoryStorage({
      "netgrid.recovery.v1": serializeRecoverableSessionForStorage(session),
    });
    const tabStorage = memoryStorage({
      [SESSION_STORAGE_KEY]: JSON.stringify(session),
    });
    let blocked = true;
    vi.stubGlobal("window", {
      get localStorage() {
        if (blocked) throw new DOMException("blocked", "SecurityError");
        return localStorage;
      },
      get sessionStorage() {
        if (blocked) throw new DOMException("blocked", "SecurityError");
        return tabStorage;
      },
    });
    const issues = failedIssues(clearStoredSession(session));
    blocked = false;

    for (const issue of issues) failedIssues(retrySessionStorageIssue(issue));

    expect(loadStoredSession()).toEqual(session);
  });

  it("reads valid session and recent data without attempting quota-sensitive normalization writes", () => {
    const recentRaw = JSON.stringify([
      {
        matchId: session.matchId,
        side: session.side,
        displayName: session.displayName,
        savedAt: "2026-12-14T20:00:00Z",
      },
    ]);
    const localStorage = memoryStorage({
      "netgrid.recovery.v1": serializeRecoverableSessionForStorage(session),
      [RECENT_SESSIONS_KEY]: recentRaw,
    });
    const tabStorage = memoryStorage({
      [SESSION_STORAGE_KEY]: JSON.stringify(session),
    });
    stubWindow(localStorage, tabStorage);
    const writes = [localStorage, tabStorage].flatMap((storage) => [
      vi.spyOn(storage, "setItem").mockImplementation(() => {
        throw new DOMException("full", "QuotaExceededError");
      }),
      vi.spyOn(storage, "removeItem").mockImplementation(() => {
        throw new DOMException("denied", "SecurityError");
      }),
    ]);

    expect(loadStoredSession()).toEqual(session);
    expect(loadCurrentTabSession()).toEqual(session);
    expect(loadRecentSession()).toMatchObject({ matchId: session.matchId });
    expect(loadRecentSessions()).toHaveLength(1);
    expect(localStorage.getItem(RECENT_SESSIONS_KEY)).toBe(recentRaw);
    for (const write of writes) expect(write).not.toHaveBeenCalled();
  });

  it.each([
    ["stored session", loadStoredSession, "recovery-session"],
    ["tab session", loadCurrentTabSession, "tab-session"],
    ["recent session", loadRecentSession, "recent-sessions"],
    ["recent sessions", loadRecentSessions, "recent-sessions"],
  ] as const)(
    "reports a denied %s read through a token-free typed error",
    (_label, read, target) => {
      const blocked = () => {
        throw new DOMException(session.sessionToken, "SecurityError");
      };
      vi.stubGlobal(
        "window",
        Object.defineProperties(
          {},
          {
            localStorage: { get: blocked },
            sessionStorage: { get: blocked },
          },
        ),
      );
      let failure: unknown;
      try {
        read();
      } catch (error) {
        failure = error;
      }
      expect(failure).toBeInstanceOf(SessionStorageError);
      expect(failure).toMatchObject({
        issue: {
          owner: "match-session-storage",
          target,
          operation: "read",
          name: "SecurityError",
        },
      });
      expect(String(failure)).not.toContain(session.sessionToken);
      expect(JSON.stringify(failure)).not.toContain(session.sessionToken);
    },
  );

  it.each([
    ["stored session", loadStoredSession, "recovery-session"],
    ["tab session", loadCurrentTabSession, "tab-session"],
    ["recent sessions", loadRecentSessions, "recent-sessions"],
  ] as const)(
    "reports malformed %s without deleting the stored value",
    (_label, read, target) => {
      const invalid = `{invalid ${session.sessionToken}`;
      const localStorage = memoryStorage({
        "netgrid.recovery.v1": invalid,
        [RECENT_SESSIONS_KEY]: invalid,
      });
      const tabStorage = memoryStorage({ [SESSION_STORAGE_KEY]: invalid });
      stubWindow(localStorage, tabStorage);
      const localRemove = vi.spyOn(localStorage, "removeItem");
      const tabRemove = vi.spyOn(tabStorage, "removeItem");
      let failure: unknown;
      try {
        read();
      } catch (error) {
        failure = error;
      }
      expect(failure).toBeInstanceOf(SessionStorageError);
      expect(failure).toMatchObject({
        issue: {
          owner: "match-session-storage",
          target,
          operation: "parse",
          name: "SyntaxError",
        },
      });
      expect(String(failure)).not.toContain(session.sessionToken);
      expect(JSON.stringify(failure)).not.toContain(session.sessionToken);
      expect(localRemove).not.toHaveBeenCalled();
      expect(tabRemove).not.toHaveBeenCalled();
    },
  );

  it("does not erase malformed recent data while attempting independent credential writes", () => {
    const invalid = "{invalid-recent-list";
    const localStorage = memoryStorage({ [RECENT_SESSIONS_KEY]: invalid });
    stubWindow(localStorage, memoryStorage());

    const result = persistSession(session);
    expect(result).toEqual({
      ok: false,
      issues: [
        {
          owner: "match-session-storage",
          target: "recent-sessions",
          operation: "parse",
          name: "SyntaxError",
        },
      ],
    });
    expect(removeRecentSession(session)).toEqual(result);
    expect(localStorage.getItem(RECENT_SESSIONS_KEY)).toBe(invalid);
    expect(loadStoredSession()).toEqual(session);
  });

  it("reports cross-tab getter and parse failures without replacing the accepted session", () => {
    const localStorage = memoryStorage();
    let blocked = false;
    let listener: ((event: StorageEvent) => void) | undefined;
    const removeListener = vi.fn();
    vi.stubGlobal("window", {
      get localStorage() {
        if (blocked)
          throw new DOMException(session.sessionToken, "SecurityError");
        return localStorage;
      },
      addEventListener: vi.fn(
        (_type: string, handler: (event: StorageEvent) => void) => {
          listener = handler;
        },
      ),
      removeEventListener: removeListener,
    });
    const onChange = vi.fn();
    const onError = vi.fn();
    const unsubscribe = subscribeToRecoverableSessionChanges(onChange, onError);
    const event = {
      key: "netgrid.recovery.v1",
      storageArea: localStorage,
      newValue: serializeRecoverableSessionForStorage(session),
    } as StorageEvent;
    listener!(event);
    expect(onChange).toHaveBeenLastCalledWith(session);

    listener!({ ...event, newValue: "{invalid" } as StorageEvent);
    expect(onError).toHaveBeenLastCalledWith({
      owner: "match-session-storage",
      target: "recovery-session",
      operation: "parse",
      name: "SyntaxError",
    });
    blocked = true;
    listener!({ ...event, key: "unrelated" } as StorageEvent);
    expect(onError).toHaveBeenCalledTimes(1);
    listener!(event);
    expect(onError).toHaveBeenLastCalledWith({
      owner: "match-session-storage",
      target: "recovery-session",
      operation: "read",
      name: "SecurityError",
    });
    expect(onChange).toHaveBeenCalledOnce();
    expect(JSON.stringify(onError.mock.calls)).not.toContain(
      session.sessionToken,
    );
    unsubscribe();
    expect(removeListener).toHaveBeenCalledWith("storage", listener);
  });
});

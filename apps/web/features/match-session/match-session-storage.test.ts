import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator, type Messages } from "use-intl/core";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import type {
  ApiCreateMatchResponse,
  ApiJoinMatchResponse,
  ApiLobbyPayload,
  ApiSidePayload,
} from "@netgrid/shared";
import {
  loadRecentSessions,
  loadStoredSession,
  parseRecoverableSessionFromStorage,
  persistSession,
  RECENT_SESSIONS_KEY,
  SESSION_STORAGE_KEY,
  serializeRecoverableSessionForStorage,
  updateSessionRecovery,
  type SessionInfo,
} from "../../app/session-recovery";
import de from "../../messages/de.json";
import deMaintenance from "../../messages/maintenance/de.json";
import { matchLifecycle } from "./match-lifecycle";
import { applyMatchMessage } from "./match-messages";
import { matchRecovery } from "./match-recovery";
import { createMatchSessionState } from "./match-session-state";
import { createMatchSessionStorage } from "./match-session-storage";
import { matchTransitions } from "./match-transitions";

const network = vi.hoisted(() => ({ postJson: vi.fn(), bootstrap: vi.fn() }));
vi.mock("../../lib/client-api", async (original) => ({
  ...(await original<typeof import("../../lib/client-api")>()),
  postJson: network.postJson,
  bootstrap: network.bootstrap,
}));

const session: SessionInfo = {
  matchId: "storage-match",
  side: "runner",
  sessionToken: "private-session-token",
  reconnectToken: "private-reconnect-token",
  webSocketUrl: "ws://example.invalid",
  displayName: "Alex",
};
const joined: ApiJoinMatchResponse = {
  opponentStatus: { side: "corp", connected: false },
  ...session,
  matchVersion: 1,
  isPublic: false,
};
const created: ApiCreateMatchResponse = {
  opponentStatus: { side: "runner", connected: false },
  matchId: "host-storage-match",
  hostSide: "corp",
  hostSessionToken: session.sessionToken,
  hostReconnectToken: session.reconnectToken,
  mode: "human_vs_human",
  matchVersion: 1,
  isPublic: false,
  webSocketUrl: session.webSocketUrl,
};
function sessionBinding(value: SessionInfo) {
  return { matchId: value.matchId, side: value.side, sessionToken: value.sessionToken,
    reconnectToken: value.reconnectToken, webSocketUrl: value.webSocketUrl };
}

function viewBinding(value: ApiLobbyPayload | ApiSidePayload) {
  return { matchId: value.matchId, side: value.side, matchVersion: value.matchVersion, matchStatus: value.matchStatus,
    ...("playerView" in value && value.playerView ? { playerView: {
      side: value.playerView.side, stateVersion: value.playerView.stateVersion, phase: value.playerView.phase,
      own: { credits: value.playerView.own.credits, clicks: value.playerView.own.clicks },
    } } : {}) };
}

const messages = { ...de, Maintenance: { ...de.Maintenance, ...deMaintenance } };
const noticeT = createTranslator<Messages, "Notices">({
  locale: "de",
  messages,
  namespace: "Notices",
});

type Failure = "getter" | "read" | "write" | "remove" | null;
function memoryArea() {
  const data = new Map<string, string>();
  const control = {
    failure: null as Failure,
    onWrite: () => {},
  };
  function check(operation: Exclude<Failure, "getter" | null>) {
    if (control.failure === operation)
      throw new DOMException(
        `Unavailable: ${session.sessionToken} ${session.reconnectToken}`,
        operation === "write" ? "QuotaExceededError" : "SecurityError",
      );
  }
  const storage: Storage = {
    get length() {
      return data.size;
    },
    clear() {
      check("remove");
      data.clear();
    },
    key(index) {
      return [...data.keys()][index] ?? null;
    },
    getItem(key) {
      check("read");
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      control.onWrite();
      check("write");
      data.set(key, value);
    },
    removeItem(key) {
      check("remove");
      data.delete(key);
    },
  };
  return { data, control, storage };
}
function browserStorage() {
  const tab = memoryArea();
  const local = memoryArea();
  const window = {};
  for (const [name, area] of [
    ["sessionStorage", tab],
    ["localStorage", local],
  ] as const)
    Object.defineProperty(window, name, {
      get() {
        if (area.control.failure === "getter")
          throw new DOMException(
            `Access denied: ${session.sessionToken}`,
            "SecurityError",
          );
        return area.storage;
      },
    });
  vi.stubGlobal("window", window);
  return {
    tab,
    local,
    unblock() {
      tab.control.failure = null;
      local.control.failure = null;
    },
  };
}
function lobby(
  active: SessionInfo = session,
  matchVersion = 1,
  matchStatus: ApiLobbyPayload["matchStatus"] = "ready_check",
): ApiLobbyPayload {
  return {
    matchId: active.matchId,
    side: active.side,
    matchVersion,
    matchStatus,
    isPublic: false,
    eventTail: [],
    opponentStatus: {
      side: active.side === "runner" ? "corp" : "runner",
      connected: false,
    },
  };
}
function setup(initial: SessionInfo | null = null) {
  const sessionState = createMatchSessionState();
  if (initial) {
    const binding = sessionState.setSession(initial);
    sessionState.acceptView(lobby(initial), binding);
  }
  const storage = createMatchSessionStorage(sessionState);
  const presentMatchStartLogo = vi.fn();
  const transitions = matchTransitions({
    sessionState,
    storage,
    presentMatchStartLogo,
  });
  const setNotice = vi.fn();
  const feedback = {
    noticeT,
    setNotice,
    confirmNotice: vi.fn(),
    localizedUserError: () => "rejected",
  };
  const closeSocket = vi.fn();
  const reconnectSocket = vi.fn();
  const setConnection = vi.fn();
  const setRecentSession = vi.fn();
  const setEntryTab = vi.fn();
  const recovery = matchRecovery({
    feedback,
    transitions,
    session: initial,
    recentSession: null,
    setRecentSession,
    setConnection,
    reconnectSocket,
    setRecoveryTabSelected: vi.fn(),
    selectStartTab: vi.fn(),
    setEntryTab,
    setJoinLinkInput: vi.fn(),
    setJoinMatchId: vi.fn(),
    setJoinToken: vi.fn(),
    setDisplayName: vi.fn(),
    reconnectInFlightRef: { current: false },
  });
  const lifecycle = matchLifecycle({
    feedback,
    transitions,
    session: initial,
    payload: null,
    closeSocket,
    setConnection,
    setRecentSession,
    setSeriesTransitioning: vi.fn(),
    setDismissedResultKey: vi.fn(),
    selectStartTab: vi.fn(),
    setEntryTab,
    setConfirmationDialog: vi.fn(),
    updateLocalAiPacingMode: vi.fn(),
    presentMatchStartLogo,
    canStartNextSeriesGame: false,
    seriesTransitioning: false,
    canCancelSimulation: false,
    isAiVsAiMatch: false,
  });
  return {
    sessionState,
    storage,
    transitions,
    recovery,
    lifecycle,
    closeSocket,
    reconnectSocket,
    setConnection,
    setNotice,
    setEntryTab,
    messages() {
      return {
        sessionState,
        storage,
        source: sessionState.captureSession(),
        onMatchNotice: vi.fn(),
        presentMatchStartLogo,
        setRecentSession,
        setUndoNotice: vi.fn(),
        setUndoPanelOpen: vi.fn(),
        setAiFailure: vi.fn(),
        localizedUserError: feedback.localizedUserError,
        clearPayments: vi.fn(),
        clearContinuation: vi.fn(),
        clearAiAdvance: vi.fn(),
      };
    },
  };
}

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("live session and recovery storage outcomes", () => {
  it("rebinds a provisional seat once and ignores delayed messages from its old socket", () => {
    browserStorage();
    const ui = setup();
    const binding = ui.sessionState.setSession(session);
    ui.storage.persist(session);
    const source = ui.messages();
    applyMatchMessage(
      {
        type: "random_side_assigned",
        payload: { matchId: session.matchId, side: "corp" },
      },
      source,
    );
    expect(ui.sessionState.isCurrent(binding)).toBe(false);
    applyMatchMessage(
      {
        type: "random_side_assigned",
        payload: { matchId: session.matchId, side: "runner" },
      },
      source,
    );
    expect(loadStoredSession()).toMatchObject({ ...session, side: "corp" });
    expect(ui.sessionState.getSnapshot().session?.side).toBe("corp");
  });

  it("resumes a provisional seat after an offline random side assignment", async () => {
    browserStorage();
    const ui = setup(session);
    network.postJson.mockResolvedValue({
      ...joined,
      side: "corp",
      previousLobbySide: "runner",
      opponentStatus: { side: "runner", connected: false },
      matchVersion: 2,
    });
    await ui.recovery.reconnect();
    expect(loadStoredSession()).toMatchObject({ ...session, side: "corp" });
    expect(ui.sessionState.getSnapshot().session?.side).toBe("corp");
    expect(ui.reconnectSocket).toHaveBeenCalledOnce();
  });

  it.each([
    ["host", "tab", "getter"],
    ["host", "tab", "write"],
    ["host", "local", "getter"],
    ["host", "local", "write"],
    ["join", "tab", "getter"],
    ["join", "tab", "write"],
    ["join", "local", "getter"],
    ["join", "local", "write"],
  ] as const)(
    "%s accepts its view when %s storage fails at %s, then retries persistence only",
    (kind, area, failure) => {
      const browser = browserStorage();
      browser[area].control.failure = failure;
      const ui = setup();
      const acceptedBeforeWrite: boolean[] = [];
      for (const target of [browser.tab, browser.local])
        target.control.onWrite = () => {
          const current = ui.sessionState.getSnapshot();
          acceptedBeforeWrite.push(Boolean(current.session && current.view));
        };

      expect(() =>
        kind === "host"
          ? ui.transitions.openHost(created, "Alex")
          : ui.transitions.openJoined(joined, "Alex"),
      ).not.toThrow();
      const accepted = ui.sessionState.getSnapshot();
      expect(accepted.session?.matchId).toBe(
        kind === "host" ? created.matchId : joined.matchId,
      );
      expect(accepted.view?.matchId).toBe(accepted.session?.matchId);
      expect(acceptedBeforeWrite).not.toContain(false);
      expect(ui.storage.getSnapshot().issues).toContainEqual(
        expect.objectContaining({
          target: area === "tab" ? "tab-session" : "recovery-session",
          operation: "write",
          name: failure === "getter" ? "SecurityError" : "QuotaExceededError",
        }),
      );
      const diagnostic = JSON.stringify(ui.storage.getSnapshot());
      expect(diagnostic).not.toContain(session.sessionToken);
      expect(diagnostic).not.toContain(session.reconnectToken);

      const stateChange = vi.fn();
      const unsubscribe = ui.sessionState.subscribe(stateChange);
      browser.unblock();
      ui.storage.retry();
      unsubscribe();
      expect(loadStoredSession()).toMatchObject(sessionBinding(accepted.session!));
      expect(ui.storage.getSnapshot().issues).toEqual([]);
      expect(ui.sessionState.getSnapshot().session).toMatchObject(sessionBinding(accepted.session!));
      expect(ui.sessionState.getSnapshot().view).toMatchObject(viewBinding(accepted.view!));
      expect(stateChange).not.toHaveBeenCalled();
      expect(network.postJson).not.toHaveBeenCalled();
    },
  );

  it("retries a failed save with the currently accepted credentials and view", () => {
    const browser = browserStorage();
    browser.tab.control.failure = browser.local.control.failure = "write";
    const ui = setup();
    ui.transitions.openJoined(joined, "Alex");
    const renewed: SessionInfo = {
      ...session,
      sessionToken: "renewed-session",
      reconnectToken: "renewed-reconnect",
    };
    const binding = ui.sessionState.setSession(renewed);
    const currentView = lobby(renewed, 7, "countdown");
    ui.sessionState.acceptView(currentView, binding);
    browser.unblock();
    ui.storage.retry();
    expect(loadStoredSession()).toMatchObject(sessionBinding(renewed));
    expect(loadRecentSessions()[0]?.matchStatus).toBe("countdown");
    expect(ui.sessionState.getSnapshot().view).toMatchObject(viewBinding(currentView));
    expect(ui.storage.getSnapshot().issues).toEqual([]);
  });

  it("does not write an obsolete pending save over another active session", () => {
    const browser = browserStorage();
    browser.tab.control.failure = browser.local.control.failure = "write";
    const ui = setup();
    ui.transitions.openJoined(joined, "Alex");
    browser.unblock();
    const other = {
      ...session,
      matchId: "selected-later",
      sessionToken: "later-session",
    };
    ui.sessionState.setSession(other);
    expect(persistSession(other)).toEqual({ ok: true });
    ui.storage.retry();
    expect(loadStoredSession()).toMatchObject(sessionBinding(other));
    expect(ui.sessionState.getSnapshot().session).toMatchObject(sessionBinding(other));
    expect(ui.storage.getSnapshot().issues).toEqual([]);
  });

  it.each(["both stores", "recovery store"] as const)(
    "replaces a failed credential save in %s with terminal cleanup instead of resurrecting the match",
    (failedStore) => {
      const browser = browserStorage();
      const ui = setup();
      ui.transitions.openJoined(joined, "Alex");
      browser.tab.control.failure =
        failedStore === "both stores" ? "write" : null;
      browser.local.control.failure = "write";
      ui.transitions.openJoined(
        {
          ...joined,
          sessionToken: "renewed-session",
          reconnectToken: "renewed-reconnect",
          matchVersion: 2,
        },
        "Alex",
      );
      expect(
        JSON.parse(browser.tab.storage.getItem(SESSION_STORAGE_KEY)!),
      ).toMatchObject({
        sessionToken:
          failedStore === "both stores"
            ? session.sessionToken
            : "renewed-session",
      });
      expect(
        parseRecoverableSessionFromStorage(
          browser.local.storage.getItem("netgrid.recovery.v1"),
        )?.sessionToken,
      ).toBe(session.sessionToken);
      expect(ui.storage.getSnapshot().issues.length).toBeGreaterThan(0);
      browser.tab.control.failure = browser.local.control.failure = "remove";
      const terminal = lobby(session, 3, "cancelled");
      applyMatchMessage(
        { type: "lobby_update", payload: terminal },
        ui.messages(),
      );
      expect(ui.sessionState.getSnapshot().view).toMatchObject(viewBinding(terminal));
      expect(ui.storage.getSnapshot().issues).toContainEqual(
        expect.objectContaining({ operation: "remove" }),
      );
      browser.unblock();
      ui.storage.retry();
      expect(loadStoredSession()).toBeNull();
      expect(loadRecentSessions()).toEqual([]);
      expect(ui.sessionState.getSnapshot().view).toMatchObject(viewBinding(terminal));
      expect(ui.storage.getSnapshot().issues).toEqual([]);
    },
  );

  it("uses a newer terminal view even when retry was queued for an active session", () => {
    const browser = browserStorage();
    browser.tab.control.failure = browser.local.control.failure = "write";
    const ui = setup();
    ui.transitions.openJoined(joined, "Alex");
    const terminal = lobby(session, 2, "cancelled");
    ui.sessionState.acceptView(terminal, ui.sessionState.captureSession());
    browser.unblock();
    ui.storage.retry();
    expect(loadStoredSession()).toBeNull();
    expect(loadRecentSessions()).toEqual([]);
    expect(ui.sessionState.getSnapshot().view).toMatchObject(viewBinding(terminal));
    expect(ui.storage.getSnapshot().issues).toEqual([]);
  });

  it("retains failed cleanup of a finished match when another match is saved successfully", () => {
    const browser = browserStorage();
    const older = { ...session, matchId: "older-recent" };
    expect(persistSession(older)).toEqual({ ok: true });
    expect(persistSession(session)).toEqual({ ok: true });
    const ui = setup(session);
    browser.local.control.failure = "write";
    const terminal = lobby(session, 2, "cancelled");
    applyMatchMessage(
      { type: "lobby_update", payload: terminal },
      ui.messages(),
    );
    expect(loadStoredSession()).toBeNull();
    expect(ui.storage.getSnapshot().issues).toContainEqual(
      expect.objectContaining({
        target: "recent-sessions",
        operation: "write",
      }),
    );

    browser.unblock();
    const next = {
      ...joined,
      matchId: "new-current-match",
      sessionToken: "new-current-token",
    };
    ui.transitions.openJoined(next, "Alex");
    const obsoleteStillStored = loadRecentSessions().some(
      (entry) => entry.matchId === session.matchId,
    );
    const cleanupStillReported = ui.storage
      .getSnapshot()
      .issues.some((issue) => issue.target === "recent-sessions");
    expect(obsoleteStillStored && !cleanupStillReported).toBe(false);
    ui.storage.retry();
    expect(loadStoredSession()).toMatchObject({
      matchId: next.matchId,
      sessionToken: next.sessionToken,
    });
    expect(loadRecentSessions().map((entry) => entry.matchId)).toEqual([
      next.matchId,
      older.matchId,
    ]);
    expect(ui.storage.getSnapshot().issues).toEqual([]);
    expect(ui.sessionState.getSnapshot().session?.matchId).toBe(next.matchId);
  });

  it.each(["same", "foreign"] as const)(
    "an old cleanup retry cannot delete a later %s session",
    (kind) => {
      const browser = browserStorage();
      const ui = setup(session);
      expect(ui.storage.persist(session)).toEqual({ ok: true });
      browser.tab.control.failure = browser.local.control.failure = "remove";
      expect(ui.storage.clear(session).ok).toBe(false);
      expect(ui.storage.removeRecent(session).ok).toBe(false);
      ui.sessionState.setSession(null);
      const next = {
        ...session,
        matchId: kind === "same" ? session.matchId : "foreign-match",
        sessionToken: "new-opening-session",
        reconnectToken: "new-opening-reconnect",
      };
      browser.unblock();
      expect(persistSession(next)).toEqual({ ok: true });
      ui.sessionState.setSession(next);
      ui.storage.retry();
      expect(loadStoredSession()).toMatchObject(sessionBinding(next));
      expect(loadRecentSessions().map((entry) => entry.matchId)).toEqual([
        next.matchId,
      ]);
      expect(ui.storage.getSnapshot().issues).toEqual([]);
    },
  );

  it("preserves another tab's renewed recovery and recent entry before its storage event arrives", () => {
    const browser = browserStorage();
    expect(persistSession(session)).toEqual({ ok: true });
    const ui = setup(session);
    browser.tab.control.failure = browser.local.control.failure = "remove";
    ui.lifecycle.leaveMatch();
    expect(ui.sessionState.getSnapshot().session).toBeNull();
    expect(ui.storage.getSnapshot().issues.length).toBeGreaterThan(0);

    browser.unblock();
    const current = {
      ...joined,
      matchId: "current-match-b",
      sessionToken: "current-b-session",
      reconnectToken: "current-b-reconnect",
    };
    ui.transitions.openJoined(current, "Alex");
    const renewedElsewhere: SessionInfo = {
      ...session,
      displayName: "Alex erneuert",
      sessionToken: "other-tab-session",
      reconnectToken: "other-tab-reconnect",
    };
    // Another tab only changes the shared localStorage; this tab's session
    // and its event callback have not observed that renewal yet.
    browser.local.storage.setItem(
      "netgrid.recovery.v1",
      serializeRecoverableSessionForStorage(renewedElsewhere),
    );
    expect(
      updateSessionRecovery(renewedElsewhere, { matchStatus: "active" }),
    ).toEqual({ ok: true });
    expect(ui.sessionState.getSnapshot().session?.matchId).toBe(
      current.matchId,
    );

    ui.storage.retry();
    expect(
      parseRecoverableSessionFromStorage(
        browser.local.storage.getItem("netgrid.recovery.v1"),
      ),
    ).toMatchObject(sessionBinding(renewedElsewhere));
    expect(
      loadRecentSessions().find((entry) => entry.matchId === session.matchId),
    ).toMatchObject({
      displayName: renewedElsewhere.displayName,
      matchStatus: "active",
    });
    expect(loadStoredSession()).toMatchObject({
      matchId: current.matchId,
      sessionToken: current.sessionToken,
    });
    expect(ui.sessionState.getSnapshot().session?.matchId).toBe(
      current.matchId,
    );
    expect(ui.storage.getSnapshot().issues).toEqual([]);
  });

  it("an active state update replaces failed terminal cleanup and saves current credentials", () => {
    const browser = browserStorage();
    expect(persistSession(session)).toEqual({ ok: true });
    const ui = setup(session);
    browser.tab.control.failure = "remove";
    const terminal = lobby(session, 2, "cancelled");
    applyMatchMessage(
      { type: "lobby_update", payload: terminal },
      ui.messages(),
    );
    expect(ui.storage.getSnapshot().issues).toContainEqual(
      expect.objectContaining({ target: "tab-session", operation: "remove" }),
    );
    expect(browser.local.storage.getItem("netgrid.recovery.v1")).toBeNull();
    const renewed = {
      ...session,
      sessionToken: "active-session-renewal",
      reconnectToken: "active-reconnect-renewal",
    };
    ui.sessionState.setSession(renewed);
    const active: ApiSidePayload = {
      matchId: renewed.matchId,
      side: renewed.side,
      matchVersion: 3,
      matchStatus: "active",
      isPublic: false,
      opponentStatus: { side: "corp", connected: true },
      playerView: buildMatchPlayerOffer(
        getPlayerView(
          createGameAfterSetup({ seed: "storage-active-resume" }),
          renewed.side,
        ),
      ),
    };
    browser.unblock();
    applyMatchMessage({ type: "state_update", payload: active }, ui.messages());
    expect(ui.sessionState.getSnapshot().view).toMatchObject(viewBinding(active));
    expect(loadStoredSession()).toMatchObject(sessionBinding(renewed));
    expect(
      parseRecoverableSessionFromStorage(
        browser.local.storage.getItem("netgrid.recovery.v1"),
      ),
    ).toMatchObject(sessionBinding(renewed));
    expect(loadRecentSessions()[0]?.matchStatus).toBe("active");
    expect(ui.storage.getSnapshot().issues).toEqual([]);
    ui.storage.retry();
    expect(loadStoredSession()).toMatchObject(sessionBinding(renewed));
    expect(ui.sessionState.getSnapshot().view).toMatchObject(viewBinding(active));
    expect(network.postJson).not.toHaveBeenCalled();
  });

  it("keeps bootstrap's accepted view when storage becomes unavailable after the response", async () => {
    const browser = browserStorage();
    expect(persistSession(session)).toEqual({ ok: true });
    const ui = setup();
    let respond!: (view: ApiLobbyPayload) => void;
    network.bootstrap.mockReturnValue(
      new Promise<ApiLobbyPayload>((resolve) => {
        respond = resolve;
      }),
    );
    const restore = ui.recovery.restoreOnStart(
      new URL("https://example.invalid"),
    );
    const accepted = lobby();
    browser.tab.control.failure = browser.local.control.failure = "write";
    respond(accepted);
    await expect(restore).resolves.toBeUndefined();
    expect(ui.sessionState.getSnapshot().view).toMatchObject(viewBinding(accepted));
    expect(ui.storage.getSnapshot().issues.length).toBeGreaterThan(0);
    expect(network.postJson).not.toHaveBeenCalled();
  });

  it("reconnects the socket with renewed credentials even if their persistence fails", async () => {
    const browser = browserStorage();
    const ui = setup(session);
    browser.tab.control.failure = browser.local.control.failure = "getter";
    const renewed = {
      ...joined,
      sessionToken: "reconnected-session",
      reconnectToken: "reconnected-recovery",
      matchVersion: 2,
    };
    network.postJson.mockResolvedValue(renewed);
    await expect(ui.recovery.reconnect()).resolves.toBeUndefined();
    expect(ui.sessionState.getSnapshot().session).toMatchObject({
      matchId: renewed.matchId, side: renewed.side, sessionToken: renewed.sessionToken,
      reconnectToken: renewed.reconnectToken,
    });
    expect(ui.sessionState.getSnapshot().view?.matchVersion).toBe(2);
    expect(ui.reconnectSocket).toHaveBeenCalledOnce();
    expect(ui.storage.getSnapshot().issues.length).toBeGreaterThan(0);
    browser.unblock();
    ui.storage.retry();
    expect(loadStoredSession()).toMatchObject({ matchId: renewed.matchId, side: renewed.side, sessionToken: renewed.sessionToken, reconnectToken: renewed.reconnectToken });
    expect(network.postJson).toHaveBeenCalledOnce();
  });

  it("acknowledges cancellation and closes the socket even when terminal cleanup fails", async () => {
    const browser = browserStorage();
    expect(persistSession(session)).toEqual({ ok: true });
    const ui = setup(session);
    browser.tab.control.failure = browser.local.control.failure = "remove";
    const terminal = lobby(session, 2, "cancelled");
    network.postJson.mockResolvedValue({ ok: true, actorPayload: terminal });
    await expect(ui.lifecycle.cancelMatchLifecycle()).resolves.toBeUndefined();
    expect(ui.sessionState.getSnapshot().view).toBeNull();
    expect(ui.sessionState.getSnapshot().session).toBeNull();
    expect(ui.setEntryTab).toHaveBeenLastCalledWith("play");
    expect(ui.closeSocket).toHaveBeenCalledOnce();
    expect(ui.setConnection).toHaveBeenLastCalledWith("offline");
    expect(ui.setNotice).toHaveBeenLastCalledWith(de.Notices.lobbyCancelled, "information");
    expect(ui.storage.getSnapshot().issues.length).toBeGreaterThan(0);
    browser.unblock();
    ui.storage.retry();
    expect(loadStoredSession()).toBeNull();
  });

  it("completes leaving despite storage failure and never retries the superseded save", async () => {
    const browser = browserStorage();
    expect(persistSession(session)).toEqual({ ok: true });
    const ui = setup(session);
    browser.tab.control.failure = browser.local.control.failure = "getter";
    expect(ui.storage.persist(session).ok).toBe(false);
    network.postJson.mockResolvedValue({
      ok: true,
      actorPayload: lobby(session, 2, "pending"),
    });
    await expect(ui.lifecycle.leaveMatchLifecycle()).resolves.toBeUndefined();
    expect(ui.sessionState.getSnapshot().session).toBeNull();
    expect(ui.sessionState.getSnapshot().view).toBeNull();
    expect(ui.closeSocket).toHaveBeenCalledOnce();
    expect(ui.setEntryTab).toHaveBeenLastCalledWith("play");
    expect(ui.setNotice).toHaveBeenLastCalledWith(de.Notices.lobbyLeftInactive, "information");
    expect(ui.storage.getSnapshot().issues.length).toBeGreaterThan(0);
    browser.unblock();
    ui.storage.retry();
    expect(loadStoredSession()).toBeNull();
    expect(loadRecentSessions()).toEqual([]);
    expect(browser.tab.data.has(SESSION_STORAGE_KEY)).toBe(false);
    expect(browser.local.data.has(RECENT_SESSIONS_KEY)).toBe(false);
    expect(ui.storage.getSnapshot().issues).toEqual([]);
    expect(ui.sessionState.getSnapshot().session).toBeNull();
  });

  it("returns a failed read without exposing credentials and restores the readable identity on retry", () => {
    const browser = browserStorage();
    expect(persistSession(session)).toEqual({ ok: true });
    const ui = setup();
    browser.local.control.failure = "read";
    expect(ui.storage.readStored()).toMatchObject({
      ok: false,
      issue: { operation: "read" },
    });
    expect(ui.storage.getSnapshot().storedSession).toEqual({ status: "error" });
    const diagnostic = JSON.stringify(ui.storage.getSnapshot());
    expect(diagnostic).not.toContain(session.sessionToken);
    expect(diagnostic).not.toContain(session.reconnectToken);
    browser.unblock();
    ui.storage.retry();
    expect(ui.storage.getSnapshot()).toEqual({
      issues: [],
      storedSession: {
        status: "ready",
        value: { matchId: session.matchId, side: session.side },
      },
    });
  });
});

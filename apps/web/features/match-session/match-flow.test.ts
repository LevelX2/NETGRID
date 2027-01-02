import { applyMatchMessage } from "./match-messages";
import { fromInitialResponse, fromJoinedResponse } from "../../lib/client-api";
import { isCurrentAiFailure, mergeAiFailure } from "./ai-failure";
import {
  createGameAfterSetup,
  getPlayerView,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { createTranslator, type Messages } from "use-intl/core";
import {
  DEFAULT_RULES_FORMAT,
  type ApiCreateMatchResponse,
  type ApiJoinMatchResponse,
  type ApiSidePayload,
  type ApiLobbyPayload,
} from "@netgrid/shared";
import de from "../../messages/de.json";
import deMaintenance from "../../messages/maintenance/de.json";
import { deriveMatchStart } from "../../app/match-start";
import type { RecentSessionInfo, SessionInfo } from "../../app/session-recovery";
import { matchEntry } from "./match-entry";
import { matchTransitions } from "./match-transitions";
import { matchRecovery } from "./match-recovery";
import { matchLifecycle } from "./match-lifecycle";
import { createMatchSessionState } from "./match-session-state";
import { createMatchSessionStorage } from "./match-session-storage";
import { createMatchEntryRequests } from "./match-entry-request";
import type { ConfirmationDialogRequest } from "../app-shell/ConfirmationDialog";

const io = vi.hoisted(() => ({
  postJson: vi.fn(),
  bootstrap: vi.fn(),
  persistSession: vi.fn(),
  loadStoredSession: vi.fn(),
  removeRecentSession: vi.fn(),
  clearStoredSession: vi.fn(),
  updateSessionRecovery: vi.fn(),
  readLocalStorage: vi.fn(),
  loadRecentSession: vi.fn(),
  accountMatches: vi.fn(),
  accountRejoin: vi.fn(),
}));
vi.mock("../../lib/client-api", async (original) => ({
  ...(await original<typeof import("../../lib/client-api")>()),
  postJson: io.postJson,
  bootstrap: io.bootstrap,
}));
vi.mock("../../app/session-recovery", async (original) => ({
  ...(await original<typeof import("../../app/session-recovery")>()),
  ...io,
  loadRecentSession: io.loadRecentSession,
}));
vi.mock("../account/account-client", async (original) => ({
  ...(await original<typeof import("../account/account-client")>()),
  loadAccountActiveMatches: io.accountMatches,
  rejoinAccountMatch: io.accountRejoin,
}));
vi.mock("../../lib/local-storage", () => ({
  readLocalStorage: io.readLocalStorage,
}));
const session: SessionInfo = {
  matchId: "example",
  side: "runner",
  sessionToken: "old",
  reconnectToken: "test",
  webSocketUrl: "ws://example.invalid",
  displayName: "Alex",
};
const joined: ApiJoinMatchResponse = {
  opponentStatus: { side: "corp", connected: false },
  ...session,
  matchVersion: 1,
  isPublic: false,
  sessionToken: "renewed",
};
const created: ApiCreateMatchResponse = {
  opponentStatus: { side: "runner", connected: false },
  matchId: "next",
  matchVersion: 1,
  hostSide: "corp",
  mode: "human_vs_human",
  isPublic: false,
  hostSessionToken: "host",
  hostReconnectToken: "return",
  webSocketUrl: session.webSocketUrl,
};
const playerView = buildMatchPlayerOffer(
  getPlayerView(createGameAfterSetup({ seed: "match-flow" }), "runner"),
);
const active: ApiSidePayload = {
  matchId: session.matchId,
  side: session.side,
  matchVersion: 1,
  isPublic: false,
  matchStatus: "active",
  playerView,
  opponentStatus: { side: "corp", connected: true },
};
function sessionBinding(value: SessionInfo) {
  return { matchId: value.matchId, side: value.side, sessionToken: value.sessionToken, reconnectToken: value.reconnectToken };
}

function boardBinding(value: ApiSidePayload) {
  return { matchId: value.matchId, side: value.side, matchVersion: value.matchVersion, matchStatus: value.matchStatus,
    playerView: { side: value.playerView.side, stateVersion: value.playerView.stateVersion, phase: value.playerView.phase,
      own: { credits: value.playerView.own.credits, clicks: value.playerView.own.clicks, agendaPoints: value.playerView.own.agendaPoints } } };
}

const messages = { ...de, Maintenance: { ...de.Maintenance, ...deMaintenance } };
const noticeT = createTranslator<Messages, "Notices">({
  locale: "de",
  messages,
  namespace: "Notices",
});
const gameT = createTranslator<Messages, "Board.page">({
  locale: "de",
  messages,
  namespace: "Board.page",
});
beforeEach(() => {
  vi.resetAllMocks();
  io.readLocalStorage.mockReturnValue(null);
  io.loadStoredSession.mockReturnValue(null);
  io.loadRecentSession.mockReturnValue(null);
  io.persistSession.mockReturnValue({ ok: true });
  io.updateSessionRecovery.mockReturnValue({ ok: true });
  io.clearStoredSession.mockReturnValue({ ok: true });
  io.removeRecentSession.mockReturnValue({ ok: true });
});

function setup(
  initial: SessionInfo | null = session,
  view = active,
  canStartNextSeriesGame = true,
  authenticated = false,
  recentSession: RecentSessionInfo | null = null,
) {
  const sessionState = createMatchSessionState();
  const binding = sessionState.setSession(initial);
  if (initial) sessionState.acceptView(view, binding);
  const { sessionRef } = sessionState;
  const presentMatchStartLogo = vi.fn(),
    setNotice = vi.fn(),
    confirmNotice = vi.fn(),
    reconnectSocket = vi.fn(),
    selectStartTab = vi.fn(),
    setJoinToken = vi.fn(),
    closeSocket = vi.fn(),
    setConfirmationDialog =
      vi.fn<(dialog: ConfirmationDialogRequest) => void>();
  const transitions = matchTransitions({
    sessionState,
    storage: createMatchSessionStorage(sessionState),
    presentMatchStartLogo,
  });
  const common = {
    session: initial,
    transitions,
    setConnection: vi.fn(),
    setRecentSession: vi.fn(),
    setEntryTab: vi.fn(),
    selectStartTab,
    feedback: {
      noticeT,
      setNotice,
      confirmNotice,
      localizedUserError: () => "rejected",
    },
  };
  const accountBinding = {
    current: {
      accountId: authenticated ? "lui-account" : null,
      csrfToken: "fixture-csrf",
    },
  };
  const requests = createMatchEntryRequests({
    sessionState,
    account: () => accountBinding.current,
    setPending: vi.fn(),
  });
  const recovery = matchRecovery({
    ...common,
    reconnectSocket,
    setRecoveryTabSelected: vi.fn(),
    setJoinLinkInput: vi.fn(),
    setJoinMatchId: vi.fn(),
    setJoinToken,
    setDisplayName: vi.fn(),
    recentSession,
    reconnectInFlightRef: { current: false },
    ...(authenticated
      ? { accountRecovery: { requests, displayName: "Lui" } }
      : {}),
  });
  const lifecycle = matchLifecycle({
    ...common,
    ...(authenticated ? {accountCsrfToken:"csrf-a"} : {}),
    payload: view,
    closeSocket,
    setSeriesTransitioning: vi.fn(),
    setDismissedResultKey: vi.fn(),
    setConfirmationDialog,
    updateLocalAiPacingMode: vi.fn(),
    presentMatchStartLogo,
    canStartNextSeriesGame,
    seriesTransitioning: false,
    canCancelSimulation: false,
    isAiVsAiMatch: false,
  });
  return {
    common,
    accountBinding,
    transitions,
    sessionState,
    sessionRef,
    setNotice,
    confirmNotice,
    reconnectSocket,
    selectStartTab,
    setJoinToken,
    closeSocket,
    setConfirmationDialog,
    recovery,
    lifecycle,
    presentMatchStartLogo,
  };
}

describe("account-owned startup recovery", () => {
  it("does not display or reconnect a saved match belonging to another account", async () => {
    const ui = setup(null, active, true, true);
    io.loadStoredSession.mockReturnValue(session);
    io.accountMatches.mockResolvedValue({ matches: [] });
    await ui.recovery.restoreOnStart(new URL("https://example.invalid"));
    expect(ui.sessionRef.current).toBeNull();
    expect(io.accountRejoin).not.toHaveBeenCalled();
    expect(io.bootstrap).not.toHaveBeenCalled();
    expect(io.postJson).not.toHaveBeenCalled();
    expect(io.persistSession).not.toHaveBeenCalled();
    expect(io.clearStoredSession).not.toHaveBeenCalled();
  });

  it("routes an interrupted owned old session to My Games without a unilateral reconnect", async () => {
    const ui = setup(null, active, true, true);
    io.loadStoredSession.mockReturnValue(session);
    io.accountMatches.mockResolvedValue({
      matches: [
        {
          matchId: session.matchId,
          matchInterruption: { status: "interrupted", reason: "offline" },
        },
      ],
    });
    await ui.recovery.restoreOnStart(new URL("https://example.invalid"));
    expect(ui.common.setEntryTab).toHaveBeenCalledWith("recent");
    expect(io.accountRejoin).not.toHaveBeenCalled();
    expect(io.bootstrap).not.toHaveBeenCalled();
    expect(ui.sessionRef.current).toBeNull();
  });
  it("restores an owned game using the account's current name and new server credentials", async () => {
    const ui = setup(null, active, true, true);
    io.loadStoredSession.mockReturnValue(session);
    io.accountMatches.mockResolvedValue({
      matches: [{ matchId: session.matchId }],
    });
    io.accountRejoin.mockResolvedValue(joined);
    await ui.recovery.restoreOnStart(new URL("https://example.invalid"));
    expect(io.accountRejoin).toHaveBeenCalledWith({
      matchId: session.matchId,
      csrfToken: "fixture-csrf",
    });
    expect(ui.sessionRef.current).toMatchObject({
      displayName: "Lui", matchId: joined.matchId, side: joined.side,
      sessionToken: joined.sessionToken, reconnectToken: joined.reconnectToken,
    });
    expect(io.bootstrap).not.toHaveBeenCalled();
    expect(io.postJson).not.toHaveBeenCalled();
    expect(ui.reconnectSocket).toHaveBeenCalledOnce();
  });

  it("leaves stored credentials untouched when ownership cannot be checked", async () => {
    const ui = setup(null, active, true, true);
    io.loadStoredSession.mockReturnValue(session);
    io.accountMatches.mockRejectedValue(new Error("network"));
    await ui.recovery.restoreOnStart(new URL("https://example.invalid"));
    expect(ui.sessionRef.current).toBeNull();
    expect(io.accountRejoin).not.toHaveBeenCalled();
    expect(ui.setNotice).toHaveBeenCalledWith("");
    expect(ui.common.setEntryTab).toHaveBeenCalledWith("recent");
    expect(io.clearStoredSession).not.toHaveBeenCalled();
  });

  it("discards a delayed ownership response after an account switch", async () => {
    const ui = setup(null, active, true, true);
    io.loadStoredSession.mockReturnValue(session);
    let resolve!: (value: unknown) => void;
    io.accountMatches.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const restore = ui.recovery.restoreOnStart(
      new URL("https://example.invalid"),
    );
    ui.accountBinding.current = {
      accountId: "levelx2-account",
      csrfToken: "other-csrf",
    };
    resolve({ matches: [{ matchId: session.matchId }] });
    await restore;
    expect(ui.sessionRef.current).toBeNull();
    expect(io.accountRejoin).not.toHaveBeenCalled();
    expect(io.persistSession).not.toHaveBeenCalled();
  });
});

describe("lobby invitation renewal", () => {
  it("ignores an invitation arriving after a session change", async () => {
    const ui = setup();
    ui.sessionState.acceptView(
      {
        matchId: session.matchId,
        side: session.side,
        matchVersion: 2,
        matchStatus: "pending",
        isPublic: false,
        eventTail: [],
        opponentStatus: joined.opponentStatus,
      },
      ui.sessionState.captureSession(),
    );
    io.postJson.mockResolvedValue({
      joinUrl: "https://example.invalid/invite",
    });
    const request = ui.lifecycle.renewJoinLink();
    expect(io.postJson).toHaveBeenCalledOnce();
    ui.sessionState.setSession(null);
    await expect(request).resolves.toBeUndefined();
  });
});

describe("entering a match", () => {
  function entry() {
    const ui = setup(null);
    const preferences = {
      schemaVersion: "netgrid-account-match-start-preferences-v1",
      playMode: "human_vs_human",
      humanSideSelection: "corp",
      humanAiSideSelection: "runner",
      matchFormat: "rules_match",
      seriesGamesPlanned: 2,
      matchCardPool: "originalset",
      rulesFormatId: DEFAULT_RULES_FORMAT,
      traceRulesProfile: "modern_open",
      runnerDifficulty: "normal",
      corpDifficulty: "normal",
      aiDeckPolicy: "selected",
      countdownSeconds: 3,
      playerClockMode: "player_clock",
      playerClockMinutes: 10,
      playerClockGraceSeconds: 5,
      playerClockGraceReset: "action",
    } as const;
    const deckPairPayload = vi.fn(async () => ({
      runnerDeckSnapshotId: "runner-deck",
      corpDeckSnapshotId: "corp-deck",
    }));
    const accountBinding = { accountId: null, csrfToken: "" };
    const options: Parameters<typeof matchEntry>[0] = {
      feedback: ui.common.feedback,
      onMatchStartNotice: vi.fn(),
      transitions: ui.transitions,
      requests: createMatchEntryRequests({
        sessionState: ui.sessionState,
        account: () => accountBinding,
        setPending: vi.fn(),
      }),
      accountSession: { account: null, csrfToken: "" },
      gameT,
      locale: "de",
      displayName: "Alex",
      rememberDisplayName: vi.fn(() => true),
      setupPreferencesStatus: "ready",
      seed: "example",
      setSeed: vi.fn(),
      deckPairPayload,
      host: {
        ...preferences,
        deckSelectionInvalid: false,
        standardDeckCatalogBlocksStart: false,
        accountMatchStartPreferencesLoadedFor: null,
        currentAccountMatchStartPreferences: preferences,
        accountMatchStartPreferencesBaselineRef: { current: null },
        matchStart: deriveMatchStart(preferences),
        aiTraceStartMode: "off",
        isPublic: false,
        replayChoice: {value: "private", change: () => {}},
        spectatorsAllowed: true,
        lobbySetup: {
          options: { access: "private", tags: [] },
          pin: "",
          setPin: vi.fn(),
          setOptions: vi.fn(),
        },
        effectiveStartMatchFormat: "rules_match",
        effectiveAgendaTarget: 7,
        gameMode: "human_vs_human",
        aiDeckPolicyUsesPrimaryDeckSlots: true,
        testSetupMode: false,
        useSecondaryDeckSlots: false,
      },
      join: {
        closeSocket: ui.closeSocket,
        setEntryTab: vi.fn(),
        setActiveMatchWorkspace: vi.fn(),
        refreshOpenLanMatches: vi.fn(),
        replayChoice: {value: "private", change: () => {}},
        joinMatchIdTrimmed: "example",
        joinTokenTrimmed: "invite",
        canJoinViaOpenLan: false,
      },
    };
    return { ...ui, options, deckPairPayload };
  }
  it("creates the host lobby with the selected decks and clock while waiting for the second player", async () => {
    const ui = entry();
    io.postJson.mockResolvedValue({ ...created, pendingDeckHandshake: true });
    await matchEntry(ui.options).createMatch();
    expect(io.postJson).toHaveBeenCalledWith(
      "/api/matches",
      expect.objectContaining({
        participantADecks: {
          runnerDeckSnapshotId: "runner-deck",
          corpDeckSnapshotId: "corp-deck",
        },
        settings: expect.objectContaining({
          playerClock: {
            mode: "player_clock",
            startingTimeMs: 600000,
            gracePeriodMs: 5000,
            graceReset: "action",
          },
        }),
      }),
    );
    expect(ui.sessionRef.current?.side).toBe("corp");
    expect(ui.sessionState.getSnapshot().view).toEqual(
      expect.objectContaining({
        pendingDeckHandshake: expect.objectContaining({ required: true }),
      }),
    );
    expect(ui.sessionState.getSnapshot().view).not.toHaveProperty("playerView");
    expect(ui.presentMatchStartLogo).not.toHaveBeenCalled();
  });
  it("refuses to create a match with an unavailable deck", async () => {
    const ui = entry();
    ui.options.host.deckSelectionInvalid = true;
    await matchEntry(ui.options).createMatch();
    expect(io.postJson).not.toHaveBeenCalled();
    expect(ui.setNotice).toHaveBeenLastCalledWith(de.Notices.deckNotReady);
  });
  it("joins as the second participant and displays only the offered player view", async () => {
    const ui = entry();
    io.postJson.mockResolvedValue({ ...joined, playerView });
    await matchEntry(ui.options).joinMatch();
    expect(ui.deckPairPayload).toHaveBeenCalledWith(
      "participant_b",
      undefined, // The server owns the private seed for a human match.
    );
    expect(ui.sessionState.getSnapshot().view).toMatchObject({
      matchId: joined.matchId, matchVersion: joined.matchVersion, side: "runner",
      playerView: { side: "runner", stateVersion: playerView.stateVersion, phase: playerView.phase,
        own: { credits: playerView.own.credits, clicks: playerView.own.clicks } },
    });
  });
  it("does not replace the view or store a session after a rejected join", async () => {
    const ui = entry();
    io.postJson.mockResolvedValue({ error: { code: "rejected" } });
    await matchEntry(ui.options).joinMatch();
    expect(ui.setNotice).toHaveBeenLastCalledWith("rejected");
    expect(ui.sessionState.getSnapshot().view).toBeNull();
    expect(io.persistSession).not.toHaveBeenCalled();
  });
});

describe("recovering a match", () => {
  it("stays out of the join form if the saved session disappears before resume", async () => {
    const ui = setup(null, active, true, false, {
      matchId: session.matchId,
      side: session.side,
      displayName: session.displayName,
      savedAt: "2026-12-30T12:00:00Z",
    });
    await ui.recovery.resumeRecentSession();
    expect(ui.setNotice).toHaveBeenCalledWith(de.Notices.recentSessionUnavailable);
    expect(ui.selectStartTab).not.toHaveBeenCalled();
    expect(io.bootstrap).not.toHaveBeenCalled();
    expect(io.postJson).not.toHaveBeenCalled();
  });

  it.each([
    ["display-name", "readLocalStorage"],
    ["session", "loadStoredSession"],
    ["recent-sessions", "loadRecentSession"],
  ] as const)(
    "reports a %s storage failure before changing the selected match and can retry",
    async (stage, reader) => {
      const ui = setup(null);
      io[reader].mockImplementationOnce(() => {
        throw new DOMException("denied", "SecurityError");
      });
      const url = new URL(
        "https://example.invalid/?matchId=next&joinToken=invite",
      );
      const result = await ui.recovery.restoreOnStart(url);
      expect(result).toMatchObject({
        kind: "storage-error",
        operation: "load",
        stage,
        name: "SecurityError",
      });
      expect(ui.sessionRef.current).toBeNull();
      expect(ui.selectStartTab).not.toHaveBeenCalled();
      expect(ui.setJoinToken).not.toHaveBeenCalled();
      expect(ui.setNotice).toHaveBeenLastCalledWith(
        de.Notices.sessionStorageReadFailed,
      );
      expect(io.bootstrap).not.toHaveBeenCalled();
      expect(io.postJson).not.toHaveBeenCalled();
      await ui.recovery.restoreOnStart(url);
      expect(ui.selectStartTab).toHaveBeenLastCalledWith("join");
      expect(ui.setJoinToken).toHaveBeenLastCalledWith("invite");
    },
  );
  it("prefills a different invitation without opening the stored match", async () => {
    const ui = setup(null);
    io.loadStoredSession.mockReturnValue(session);
    await ui.recovery.restoreOnStart(
      new URL("https://example.invalid/?matchId=other&joinToken=invite"),
    );
    expect(ui.selectStartTab).toHaveBeenCalledWith("join");
    expect(ui.setJoinToken).toHaveBeenCalledWith("invite");
    expect(io.bootstrap).not.toHaveBeenCalled();
  });
  it.each(["", "?matchId=example&joinToken=invite"])(
    "opens the same saved match on startup %s",
    async (query) => {
      const ui = setup(null);
      io.loadStoredSession.mockReturnValue(session);
      io.bootstrap.mockResolvedValue(active);
      await ui.recovery.restoreOnStart(
        new URL("https://example.invalid/" + query),
      );
      expect(ui.sessionState.getSnapshot().view).toMatchObject({
        matchId: active.matchId, matchVersion: active.matchVersion, matchStatus: active.matchStatus, side: active.side,
        playerView: { side: playerView.side, stateVersion: playerView.stateVersion, phase: playerView.phase,
          own: { credits: playerView.own.credits, clicks: playerView.own.clicks } },
      });
      expect(io.postJson).not.toHaveBeenCalled();
    },
  );
  it("renews a saved session if bootstrap fails, and reconnects to the waiting lobby", async () => {
    const ui = setup(null);
    io.loadStoredSession.mockReturnValue(session);
    io.bootstrap.mockResolvedValue(null);
    io.postJson.mockResolvedValue(joined);
    await ui.recovery.restoreOnStart(new URL("https://example.invalid"));
    expect(ui.sessionRef.current?.sessionToken).toBe(joined.sessionToken);
    expect(ui.sessionState.getSnapshot().view).toEqual(
      expect.objectContaining({
        matchId: joined.matchId,
        side: "runner",
        matchStatus: "ready_check",
      }),
    );
    expect(ui.reconnectSocket).toHaveBeenCalledOnce();
  });
  it("never includes the stored session token in recovery-link requests", async () => {
    const ui = setup(null);
    io.loadStoredSession.mockReturnValue(session);
    io.postJson.mockResolvedValue(joined);
    await ui.recovery.restoreOnStart(
      new URL(
        "https://example.invalid/?matchId=example&side=runner&reconnectToken=link&recovery=1",
      ),
    );
    const body = io.postJson.mock.calls[0]![1];
    expect(body).toMatchObject({ recovery: true, reconnectToken: "link" });
    expect(body).not.toHaveProperty("sessionToken");
  });
  it("ignores a delayed bootstrap after the user leaves", async () => {
    const ui = setup(null);
    io.loadStoredSession.mockReturnValue(session);
    let respond!: (view: ApiSidePayload) => void;
    io.bootstrap.mockReturnValue(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );
    const request = ui.recovery.restoreOnStart(
      new URL("https://example.invalid"),
    );
    ui.transitions.setSession(null);
    respond(active);
    await request;
    expect(ui.sessionState.getSnapshot().view).toBeNull();
    expect(io.persistSession).not.toHaveBeenCalled();
  });
  it("does not let a delayed reconnect replace another match", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue(joined);
    const request = ui.recovery.reconnect();
    ui.transitions.setSession({ ...session, matchId: "other" });
    await request;
    expect(ui.sessionRef.current?.matchId).toBe("other");
    expect(ui.reconnectSocket).not.toHaveBeenCalled();
    expect(io.persistSession).not.toHaveBeenCalled();
  });
});
describe("ending and continuing a match", () => {
  it("preserves only the actual server grant and interruption in create/join transitions", () => {
    const interruption = {
      status: "interrupted" as const,
      offlineSince: "2026-07-02T09:00:00Z",
      resumeDeadline: "2026-07-03T09:00:00Z",
    };
    const fromCreate = fromInitialResponse(
      {
        ...created,
        hostSide: "runner",
        mode: "human_runner_vs_corp_ai",
        playerView,
        canAbortWithoutRating: true,
      },
      "runner",
    );
    expect(fromCreate.canAbortWithoutRating).toBe(true);
    const fromJoin = fromJoinedResponse({
      ...joined,
      playerView,
      humanAiInterruption: interruption,
    });
    expect(fromJoin.humanAiInterruption?.resumeDeadline).toBe(
      interruption.resumeDeadline,
    );
    expect(fromJoin.canAbortWithoutRating).toBeUndefined();
    const restored = fromJoinedResponse({
      ...joined,
      playerView,
      canAbortWithoutRating: true,
    });
    expect(restored.humanAiInterruption).toBeUndefined();
    expect(restored.canAbortWithoutRating).toBe(true);
  });
  it.each(["runner", "corp"] as const)(
    "aborts only after explicit unrated confirmation for %s",
    async (side) => {
      const seat = { ...session, side };
      const offer = { ...active, side, canAbortWithoutRating: true as const };
      const ui = setup(seat, offer);
      io.postJson.mockResolvedValue({
        ok: true,
        actorPayload: {
          ...active,
          side,
          matchStatus: "cancelled",
          matchVersion: 2,
          lifecycleResult: {
            status: "cancelled",
            reason: "match_aborted",
            actorSide: side,
            occurredAt: "2026-07-02T09:00:00Z",
          },
        },
      });
      ui.lifecycle.requestAbortMatch();
      expect(io.postJson).not.toHaveBeenCalled();
      const confirmation = ui.setConfirmationDialog.mock.calls[0]![0];
      expect(confirmation.message).toBe(de.Notices.abortMatchMessage);
      await confirmation.onConfirm();
      expect(io.postJson).toHaveBeenCalledWith("/api/matches/example/abort", {
        side,
        sessionToken: session.sessionToken,
        knownMatchVersion: 1,
      });
      expect(ui.sessionRef.current).toBeNull();
      expect(ui.setNotice).toHaveBeenLastCalledWith(de.Notices.matchAborted, "information");
    },
  );

  it("does not offer an abort without server grant or submit a stale confirmed offer", async () => {
    const ui = setup();
    ui.lifecycle.requestAbortMatch();
    expect(ui.setConfirmationDialog).not.toHaveBeenCalled();
    const offered = setup(session, { ...active, canAbortWithoutRating: true });
    offered.lifecycle.requestAbortMatch();
    offered.sessionState.acceptView(
      { ...active, matchVersion: 2 },
      offered.sessionState.captureSession(),
    );
    await offered.setConfirmationDialog.mock.calls[0]![0].onConfirm();
    expect(io.postJson).not.toHaveBeenCalled();
    expect(offered.sessionState.getSnapshot().view?.matchStatus).toBe("active");
    expect(offered.setNotice).toHaveBeenLastCalledWith(
      de.Notices.matchAbortUnavailable,
    );
  });

  it("uses the current server rejection payload, never forfeits a stale abort", async () => {
    const ui = setup(session, { ...active, canAbortWithoutRating: true });
    io.postJson.mockResolvedValue({
      ok: false,
      error: { code: "match_abort_unavailable" },
      payload: { ...active, matchVersion: 2 },
    });
    ui.lifecycle.requestAbortMatch();
    await ui.setConfirmationDialog.mock.calls[0]![0].onConfirm();
    expect(io.postJson).toHaveBeenCalledTimes(1);
    expect(ui.sessionRef.current?.matchId).toBe(session.matchId);
    expect(ui.sessionState.getSnapshot().view?.matchStatus).toBe("active");
    expect(ui.sessionState.getSnapshot().view?.matchVersion).toBe(2);
    expect(ui.setNotice).toHaveBeenLastCalledWith("rejected");
  });

  it("recognizes unattended expiry as an unrated terminal result", () => {
    const ui = setup();
    const ended = {
      ...active,
      matchVersion: 2,
      matchStatus: "cancelled" as const,
      lifecycleResult: {
        status: "cancelled" as const,
        reason: "match_offline_timeout" as const,
        actorSide: "runner" as const,
        occurredAt: "2026-07-02T09:00:00Z",
      },
    };
    ui.sessionState.acceptView(ended, ui.sessionState.captureSession());
    ui.lifecycle.completeLobbyCancellation();
    expect(ui.sessionRef.current).toBeNull();
    expect(ui.setNotice).toHaveBeenLastCalledWith(
      de.Notices.matchOfflineTimeout,
      "information",
    );
  });

  it("submits a forfeit only after confirmation and applies the actor's view", async () => {
    const ui = setup();
    const finished = { ...active, matchStatus: "forfeited" as const };
    io.postJson.mockResolvedValue({
      ok: true,
      actorPayload: finished,
      opponentPayload: { side: "corp" },
    });
    ui.lifecycle.requestForfeitMatch();
    expect(io.postJson).not.toHaveBeenCalled();
    await ui.setConfirmationDialog.mock.calls[0]![0].onConfirm();
    expect(io.postJson).toHaveBeenCalledWith(
      "/api/matches/example/forfeit",
      expect.objectContaining({ side: "runner" }),
    );
    expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding(finished));
  });
  it("explains final scoring and asks again before conceding the entire series", async () => {
    const ui = setup(session, {
      ...active,
      seriesGame: { gameNumber: 6, gamesPlanned: 6 },
    });
    ui.lifecycle.requestForfeitMatch();
    const choice = ui.setConfirmationDialog.mock.calls[0]![0];
    expect(choice.message).toBe(de.Notices.forfeitLastGame);
    choice.alternative!.onSelect();
    expect(io.postJson).not.toHaveBeenCalled();
    const confirmation = ui.setConfirmationDialog.mock.calls[1]![0];
    expect(confirmation.title).toBe(de.Notices.forfeitSeriesTitle);
    io.postJson.mockResolvedValueOnce({
      ok: false,
      error: { code: "match_not_active" },
    });
    await confirmation.onConfirm();
    expect(io.postJson).toHaveBeenCalledWith(
      "/api/matches/example/forfeit",
      expect.objectContaining({ scope: "series" }),
    );
  });

  it("does not forfeit a match after leaving it", async () => {
    const ui = setup();
    ui.lifecycle.requestForfeitMatch();
    ui.lifecycle.leaveMatch();
    await ui.setConfirmationDialog.mock.calls[0]![0].onConfirm();
    expect(io.postJson).not.toHaveBeenCalled();
    expect(ui.sessionRef.current).toBeNull();
  });
  it("keeps a running human game resumable after deliberate departure", () => {
    const ui = setup(session, { ...active, matchChatAvailable: true }, false);
    ui.lifecycle.returnToStartFromGame();
    expect(ui.closeSocket).toHaveBeenCalledWith("leave");
    expect(io.updateSessionRecovery).toHaveBeenCalledWith(
      session,
      expect.objectContaining({ matchId: active.matchId }),
    );
    expect(io.removeRecentSession).not.toHaveBeenCalled();
    expect(io.clearStoredSession).not.toHaveBeenCalled();
    expect(ui.selectStartTab).toHaveBeenCalledWith("resume");
  });
  it("keeps the series available on return to setup", () => {
    const ui = setup();
    ui.lifecycle.returnToStartFromGame();
    expect(ui.closeSocket).toHaveBeenCalledWith("leave");
    expect(io.updateSessionRecovery.mock.calls.at(-1)?.[0]).toMatchObject(sessionBinding(session));
    expect(io.updateSessionRecovery.mock.calls.at(-1)?.[1]).toMatchObject(boardBinding(active));
    expect(io.removeRecentSession).not.toHaveBeenCalled();
    expect(ui.selectStartTab).toHaveBeenCalledWith("resume");
  });
  it("waits in the lobby when the next game still needs decks", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue({ ...created, pendingDeckHandshake: true });
    await ui.lifecycle.startNextSeriesGame();
    expect(ui.sessionState.getSnapshot().view).toEqual(
      expect.objectContaining({ matchId: created.matchId }),
    );
    expect(ui.sessionState.getSnapshot().view).not.toHaveProperty("playerView");
    expect(ui.presentMatchStartLogo).not.toHaveBeenCalled();
    expect(io.removeRecentSession).toHaveBeenCalledWith(session);
  });
});

describe("AI failure", () => {
  const failure = {
    matchId: session.matchId,
    side: session.side,
    stateVersion: playerView.stateVersion,
  };
  it("accepts only reports for the open game and keeps a known ticket on retry", () => {
    const ui = setup();
    const context = messageContext(ui);
    const report = { status: "published", number: 61 } as const;
    applyMatchMessage(
      { type: "ai_failure", payload: { ...failure, matchId: "old", report } },
      context,
    );
    expect(context.setAiFailure).not.toHaveBeenCalled();
    applyMatchMessage(
      { type: "ai_failure", payload: { ...failure, report } },
      context,
    );
    const update = context.setAiFailure.mock.calls[0]![0];
    const known = update(null);
    expect(known).toEqual({ ...failure, report });
    expect(
      mergeAiFailure(known, { ...failure, report: { status: "sending" } }),
    ).toBe(known);
  });
  it("applies only to the blocked position of a running game", () => {
    const notice = { ...failure, report: { status: "failed" } as const };
    expect(isCurrentAiFailure(notice, active)).toBe(true);
    for (const changed of [
      { matchId: "next" },
      { matchStatus: "finished" as const },
      { playerView: { ...playerView, stateVersion: 999 } },
    ])
      expect(isCurrentAiFailure(notice, { ...active, ...changed })).toBe(false);
  });
  it("returns to the start with the reason after ending without a result", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue({
      ok: true,
      actorPayload: {
        ...lobbyView(2),
        matchStatus: "cancelled",
        lifecycleResult: {
          status: "cancelled",
          reason: "ai_failure",
          occurredAt: "2026-12-24T07:00:00.000Z",
          actorSide: session.side,
        },
      },
    });
    await ui.lifecycle.endAfterAiFailure();
    expect(io.postJson).toHaveBeenCalledWith(
      "/api/matches/example/ai-void",
      expect.not.objectContaining({ continueSeries: true }),
    );
    expect(ui.sessionRef.current).toBeNull();
    expect(ui.setNotice).toHaveBeenLastCalledWith(noticeT("aiFailureEnded"), "information");
  });
  it("opens the replay after voiding a series game", async () => {
    const ui = setup();
    io.postJson
      .mockResolvedValueOnce({ ok: true, actorPayload: lobbyView(2) })
      .mockResolvedValueOnce({
        ...created,
        hostSide: "runner",
        matchStatus: "active",
        playerView,
      });
    await ui.lifecycle.replayAfterAiFailure();
    expect(io.postJson.mock.calls.map(([path]) => path)).toEqual([
      "/api/matches/example/ai-void",
      "/api/matches/example/series-next",
    ]);
    expect(ui.sessionRef.current?.matchId).toBe(created.matchId);
    expect(ui.setNotice).toHaveBeenLastCalledWith(noticeT("aiFailureReplayed"), "information");
  });
  it("routes a voided Sealed AI series round to the authenticated successor without rebuilding decks",async()=>{
    const ui=setup(session,{...active,seriesGame:{gameNumber:1,gamesPlanned:2,sealedSessionId:"sealed-original"}},true,true);
    io.postJson.mockResolvedValueOnce({ok:true,actorPayload:lobbyView(2)}).mockResolvedValueOnce({...created,hostSide:"runner",matchStatus:"active",playerView});
    await ui.lifecycle.replayAfterAiFailure();
    expect(io.postJson).toHaveBeenNthCalledWith(2,"/api/account/sealed/sealed-original/next",{},"csrf-a");
    expect(ui.sessionRef.current?.matchId).toBe(created.matchId);
  });
  it("keeps the board if the replay cannot start yet", async () => {
    const ui = setup();
    io.postJson
      .mockResolvedValueOnce({ ok: true, actorPayload: lobbyView(2) })
      .mockResolvedValueOnce({ error: { code: "rejected" } });
    await ui.lifecycle.replayAfterAiFailure();
    expect(ui.sessionRef.current).toBe(session);
    expect(ui.sessionState.getSnapshot().view).toBe(active);
    expect(ui.setNotice).toHaveBeenLastCalledWith("rejected");
  });
});

describe("recovery and lobby outcomes", () => {
  it.each(["invalid_token", "not_found"])(
    "releases only the rejected local session for %s",
    async (code) => {
      const ui = setup();
      io.postJson.mockResolvedValue({ error: { code } });
      await ui.recovery.reconnect();
      expect(ui.sessionState.getSnapshot().session).toBeNull();
      expect(io.clearStoredSession).toHaveBeenCalledWith(session, session);
      expect(io.removeRecentSession).toHaveBeenCalledWith(session, session);
    },
  );
  it("keeps recovery available after network failure", async () => {
    const ui = setup();
    io.postJson.mockRejectedValue(new TypeError("fetch failed"));
    await ui.recovery.reconnect();
    expect(ui.sessionState.getSnapshot().session).toMatchObject(sessionBinding(session));
    expect(io.clearStoredSession).not.toHaveBeenCalled();
  });
  it("keeps a rejected reconnect offline and clears the previous view", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue({ error: { code: "rejected" } });
    await ui.recovery.reconnect();
    expect(ui.common.setConnection).toHaveBeenCalledWith("offline");
    expect(ui.sessionState.getSnapshot().view).toBeNull();
    expect(ui.reconnectSocket).not.toHaveBeenCalled();
    expect(io.persistSession).not.toHaveBeenCalled();
  });
  it("closes the socket and forgets the local session when a guest leaves a pending lobby", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue({
      ok: true,
      actorPayload: {
        matchId: session.matchId,
        side: "runner",
        matchStatus: "pending",
        matchVersion: 2,
        isPublic: false,
        eventTail: [],
        opponentStatus: active.opponentStatus,
      },
    });
    await ui.lifecycle.leaveMatchLifecycle();
    expect(ui.sessionRef.current).toBeNull();
    expect(io.clearStoredSession).toHaveBeenCalledWith(session);
    expect(ui.sessionState.getSnapshot().view).toBeNull();
    expect(ui.closeSocket).toHaveBeenCalledOnce();
    expect(ui.common.setEntryTab).toHaveBeenCalledWith("play");
  });
  it("stays in the current game if cancellation is rejected", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue({ ok: false, error: { code: "rejected" } });
    await ui.lifecycle.cancelMatchLifecycle();
    expect(ui.setNotice).toHaveBeenLastCalledWith("rejected");
    expect(ui.sessionRef.current).toMatchObject(sessionBinding(session));
    expect(ui.closeSocket).not.toHaveBeenCalled();
    expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding(active));
  });
  it("opens a recreated game directly when the server already supplies the board", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue({
      ...created,
      hostSide: "runner",
      matchStatus: "active",
      playerView,
    });
    await ui.lifecycle.recreateMatch();
    expect(ui.sessionRef.current?.matchId).toBe(created.matchId);
    expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding({
      ...active, matchId: created.matchId, matchVersion: created.matchVersion,
      matchStatus: "active", playerView,
    }));
    expect(ui.presentMatchStartLogo).toHaveBeenCalledWith(created.matchId);
  });
});

function messageContext(ui: ReturnType<typeof setup>) {
  const { sessionState } = ui;
  return {
    sessionState,
    storage: ui.transitions.storage,
    source: sessionState.captureSession(),
    onMatchNotice: vi.fn(),
    presentMatchStartLogo: vi.fn(),
    setRecentSession: vi.fn(),
    setUndoNotice: vi.fn(),
    setUndoPanelOpen: vi.fn(),
    setAiFailure: vi.fn(),
    localizedUserError: vi.fn(() => "Fehler"),
    clearPayments: vi.fn(),
    clearContinuation: vi.fn(),
    clearAiAdvance: vi.fn(),
  };
}
function lobbyView(matchVersion = 1): ApiLobbyPayload {
  return {
    matchId: session.matchId,
    side: session.side,
    matchStatus: "ready_check",
    isPublic: false,
    matchVersion,
    eventTail: [],
    opponentStatus: active.opponentStatus,
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

describe("cancelling the human lobby from the practice tab", () => {
  function waiting(): ApiLobbyPayload {
    const participant = {
      connected: true,
      connectionQuality: "online" as const,
      runnerDeckReady: true,
      corpDeckReady: true,
      ready: false,
    };
    return {
      ...lobbyView(2),
      matchStatus: "pending",
      startLobby: {
        hostReady: false,
        joinerReady: false,
        participants: {
          player_a: { ...participant, displayName: "Alex" },
          player_b: { ...participant, displayName: "Ada" },
        },
        sideAssignment: { runnerPlayer: "player_a", corpPlayer: "player_b" },
        matchFormat: "rules_match",
        countdownSeconds: 3,
        cardPool: "originalset",
        rulesFormatId: "unlimited",
        chatMessages: [],
        agendaPointsToWin: 7,
        traceRulesProfile: "modern_open",
      },
    };
  }
  it.each(["pending", "ready_check"] as const)(
    "uses only the host session for %s",
    async (matchStatus) => {
      const ui = setup();
      const view = { ...waiting(), matchStatus };
      ui.sessionState.acceptView(view, ui.sessionState.captureSession());
      io.postJson.mockResolvedValue({
        ok: true,
        actorPayload: { ...view, matchVersion: 3, matchStatus: "cancelled" },
      });
      expect(await ui.lifecycle.cancelPracticeLobby(session.matchId, 2)).toBe(
        true,
      );
      expect(io.postJson).toHaveBeenCalledExactlyOnceWith(
        "/api/matches/example/cancel",
        { side: session.side, sessionToken: session.sessionToken },
      );
      expect(ui.sessionRef.current).toBeNull();
      expect(ui.selectStartTab).toHaveBeenCalledWith("host");
      expect(ui.setNotice).toHaveBeenLastCalledWith(de.Notices.lobbyCancelled, "information");
      expect(ui.closeSocket).toHaveBeenCalledOnce();
    },
  );
  it("rejects foreign, stale, non-host, countdown and active requests before posting", async () => {
    const ui = setup();
    const cancel = ui.lifecycle.cancelPracticeLobby;
    expect(await cancel(session.matchId, 1)).toBe(false);
    const binding = ui.sessionState.captureSession();
    const view = waiting();
    ui.sessionState.acceptView(view, binding);
    expect(await cancel("other", 2)).toBe(false);
    expect(await cancel(session.matchId, 1)).toBe(false);
    ui.sessionState.acceptView({ ...view, matchStatus: "countdown" }, binding);
    expect(await cancel(session.matchId, 2)).toBe(false);
    ui.sessionState.acceptView(
      {
        ...view,
        startLobby: {
          ...view.startLobby!,
          sideAssignment: { runnerPlayer: "player_b", corpPlayer: "player_a" },
        },
      },
      binding,
    );
    expect(await cancel(session.matchId, 2)).toBe(false);
    expect(io.postJson).not.toHaveBeenCalled();
  });
  it("keeps the host connected on a rejected cancellation", async () => {
    const ui = setup();
    ui.sessionState.acceptView(waiting(), ui.sessionState.captureSession());
    io.postJson.mockResolvedValue({ ok: false, error: { code: "rejected" } });
    expect(await ui.lifecycle.cancelPracticeLobby(session.matchId, 2)).toBe(
      false,
    );
    expect(ui.closeSocket).not.toHaveBeenCalled();
    expect(ui.sessionState.getSnapshot().view?.matchStatus).toBe("pending");
  });
});

describe("incoming match updates", () => {
  it("keeps the active board and recovery data on delayed lobby and foreign state messages", () => {
    const ui = setup();
    const messages = messageContext(ui);
    applyMatchMessage(
      { type: "lobby_update", payload: lobbyView(active.matchVersion - 1) },
      messages,
    );
    applyMatchMessage(
      { type: "state_update", payload: { ...active, matchId: "unrelated", matchVersion: active.matchVersion + 1 } },
      messages,
    );
    expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding(active));
    expect(messages.clearAiAdvance).not.toHaveBeenCalled();
    expect(io.updateSessionRecovery).not.toHaveBeenCalled();
  });
  it("moves from the matching lobby to the board and clears queued payments on undo", () => {
    const ui = setup();
    ui.sessionState.acceptView(lobbyView(), ui.sessionState.captureSession());
    const messages = messageContext(ui);
    const next = {
      ...active,
      matchVersion: 2,
      pendingUndo: {
        undoRequestId: "request",
        requestedBy: "corp" as const,
        targetEventId: 1,
        needsResponse: true,
      },
    };
    applyMatchMessage({ type: "state_update", payload: next }, messages);
    expect(messages.presentMatchStartLogo).toHaveBeenCalledWith(
      session.matchId,
    );
    expect(ui.sessionState.getSnapshot().view).toMatchObject({ ...boardBinding(next), pendingUndo: { undoRequestId: "request", requestedBy: "corp", targetEventId: 1 } });
    expect(messages.clearPayments).toHaveBeenCalledOnce();
    expect(messages.clearAiAdvance).toHaveBeenCalledOnce();
  });
  it("rejects all callbacks from an old connection after returning to the same session object", () => {
    const ui = setup();
    const previousConnection = messageContext(ui);
    ui.transitions.setSession(null);
    ui.transitions.setSession(session);
    const current = { ...active, matchVersion: 3 };
    ui.sessionState.acceptView(current, ui.sessionState.captureSession());
    applyMatchMessage(
      { type: "state_update", payload: { ...active, matchVersion: 9 } },
      previousConnection,
    );
    applyMatchMessage(
      { type: "error", payload: { code: "undo_not_available" } },
      previousConnection,
    );
    expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding(current));
    expect(previousConnection.onMatchNotice).not.toHaveBeenCalled();
    expect(previousConnection.setUndoPanelOpen).not.toHaveBeenCalled();
  });
});

describe("shared HTTP and WebSocket view ordering", () => {
  it.each(["board", "lobby"] as const)(
    "keeps a newer live board when the delayed bootstrap returns an old %s",
    async (kind) => {
      const ui = setup(null);
      io.loadStoredSession.mockReturnValue(session);
      const response = deferred<ApiSidePayload | ApiLobbyPayload>();
      io.bootstrap.mockReturnValue(response.promise);
      const request = ui.recovery.restoreOnStart(
        new URL("https://example.invalid"),
      );
      const current = { ...active, matchVersion: 11 };
      applyMatchMessage(
        { type: "state_update", payload: current },
        messageContext(ui),
      );
      response.resolve(
        kind === "board" ? { ...active, matchVersion: 10 } : lobbyView(10),
      );
      await request;
      expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding(current));
      expect(io.persistSession).not.toHaveBeenCalled();
      expect(io.updateSessionRecovery).not.toHaveBeenCalled();
    },
  );
  it("keeps the live board when retention HTTP returns an older snapshot", async () => {
    const ui = setup();
    const response = deferred<{ ok: true; payload: ApiSidePayload }>();
    io.postJson.mockReturnValue(response.promise);
    const request = ui.lifecycle.setRetentionProtection(true);
    const current = { ...active, matchVersion: 11 };
    applyMatchMessage(
      { type: "state_update", payload: current },
      messageContext(ui),
    );
    response.resolve({ ok: true, payload: { ...active, matchVersion: 10 } });
    await request;
    expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding(current));
    expect(io.updateSessionRecovery.mock.calls.at(-1)?.[0]).toMatchObject(sessionBinding(session));
    expect(io.updateSessionRecovery.mock.calls.at(-1)?.[1]).toMatchObject(boardBinding(current));
    expect(ui.confirmNotice).toHaveBeenLastCalledWith(
      de.Notices.retentionProtected,
    );
    expect(ui.closeSocket).not.toHaveBeenCalled();
  });
  it("completes leaving a pending lobby even when its HTTP snapshot was overtaken", async () => {
    const ui = setup();
    ui.sessionState.acceptView(lobbyView(2), ui.sessionState.captureSession());
    const response = deferred<{ ok: true; actorPayload: ApiLobbyPayload }>();
    io.postJson.mockReturnValue(response.promise);
    const request = ui.lifecycle.leaveMatchLifecycle();
    const seen: number[] = [];
    ui.sessionState.subscribe(() => {
      const view = ui.sessionState.getSnapshot().view;
      if (view) seen.push(view.matchVersion);
    });
    applyMatchMessage(
      { type: "lobby_update", payload: lobbyView(4) },
      messageContext(ui),
    );
    response.resolve({
      ok: true,
      actorPayload: { ...lobbyView(3), matchStatus: "pending" },
    });
    await request;
    expect(seen).not.toContain(3);
    expect(ui.sessionState.getSnapshot().view).toBeNull();
    expect(ui.sessionRef.current).toBeNull();
    expect(ui.closeSocket).toHaveBeenCalledOnce();
    expect(ui.common.setEntryTab).toHaveBeenCalledWith("play");
    expect(ui.setNotice).toHaveBeenLastCalledWith(de.Notices.lobbyLeftInactive, "information");
  });
  it.each([
    ["host_timeout", de.Notices.lobbyHostTimedOut],
    ["series_abandoned", de.Notices.seriesAbandoned],
    ["series_timeout", de.Notices.seriesWonByTimeout],
    ["series_forfeit", de.Notices.seriesWonByForfeit],
  ] as const)(
    "explains %s when returning the waiting player to setup",
    (reason, message) => {
      const ui = setup();
      ui.sessionState.acceptView(
        {
          ...lobbyView(3),
          matchStatus: "cancelled",
          lifecycleResult: {
            reason,
            status: "cancelled",
            actorSide: session.side === "runner" ? "corp" : "runner",
            occurredAt: "2026-12-01T00:05:00Z",
          },
        },
        ui.sessionState.captureSession(),
      );
      ui.lifecycle.completeLobbyCancellation();
      expect(ui.setNotice).toHaveBeenLastCalledWith(message, "information");
      expect(ui.sessionRef.current).toBeNull();
    },
  );
  it("returns to setup when the lobby cancellation arrives only over the socket", async () => {
    const ui = setup();
    ui.sessionState.acceptView(lobbyView(2), ui.sessionState.captureSession());
    io.postJson.mockImplementationOnce(async () => {
      applyMatchMessage(
        {
          type: "lobby_update",
          payload: { ...lobbyView(3), matchStatus: "cancelled" },
        },
        messageContext(ui),
      );
      throw new Error("response lost");
    });
    await ui.lifecycle.cancelMatchLifecycle();
    expect(ui.sessionRef.current).toBeNull();
    expect(ui.selectStartTab).toHaveBeenCalledWith("host");
    expect(ui.setNotice).toHaveBeenLastCalledWith(de.Notices.lobbyCancelled, "information");
    expect(ui.closeSocket).toHaveBeenCalledOnce();
  });
  it("completes cancellation using the newer terminal view and its recovery data", async () => {
    const ui = setup();
    const response = deferred<{ ok: true; actorPayload: ApiSidePayload }>();
    io.postJson.mockReturnValue(response.promise);
    const request = ui.lifecycle.cancelMatchLifecycle();
    const current = {
      ...active,
      matchVersion: 4,
      matchStatus: "cancelled" as const,
    };
    applyMatchMessage(
      { type: "state_update", payload: current },
      messageContext(ui),
    );
    response.resolve({
      ok: true,
      actorPayload: { ...current, matchVersion: 3 },
    });
    await request;
    expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding(current));
    expect(io.updateSessionRecovery.mock.calls.at(-1)?.[0]).toMatchObject(sessionBinding(session));
    expect(io.updateSessionRecovery.mock.calls.at(-1)?.[1]).toMatchObject(boardBinding(current));
    expect(ui.closeSocket).toHaveBeenCalledOnce();
    expect(ui.common.setConnection).toHaveBeenLastCalledWith("offline");
    expect(ui.setNotice).toHaveBeenLastCalledWith(de.Notices.matchCancelled, "information");
  });
  it("does not apply retention from a previous opening of the same session", async () => {
    const ui = setup();
    const response = deferred<{ ok: true; payload: ApiSidePayload }>();
    io.postJson.mockReturnValue(response.promise);
    const request = ui.lifecycle.setRetentionProtection(true);
    ui.transitions.setSession(null);
    ui.transitions.setSession(session);
    const current = { ...active, matchVersion: 4 };
    ui.sessionState.acceptView(current, ui.sessionState.captureSession());
    response.resolve({ ok: true, payload: { ...active, matchVersion: 10 } });
    await request;
    expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding(current));
    expect(ui.setNotice).not.toHaveBeenCalled();
    expect(io.updateSessionRecovery).not.toHaveBeenCalled();
  });
  it("renews credentials without replacing a live view with the older reconnect response", async () => {
    const ui = setup();
    const response = deferred<ApiJoinMatchResponse>();
    io.postJson.mockReturnValue(response.promise);
    const request = ui.recovery.reconnect();
    const current = { ...active, matchVersion: 11 };
    applyMatchMessage(
      { type: "state_update", payload: current },
      messageContext(ui),
    );
    response.resolve({ ...joined, matchVersion: 10, playerView });
    await request;
    expect(ui.sessionRef.current?.sessionToken).toBe(joined.sessionToken);
    expect(ui.sessionState.getSnapshot().view).toMatchObject(boardBinding(current));
    expect(io.persistSession.mock.calls.at(-1)?.[0]).toMatchObject({ ...sessionBinding(session), sessionToken: joined.sessionToken });
    expect(io.persistSession.mock.calls.at(-1)?.[1]).toMatchObject(boardBinding(current));
    expect(ui.reconnectSocket).toHaveBeenCalledOnce();
  });
});

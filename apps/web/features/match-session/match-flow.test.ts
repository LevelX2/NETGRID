import { applyMatchMessage } from "./match-messages";
import {
  createGameAfterSetup,
  getPlayerView,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { createTranslator } from "use-intl/core";
import {
  DEFAULT_RULES_FORMAT,
  type ApiCreateMatchResponse,
  type ApiJoinMatchResponse,
  type ApiSidePayload,
} from "@netgrid/shared";
import de from "../../messages/de.json";
import { deriveMatchStart } from "../../app/match-start";
import { type SessionInfo } from "../../app/session-recovery";
import { matchEntry } from "./match-entry";
import { matchTransitions } from "./match-transitions";
import { matchRecovery } from "./match-recovery";
import { matchLifecycle } from "./match-lifecycle";
import type { ConfirmationDialogRequest } from "../app-shell/ConfirmationDialog";

const io = vi.hoisted(() => ({
  postJson: vi.fn(),
  bootstrap: vi.fn(),
  persistSession: vi.fn(),
  loadStoredSession: vi.fn(),
  removeRecentSession: vi.fn(),
  clearStoredSession: vi.fn(),
  updateSessionRecovery: vi.fn(),
}));
vi.mock("../../lib/client-api", async (original) => ({
  ...(await original<typeof import("../../lib/client-api")>()),
  postJson: io.postJson,
  bootstrap: io.bootstrap,
}));
vi.mock("../../app/session-recovery", () => ({
  ...io,
  loadRecentSession: () => null,
}));
vi.mock("../../lib/local-storage", () => ({
  rememberDisplayName: vi.fn(),
  readLocalStorage: () => null,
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
  ...session,
  matchVersion: 1,
  isPublic: false,
  sessionToken: "renewed",
};
const created: ApiCreateMatchResponse = {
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
const noticeT = createTranslator({
  locale: "de",
  messages: de,
  namespace: "Notices",
});
const gameT = createTranslator({
  locale: "de",
  messages: de,
  namespace: "Board.page",
});
beforeEach(() => vi.resetAllMocks());

function setup(initial: SessionInfo | null = session) {
  const sessionRef = { current: initial };
  const setPayload = vi.fn(),
    setLobby = vi.fn(),
    presentMatchStartLogo = vi.fn(),
    setNotice = vi.fn(),
    reconnectSocket = vi.fn(),
    selectStartTab = vi.fn(),
    setJoinToken = vi.fn(),
    closeSocket = vi.fn(),
    setConfirmationDialog =
      vi.fn<(dialog: ConfirmationDialogRequest) => void>();
  const transitions = matchTransitions({
    setPayload,
    setLobby,
    presentMatchStartLogo,
    setSession: (next) => {
      sessionRef.current = next;
    },
  });
  const common = {
    session: initial,
    sessionRef,
    transitions,
    setConnection: vi.fn(),
    setRecentSession: vi.fn(),
    setEntryTab: vi.fn(),
    selectStartTab,
    feedback: { noticeT, setNotice, localizedUserError: () => "rejected" },
  };
  const recovery = matchRecovery({
    ...common,
    reconnectSocket,
    setRecoveryTabSelected: vi.fn(),
    setJoinLinkInput: vi.fn(),
    setJoinMatchId: vi.fn(),
    setJoinToken,
    setDisplayName: vi.fn(),
    recentSession: null,
    reconnectInFlightRef: { current: false },
  });
  const lifecycle = matchLifecycle({
    ...common,
    lobby: null,
    payload: active,
    closeSocket,
    setSeriesTransitioning: vi.fn(),
    setDismissedResultKey: vi.fn(),
    setOptionsDialogOpen: vi.fn(),
    setConfirmationDialog,
    updateLocalAiPacingMode: vi.fn(),
    presentMatchStartLogo,
    canStartNextSeriesGame: true,
    seriesTransitioning: false,
    canCancelSimulation: false,
    isAiVsAiMatch: false,
  });
  return {
    common,
    transitions,
    setPayload,
    setLobby,
    sessionRef,
    setNotice,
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
    } as const;
    const deckPairPayload = vi.fn(async () => ({
      runnerDeckSnapshotId: "runner-deck",
      corpDeckSnapshotId: "corp-deck",
    }));
    const options: Parameters<typeof matchEntry>[0] = {
      feedback: ui.common.feedback,
      transitions: ui.transitions,
      accountSession: { account: null, csrfToken: "" },
      gameT,
      displayName: "Alex",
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
        effectiveStartMatchFormat: "rules_match",
        effectiveAgendaTarget: 7,
        gameMode: "human_vs_human",
        updateLocalAiPacingMode: vi.fn(),
        aiDeckPolicyUsesPrimaryDeckSlots: true,
        testSetupMode: false,
        useSecondaryDeckSlots: false,
      },
      join: {
        accountRejoinInFlightRef: { current: false },
        setAccountRejoiningMatchId: vi.fn(),
        closeSocket: ui.closeSocket,
        setEntryTab: vi.fn(),
        setActiveMatchWorkspace: vi.fn(),
        refreshOpenLanMatches: vi.fn(),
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
          },
        }),
      }),
    );
    expect(ui.sessionRef.current?.side).toBe("corp");
    expect(ui.setLobby).toHaveBeenCalledWith(
      expect.objectContaining({
        pendingDeckHandshake: expect.objectContaining({ required: true }),
      }),
    );
    expect(ui.setPayload).toHaveBeenCalledWith(null);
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
      expect.any(String),
    );
    expect(ui.setPayload).toHaveBeenCalledWith(
      expect.objectContaining({ playerView, side: "runner" }),
    );
    expect(ui.setLobby).toHaveBeenCalledWith(null);
  });
  it("does not replace the view or store a session after a rejected join", async () => {
    const ui = entry();
    io.postJson.mockResolvedValue({ error: { code: "rejected" } });
    await matchEntry(ui.options).joinMatch();
    expect(ui.setNotice).toHaveBeenLastCalledWith("rejected");
    expect(ui.setPayload).not.toHaveBeenCalled();
    expect(ui.setLobby).not.toHaveBeenCalled();
    expect(io.persistSession).not.toHaveBeenCalled();
  });
});

describe("recovering a match", () => {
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
      expect(ui.setPayload).toHaveBeenCalledWith(active);
      expect(ui.setLobby).toHaveBeenCalledWith(null);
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
    expect(ui.setLobby).toHaveBeenCalledWith(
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
    expect(ui.setPayload).not.toHaveBeenCalled();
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
    expect(ui.setPayload).toHaveBeenCalledWith(finished);
  });
  it("does not forfeit a match after leaving it", async () => {
    const ui = setup();
    ui.lifecycle.requestForfeitMatch();
    ui.lifecycle.leaveMatch();
    await ui.setConfirmationDialog.mock.calls[0]![0].onConfirm();
    expect(io.postJson).not.toHaveBeenCalled();
    expect(ui.sessionRef.current).toBeNull();
  });
  it("keeps the series available on return to setup", () => {
    const ui = setup();
    ui.lifecycle.returnToStartFromGame();
    expect(io.updateSessionRecovery).toHaveBeenCalledWith(session, active);
    expect(io.removeRecentSession).not.toHaveBeenCalled();
    expect(ui.selectStartTab).toHaveBeenCalledWith("resume");
  });
  it("waits in the lobby when the next game still needs decks", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue({ ...created, pendingDeckHandshake: true });
    await ui.lifecycle.startNextSeriesGame();
    expect(ui.setLobby).toHaveBeenCalledWith(
      expect.objectContaining({ matchId: created.matchId }),
    );
    expect(ui.setPayload).toHaveBeenCalledWith(null);
    expect(ui.presentMatchStartLogo).not.toHaveBeenCalled();
    expect(io.removeRecentSession).toHaveBeenCalledWith(session);
  });
});

describe("recovery and lobby outcomes", () => {
  it("keeps a rejected reconnect offline and clears the previous view", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue({ error: { code: "rejected" } });
    await ui.recovery.reconnect();
    expect(ui.common.setConnection).toHaveBeenCalledWith("offline");
    expect(ui.setPayload).toHaveBeenCalledWith(null);
    expect(ui.setLobby).toHaveBeenCalledWith(null);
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
    expect(ui.setLobby).toHaveBeenLastCalledWith(null);
    expect(ui.closeSocket).toHaveBeenCalledOnce();
    expect(ui.common.setEntryTab).toHaveBeenCalledWith("play");
  });
  it("stays in the current game if cancellation is rejected", async () => {
    const ui = setup();
    io.postJson.mockResolvedValue({ ok: false, error: { code: "rejected" } });
    await ui.lifecycle.cancelMatchLifecycle();
    expect(ui.setNotice).toHaveBeenLastCalledWith("rejected");
    expect(ui.sessionRef.current).toBe(session);
    expect(ui.closeSocket).not.toHaveBeenCalled();
    expect(ui.setPayload).not.toHaveBeenCalled();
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
    expect(ui.setPayload).toHaveBeenCalledWith(
      expect.objectContaining({ playerView }),
    );
    expect(ui.setLobby).toHaveBeenCalledWith(null);
    expect(ui.presentMatchStartLogo).toHaveBeenCalledWith(created.matchId);
  });
});

describe("incoming match updates", () => {
  function context() {
    return {
      activeSession: session,
      activeLobby: null,
      payload: active,
      setLobby: vi.fn(),
      setPayload: vi.fn(),
      setMatchNotice: vi.fn(),
      presentMatchStartLogo: vi.fn(),
      setRecentSession: vi.fn(),
      setUndoNotice: vi.fn(),
      setUndoPanelOpen: vi.fn(),
      localizedUserError: vi.fn(() => "Fehler"),
      clearPayments: vi.fn(),
      clearContinuation: vi.fn(),
      clearAiAdvance: vi.fn(),
    };
  }
  it("keeps the active board and recovery data on delayed lobby and foreign state messages", () => {
    const ui = context();
    applyMatchMessage(
      {
        type: "lobby_update",
        payload: {
          matchId: session.matchId,
          side: session.side,
          matchStatus: "ready_check",
          isPublic: false,
          matchVersion: active.matchVersion - 1,
          eventTail: [],
          opponentStatus: active.opponentStatus,
        },
      },
      ui,
    );
    applyMatchMessage(
      { type: "state_update", payload: { ...active, matchId: "unrelated" } },
      ui,
    );
    expect(ui.setPayload).not.toHaveBeenCalled();
    expect(ui.setLobby).not.toHaveBeenCalled();
    expect(ui.clearAiAdvance).not.toHaveBeenCalled();
    expect(io.updateSessionRecovery).not.toHaveBeenCalled();
  });
  it("moves from the matching lobby to the board and clears queued payments on undo", () => {
    const ui = context();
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
    applyMatchMessage(
      { type: "state_update", payload: next },
      {
        ...ui,
        payload: null,
        activeLobby: {
          matchId: session.matchId,
          side: session.side,
          matchStatus: "ready_check",
          isPublic: false,
          matchVersion: 1,
          eventTail: [],
          opponentStatus: active.opponentStatus,
        },
      },
    );
    expect(ui.presentMatchStartLogo).toHaveBeenCalledWith(session.matchId);
    expect(ui.setLobby).toHaveBeenCalledWith(null);
    expect(ui.setPayload.mock.calls[0]![0](null)).toBe(next);
    expect(ui.clearPayments).toHaveBeenCalledOnce();
    expect(ui.clearAiAdvance).toHaveBeenCalledOnce();
  });
});

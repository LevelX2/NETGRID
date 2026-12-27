import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "use-intl/core";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import {
  DEFAULT_RULES_FORMAT,
  type ApiCreateMatchResponse,
  type ApiJoinMatchResponse,
} from "@netgrid/shared";
import { deriveMatchStart } from "../../app/match-start";
import type { SessionInfo } from "../../app/session-recovery";
import type { PublicMatchEntry } from "../../lib/client-api";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import type { AccountSelf } from "../account/account-client";
import type { AccountMatchStartPreferencesResponse } from "../account/account-match-start-preferences-client";
import { matchEntry } from "./match-entry";
import {
  createMatchEntryRequests,
  type MatchEntryAccountBinding,
  type MatchEntryOperation,
} from "./match-entry-request";
import { createMatchSessionState } from "./match-session-state";
import { createMatchSessionStorage } from "./match-session-storage";
import { matchTransitions } from "./match-transitions";

const io = vi.hoisted(() => ({
  postJson: vi.fn(),
  persistSession: vi.fn(),
  loadStoredSession: vi.fn(),
  loadRecentSession: vi.fn(),
  rememberDisplayName: vi.fn(),
  savePreferences: vi.fn(),
  rejoin: vi.fn(),
  resume: vi.fn(),
}));
vi.mock("../../lib/client-api", async (original) => ({
  ...(await original<typeof import("../../lib/client-api")>()),
  postJson: io.postJson,
}));
vi.mock("../../app/session-recovery", async (original) => ({
  ...(await original<typeof import("../../app/session-recovery")>()),
  persistSession: io.persistSession,
  loadStoredSession: io.loadStoredSession,
  loadRecentSession: io.loadRecentSession,
}));
vi.mock("../account/account-match-start-preferences-client", () => ({
  saveAccountMatchStartPreferences: io.savePreferences,
}));
vi.mock("../account/account-client", async (original) => ({
  ...(await original<typeof import("../account/account-client")>()),
  rejoinAccountMatch: io.rejoin,
  resumeAccountMatch: io.resume,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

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
const otherSession: SessionInfo = {
  matchId: "chosen-later",
  side: "runner",
  sessionToken: "runner-session",
  reconnectToken: "runner-reconnect",
  webSocketUrl: "ws://example.invalid",
  displayName: "Alex",
};
const created: ApiCreateMatchResponse = {
  opponentStatus: { side: "runner", connected: false },
  matchId: "created-match",
  matchVersion: 1,
  hostSide: "corp",
  mode: "human_vs_human",
  isPublic: false,
  hostSessionToken: "host-session",
  hostReconnectToken: "host-reconnect",
  webSocketUrl: "ws://example.invalid",
};
const joined: ApiJoinMatchResponse = {
  opponentStatus: { side: "corp", connected: false },
  matchId: "joined-match",
  matchVersion: 1,
  side: "runner",
  isPublic: false,
  sessionToken: "joined-session",
  reconnectToken: "joined-reconnect",
  webSocketUrl: "ws://example.invalid",
};
const account: AccountSelf = {
  accountId: "account-a",
  loginName: "alex",
  displayName: "Alex",
  status: "active",
  role: "user",
  createdAt: "2026-12-14T10:00:00Z",
  updatedAt: "2026-12-14T10:00:00Z",
};
const activePublicMatch: PublicMatchEntry = {
  matchId: joined.matchId,
  status: "active",
  matchMode: "human_vs_human",
  matchFormat: "rules_match",
  cardPool: "originalset",
  createdAt: "2026-12-14T10:00:00Z",
  updatedAt: "2026-12-14T10:00:00Z",
  participantNames: { runner: "Alex", corp: "Robin" },
};
const deckPair = {
  runnerDeckSnapshotId: "runner-deck",
  corpDeckSnapshotId: "corp-deck",
};

function setup(useAccount = false) {
  const sessionState = createMatchSessionState();
  const accountBindingRef: { current: MatchEntryAccountBinding } = {
    current: {
      accountId: useAccount ? account.accountId : null,
      csrfToken: useAccount ? "csrf-a" : "",
    },
  };
  let pending: MatchEntryOperation | null = null;
  const setPending = vi.fn((next: MatchEntryOperation | null) => {
    pending = next;
  });
  const requests = createMatchEntryRequests({
    sessionState,
    account: () => accountBindingRef.current,
    setPending,
  });
  const setNotice = vi.fn();
  const transitions = matchTransitions({
    sessionState,
    storage: createMatchSessionStorage(sessionState),
    presentMatchStartLogo: vi.fn(),
  });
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
    playerClockMode: "none",
    playerClockMinutes: 10,
    playerClockGraceSeconds: 5,
    playerClockGraceReset: "action",
  } as const;
  const deckPairPayload = vi.fn(async () => deckPair);
  const options: Parameters<typeof matchEntry>[0] = {
    requests,
    feedback: {
      noticeT,
      setNotice,
      confirmNotice: vi.fn(),
      localizedUserError: () => "rejected",
    },
    onMatchStartNotice: vi.fn(),
    transitions,
    accountSession: {
      account: useAccount ? account : null,
      csrfToken: accountBindingRef.current.csrfToken,
    },
    gameT,
    locale: "de",
    displayName: "Alex",
    rememberDisplayName: io.rememberDisplayName,
    setupPreferencesStatus: "ready",
    seed: "entry-concurrency",
    setSeed: vi.fn(),
    deckPairPayload,
    host: {
      ...preferences,
      deckSelectionInvalid: false,
      standardDeckCatalogBlocksStart: false,
      accountMatchStartPreferencesLoadedFor: useAccount
        ? account.accountId
        : null,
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
      closeSocket: vi.fn(),
      setEntryTab: vi.fn(),
      setActiveMatchWorkspace: vi.fn(),
      refreshOpenLanMatches: vi.fn(async () => {}),
      replayChoice: {value: "private", change: () => {}},
      joinMatchIdTrimmed: joined.matchId,
      joinTokenTrimmed: "invite",
      canJoinViaOpenLan: false,
    },
  };
  return {
    options,
    sessionState,
    accountBindingRef,
    requests,
    setNotice,
    setPending,
    pending: () => pending,
    deckPairPayload,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  io.persistSession.mockReturnValue({ ok: true });
  io.loadStoredSession.mockReturnValue(null);
  io.loadRecentSession.mockReturnValue(null);
});

describe("lobby access requests", () => {
  it("never uses a previous AI seed for human host, test decks or join", async () => {
    const { options, deckPairPayload } = setup();
    options.host.testSetupMode = true;
    options.host.useSecondaryDeckSlots = true;
    io.postJson.mockResolvedValueOnce(created).mockResolvedValueOnce(joined);
    await matchEntry(options).createMatch();
    expect(deckPairPayload).toHaveBeenCalledWith("participant_a", undefined);
    expect(deckPairPayload).toHaveBeenCalledWith("participant_b", undefined);
    expect(io.postJson.mock.calls[0]?.[1]).not.toHaveProperty("seed");
    deckPairPayload.mockClear();
    await matchEntry(options).joinMatch();
    expect(deckPairPayload).toHaveBeenCalledWith("participant_b", undefined);
    expect(io.postJson.mock.calls[1]?.[1]).not.toHaveProperty("seed");
  });

  it("leaves the host's side announcement to the lobby", async () => {
    const { options, setNotice, sessionState } = setup();
    io.postJson.mockResolvedValue(created);
    await matchEntry(options).createMatch();
    expect(io.persistSession.mock.calls[0]?.[0]).toMatchObject({
      matchId: created.matchId, side: created.hostSide,
      sessionToken: created.hostSessionToken, reconnectToken: created.hostReconnectToken,
    });
    expect(sessionState.getSnapshot().session).toMatchObject({ matchId: created.matchId, side: created.hostSide });
    expect(options.onMatchStartNotice).not.toHaveBeenCalled();
    expect(setNotice.mock.calls.filter(([text]) => text)).toEqual([]);
  });
  it("leaves the joining side announcement inside the lobby", async () => {
    const { options, setNotice, sessionState } = setup();
    io.postJson.mockResolvedValue(joined);
    await matchEntry(options).joinMatch();
    expect(sessionState.getSnapshot().view?.matchId).toBe(joined.matchId);
    expect(setNotice.mock.calls.filter(([text]) => text)).toEqual([]);
  });
  it.each([
    ["de", de, "Du spielst mit „Echo“."],
    ["en", en, "You’re playing “Echo”."],
    ["fr", fr, "Vous jouez avec « Echo »."],
  ] as const)(
    "announces only the player's deck when the AI deck is hidden in %s",
    async (locale, messages, own) => {
      const { options } = setup();
      options.locale = locale;
      options.feedback.noticeT = createTranslator({
        locale,
        messages,
        namespace: "Notices",
      });
      options.gameT = createTranslator({
        locale,
        messages,
        namespace: "Board.page",
      });
      options.host.playMode = "human_vs_ai";
      options.host.matchStart = deriveMatchStart({
        ...options.host.currentAccountMatchStartPreferences,
        playMode: "human_vs_ai",
        hideAiDeck: true,
      });
      options.host.gameMode = "human_runner_vs_corp_ai";
      const playerView = buildMatchPlayerOffer(
        getPlayerView(
          createGameAfterSetup({ seed: "hidden-deck-notice" }),
          "runner",
        ),
      );
      playerView.deckMetadata!.own.deckName = "Echo";
      io.postJson.mockResolvedValue({
        ...created,
        hostSide: "runner",
        mode: "human_runner_vs_corp_ai",
        playerView,
      });
      await matchEntry(options).createMatch();
      expect(io.postJson.mock.calls[0]?.[1]).toHaveProperty("hideAiDeck", true);
      expect(options.onMatchStartNotice).toHaveBeenCalledWith(
        created.matchId,
        expect.stringContaining(own),
      );
    },
  );
  it("keeps the AI match summary separate from persistent notices", async () => {
    const { options, setNotice } = setup();
    options.host.playMode = "human_vs_ai";
    options.host.matchStart = deriveMatchStart({
      ...options.host.currentAccountMatchStartPreferences,
      playMode: "human_vs_ai",
    });
    options.host.gameMode = "human_runner_vs_corp_ai";
    const playerView = buildMatchPlayerOffer(
      getPlayerView(createGameAfterSetup({ seed: "start-notice" }), "runner"),
    );
    playerView.deckMetadata!.opponent.deckName = "Nova";
    io.postJson.mockResolvedValue({
      ...created,
      hostSide: "runner",
      mode: "human_runner_vs_corp_ai",
      playerView,
    });
    await matchEntry(options).createMatch();
    expect(io.postJson.mock.calls[0]?.[1]).not.toHaveProperty("hideAiDeck");
    expect(options.onMatchStartNotice).toHaveBeenCalledWith(
      created.matchId,
      expect.stringContaining(
        "Du startest als Runner. Decks: " +
          playerView.deckMetadata!.own.deckName +
          " gegen Nova.",
      ),
    );
    expect(setNotice.mock.calls.filter(([text]) => text)).toEqual([]);
  });
  it("starts a private human vs AI match without saving over the waiting player's preferences", async () => {
    const { options, setNotice, sessionState } = setup(true);
    options.host.practice = true;
    options.host.playMode = "human_vs_ai";
    options.host.matchStart = deriveMatchStart({
      ...options.host.currentAccountMatchStartPreferences,
      playMode: "human_vs_ai",
      humanAiSideSelection: "runner",
      corpAiVariant: "maestro",
    });
    options.host.gameMode = "human_runner_vs_corp_ai";
    const playerView = buildMatchPlayerOffer(
      getPlayerView(createGameAfterSetup({ seed: "practice-start" }), "runner"),
    );
    io.postJson.mockResolvedValue({
      ...created,
      hostSide: "runner",
      mode: "human_runner_vs_corp_ai",
      matchStatus: "active",
      playerView,
    });
    await matchEntry(options).createMatch();
    expect(sessionState.getSnapshot().view?.matchStatus).toBe("active");
    expect(setNotice.mock.calls.filter(([text]) => text)).toEqual([]);
    expect(options.onMatchStartNotice).not.toHaveBeenCalled();
    expect(io.savePreferences).not.toHaveBeenCalled();
    const body = io.postJson.mock.calls[0]?.[1];
    expect(body).toMatchObject({
      isPublic: false,
      playMode: "human_vs_ai",
      corpAiVariant: "maestro",
      runnerDifficulty: "hard",
      corpDifficulty: "hard",
    });
    expect(body).not.toHaveProperty("lobbyOptions");
    expect(body).not.toHaveProperty("lobbyPin");
  });
  it("uses the human lobby selection independently of AI visibility and clears the PIN after creation", async () => {
    const { options } = setup();
    const setPin = vi.fn();
    options.host.lobbySetup = {
      options: { access: "pin", tags: ["fast"] },
      pin: "0023",
      setPin,
      setOptions: vi.fn(),
    };
    options.host.spectatorsAllowed = false;
    options.host.replayChoice = { value: "view", change: vi.fn() };
    io.postJson.mockResolvedValue(created);
    await matchEntry(options).createMatch();
    expect(io.postJson.mock.calls[0]?.[1]).toMatchObject({
      lobbyOptions: { access: "pin", tags: ["fast"] },
      isPublic: true,
      spectatorsAllowed: false,
      replaySharing: "view",
      lobbyPin: "0023",
    });
    expect(options.host.replayChoice.change).not.toHaveBeenCalled();
    expect(setPin).toHaveBeenCalledWith("");
  });
  it("keeps a PIN rejection distinct from a closed public match", async () => {
    const { options, setNotice, sessionState } = setup();
    options.join.canJoinViaOpenLan = true;
    options.join.joinTokenTrimmed = "";
    options.join.lobbyPin = "0042";
    options.join.replayChoice = { value: "download", change: vi.fn() };
    options.join.clearPin = vi.fn();
    io.postJson
      .mockResolvedValueOnce({ error: { code: "invalid_lobby_pin" } })
      .mockResolvedValueOnce(joined);
    await matchEntry(options).joinMatch();
    expect(io.postJson.mock.calls[0]?.[0]).toBe(
      "/api/matches/joined-match/join",
    );
    expect(io.postJson.mock.calls[0]?.[1]).toMatchObject({ lobbyPin: "0042", replaySharing: "download" });
    expect(setNotice).toHaveBeenLastCalledWith("rejected");
    expect(options.join.clearPin).not.toHaveBeenCalled();
    expect(sessionState.getSnapshot().session).toBeNull();
    expect(io.persistSession).not.toHaveBeenCalled();
    await matchEntry(options).joinMatch();
    expect(options.join.clearPin).toHaveBeenCalledOnce();
    expect(options.join.replayChoice.change).not.toHaveBeenCalled();
    expect(sessionState.getSnapshot().session).toMatchObject({
      matchId: joined.matchId, side: joined.side, sessionToken: joined.sessionToken,
    });
  });
});

describe("match entry request ownership", () => {
  it.each(["guest", "user", "admin"] as const)(
    "limits AI tracing for %s",
    async (role) => {
      const { options } = setup(role !== "guest");
      if (role !== "guest")
        options.accountSession.account = { ...account, role };
      options.host.playMode = "human_vs_ai";
      options.host.matchStart = deriveMatchStart({
        ...options.host.currentAccountMatchStartPreferences,
        playMode: "human_vs_ai",
      });
      options.host.aiTraceStartMode = "detailed";
      io.savePreferences.mockResolvedValue({ invalidDeckSlots: [] });
      io.postJson.mockResolvedValue(created);
      await matchEntry(options).createMatch();
      expect(io.postJson).toHaveBeenCalledOnce();
      const [, body, csrf] = io.postJson.mock.calls[0]!;
      expect(body.aiTraceMode).toBe(role === "admin" ? "detailed" : undefined);
      expect(csrf).toBe(role === "admin" ? "csrf-a" : undefined);
    },
  );
  it.each([
    ["create", "loading"],
    ["create", "failed"],
    ["join", "loading"],
    ["join", "failed"],
  ] as const)(
    "%s waits while setup preferences are %s",
    async (kind, status) => {
      const ui = setup();
      ui.options.setupPreferencesStatus = status;
      const entry = matchEntry(ui.options);
      await (kind === "create" ? entry.createMatch() : entry.joinMatch());
      expect(ui.deckPairPayload).not.toHaveBeenCalled();
      expect(io.postJson).not.toHaveBeenCalled();
      expect(io.savePreferences).not.toHaveBeenCalled();
      expect(ui.sessionState.getSnapshot().session).toBeNull();
      expect(ui.setNotice).toHaveBeenLastCalledWith(
        status === "failed"
          ? de.Notices.preferencesLoadFailed
          : de.Notices.preferencesStillLoading,
      );
      expect(ui.pending()).toBeNull();
    },
  );

  it.each(["create", "join"] as const)(
    "%s accepts its server response when the preference owner cannot save the display name",
    async (kind) => {
      const ui = setup();
      io.rememberDisplayName.mockReturnValue(false);
      io.postJson.mockResolvedValue(kind === "create" ? created : joined);
      const entry = matchEntry(ui.options);
      await (kind === "create" ? entry.createMatch() : entry.joinMatch());
      expect(io.rememberDisplayName).toHaveBeenCalledWith("Alex");
      expect(ui.sessionState.getSnapshot().session?.matchId).toBe(
        kind === "create" ? created.matchId : joined.matchId,
      );
      expect(ui.pending()).toBeNull();
    },
  );

  it.each(["create", "join"] as const)(
    "%s holds one entry slot across deck preparation, rerender and HTTP",
    async (kind) => {
      const ui = setup();
      const decks = deferred<typeof deckPair>();
      const response = deferred<
        ApiCreateMatchResponse | ApiJoinMatchResponse
      >();
      const posted = deferred<void>();
      ui.deckPairPayload.mockReturnValue(decks.promise);
      io.postJson.mockImplementation(() => {
        posted.resolve();
        return response.promise;
      });
      const enter = (entry: ReturnType<typeof matchEntry>) =>
        kind === "create" ? entry.createMatch() : entry.joinMatch();

      const first = enter(matchEntry(ui.options));
      await enter(matchEntry(ui.options));
      expect(ui.pending()).toEqual({ kind });
      expect(ui.deckPairPayload).toHaveBeenCalledOnce();
      expect(io.postJson).not.toHaveBeenCalled();
      decks.resolve(deckPair);
      await posted.promise;
      await enter(matchEntry(ui.options));
      expect(io.postJson).toHaveBeenCalledOnce();
      response.resolve(kind === "create" ? created : joined);
      await first;

      expect(ui.sessionState.getSnapshot().session?.matchId).toBe(
        kind === "create" ? created.matchId : joined.matchId,
      );
      expect(io.persistSession).toHaveBeenCalledOnce();
      expect(ui.pending()).toBeNull();
      expect(ui.setPending.mock.calls).toEqual([[{ kind }], [null]]);
    },
  );

  it("blocks joining while creation is still preparing its deck payload", async () => {
    const ui = setup();
    const decks = deferred<typeof deckPair>();
    ui.deckPairPayload.mockReturnValue(decks.promise);
    io.postJson.mockResolvedValue(created);
    const first = matchEntry(ui.options).createMatch();
    await matchEntry(ui.options).joinMatch();
    expect(ui.pending()).toEqual({ kind: "create" });
    expect(ui.deckPairPayload).toHaveBeenCalledOnce();
    decks.resolve(deckPair);
    await first;
    expect(io.postJson).toHaveBeenCalledOnce();
    expect(io.postJson.mock.calls[0]?.[0]).toBe("/api/matches");
  });

  it.each(["create", "join"] as const)(
    "%s releases the entry slot after failure and allows a deliberate retry",
    async (kind) => {
      const ui = setup();
      const enter = () => {
        const entry = matchEntry(ui.options);
        return kind === "create" ? entry.createMatch() : entry.joinMatch();
      };
      io.postJson.mockRejectedValueOnce(new Error("network unavailable"));
      await enter();
      expect(ui.pending()).toBeNull();
      expect(ui.setNotice).toHaveBeenLastCalledWith(
        kind === "create"
          ? de.Notices.matchCreateFailed
          : de.Notices.joinStartFailed,
      );
      io.postJson.mockResolvedValue(kind === "create" ? created : joined);
      await enter();
      expect(io.postJson).toHaveBeenCalledTimes(2);
      expect(io.persistSession).toHaveBeenCalledOnce();
      expect(ui.pending()).toBeNull();
    },
  );

  it.each(["success", "error"] as const)(
    "a delayed %s cannot reopen an entry or release a newer request after a session change",
    async (outcome) => {
      const ui = setup();
      const oldResponse = deferred<ApiCreateMatchResponse>();
      const newResponse = deferred<ApiJoinMatchResponse>();
      const firstPosted = deferred<void>();
      const secondPosted = deferred<void>();
      io.postJson
        .mockImplementationOnce(() => {
          firstPosted.resolve();
          return oldResponse.promise;
        })
        .mockImplementationOnce(() => {
          secondPosted.resolve();
          return newResponse.promise;
        });
      const oldRequest = matchEntry(ui.options).createMatch();
      await firstPosted.promise;
      ui.sessionState.setSession(otherSession);
      ui.sessionState.setSession(null);
      const newRequest = matchEntry(ui.options).joinMatch();
      await secondPosted.promise;
      ui.setNotice("Current entry");

      if (outcome === "success") oldResponse.resolve(created);
      else oldResponse.reject(new Error("late failure"));
      await oldRequest;
      expect(ui.sessionState.getSnapshot().session).toBeNull();
      expect(io.persistSession).not.toHaveBeenCalled();
      expect(ui.setNotice).toHaveBeenLastCalledWith("Current entry");
      expect(ui.pending()).toEqual({ kind: "join" });

      newResponse.resolve(joined);
      await newRequest;
      expect(ui.sessionState.getSnapshot().session?.matchId).toBe(
        joined.matchId,
      );
      expect(io.persistSession).toHaveBeenCalledOnce();
      expect(ui.pending()).toBeNull();
    },
  );

  it("does not prepare decks or overwrite a preference baseline after switching accounts", async () => {
    const ui = setup(true);
    const response = deferred<AccountMatchStartPreferencesResponse>();
    io.savePreferences.mockReturnValue(response.promise);
    const request = matchEntry(ui.options).createMatch();
    expect(io.savePreferences).toHaveBeenCalledOnce();
    ui.accountBindingRef.current = {
      accountId: "account-b",
      csrfToken: "csrf-b",
    };
    ui.requests.discardStale();
    ui.options.host.accountMatchStartPreferencesBaselineRef.current =
      "new account baseline";
    ui.setNotice("Account changed");
    response.resolve({
      preferences: ui.options.host.currentAccountMatchStartPreferences,
      invalidDeckSlots: [],
    });
    await request;
    expect(ui.pending()).toBeNull();
    expect(ui.deckPairPayload).not.toHaveBeenCalled();
    expect(io.postJson).not.toHaveBeenCalled();
    expect(
      ui.options.host.accountMatchStartPreferencesBaselineRef.current,
    ).toBe("new account baseline");
    expect(ui.setNotice).toHaveBeenLastCalledWith("Account changed");
  });

  it("rejects an old entry handler after leaving and returning to the same account", async () => {
    const ui = setup(true);
    const stale = matchEntry(ui.options);
    ui.accountBindingRef.current = { accountId: null, csrfToken: "" };
    ui.accountBindingRef.current = {
      accountId: account.accountId,
      csrfToken: "csrf-a",
    };
    await stale.createMatch();
    expect(io.savePreferences).not.toHaveBeenCalled();
    expect(ui.deckPairPayload).not.toHaveBeenCalled();
    expect(ui.setPending).not.toHaveBeenCalled();
  });

  it("stops a prepared join before sending when another session is chosen", async () => {
    const ui = setup();
    const decks = deferred<typeof deckPair>();
    ui.deckPairPayload.mockReturnValue(decks.promise);
    const request = matchEntry(ui.options).joinMatch();
    ui.sessionState.setSession(otherSession);
    decks.resolve(deckPair);
    await request;
    expect(io.postJson).not.toHaveBeenCalled();
    expect(ui.sessionState.getSnapshot().session).toMatchObject({
      matchId: otherSession.matchId, side: otherSession.side,
      sessionToken: otherSession.sessionToken, reconnectToken: otherSession.reconnectToken,
    });
    expect(ui.pending()).toBeNull();
  });

  it("opens a waiting lobby without joining again or choosing decks", async () => {
    const ui = setup(true);
    io.rejoin.mockResolvedValue({
      ...joined,
      matchStatus: "pending",
      eventTail: [],
    });
    await matchEntry(ui.options).rejoinAccountGame({
      matchId: joined.matchId,
      status: "pending",
    });
    expect(ui.sessionState.getSnapshot().view).toMatchObject({
      matchId: joined.matchId,
      matchStatus: "pending",
      side: joined.side,
    });
    expect(ui.options.join.setEntryTab).toHaveBeenCalledWith("play");
    expect(ui.deckPairPayload).not.toHaveBeenCalled();
    expect(io.postJson).not.toHaveBeenCalled();
    expect(ui.pending()).toBeNull();
  });

  it("opens the board if the countdown ended after the list loaded", async () => {
    const ui = setup(true);
    const playerView = buildMatchPlayerOffer(
      getPlayerView(
        createGameAfterSetup({ seed: "account-countdown" }),
        "runner",
      ),
    );
    io.rejoin.mockResolvedValue({
      ...joined,
      matchStatus: "active",
      playerView,
    });
    await matchEntry(ui.options).rejoinAccountGame({
      matchId: joined.matchId,
      status: "countdown",
    });
    expect(ui.sessionState.getSnapshot().view).toMatchObject({
      matchId: joined.matchId, matchStatus: "active", matchVersion: joined.matchVersion,
      playerView: { side: playerView.side, stateVersion: playerView.stateVersion, phase: playerView.phase,
        own: { credits: playerView.own.credits, clicks: playerView.own.clicks } },
    });
    expect(ui.options.join.setActiveMatchWorkspace).toHaveBeenCalledWith(
      "game",
    );
  });

  it("account rejoin shares the entry slot and opens the returned active view once", async () => {
    const ui = setup(true);
    ui.options.setupPreferencesStatus = "failed";
    const response = deferred<ApiJoinMatchResponse>();
    io.rejoin.mockReturnValue(response.promise);
    const request = matchEntry(ui.options).rejoinAccountGame(activePublicMatch);
    await matchEntry(ui.options).rejoinAccountGame(activePublicMatch);
    await matchEntry(ui.options).createMatch();
    await matchEntry(ui.options).joinMatch();
    expect(io.rejoin).toHaveBeenCalledOnce();
    expect(io.rejoin).toHaveBeenCalledWith({ matchId: joined.matchId, csrfToken: "csrf-a" });
    expect(ui.pending()).toEqual({ kind: "rejoin", matchId: joined.matchId });
    expect(io.savePreferences).not.toHaveBeenCalled();
    expect(ui.deckPairPayload).not.toHaveBeenCalled();
    const playerView = buildMatchPlayerOffer(
      getPlayerView(
        createGameAfterSetup({ seed: "account-rejoin-entry" }),
        "runner",
      ),
    );
    response.resolve({ ...joined, playerView });
    await request;
    expect(ui.sessionState.getSnapshot().view).toMatchObject({
      matchId: joined.matchId,
      playerView: { side: playerView.side, stateVersion: playerView.stateVersion, phase: playerView.phase,
        own: { credits: playerView.own.credits, clicks: playerView.own.clicks } },
    });
    expect(ui.options.join.closeSocket).toHaveBeenCalledOnce();
    expect(ui.options.join.setActiveMatchWorkspace).toHaveBeenCalledWith(
      "game",
    );
    expect(ui.pending()).toBeNull();
  });

  it("does not close the current socket for an obsolete account-rejoin response", async () => {
    const ui = setup(true);
    const response = deferred<ApiJoinMatchResponse>();
    io.rejoin.mockReturnValue(response.promise);
    const request = matchEntry(ui.options).rejoinAccountGame(activePublicMatch);
    ui.sessionState.setSession(otherSession);
    ui.setNotice("Chosen session");
    response.resolve(joined);
    await request;
    expect(ui.sessionState.getSnapshot().session).toMatchObject({
      matchId: otherSession.matchId, side: otherSession.side,
      sessionToken: otherSession.sessionToken, reconnectToken: otherSession.reconnectToken,
    });
    expect(ui.options.join.closeSocket).not.toHaveBeenCalled();
    expect(io.persistSession).not.toHaveBeenCalled();
    expect(ui.setNotice).toHaveBeenLastCalledWith("Chosen session");
    expect(ui.pending()).toBeNull();
  });
  it("refreshes the host quote before create and shows newly full or changed storage without preventing a subsequent confirmed start", async () => {
    const ui = setup(true);
    const free = {
      active: { used: 0, limit: 1 },
      storedHuman: { used: 4, limit: 5 },
      storedAi: { used: 0, limit: 1 },
      fullStorageReconnectGraceMs: 300_000,
    };
    const full = {
      ...free,
      storedHuman: { used: 5, limit: 5 },
      fullStorageReconnectGraceMs: 420_000,
    };
    ui.options.host.storageCapacity = free;
    ui.options.host.refreshStorageQuote = vi.fn(async () => full);
    io.savePreferences.mockResolvedValue({ invalidDeckSlots: [] });
    io.postJson.mockResolvedValue(created);
    await matchEntry(ui.options).createMatch();
    expect(io.postJson).not.toHaveBeenCalled();
    expect(ui.pending()).toBeNull();
    ui.options.host.storageCapacity = full;
    await matchEntry(ui.options).createMatch();
    expect(io.postJson).toHaveBeenCalledOnce();
    expect(io.postJson.mock.calls[0]?.[0]).toBe("/api/matches");
  });

  it("a stored match uses only the explicit version-bound resume path and retains server pending state/mode", async () => {
    const ui = setup(true);
    const interruption = {
      status: "interrupted",
      reason: "agreed_pause",
      startedAt: "2026-12-24T20:00:00Z",
      resumeDeadline: "2026-12-26T20:00:00Z",
      storage: "saved",
      clockFrozen: true,
      serverTime: "2026-12-24T20:00:00Z",
    } as const;
    await matchEntry(ui.options).rejoinAccountGame({
      matchId: joined.matchId,
      status: "active",
      matchInterruption: interruption,
    });
    expect(io.resume).not.toHaveBeenCalled();
    expect(io.rejoin).not.toHaveBeenCalled();
    await matchEntry(ui.options).rejoinAccountGame({
      matchId: joined.matchId,
      status: "active",
      matchInterruption: interruption,
      matchVersion: 7,
    });
    expect(io.resume).not.toHaveBeenCalled();
    expect(ui.setNotice).toHaveBeenLastCalledWith("rejected");
    ui.options.getAccountResumeReadyId = () => "ready-generation";
    io.resume.mockResolvedValue({
      ...joined,
      mode: "human_vs_human",
      matchVersion: 8,
      matchStatus: "active",
      matchResumePending: true,
      playerView: buildMatchPlayerOffer(
        getPlayerView(createGameAfterSetup({ seed: "joint-resume" }), "runner"),
      ),
    });
    await matchEntry(ui.options).rejoinAccountGame({
      matchId: joined.matchId,
      status: "active",
      matchInterruption: interruption,
      matchVersion: 7,
    });
    expect(io.resume).toHaveBeenCalledWith({
      matchId: joined.matchId,
      csrfToken: "csrf-a",
      knownMatchVersion: 7,
      readyId: "ready-generation",
    });
    expect(io.rejoin).not.toHaveBeenCalled();
    expect(ui.sessionState.getSnapshot().session?.mode).toBe("human_vs_human");
    expect(ui.sessionState.getSnapshot().view).toMatchObject({
      matchResumePending: true,
      matchVersion: 8,
    });
  });
});

// The Sealed preparation is server-owned; this synthetic view contains only
// its public recipe and the authenticated participant's registration binding.
import { DEFAULT_SEALED_RECIPE } from "@netgrid/decks";
import type { SealedSoloPreparation } from "../match-start/sealed-play-model";
function readySealed(side: "corp" | "runner"): SealedSoloPreparation {
  return {
    sessionId: "sealed-prepared",
    initialSide: side,
    recipe: {
      ...DEFAULT_SEALED_RECIPE,
      corpParticipant: side === "corp" ? 0 : 1,
    },
    matchCardPool: "originalset_proteus",
    status: "registered",
    requiredSides: [side],
    registrations: [{ side, draftId: "mine", draftVersion: 3 }],
  };
}
function sealedCreated(side: "corp" | "runner"): ApiCreateMatchResponse {
  return {
    ...created,
    hostSide: side,
    mode:
      side === "corp" ? "human_corp_vs_runner_ai" : "human_runner_vs_corp_ai",
    matchStatus: "active",
    playerView: buildMatchPlayerOffer(
      getPlayerView(
        createGameAfterSetup({ seed: "synthetic-ui-response" }),
        side,
      ),
    ),
  };
}
describe("registered Sealed solo admission", () => {
  it.each([
    ["runner", "oldboy"],
    ["runner", "maestro"],
    ["corp", "maestro"],
  ] as const)(
    "opens the normal host view as %s against the selected bot %s",
    async (side, variant) => {
      const ui = setup(true),
        error = vi.fn();
      // Deliberately invalid Constructed selection must not affect Sealed.
      ui.options.host.deckSelectionInvalid = true;
      ui.options.host.standardDeckCatalogBlocksStart = true;
      io.postJson.mockResolvedValue(sealedCreated(side));
      expect(
        await matchEntry(ui.options).createSealedMatch(
          readySealed(side),
          variant,
          error,
        ),
      ).toBe(true);
      expect(io.postJson).toHaveBeenCalledOnce();
      const [path, body, csrf] = io.postJson.mock.calls[0]!;
      expect(path).toBe("/api/matches");
      expect(csrf).toBe("csrf-a");
      expect(body).toMatchObject({
        acquisitionMode: "sealed",
        sealedSessionId: "sealed-prepared",
        playMode: "human_vs_ai",
        humanSide: side,
        hostSide: side,
        isPublic: false,
        spectatorsAllowed: false,
        settings: {
          matchFormat: "rules_match",
          cardPool: "originalset_proteus",
          rulesFormatId: "unlimited",
          agendaPointsToWin: 7,
        },
      });
      if (side === "runner") expect(body.corpAiVariant).toBe(variant);
      else expect(body).not.toHaveProperty("corpAiVariant");
      for (const key of [
        "seed",
        "aiDeckPolicy",
        "runnerDeckSnapshotId",
        "corpDeckSnapshotId",
        "participantDecks",
        "pool",
        "snapshot",
        "draftId",
      ])
        expect(body).not.toHaveProperty(key);
      expect(ui.deckPairPayload).not.toHaveBeenCalled();
      expect(io.savePreferences).not.toHaveBeenCalled();
      expect(ui.options.setSeed).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
      expect(ui.sessionState.getSnapshot().session).toMatchObject({
        matchId: created.matchId,
        side,
      });
      expect(ui.sessionState.getSnapshot().view?.matchStatus).toBe("active");
      expect(io.persistSession).toHaveBeenCalledOnce();
      expect(ui.pending()).toBeNull();
    },
  );
  it("rejects unfinished and side-swap preparations and guest starts before network", async () => {
    const ui = setup(true),
      error = vi.fn();
    const entry = matchEntry(ui.options);
    await entry.createSealedMatch(
      { ...readySealed("runner"), status: "building", registrations: [] },
      "oldboy",
      error,
    );
    await entry.createSealedMatch(
      {
        ...readySealed("runner"),
        recipe: { ...DEFAULT_SEALED_RECIPE, sides: "side-swap" },
      },
      "oldboy",
      error,
    );
    await matchEntry(setup(false).options).createSealedMatch(
      readySealed("corp"),
      "oldboy",
      error,
    );
    expect(io.postJson).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(3);
    expect(ui.pending()).toBeNull();
  });
  it("keeps bot-deck failure, prior start and duplicate clicks safe with no fallback", async () => {
    const ui = setup(true),
      error = vi.fn(),
      wait = deferred<unknown>();
    io.postJson.mockReturnValueOnce(wait.promise);
    const first = matchEntry(ui.options).createSealedMatch(
      readySealed("runner"),
      "maestro",
      error,
    );
    expect(
      await matchEntry(ui.options).createSealedMatch(
        readySealed("runner"),
        "maestro",
        error,
      ),
    ).toBe(false);
    expect(io.postJson).toHaveBeenCalledOnce();
    wait.resolve({ error: { code: "sealed_bot_deck_unavailable" } });
    expect(await first).toBe(false);
    expect(error).toHaveBeenCalledWith("sealed_bot_deck_unavailable");
    io.postJson.mockResolvedValueOnce({
      error: { code: "sealed_start_already_created" },
    });
    expect(
      await matchEntry(ui.options).createSealedMatch(
        readySealed("runner"),
        "maestro",
        error,
      ),
    ).toBe(false);
    expect(error).toHaveBeenLastCalledWith("sealed_start_already_created");
    expect(io.postJson).toHaveBeenCalledTimes(2);
    expect(ui.deckPairPayload).not.toHaveBeenCalled();
    expect(io.persistSession).not.toHaveBeenCalled();
    expect(ui.sessionState.getSnapshot().session).toBeNull();
    expect(ui.pending()).toBeNull();
  });
  it("does not bind a late response from a previous account", async () => {
    const ui = setup(true),
      error = vi.fn(),
      wait = deferred<ApiCreateMatchResponse>();
    io.postJson.mockReturnValueOnce(wait.promise);
    const first = matchEntry(ui.options).createSealedMatch(
      readySealed("corp"),
      "oldboy",
      error,
    );
    ui.accountBindingRef.current = {
      accountId: "new-account",
      csrfToken: "csrf-b",
    };
    wait.resolve(sealedCreated("corp"));
    expect(await first).toBe(false);
    expect(io.persistSession).not.toHaveBeenCalled();
    expect(ui.sessionState.getSnapshot().session).toBeNull();
    expect(error).not.toHaveBeenCalled();
  });
});

describe("explicit S4 peer confirmation", () => {
  it("keeps a conscious PvP pause saved after the first explicit resume confirmation", async () => {
    const ui = setup(true);
    ui.options.getAccountResumeReadyId = () => "fresh-ready";
    const interruption = {
      status: "interrupted",
      reason: "agreed_pause",
      startedAt: "2026-12-27T00:00:00Z",
      resumeDeadline: "2027-04-06T00:00:00Z",
      storage: "saved",
      clockFrozen: true,
      serverTime: "2026-12-27T00:00:00Z",
    } as const;
    io.resume.mockResolvedValueOnce({ awaitingPeer: true });
    const entry = {
      matchId: "consciously-saved",
      status: "active",
      matchInterruption: interruption,
      matchVersion: 9,
    } as const;
    await matchEntry(ui.options).rejoinAccountGame(entry);
    expect(io.resume).toHaveBeenCalledWith({
      matchId: entry.matchId,
      knownMatchVersion: 9,
      readyId: "fresh-ready",
      csrfToken: "csrf-a",
    });
    expect(ui.setNotice).toHaveBeenLastCalledWith(
      de.Notices.resumeAwaitingPeer,
    );
    expect(ui.sessionState.getSnapshot().session).toBeNull();
    expect(io.persistSession).not.toHaveBeenCalled();
    expect(io.rejoin).not.toHaveBeenCalled();
  });
  it("waits for a fresh live ready lease and both Sealed participants' explicit start", async () => {
    const ui = setup(true),
      failure = vi.fn();
    const view = {
      ...readySealed("corp"),
      pvp: true,
      opponentReady: true,
    } as const;
    expect(
      await matchEntry(ui.options).createSealedMatch(view, "maestro", failure),
    ).toBe(false);
    expect(io.postJson).not.toHaveBeenCalled();
    expect(failure).toHaveBeenCalledWith("sealed_start_offline");
    ui.options.getAccountResumeReadyId = () => "ready-pvp";
    expect(
      await matchEntry(ui.options).createSealedMatch(
        { ...view, opponentReady: false },
        "maestro",
        failure,
      ),
    ).toBe(false);
    expect(io.postJson).not.toHaveBeenCalled();
    io.postJson.mockResolvedValueOnce({ awaitingPeer: true });
    expect(
      await matchEntry(ui.options).createSealedMatch(view, "maestro", failure),
    ).toBe(false);
    expect(io.postJson).toHaveBeenCalledWith(
      "/api/matches",
      expect.objectContaining({
        acquisitionMode: "sealed",
        sealedSessionId: view.sessionId,
        playMode: "human_vs_human",
        readyId: "ready-pvp",
        hostSide: "corp",
      }),
      "csrf-a",
    );
    const body = io.postJson.mock.calls[0]?.[1];
    expect(body).not.toHaveProperty("corpAiVariant");
    expect(body).not.toHaveProperty("lobbyOptions");
    expect(body).not.toHaveProperty("countdownSeconds");
    expect(body).toMatchObject({
      settings: {
        traceRulesProfile: "modern_open",
        playerClock: { mode: "none" },
      },
    });
    expect(body).not.toHaveProperty("seed");
    expect(body).not.toHaveProperty("runnerDeckSnapshotId");
    expect(failure).toHaveBeenLastCalledWith("sealed_start_awaiting_peer");
    expect(io.persistSession).not.toHaveBeenCalled();
    expect(ui.sessionState.getSnapshot().session).toBeNull();
    expect(ui.pending()).toBeNull();
    io.postJson.mockResolvedValueOnce({
      ...sealedCreated("corp"),
      mode: "human_vs_human",
    });
    expect(
      await matchEntry(ui.options).createSealedMatch(view, "maestro", failure),
    ).toBe(true);
    expect(ui.sessionState.getSnapshot().session).toMatchObject({
      matchId: created.matchId,
      side: "corp",
      mode: "human_vs_human",
    });
    expect(ui.deckPairPayload).not.toHaveBeenCalled();
  });
});


describe("S5 sealed successor admission", () => {
  it("confirms only the account-bound predecessor, waits for peer, and opens the returned next side", async () => {
    const ui = setup(true), failure = vi.fn();
    const getReady = vi.fn(() => "fresh-prior-ready");
    ui.options.getAccountResumeReadyId = getReady;
    const view = { ...readySealed("corp"), pvp: true, matchId: "completed-prior", build: {
      settings: {timing:"sync",initialMinutes:30,deckChange:true,betweenMinutes:10,allowFallback:true,matchFormat:"two_game_side_swap",gamesPlanned:4}, phase:"between",state:"frozen",poolVisible:true,ownReady:true,opponentReady:true,ownStarted:true,selectedDrafts:[], previousMatchId:"completed-prior",nextSide:"runner"
    }} as const;
    io.postJson.mockResolvedValueOnce({awaitingPeer:true});
    expect(await matchEntry(ui.options).createSealedMatch(view,"maestro",failure)).toBe(false);
    expect(getReady).toHaveBeenCalledWith("completed-prior");
    expect(io.postJson).toHaveBeenCalledWith(`/api/account/sealed/${view.sessionId}/next`,{readyId:"fresh-prior-ready"},"csrf-a");
    expect(ui.sessionState.getSnapshot().session).toBeNull();
    const created={...sealedCreated("runner"),mode:"human_vs_human" as const};
    io.postJson.mockResolvedValueOnce(created);
    expect(await matchEntry(ui.options).createSealedMatch(view,"maestro",failure)).toBe(true);
    expect(ui.sessionState.getSnapshot().session).toMatchObject({matchId:created.matchId,side:"runner"});
  });
});

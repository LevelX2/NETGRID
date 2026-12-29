import { describe, expect, it, vi } from "vitest";
import {
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
} from "@netgrid/runtime-data/product-default-decks";
import { isLobbyOptions, isLobbyPin } from "@netgrid/shared";
import { createNetgridHttpServer } from "./http-server";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

const decks = {
  runnerDeckSnapshotId: PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
  corpDeckSnapshotId: PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
};
const host = { hostSide: "runner" as const, participantADecks: decks };
const options = {
  access: "pin",
  tags: ["fast", "practice", "beginner"],
} as const;
function fixture() {
  let now = Date.parse("2026-12-01T00:00:00Z");
  const storage = new InMemoryMatchStorage();
  const open = () =>
    new MultiplayerService(storage, { now: () => new Date(now).toISOString() });
  return {
    storage,
    open,
    service: open(),
    advance: (milliseconds = 61000) => {
      now += milliseconds;
    },
  };
}
describe("lobby access", () => {
  it("only accepts fixed traits from distinct categories and four digits", async () => {
    expect(isLobbyOptions(options)).toBe(true);
    for (const tags of [
      ["free text"],
      ["normal", "fast"],
      ["beginner", "beginner"],
      [...options.tags, "relaxed"],
    ]) {
      expect(isLobbyOptions({ ...options, tags })).toBe(false);
    }
    expect(isLobbyOptions({ ...options, pin: "0001" })).toBe(false);
    const { service } = fixture();
    for (const pin of [" 001", "12345", "123", "1.23", 1234, undefined]) {
      expect(isLobbyPin(pin)).toBe(false);
    }
    await expect(
      service.createMatch({
        ...host,
        lobbyOptions: { access: "pin", tags: [] },
      }),
    ).rejects.toThrow("invalid_lobby_options");
    await expect(
      service.createMatch({
        ...host,
        isPublic: true,
        lobbyOptions: { access: "private", tags: [] },
      }),
    ).rejects.toThrow("invalid_lobby_options");
  });
  it.each(["public", "pin"] as const)(
    "pauses %s joins and preserves account access until the host socket returns",
    async (access) => {
      const { service, advance } = fixture();
      const { matchId, hostSide, hostSessionToken } = await service.createMatch(
        {
          ...host,
          identityKind: "account",
          lobbyOptions: { access, tags: [] },
          ...(access === "pin" ? { lobbyPin: "0042" } : {}),
        },
      );
      const account = [{ matchId, participantSlot: "player_a" as const }];
      await service.setConnected(matchId, hostSide, hostSessionToken, true);
      await service.setConnected(matchId, hostSide, hostSessionToken, false);
      expect(await service.listOpenMatches()).toEqual([]);
      expect(await service.listPublicMatches()).toEqual([]);
      expect(await service.listAccountActiveMatches(account)).toMatchObject([
        { matchId, status: "pending", waitingForJoiner: true },
      ]);
      expect(await service.getJoinInfo(matchId)).toMatchObject({
        code: "lobby_host_offline",
      });
      if (access === "pin")
        expect(await service.verifyLobbyPin(matchId, "0042")).toHaveProperty(
          "error",
        );
      const input = access === "pin" ? { ...decks, lobbyPin: "0042" } : decks;
      expect(await service.joinMatch(matchId, input)).toMatchObject({
        error: { code: "lobby_host_offline" },
      });
      advance(299_999);
      const back = await service.rejoinBoundAccountMatch(
        matchId,
        async () => "player_a",
      );
      if ("error" in back) throw new Error(back.error.code);
      expect(await service.listPublicMatches()).toEqual([]);
      await service.setConnected(matchId, back.side, back.sessionToken, true);
      advance(1);
      expect(await service.expireDisconnectedLobby(matchId)).toBeUndefined();
      expect(await service.listPublicMatches()).toMatchObject([{ matchId }]);
      expect(await service.listOpenMatches()).toMatchObject([{ matchId }]);
      expect(await service.joinMatch(matchId, input)).toMatchObject({
        matchId,
      });
    },
  );

  it("reserves the seat in a pending series continuation for the previous opponent", async () => {
    const { service } = fixture();
    const { matchId } = await service.createMatch({
      hostSide: "runner",
      identityKind: "account",
      settings: { matchFormat: "two_game_side_swap" },
      series: {
        seriesId: "series-test",
        gameNumber: 2,
        gamesPlanned: 2,
        runnerPlayer: "player_a",
        corpPlayer: "player_b",
        previousResults: [],
        previousMatchId: "previous",
      },
    });
    const matches = await service.listAccountActiveMatches([
      { matchId, participantSlot: "player_a" },
    ]);
    expect(matches).toMatchObject([{ matchId, status: "pending" }]);
    expect(matches[0]).not.toHaveProperty("waitingForJoiner");
  });

  it("expires a disconnected private host on the original deadline after restart", async () => {
    const { service, open, advance } = fixture();
    const created = await service.createMatch({
      ...host,
      identityKind: "account",
    });
    const { matchId, hostSide, hostSessionToken } = created;
    const token = new URL(created.joinUrl!).searchParams.get("joinToken")!;
    await service.setConnected(matchId, hostSide, hostSessionToken, false);
    expect(await service.joinMatch(matchId, { ...decks, token })).toMatchObject(
      {
        error: { code: "lobby_host_offline" },
      },
    );
    expect(await service.getJoinInfo(matchId, "wrong")).toMatchObject({
      code: "invalid_token",
    });
    advance(180_000);
    const restarted = open();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const handle = createNetgridHttpServer(restarted);
    try {
      const broadcast = vi.spyOn(handle.realtime, "broadcastLifecycle");
      await new Promise<void>((resolve) =>
        handle.server.listen(0, "127.0.0.1", resolve),
      );
      advance(119_999);
      await vi.advanceTimersByTimeAsync(119_999);
      expect(await restarted.expireDisconnectedLobby(matchId)).toBeUndefined();
      advance(1);
      expect(
        await restarted.setConnected(matchId, hostSide, hostSessionToken, true),
      ).toHaveProperty("error");
      expect(
        await restarted.listAccountActiveMatches([
          { matchId, participantSlot: "player_a" },
        ]),
      ).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      expect(broadcast).toHaveBeenCalledOnce();
      expect(broadcast.mock.calls[0]?.[0]).toMatchObject({
        actorPayload: {
          matchStatus: "cancelled",
          lifecycleResult: { reason: "host_timeout" },
        },
      });
      expect(
        await restarted.joinMatch(matchId, { ...decks, token }),
      ).toMatchObject({
        error: { code: "match_terminal" },
      });
      expect(
        (await restarted.loadForTest(matchId))?.tokens.every(
          (t) => t.revokedAt,
        ),
      ).toBe(true);
    } finally {
      vi.useRealTimers();
      await handle.close();
    }
  });

  it("stops a countdown on host loss and leaves a running match alone", async () => {
    const { service, advance } = fixture();
    const created = await service.createMatch({
      ...host,
      isPublic: true,
      countdownSeconds: 3,
    });
    const { matchId, hostSide: side, hostSessionToken: sessionToken } = created;
    const joined = await service.joinMatch(matchId, decks);
    if ("error" in joined) throw new Error(joined.error.code);
    const ready = { matchId, side, sessionToken, ready: true };
    const connect = (online: boolean) =>
      service.setConnected(matchId, side, sessionToken, online);
    await connect(true);
    await service.setLobbyReady(ready);
    await service.setLobbyReady({
      ...ready,
      side: joined.side,
      sessionToken: joined.sessionToken,
    });
    expect(await connect(false)).toMatchObject({
      matchStatus: "ready_check",
      startLobby: { hostReady: false, joinerReady: true },
      hostReturnDeadline: expect.any(String),
    });
    advance(3_000);
    expect((await service.activateLobbyCountdown(matchId)).ok).toBe(false);
    await connect(true);
    await service.setLobbyReady(ready);
    advance(3_000);
    expect((await service.activateLobbyCountdown(matchId)).ok).toBe(true);
    expect(await connect(false)).toMatchObject({ matchStatus: "active" });
    advance(300_000);
    expect(await service.expireDisconnectedLobby(matchId)).toBeUndefined();
    expect((await service.loadForTest(matchId))?.match.status).toBe("active");
  });

  it("withdraws host readiness and notifies the waiting player after five minutes", async () => {
    const { service, advance } = fixture();
    const created = await service.createMatch({ ...host, isPublic: true });
    const { matchId, hostSide: side, hostSessionToken: sessionToken } = created;
    const joined = await service.joinMatch(matchId, decks);
    if ("error" in joined) throw new Error(joined.error.code);
    const handle = createNetgridHttpServer(service);
    await new Promise<void>((resolve) =>
      handle.server.listen(0, "127.0.0.1", resolve),
    );
    try {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const broadcast = vi.spyOn(handle.realtime, "broadcastLifecycle");
      const hostReady = { matchId, side, sessionToken, ready: true };
      const peer = {
        matchId,
        side: joined.side,
        sessionToken: joined.sessionToken,
      };
      await service.setLobbyReady(hostReady);
      await service.setConnected(matchId, side, sessionToken, false);
      expect(
        await service.setLobbyReady({ ...peer, ready: true }),
      ).toMatchObject({
        actorPayload: {
          matchStatus: "ready_check",
          startLobby: { hostReady: false, joinerReady: true },
        },
      });
      advance(299_999);
      await vi.advanceTimersByTimeAsync(299_999);
      expect(broadcast).not.toHaveBeenCalled();
      await service.sendLobbyChat({ ...peer, text: "Noch da?" });
      advance(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(broadcast).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          opponentPayload: expect.objectContaining({
            matchStatus: "cancelled",
            side: joined.side,
            lifecycleResult: expect.objectContaining({
              reason: "host_timeout",
            }),
          }),
        }),
      );
    } finally {
      vi.useRealTimers();
      await handle.close();
    }
  });

  it("lists public games and admits only one competing join", async () => {
    const { service } = fixture();
    const lobbyOptions = {
      access: "public" as const,
      tags: ["deckTest" as const],
    };
    const { matchId, joinUrl } = await service.createMatch({
      ...host,
      lobbyOptions,
    });
    expect(joinUrl).toBeUndefined();
    expect(await service.listPublicMatches()).toMatchObject([
      { matchId, lobbyOptions },
    ]);
    const joins = await Promise.all([
      service.joinMatch(matchId, decks),
      service.joinMatch(matchId, decks),
    ]);
    expect(joins.filter((result) => !("error" in result))).toHaveLength(1);
    expect(joins[0]).toMatchObject({ lobby: { lobbyOptions } });
  });
  it("tells the list and the guest that a public lobby excludes spectators", async () => {
    const { service, storage } = fixture();
    const { matchId } = await service.createMatch({
      ...host,
      lobbyOptions: { access: "public", tags: [] },
      spectatorsAllowed: false,
    });
    expect(await service.listPublicMatches()).toMatchObject([
      { matchId, status: "open", spectatorsAllowed: false },
    ]);
    expect(await service.joinMatch(matchId, decks)).toMatchObject({
      lobby: { spectatorsAllowed: false },
    });

    const hidden = await service.createMatch({
      ...host,
      lobbyOptions: { access: "private", tags: [] },
      spectatorsAllowed: false,
    });
    expect((await storage.load(hidden.matchId))?.match).not.toHaveProperty(
      "spectatorsAllowed",
    );
  });
  it("applies both replay choices on a PIN join and keeps them after reopening storage", async () => {
    const { service, open } = fixture();
    const { matchId } = await service.createMatch({
      ...host,
      lobbyOptions: { access: "pin", tags: [] },
      lobbyPin: "1257",
      replaySharing: "download",
    });
    expect(await service.getJoinInfo(matchId)).toMatchObject({
      hostReplaySharing: "download",
    });
    expect(
      await service.joinMatch(matchId, {
        ...decks,
        lobbyPin: "1257",
        replaySharing: "view",
      }),
    ).toMatchObject({ lobby: { replayAccess: "view" } });
    expect((await open().loadForTest(matchId))?.match.replaySharing).toBe(
      "view",
    );
  });
  it("requires the private link and never lists the game", async () => {
    const { service } = fixture();
    const created = await service.createMatch({
      ...host,
      lobbyOptions: { access: "private", tags: [] },
    });
    const { matchId } = created;
    expect(await service.listPublicMatches()).toEqual([]);
    expect(await service.listOpenMatches()).toEqual([]);
    expect(await service.getJoinInfo(matchId)).toMatchObject({
      code: "invalid_token",
    });
    expect(await service.joinMatch(matchId, decks)).toMatchObject({
      error: { code: "invalid_token" },
    });
    const token = new URL(created.joinUrl!).searchParams.get("joinToken")!;
    expect(await service.joinMatch(matchId, { ...decks, token })).toMatchObject(
      { matchId },
    );
    expect(
      await service.joinMatch(matchId, { ...decks, token }),
    ).toHaveProperty("error");
  });
  it("only replaces the free private seat's invitation, preserving the host and revoking the old link", async () => {
    const { service, storage, open } = fixture();
    const created = await service.createMatch({
      ...host,
      lobbyOptions: { access: "private", tags: [] },
    });
    const { matchId, hostSide: side, hostSessionToken: sessionToken } = created;
    const input = { matchId, side, sessionToken };
    const original = new URL(created.joinUrl!).searchParams.get("joinToken")!;
    expect(
      await service.renewLobbyInvitation({ ...input, sessionToken: "wrong" }),
    ).toMatchObject({ error: { code: "unauthorized" } });
    expect(await service.getJoinInfo(matchId, original)).toMatchObject({
      matchId,
    });

    const failed = vi
      .spyOn(storage, "save")
      .mockRejectedValueOnce(new Error("save failed"));
    await expect(service.renewLobbyInvitation(input)).rejects.toThrow(
      "save failed",
    );
    failed.mockRestore();
    expect(await service.getJoinInfo(matchId, original)).toMatchObject({
      matchId,
    });

    const result = await service.renewLobbyInvitation(input);
    if ("error" in result) throw new Error(result.error.code);
    const token = new URL(result.joinUrl).searchParams.get("joinToken")!;
    expect(token !== original).toBe(true);
    const stored = JSON.stringify(await storage.load(matchId));
    expect(stored.includes(token) || stored.includes(original)).toBe(false);
    const reopened = open();
    expect(await reopened.getJoinInfo(matchId, original)).toMatchObject({
      code: "invalid_token",
    });
    expect(
      await reopened.joinMatch(matchId, { ...decks, token: original }),
    ).toMatchObject({ error: { code: "invalid_token" } });
    const joined = await reopened.joinMatch(matchId, { ...decks, token });
    if ("error" in joined) throw new Error(joined.error.code);
    const peer = {
      matchId,
      side: joined.side,
      sessionToken: joined.sessionToken,
    };
    expect(await reopened.renewLobbyInvitation(peer)).toMatchObject({
      error: { code: "unauthorized" },
    });
    expect(await reopened.renewLobbyInvitation(input)).toMatchObject({
      error: { code: "lobby_not_available" },
    });
    expect((await reopened.leaveMatch(peer)).ok).toBe(true);
    expect(await reopened.getJoinInfo(matchId, original)).toMatchObject({
      code: "invalid_token",
    });
    expect(await reopened.getJoinInfo(matchId, token)).toMatchObject({
      matchId,
    });
    expect(await reopened.cancelMatch(input)).toMatchObject({ ok: true });
    expect(await reopened.renewLobbyInvitation(input)).toHaveProperty("error");
  });

  it.each(["public", "pin"] as const)(
    "does not issue a private invitation for %s lobbies",
    async (access) => {
      const { service } = fixture();
      const match = await service.createMatch({
        ...host,
        lobbyOptions: { access, tags: [] },
        ...(access === "pin" ? { lobbyPin: "0312" } : {}),
      });
      expect(
        await service.renewLobbyInvitation({
          matchId: match.matchId,
          side: match.hostSide,
          sessionToken: match.hostSessionToken,
        }),
      ).toMatchObject({ error: { code: "lobby_not_available" } });
    },
  );

  it("keeps PIN protection and tags when the host recreates the lobby", async () => {
    const { service } = fixture();
    const lobbyOptions = { ...options, tags: [...options.tags] };
    const created = await service.createMatch({
      ...host,
      lobbyOptions,
      lobbyPin: "0042",
    });
    const result = await service.recreateMatch(created.matchId, {
      side: created.hostSide,
      sessionToken: created.hostSessionToken,
    });
    if (!result.ok || !result.newMatch)
      throw new Error("Missing recreated match");
    const { matchId } = result.newMatch;
    expect(result.newMatch.joinUrl).toBeUndefined();
    expect(await service.listPublicMatches()).toMatchObject([
      { matchId, lobbyOptions },
    ]);
    expect(await service.joinMatch(matchId, decks)).toMatchObject({
      error: { code: "invalid_lobby_pin" },
    });
    expect(
      await service.joinMatch(matchId, { ...decks, lobbyPin: "0042" }),
    ).toMatchObject({ matchId });
  });
  it("persists the retry limit without exposing a PIN, then accepts a leading zero", async () => {
    const { service, storage, advance, open } = fixture();
    const lobbyOptions = { ...options, tags: [...options.tags] };
    const created = await service.createMatch({
      ...host,
      lobbyOptions,
      lobbyPin: "0142",
    });
    const { matchId } = created;
    expect(created.joinUrl).toBeUndefined();
    const info = await service.getJoinInfo(matchId);
    expect(info).toMatchObject({ lobbyOptions });
    const listing = await service.listPublicMatches();
    expect(listing).toMatchObject([
      {
        matchId,
        lobbyOptions,
        lobbyRules: {
          rulesFormatId: "unlimited",
          playerClock: { mode: "none" },
          traceRulesProfile: expect.any(String),
          countdownSeconds: expect.any(Number),
          preselectedDecks: false,
        },
      },
    ]);
    const stored = await storage.load(matchId);
    expect(stored?.lobbyPinVerifier).toBeDefined();
    expect(JSON.stringify(stored)).not.toContain('"0142"');
    expect(JSON.stringify([created, info, listing])).not.toContain(
      stored!.lobbyPinVerifier!.digest,
    );
    expect(await service.verifyLobbyPin(matchId, "0142")).toEqual({
      matchId,
      verified: true,
    });
    expect(await service.verifyLobbyPin(matchId, "9999")).toMatchObject({
      error: { code: "invalid_lobby_pin" },
    });
    for (let i = 0; i < 4; i++) {
      const attempt = await service.joinMatch(
        matchId,
        i === 0 ? decks : { ...decks, lobbyPin: "9999" },
      );
      expect(attempt).toMatchObject({ error: { code: "invalid_lobby_pin" } });
    }
    const reopened = open();
    const correct = { ...decks, lobbyPin: "0142" };
    expect(await reopened.verifyLobbyPin(matchId, "0142")).toMatchObject({
      error: { code: "rate_limited" },
    });
    expect(await reopened.joinMatch(matchId, correct)).toMatchObject({
      error: { code: "rate_limited" },
    });
    expect((await storage.load(matchId))?.sessions).toHaveLength(1);
    advance();
    expect(await reopened.joinMatch(matchId, correct)).toMatchObject({
      matchId,
      lobby: { lobbyOptions },
    });
  });
});

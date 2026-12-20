import { describe, expect, it, vi } from "vitest";
import {
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
} from "@netgrid/runtime-data/product-default-decks";
import { isLobbyOptions, isLobbyPin } from "@netgrid/shared";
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
    advance: () => {
      now += 61000;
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
    expect(await reopened.getJoinInfo(matchId, token)).toMatchObject({ matchId });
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

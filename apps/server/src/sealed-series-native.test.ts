import { describe, expect, it, vi } from "vitest";
import { hashState } from "@netgrid/engine";
import {
  InMemoryMatchStorage,
  MultiplayerService,
  type StoredMatch,
} from "./multiplayer";
import { resolveDeckSetup } from "./deck-setup";
import type { PrivateSealedSolo } from "./sealed-solo-decks";

const baseTime = Date.parse("2026-12-27T18:00:00Z");
const days = 86_400_000;
const snapshots = resolveDeckSetup();

function fixture() {
  let now = baseTime;
  const storage = new InMemoryMatchStorage();
  const bindNext = vi.fn(
    async (_previous: StoredMatch, _next: StoredMatch) => {},
  );
  const confirmNextRoundCreated = vi.fn();
  const reserve = vi.fn(async () => true);
  const release = vi.fn(async () => {});
  const confirmRoundPostponed = vi.fn();
  const nextPlan = (
    sessionId: string,
    previousMatchId: string,
    initialSide: "corp" | "runner",
  ): PrivateSealedSolo => ({
    sessionId,
    matchId: previousMatchId + "-next",
    initialSide,
    pvp: true,
    runner: snapshots.runnerSnapshot,
    corp: snapshots.corpSnapshot,
  });
  const make = () => {
    const service = new MultiplayerService(storage, {
      now: () => new Date(now).toISOString(),
      tokenSalt: "synthetic-series",
    });
    service.configureSealedSeries({
      openNextRound: () => {},
      prepareNextRound: nextPlan,
      recoverNextRound: nextPlan,
      confirmNextRoundCreated,
      confirmRetryCreated: () => {},
      confirmRoundPostponed,
      bindNext,
    });
    service.configureConsciousStorage({
      durationMs: () => 100 * days,
      reserve,
      release,
      markActive: async () => {},
      rollback: async () => {},
    });
    return service;
  };
  return {
    storage,
    make,
    bindNext,
    confirmNextRoundCreated,
    confirmRoundPostponed,
    reserve,
    release,
    set: (offset: number) => {
      now = baseTime + offset;
    },
  };
}

async function complete(
  service: MultiplayerService,
  format: "two_game_side_swap" | "fixed_pairing_repeat",
  sessionId: string,
) {
  const matchId = sessionId + "-first";
  const host = await service.createMatch({
    hostSide: "corp",
    mode: "human_vs_human",
    displayName: "First",
    portraitId: "corp-17",
    isPublic: false,
    identityKind: "account",
    participantIdentities: { player_a: "account", player_b: "account" },
    sealedPvp: {
      sessionId,
      matchId,
      initialSide: "corp",
      pvp: true,
      runner: snapshots.runnerSnapshot,
      corp: snapshots.corpSnapshot,
    },
    sealedPvpGuest: { displayName: "Second", portraitId: "neutral-4" },
    settings: { matchFormat: format, seriesGamesPlanned: 2 },
  });
  const guest = await service.rejoinBoundAccountMatch(
    matchId,
    async () => "player_b",
  );
  if ("error" in guest) throw Error(guest.error.code);
  await service.setConnected(
    matchId,
    host.hostSide,
    host.hostSessionToken,
    true,
  );
  await service.setConnected(matchId, guest.side, guest.sessionToken, true);
  expect(
    await service.forfeitMatch({
      matchId,
      side: guest.side,
      sessionToken: guest.sessionToken,
      scope: "game",
    }),
  ).toMatchObject({ ok: true });
  await service.setConnected(
    matchId,
    host.hostSide,
    host.hostSessionToken,
    false,
  );
  await service.setConnected(matchId, guest.side, guest.sessionToken, false);
  return { matchId, host, guest };
}

describe("native Sealed series predecessor", () => {
  it("projects a private native human Sealed series only in the authorized result scope", async () => {
    const f = fixture();
    const service = f.make();
    const sessionId = "s11-private-series-origin";
    const { matchId } = await complete(service, "two_game_side_swap", sessionId);
    const restarted = f.make();
    const record = (await f.storage.load(matchId))!;
    expect(record.privateSealedSolo?.pvp).toBe(true);
    expect(record.match.isPublic).toBe(false);
    const results = await restarted.listPersonalRecentGameResults([matchId]);
    expect(results).toEqual([expect.objectContaining({ entryType: "series", deckMode: "sealed", isPublic: false, matchMode: "human_vs_human", games: [expect.objectContaining({ matchId, deckMode: "sealed" })] })]);
    expect(JSON.stringify(results)).not.toMatch(/"(?:sessionId|sealedSessionId|privateSealedSolo|poolId|sessionToken|reconnectToken|privateDeckSnapshots)"/);
    expect(await restarted.listPublicMatches()).toEqual([]);
    expect(await restarted.listRecentGameResults()).toEqual([]);
    expect(await restarted.listPersonalRecentGameResults([])).toEqual([]);
    expect((await f.storage.load(matchId))!.resultSnapshot).toEqual(record.resultSnapshot);
  });

  it.each([false, true])(
    "keeps the existing five-minute limit unless consciously postponed (%s)",
    async (postponed) => {
      const f = fixture(),
        service = f.make(),
        sessionId = "absence-" + postponed;
      const { matchId } = await complete(
        service,
        "two_game_side_swap",
        sessionId,
      );
      expect(await service.syncSealedRound(sessionId, matchId)).toBe(true);
      if (postponed) {
        expect(await service.setSealedPostponed(sessionId, matchId, true)).toBe(
          true,
        );
        expect(await service.setSealedPostponed(sessionId, matchId, true)).toBe(
          true,
        );
        expect(f.reserve).toHaveBeenCalledTimes(1);
      }
      const before = (await f.storage.load(matchId))!;
      f.set(360_000);
      const restarted = f.make();
      await restarted.checkSeriesPause(matchId);
      const after = (await f.storage.load(matchId))!;
      expect(after.match.series?.status).toBe(
        postponed ? "between_games" : "abandoned",
      );
      expect(hashState(after.gameState)).toBe(hashState(before.gameState));
      expect(after.match.series?.results).toEqual(before.match.series?.results);
      if (postponed) {
        expect(after.match.series?.postponedUntil).toBe(
          new Date(baseTime + 100 * days).toISOString(),
        );
        expect(after.match.series?.offlineDeadline).toBeUndefined();
        f.set(100 * days);
        expect(await restarted.expireStoredEncounter(matchId)).toBe(true);
        expect((await f.storage.load(matchId))!.match.series?.status).toBe(
          "abandoned",
        );
        expect(await restarted.expireStoredEncounter(matchId)).toBe(false);
      }
    },
  );

  it.each(["two_game_side_swap", "fixed_pairing_repeat"] as const)(
    "reuses one native successor and preserves the predecessor for %s",
    async (format) => {
      const f = fixture(),
        service = f.make(),
        sessionId = "next-" + format;
      const { matchId, host } = await complete(service, format, sessionId);
      expect(
        await service.startNextSeriesGame(matchId, {
          side: host.hostSide,
          sessionToken: host.hostSessionToken,
        }),
      ).toMatchObject({ error: { code: "unauthorized" } });
      const before = (await f.storage.load(matchId))!;
      // Simulate only an account-binding failure after the atomic native successor write.
      f.bindNext.mockRejectedValueOnce(Error("synthetic-binding-interruption"));
      await expect(
        service.startNextSealedSeriesGame(matchId, {
          participantSlot: "player_b",
        }),
      ).rejects.toThrow("synthetic-binding-interruption");
      const persisted = (await f.storage.load(matchId))!;
      expect(persisted.match.series?.nextMatchId).toBe(matchId + "-next");
      f.set(360_000);
      const restarted = f.make();
      expect(await restarted.reconcileSealedSuccessor(matchId)).toBe(true);
      const next = await restarted.startNextSealedSeriesGame(matchId, {
        participantSlot: "player_a",
      });
      if ("error" in next) throw Error(next.error.code);
      expect(next.matchId).toBe(matchId + "-next");
      expect(next.hostSide).toBe(
        format === "two_game_side_swap" ? "runner" : "corp",
      );
      const repeated = await restarted.startNextSealedSeriesGame(matchId, {
        participantSlot: "player_b",
      });
      if ("error" in repeated) throw Error(repeated.error.code);
      expect(repeated.matchId).toBe(next.matchId);
      expect(next.ownPortrait).toEqual({
        portraitId: "corp-17",
        displayName: "First",
      });
      expect(next.opponentStatus).toMatchObject({
        portraitId: "neutral-4",
        displayName: "Second",
      });
      expect(repeated.ownPortrait).toEqual({
        portraitId: "neutral-4",
        displayName: "Second",
      });
      expect(repeated.opponentStatus).toMatchObject({
        portraitId: "corp-17",
        displayName: "First",
      });
      const records = await f.storage.list();
      expect(records).toHaveLength(2);
      const second = records.find((r) => r.match.matchId === next.matchId)!;
      expect(second.match.status).toBe("active");
      expect(second.match.series?.gameNumber).toBe(2);
      expect(second.match.series?.results).toEqual(
        before.match.series?.results,
      );
      expect(second.privateSealedSolo?.initialSide).toBe(next.hostSide);
      const first = (await f.storage.load(matchId))!;
      expect(first.gameState).toEqual(before.gameState);
      expect(first.privateSealedSolo).toEqual(before.privateSealedSolo);
      expect(first.resultSnapshot).toEqual(before.resultSnapshot);
    },
  );
  it("retries a genuinely recorded technical failure at the identical native round with immutable deck snapshots", async () => {
    const f = fixture();
    const service = f.make();
    const sessionId = "synthetic-technical-retry";
    const matchId = sessionId + "-first";
    const created = await service.createMatch({
      hostSide: "runner",
      mode: "human_runner_vs_corp_ai",
      identityKind: "account",
      isPublic: false,
      sealedSolo: {
        sessionId,
        matchId,
        initialSide: "runner",
        runner: snapshots.runnerSnapshot,
        corp: snapshots.corpSnapshot,
      },
      settings: { matchFormat: "two_game_side_swap", seriesGamesPlanned: 2 },
    });
    expect(created.seriesGame?.sealedSessionId).toBe(sessionId);
    expect(
      await service.bootstrap(
        matchId,
        created.hostSide,
        created.hostSessionToken,
      ),
    ).toMatchObject({
      seriesGame: {
        gameNumber: 1,
        gamesPlanned: 2,
        sealedSessionId: sessionId,
      },
    });
    const unauthorized = await service.bootstrap(
      matchId,
      created.hostSide,
      "foreign",
    );
    expect(JSON.stringify(unauthorized)).not.toContain(sessionId);
    const spectator = await service.loadPublicSpectatorView(matchId);
    expect(spectator.ok).toBe(false);
    expect(JSON.stringify(spectator)).not.toContain(sessionId);
    const first = (await f.storage.load(matchId))!;
    // Exercise the real recorded production failure/void boundary, not a forged result.
    await service.recordAiException(
      matchId,
      Error("synthetic recorded failure"),
    );
    expect(
      await service.voidAiFailure({
        matchId,
        side: created.hostSide,
        sessionToken: created.hostSessionToken,
        continueSeries: true,
      }),
    ).toMatchObject({ ok: true });
    const retry = await service.startNextSealedSeriesGame(matchId, {
      participantSlot: "player_a",
    });
    if ("error" in retry) throw Error(retry.error.code);
    const second = (await f.storage.load(retry.matchId))!;
    expect(second.match.series).toMatchObject({
      gameNumber: 1,
      results: [],
      runnerPlayer: "player_a",
      corpPlayer: "player_b",
    });
    expect(second.privateSealedSolo).toEqual({
      ...first.privateSealedSolo,
      matchId: retry.matchId,
    });
    expect(second.gameState.seed).not.toBe(first.gameState.seed);
    const repeated = await service.startNextSealedSeriesGame(matchId, {
      participantSlot: "player_a",
    });
    expect(repeated).toMatchObject({
      matchId: retry.matchId,
      hostSide: "runner",
    });
    expect(await f.storage.list()).toHaveLength(2);
    expect(f.confirmNextRoundCreated).not.toHaveBeenCalled();
  });
  it("counts an authenticated preparation socket as presence without extending the storage promise and releases a cancelled intermission", async () => {
    const f = fixture(),
      service = f.make(),
      sessionId = "prep-cancel";
    const { matchId } = await complete(
      service,
      "two_game_side_swap",
      sessionId,
    );
    await service.setSealedPreparationPresence(matchId, "player_a", true);
    f.set(360_000);
    await service.checkSeriesPause(matchId);
    expect((await f.storage.load(matchId))!.match.series?.status).toBe(
      "between_games",
    );
    expect(f.reserve).not.toHaveBeenCalled();
    await service.setSealedPreparationPresence(matchId, "player_a", false);
    const before = (await f.storage.load(matchId))!;
    expect(before.match.series?.offlineDeadline).toBe(
      new Date(baseTime + 660_000).toISOString(),
    );
    expect(await service.cancelSealedRound(sessionId, matchId)).toBe(true);
    expect(await service.cancelSealedRound(sessionId, matchId)).toBe(true);
    const after = (await f.storage.load(matchId))!;
    expect(after.match.series).toMatchObject({
      status: "abandoned",
      results: before.match.series?.results,
    });
    expect(after.match.series?.offlineDeadline).toBeUndefined();
    expect(after.resultSnapshot).toEqual(before.resultSnapshot);
    expect(after.gameState).toEqual(before.gameState);
    expect(f.release).toHaveBeenCalledTimes(1);
  });
});

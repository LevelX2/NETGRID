import { describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { WebSocket } from "ws";
import type { ApiServerWireMessage } from "@netgrid/shared";
import { createNetgridHttpServer } from "./http-server";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { SqliteMatchStorage } from "./storage-sqlite";
import {
  AccountMatchStatisticsService,
  InMemoryAccountStatisticsStorage,
} from "./account-statistics";

async function gameOne(service: MultiplayerService) {
  const first = await service.createMatch({
    hostSide: "corp",
    isPublic: true,
    displayName: "Ada",
    settings: { matchFormat: "two_game_side_swap", seriesGamesPlanned: 6 },
  });
  const { matchId } = first;
  const joined = await service.joinMatch(matchId, { displayName: "Ben" });
  if ("error" in joined) throw Error(joined.error.code);
  const a = { side: first.hostSide, sessionToken: first.hostSessionToken };
  const b = { side: joined.side, sessionToken: joined.sessionToken };
  await service.setConnected(matchId, a.side, a.sessionToken, true);
  await service.setConnected(matchId, b.side, b.sessionToken, true);
  expect(
    await service.forfeitMatch({ matchId, ...b, scope: "game" }),
  ).toMatchObject({ ok: true });
  return { matchId, a, b };
}

async function startWait(service: MultiplayerService) {
  const game = await gameOne(service);
  const next = await service.startNextSeriesGame(game.matchId, game.b);
  if ("error" in next) throw Error(next.error.code);
  expect(next.seriesJoinDeadline).toBeDefined();
  const waiter = (online: boolean) =>
    service.setConnected(next.matchId, next.hostSide, next.hostSessionToken, online);
  await waiter(true);
  await service.setConnected(game.matchId, game.b.side, game.b.sessionToken, false);
  return { ...game, next, waiter };
}

describe("series intermission", () => {
  it("counts five uninterrupted minutes only after both players disconnect", async () => {
    let now = Date.parse("2026-12-01T10:00:00Z");
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    const { matchId, a, b } = await gameOne(service);
    const presence = (seat: typeof a, online: boolean) =>
      service.setConnected(matchId, seat.side, seat.sessionToken, online);
    const pause = async () =>
      (await service.loadForTest(matchId))!.match.series!;
    await presence(a, false);
    now += 600_000;
    await service.checkSeriesPause(matchId);
    expect((await pause()).offlineDeadline).toBeUndefined();
    await presence(b, false);
    expect((await pause()).offlineDeadline).toBe("2026-12-01T10:15:00.000Z");
    now += 299_999;
    await presence(b, false);
    expect((await pause()).offlineDeadline).toBe("2026-12-01T10:15:00.000Z");
    await presence(a, true);
    expect((await pause()).offlineDeadline).toBeUndefined();
    now++;
    await service.checkSeriesPause(matchId);
    expect((await pause()).status).toBe("between_games");
    await presence(a, false);
    expect((await pause()).offlineDeadline).toBe("2026-12-01T10:20:00.000Z");
    now += 300_000;
    expect(await presence(b, true)).toMatchObject({
      resultSummary: {
        winner: "corp",
        series: {
          status: "abandoned",
          viewerSeriesOutcome: "no_winner",
          seriesDecision: "both_offline",
          nextAvailable: false,
        },
      },
    });
    expect(await service.startNextSeriesGame(matchId, a)).toMatchObject({
      error: { code: "series_finished" },
    });
    expect((await service.forfeitBetweenGames(matchId, b)).result.ok).toBe(
      false,
    );
    expect((await pause()).status).toBe("abandoned");
  });

  it("keeps a reserved next game on its own join deadline even if both leave the result", async () => {
    let now = Date.now();
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    const { matchId, a, next } = await startWait(service);
    await service.setConnected(matchId, a.side, a.sessionToken, false);
    expect(await service.listSeriesIntermissions()).toEqual([]);
    now += 300_000;
    await service.checkSeriesPause(matchId);
    await service.expireSeriesWait(next.matchId);
    expect(await service.listRecentGameResults()).toMatchObject([
      { decision: "no_show", outcome: "player_b", gamesPlayed: 1 },
    ]);
  });

  it("stops the win timer on disconnect and counts from the last socket across both games", async () => {
    let now = Date.now();
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    const { matchId, a, next, waiter } = await startWait(service);
    now += 240_000;
    await waiter(false);
    expect((await service.loadForTest(matchId))?.match.series?.waitingUntil).toBeUndefined();
    now += 299_999;
    await service.expireSeriesWait(next.matchId);
    expect((await service.loadForTest(next.matchId))?.match.series?.offlineDeadline).toBeUndefined();
    await service.setConnected(matchId, a.side, a.sessionToken, false);
    now += 299_999;
    await service.expireSeriesWait(next.matchId);
    expect((await service.loadForTest(next.matchId))?.match.status).toBe("pending");
    now++;
    expect(await waiter(true)).toMatchObject({ error: { code: "series_finished" } });
    expect(await service.startNextSeriesGame(matchId, a)).toMatchObject({
      error: { code: "series_finished" },
    });
    await service.expireSeriesWait(next.matchId);
    expect(await service.listRecentGameResults()).toMatchObject([
      { decision: "both_offline", outcome: "no_winner", gamesPlayed: 1 },
    ]);
    expect(await service.listLobbyDeadlines()).toEqual([]);
  });

  it("ends the series after five idle minutes on the result even if the previous win timer was almost up", async () => {
    let now = Date.now();
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const handle = createNetgridHttpServer(service);
    try {
      await new Promise<void>((resolve) =>
        handle.server.listen(0, "127.0.0.1", resolve),
      );
      const { matchId, a, b, next, waiter } = await startWait(service);
      const advance = async (ms: number) => {
        now += ms;
        await vi.advanceTimersByTimeAsync(ms);
      };
      await advance(299_999);
      await waiter(false);
      const inactivityUntil = new Date(now + 300_000).toISOString();
      expect(await service.listLobbyDeadlines()).toEqual([
        { matchId: next.matchId, deadline: inactivityUntil, seriesWait: 1 },
      ]);
      await advance(299_999);
      expect(await service.setConnected(matchId, a.side, a.sessionToken, true))
        .toMatchObject({ resultSummary: { series: { inactivityUntil, nextAvailable: true } } });
      const broadcast = vi.spyOn(handle.realtime, "broadcastLifecycle");
      await advance(1);
      expect(broadcast).toHaveBeenCalledWith(expect.objectContaining({
        actorPayload: expect.objectContaining({
          matchId,
          resultSummary: expect.objectContaining({
            series: expect.objectContaining({ seriesDecision: "inactivity" }),
          }),
        }),
      }));
      for (const seat of [a, b]) {
        const view = await service.bootstrap(matchId, seat.side, seat.sessionToken);
        expect(view).toMatchObject({
          resultSummary: {
            winner: "corp",
            series: {
              status: "abandoned", nextAvailable: false,
              viewerSeriesOutcome: "no_winner", seriesDecision: "inactivity",
            },
          },
        });
        expect(view).not.toHaveProperty("resultSummary.series.inactivityUntil");
      }
      expect(await service.listRecentGameResults()).toMatchObject([
        { decision: "inactivity", outcome: "no_winner", gamesPlayed: 1 },
      ]);
      expect((await service.loadForTest(next.matchId))?.match.status).toBe("cancelled");
      expect(await service.listLobbyDeadlines()).toEqual([]);
    } finally {
      vi.useRealTimers();
      await handle.close();
    }
  });

  it("rejects a late continuation, reconnect or concession before a queued inactivity timer fires", async () => {
    let now = Date.now();
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    const { matchId, a, next, waiter } = await startWait(service);
    await waiter(false);
    now += 300_000;
    expect(await service.startNextSeriesGame(matchId, a)).toMatchObject({
      error: { code: "series_finished" },
    });
    expect(await waiter(true)).toMatchObject({ error: { code: "series_finished" } });
    expect((await service.forfeitBetweenGames(matchId, a)).result.ok).toBe(false);
    await service.expireSeriesWait(next.matchId);
    expect(await service.listRecentGameResults()).toMatchObject([
      { decision: "inactivity", outcome: "no_winner" },
    ]);
  });

  it("cancels inactivity when the waiter returns and allows another full wait", async () => {
    let now = Date.now();
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    const { matchId, next, waiter } = await startWait(service);
    await waiter(false);
    now += 299_999;
    const deadline = new Date(now + 300_000).toISOString();
    expect(await waiter(true)).toMatchObject({ seriesJoinDeadline: deadline });
    now++;
    await service.expireSeriesWait(next.matchId);
    const previous = (await service.loadForTest(matchId))!.match.series!;
    expect(previous.inactivityUntil).toBeUndefined();
    expect(previous.waitingUntil).toBe(deadline);
    now += 299_999;
    await service.expireSeriesWait(next.matchId);
    expect(await service.listRecentGameResults()).toMatchObject([
      { decision: "no_show", outcome: "player_b" },
    ]);
  });

  it("restarts all five minutes on return and ignores old timers and duplicate presence", async () => {
    let now = Date.now();
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    const { matchId, a, next, waiter } = await startWait(service);
    await service.setConnected(matchId, a.side, a.sessionToken, false);
    now += 120_000;
    await waiter(false);
    now += 299_999;
    await service.expireSeriesWait(next.matchId);
    const deadline = new Date(now + 300_000).toISOString();
    expect(await waiter(true)).toMatchObject({ seriesJoinDeadline: deadline });
    now++;
    await service.expireSeriesWait(next.matchId);
    expect(await waiter(true)).toMatchObject({ seriesJoinDeadline: deadline });
    now += 299_998;
    await service.expireSeriesWait(next.matchId);
    expect((await service.loadForTest(matchId))?.match.series?.waitingUntil).toBe(deadline);
    now++;
    await service.expireSeriesWait(next.matchId);
    expect(await service.listRecentGameResults()).toMatchObject([
      { decision: "no_show", outcome: "player_b", gamesPlayed: 1 },
    ]);
  });

  it("lets the other player wait while the first is away and starts only when both arrive", async () => {
    let now = Date.now();
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    const { matchId, a, next, waiter } = await startWait(service);
    await waiter(false);
    now += 299_999;
    const other = await service.startNextSeriesGame(matchId, a);
    if ("error" in other) throw Error(other.error.code);
    expect(other).toMatchObject({
      matchId: next.matchId, matchStatus: "pending",
      seriesJoinDeadline: new Date(now + 300_000).toISOString(),
    });
    now++;
    await service.expireSeriesWait(next.matchId);
    expect(await service.setConnected(next.matchId, other.hostSide, other.hostSessionToken, true))
      .toMatchObject({ matchStatus: "pending", seriesJoinDeadline: expect.any(String) });
    expect(await waiter(true)).toMatchObject({ matchStatus: "active" });
    expect(await service.listLobbyDeadlines()).toEqual([]);
  });

  it.each([false, true])("restores joint offline time and single-game statistics from SQLite (next game reserved: %s)", async (reserved) => {
    const dir = mkdtempSync(join(tmpdir(), "netgrid-series-offline-"));
    let now = Date.parse("2026-12-01T10:00:00Z");
    const open = () =>
      new MultiplayerService(
        new SqliteMatchStorage({
          dbPath: join(dir, "test.sqlite"),
          backupDir: join(dir, "backups"),
        }),
        { now: () => new Date(now).toISOString() },
      );
    const stats = new AccountMatchStatisticsService(
      new InMemoryAccountStatisticsStorage(),
    );
    try {
      const first = open();
      const { matchId, a, b } = await gameOne(first);
      let pendingId: string | undefined;
      try {
        for (const slot of ["player_a", "player_b"] as const) {
          await stats.bindAuthenticatedParticipant({
            matchId,
            accountId: slot,
            participantSlot: slot,
            bindingSource:
              slot === "player_a"
                ? "authenticated_create"
                : "authenticated_join",
          });
        }
        await stats.recordTerminalMatch((await first.loadForTest(matchId))!);
        await first.setConnected(matchId, a.side, a.sessionToken, false);
        expect(await first.listSeriesIntermissions()).toEqual([
          { matchId, deadline: null },
        ]);
        await first.setConnected(matchId, b.side, b.sessionToken, false);
        now += 120_000;
        await first.setConnected(matchId, b.side, b.sessionToken, true);
        expect(await first.listSeriesIntermissions()).toEqual([
          { matchId, deadline: null },
        ]);
        if (reserved) {
          const next = await first.startNextSeriesGame(matchId, b);
          if ("error" in next) throw Error(next.error.code);
          pendingId = next.matchId;
          await first.setConnected(next.matchId, next.hostSide, next.hostSessionToken, true);
          await first.setConnected(matchId, b.side, b.sessionToken, false);
          await first.setConnected(matchId, a.side, a.sessionToken, true);
          await first.setConnected(next.matchId, next.hostSide, next.hostSessionToken, false);
          expect(await first.listLobbyDeadlines()).toEqual([
            { matchId: pendingId, deadline: "2026-12-01T10:07:00.000Z", seriesWait: 1 },
          ]);
          expect((await first.loadForTest(matchId))?.match.series?.inactivityUntil)
            .toBe("2026-12-01T10:07:00.000Z");
          await first.setConnected(matchId, a.side, a.sessionToken, false);
          expect((await first.loadForTest(matchId))?.match.series?.inactivityUntil).toBeUndefined();
        } else {
          await first.setConnected(matchId, b.side, b.sessionToken, false);
        }
      } finally {
        first.closeStorage();
      }
      now += 180_000;
      const service = open();
      service.addPersistenceObserver((record) =>
        stats.recordTerminalMatch(record),
      );
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const handle = createNetgridHttpServer(service);
      try {
        await new Promise<void>((resolve) =>
          handle.server.listen(0, "127.0.0.1", resolve),
        );
        const deadline = "2026-12-01T10:07:00.000Z";
        if (pendingId) {
          expect(await service.listLobbyDeadlines()).toEqual([
            { matchId: pendingId, deadline, seriesWait: 1 },
          ]);
        } else {
          expect(await service.listSeriesIntermissions()).toEqual([{ matchId, deadline }]);
        }
        now += 119_999;
        await vi.advanceTimersByTimeAsync(119_999);
        expect((await service.loadForTest(matchId))!.match.series?.status).toBe(
          "between_games",
        );
        now++;
        await vi.advanceTimersByTimeAsync(1);
        expect(await service.listSeriesIntermissions()).toEqual([]);
        expect((await service.loadForTest(matchId))!.match.series?.status).toBe(
          "abandoned",
        );
        if (pendingId) {
          expect(await service.listLobbyDeadlines()).toEqual([]);
          expect(await service.loadForTest(pendingId)).toMatchObject({
            match: { status: "cancelled" },
            lifecycleResult: { reason: "series_abandoned" },
          });
        }
        const recent = await service.listRecentGameResults();
        expect(recent).toMatchObject([
          {
            status: "abandoned",
            outcome: "no_winner",
            decision: "both_offline",
            gamesPlayed: 1,
            gamesPlanned: 6,
          },
        ]);
        expect(recent[0]).not.toHaveProperty("winnerPlayer");
        for (const seat of [a, b]) {
          expect(
            await service.bootstrap(matchId, seat.side, seat.sessionToken),
          ).toMatchObject({
            resultSummary: {
              winner: "corp",
              series: {
                status: "abandoned",
                nextAvailable: false,
                viewerSeriesOutcome: "no_winner",
                seriesDecision: "both_offline",
              },
            },
          });
        }
        for (const slot of ["player_a", "player_b"]) {
          expect(await stats.seriesResultsForAccount(slot)).toEqual([]);
          expect(await stats.gameResultsForAccount(slot)).toMatchObject([
            { outcome: slot === "player_a" ? "win" : "loss" },
          ]);
        }
      } finally {
        vi.useRealTimers();
        await handle.close();
      }
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it("starts the grace period on restart if the last live socket was lost with the server", async () => {
    const storage = new InMemoryMatchStorage();
    let now = Date.parse("2026-12-01T10:00:00Z");
    const open = () =>
      new MultiplayerService(storage, {
        now: () => new Date(now).toISOString(),
      });
    const first = open();
    const { matchId, a } = await gameOne(first);
    await first.setConnected(matchId, a.side, a.sessionToken, false);
    now += 900_000;
    const restarted = open();
    const handle = createNetgridHttpServer(restarted);
    try {
      await new Promise<void>((resolve) =>
        handle.server.listen(0, "127.0.0.1", resolve),
      );
      await vi.waitFor(async () =>
        expect(await restarted.listSeriesIntermissions()).toEqual([
          { matchId, deadline: "2026-12-01T10:20:00.000Z" },
        ]),
      );
      await restarted.setConnected(matchId, a.side, a.sessionToken, true);
      expect(await restarted.listSeriesIntermissions()).toEqual([
        { matchId, deadline: null },
      ]);
    } finally {
      await handle.close();
    }
  });

  it("requires a fresh connected wait after SQLite restart and scores only played games", async () => {
    const dir = mkdtempSync(join(tmpdir(), "netgrid-series-wait-"));
    let now = Date.parse("2026-12-01T10:00:00Z");
    const open = () =>
      new MultiplayerService(
        new SqliteMatchStorage({
          dbPath: join(dir, "test.sqlite"),
          backupDir: join(dir, "backups"),
        }),
        { now: () => new Date(now).toISOString() },
      );
    let service = open();
    let closeStorage = true;
    try {
      const { matchId, a, b, next } = await startWait(service);
      expect(next.seriesJoinDeadline).toBe("2026-12-01T10:05:00.000Z");
      const stats = new AccountMatchStatisticsService(
        new InMemoryAccountStatisticsStorage(),
      );
      for (const slot of ["player_a", "player_b"] as const) {
        await stats.bindAuthenticatedParticipant({
          matchId,
          participantSlot: slot,
          accountId: slot,
          bindingSource:
            slot === "player_a" ? "authenticated_create" : "authenticated_join",
        });
      }
      await stats.recordTerminalMatch((await service.loadForTest(matchId))!);
      now += 180_000;
      service.closeStorage();
      closeStorage = false;
      service = open();
      closeStorage = true;
      service.addPersistenceObserver((record) =>
        stats.recordTerminalMatch(record),
      );
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const handle = createNetgridHttpServer(service);
      closeStorage = false;
      try {
        const broadcast = vi.spyOn(handle.realtime, "broadcastLifecycle");
        await new Promise<void>((resolve) =>
          handle.server.listen(0, "127.0.0.1", resolve),
        );
        await vi.waitFor(async () => {
          expect((await service.loadForTest(next.matchId))?.match.series?.offlineDeadline)
            .toBe("2026-12-01T10:08:00.000Z");
        });
        now += 60_000;
        await vi.advanceTimersByTimeAsync(60_000);
        expect(await service.setConnected(next.matchId, next.hostSide, next.hostSessionToken, true))
          .toMatchObject({ seriesJoinDeadline: "2026-12-01T10:09:00.000Z" });
        now += 299_999;
        await vi.advanceTimersByTimeAsync(299_999);
        expect(broadcast).not.toHaveBeenCalled();
        now++;
        expect(await service.startNextSeriesGame(matchId, a)).toMatchObject({
          error: { code: "series_finished" },
        });
        await vi.advanceTimersByTimeAsync(1);
        expect(broadcast).toHaveBeenCalledWith(
          expect.objectContaining({
            actorPayload: expect.objectContaining({
              matchId: next.matchId,
              matchStatus: "cancelled",
              lifecycleResult: expect.objectContaining({
                reason: "series_timeout",
              }),
            }),
          }),
        );
        for (const [seat, outcome] of [
          [a, "lost"],
          [b, "won"],
        ] as const) {
          expect(
            await service.bootstrap(matchId, seat.side, seat.sessionToken),
          ).toMatchObject({
            resultSummary: {
              winner: "corp",
              series: {
                status: "finished",
                nextAvailable: false,
                viewerSeriesOutcome: outcome,
                seriesDecision: "no_show",
              },
            },
          });
        }
        expect(await stats.seriesResultsForAccount("player_b")).toMatchObject([
          { outcome: "win", gamesPlayed: 1, losses: 1 },
        ]);
        expect(await stats.gameResultsForAccount("player_b")).toHaveLength(1);
        expect(await service.listRecentGameResults()).toMatchObject([
          { decision: "no_show", outcome: "player_b", gamesPlayed: 1 },
        ]);
        expect(await service.listLobbyDeadlines()).toEqual([]);
      } finally {
        vi.useRealTimers();
        await handle.close();
      }
    } finally {
      if (closeStorage) service.closeStorage();
      rmSync(dir, { recursive: true });
    }
  });

  it("does not start a timer on game end, and a timely join blocks stale timers and concessions", async () => {
    let now = Date.now();
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => new Date(now).toISOString(),
    });
    const { matchId, a, b } = await gameOne(service);
    expect(await service.listLobbyDeadlines()).toEqual([]);
    now += 600_000;
    const next = await service.startNextSeriesGame(matchId, a);
    if ("error" in next) throw Error(next.error.code);
    now += 299_999;
    expect(await service.startNextSeriesGame(matchId, b)).toMatchObject({
      matchStatus: "active",
      matchId: next.matchId,
    });
    now++;
    await service.expireSeriesWait(next.matchId);
    expect((await service.forfeitBetweenGames(matchId, b)).result.ok).toBe(
      false,
    );
    expect((await service.loadForTest(next.matchId))?.match.status).toBe(
      "active",
    );
    expect(await service.listLobbyDeadlines()).toEqual([]);
  });

  it("lets the waiting player concede and delivers the preserved first result to the other seat", async () => {
    const service = new MultiplayerService(new InMemoryMatchStorage());
    const { next, a, matchId } = await startWait(service);
    expect((await service.forfeitBetweenGames(next.matchId, a)).result.ok).toBe(
      false,
    );
    const handle = createNetgridHttpServer(service);
    let watching: WebSocket | undefined;
    try {
      await new Promise<void>((resolve) =>
        handle.server.listen(0, "127.0.0.1", resolve),
      );
      const address = handle.server.address();
      if (!address || typeof address === "string")
        throw new Error("Missing test server address");
      const peer = (watching = new WebSocket(
        `ws://127.0.0.1:${address.port}/ws`,
      ));
      let peerView: Extract<ApiServerWireMessage, { type: "state_update" }>["payload"];
      peer.on("message", (raw) => {
        const message = JSON.parse(raw.toString()) as ApiServerWireMessage;
        if (
          message.type === "state_update" &&
          message.payload.matchId === matchId &&
          message.payload.side === a.side
        )
          peerView = message.payload;
      });
      await once(peer, "open");
      peer.send(JSON.stringify({
        type: "join_match",
        payload: { matchId, ...a },
      }));
      await vi.waitFor(() =>
        expect(peerView).toMatchObject({
          resultSummary: {
            winner: "corp",
            series: { status: "between_games", nextAvailable: true },
          },
        }),
      );

      const response = await fetch(
        `http://127.0.0.1:${address.port}/api/matches/${next.matchId}/forfeit`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${next.hostSessionToken}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({ side: next.hostSide, scope: "between_games" }),
        },
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        ok: true,
        actorPayload: {
          matchId: next.matchId,
          matchStatus: "cancelled",
          lifecycleResult: {
            reason: "series_forfeit",
            actorSide: next.hostSide,
          },
        },
      });
      await vi.waitFor(() =>
        expect(peerView).toMatchObject({
          matchId,
          side: a.side,
          resultSummary: {
            winner: "corp",
            series: {
              status: "finished",
              seriesDecision: "forfeit",
              viewerSeriesOutcome: "won",
              nextAvailable: false,
            },
          },
        }),
      );
      expect(await service.listRecentGameResults()).toMatchObject([
        { decision: "forfeit", outcome: "player_a", gamesPlayed: 1 },
      ]);
    } finally {
      watching?.terminate();
      await handle.close();
    }
  });
});

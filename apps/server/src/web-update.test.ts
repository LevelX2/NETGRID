import { describe, it, expect, vi } from "vitest";
import { NetgridRealtimeServer } from "./http-server";
import { createRateLimiter, loadDeploymentConfig } from "./internet-hardening";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { MultiplayerService } from "./multiplayer";
import { SqliteMatchStorage } from "./storage-sqlite";
import {
  inspectUpdateCopy,
  cancelIncompatible,
  resumeClocks,
} from "./update-snapshot";
import { webUpdateGate } from "./web-update";
import { hashState } from "@netgrid/engine";

describe("Linux release changes", () => {
  it.each(["human_vs_human", "human_corp_vs_runner_ai"] as const)(
    "preserves an open choice, clocks and reconnect for %s",
    async (mode) => {
      const root = mkdtempSync(join(tmpdir(), "netgrid-vps-test-"));
      const dbPath = join(root, "match.sqlite");
      const config = { dbPath, backupDir: join(root, "backups") };
      let storage = new SqliteMatchStorage(config);
      let service = new MultiplayerService(storage);
      let pause: string | undefined;
      const gate = webUpdateGate(service, () => pause);
      try {
        const created = await service.createMatch({
          hostSide: "corp",
          mode,
          settings: {
            playerClock: { mode: "player_clock", startingTimeMs: 300000 },
          },
        });
        const id = created.matchId;
        const guest =
          mode === "human_vs_human"
            ? await service.joinMatch(id, {
                token: new URL(created.joinUrl!).searchParams.get("joinToken")!,
              })
            : null;
        if (guest && "error" in guest) throw Error(guest.error.message);
        const credentials = {
          side: "corp" as const,
          sessionToken: created.hostSessionToken,
          reconnectToken: created.hostReconnectToken,
        };
        expect(await service.reconnectMatch(id, credentials)).toHaveProperty(
          "playerView",
        );
        const before = (await storage.load(id))!;
        expect(before.gameState.pendingChoice).toBeDefined();
        const report = await inspectUpdateCopy(dbPath);
        expect(report.matches).toMatchObject([
          { id, compatible: true, status: "active" },
        ]);
        expect(JSON.stringify(report)).not.toContain("sessionToken");
        pause = "a".repeat(32);
        await gate.refresh();
        expect(gate.ready()).toBe(true);
        await expect(
          service.reconnectMatch(id, credentials),
        ).rejects.toMatchObject({ code: "update_preparing" });
        await expect(
          service.createMatch({ hostSide: "corp" }),
        ).rejects.toMatchObject({ code: "update_preparing" });
        await storage.backup("pre_update");
        service.closeStorage();
        expect(await inspectUpdateCopy(dbPath)).toEqual(report);
        const stop = Date.now();
        resumeClocks(dbPath, stop, "restarted", stop + 60000);
        resumeClocks(dbPath, stop, "restarted", stop + 61000);
        storage = new SqliteMatchStorage(config);
        service = new MultiplayerService(storage);
        const after = (await storage.load(id))!;
        expect(hashState(after.gameState)).toBe(hashState(before.gameState));
        expect(after.gameState.pendingChoice).toEqual(
          before.gameState.pendingChoice,
        );
        expect(before.match.playerClock?.activity).toBeDefined();
        if (before.match.playerClock?.activity)
          expect(after.match.playerClock?.activity?.startedAtMs).toBe(
            before.match.playerClock.activity.startedAtMs + 60000,
          );
        const corp = await service.reconnectMatch(id, credentials);
        const runner = guest
          ? await service.reconnectMatch(id, guest)
          : undefined;
        expect(corp).toHaveProperty("playerView");
        if (guest) expect(runner).toHaveProperty("playerView");
        const result =
          before.gameState.pendingChoice!.side === "corp" ? corp : runner!;
        expect(result).toHaveProperty("playerView.pendingChoice");
        if ("error" in result) throw Error(result.error.message);
        const view = result.playerView!;
        const choice = view.pendingChoice!;
        const action = view.legalActions.find(
          (a) => a.type === "resolve_choice",
        )!;
        expect(
          await service.submitAction({
            matchId: id,
            side: result.side,
            sessionToken: result.sessionToken,
            actionId: action.actionId,
            clientKnownMatchVersion: result.matchVersion,
            clientKnownStateVersion: view.stateVersion,
            selectedChoices: {
              choiceId: choice.choiceId,
              selectedOptionIds: ["keep"],
            },
            idempotencyKey: "keep-after-update",
          }),
        ).toMatchObject({ ok: true });
      } finally {
        gate.close();
        service.closeStorage();
        rmSync(root, { recursive: true, force: true });
      }
    },
  );
  it("preserves live sessions, clocks and a deferred countdown after an aborted switch", async () => {
    const root = mkdtempSync(join(tmpdir(), "netgrid-vps-test-"));
    const dbPath = join(root, "match.sqlite");
    const storage = new SqliteMatchStorage({
      dbPath,
      backupDir: join(root, "backups"),
    });
    let now = Date.now();
    const service = new MultiplayerService(storage, {
      now: () => new Date(now).toISOString(),
    });
    let pause: string | undefined;
    const gate = webUpdateGate(service, () => pause);
    try {
      const offline = await service.createMatch({ hostSide: "runner" });
      await service.setConnected(
        offline.matchId,
        offline.hostSide,
        offline.hostSessionToken,
        false,
      );
      now += 240_000;
      const match = await service.createMatch({
        hostSide: "corp",
        mode: "human_corp_vs_runner_ai",
        settings: {
          playerClock: { mode: "player_clock", startingTimeMs: 300000 },
        },
      });
      const presence = {
        matchId: match.matchId,
        side: match.hostSide,
        sessionToken: match.hostSessionToken,
        visible: true,
      };
      // Persist actual clock visibility. Socket presence alone is transient.
      await service.setPlayerClockPresence(presence);
      await service.setConnected(
        match.matchId,
        match.hostSide,
        match.hostSessionToken,
        true,
      );
      await service.setPlayerClockPresence(presence);
      const lobby = await service.createMatch({
        hostSide: "random",
        countdownSeconds: 3,
      });
      const { matchId } = lobby;
      const guest = await service.joinMatch(matchId, {
        token: new URL(lobby.joinUrl!).searchParams.get("joinToken")!,
      });
      if ("error" in guest) throw Error(guest.error.code);
      for (const seat of [
        { side: lobby.hostSide, sessionToken: lobby.hostSessionToken },
        { side: guest.side, sessionToken: guest.sessionToken },
      ]) {
        await service.setConnected(matchId, seat.side, seat.sessionToken, true);
        const result = await service.setLobbyReady({
          ...seat,
          matchId,
          ready: true,
        });
        expect(result.ok).toBe(true);
      }
      const before = (await storage.load(match.matchId))!;
      const countdown = (await storage.load(matchId))!.startLobby!;
      expect(countdown.countdownEndsAt).toBe(
        new Date(now + 3000).toISOString(),
      );
      expect(before.match.playerClock?.activity).toBeDefined();
      expect(before.sessions.some((s) => s.connected)).toBe(true);
      now += 1000;
      const from = now;
      pause = "c".repeat(32);
      await gate.refresh();
      expect(gate.ready()).toBe(true);
      now += 90000;
      vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
      vi.setSystemTime(now);
      const realtime = new NetgridRealtimeServer(
        service,
        loadDeploymentConfig({} as NodeJS.ProcessEnv),
        createRateLimiter("test"),
      );
      const timer = realtime["activateCountdown"](matchId);
      const expiry = service.expireDisconnectedLobby(offline.matchId);
      expect((await storage.load(offline.matchId))!.match.status).toBe("pending");
      resumeClocks(dbPath, from, "live", now);
      resumeClocks(dbPath, from, "live", now + 500);
      pause = undefined;
      await gate.refresh();
      await timer;
      expect((await expiry)?.actorPayload.lifecycleResult?.reason).toBe(
        "host_timeout",
      );
      const after = (await storage.load(match.matchId))!;
      expect(after.sessions).toEqual(before.sessions);
      expect(after.match.playerClock?.activity?.startedAtMs).toBe(
        before.match.playerClock!.activity!.startedAtMs + 90000,
      );
      expect(hashState(after.gameState)).toBe(hashState(before.gameState));
      const resumed = (await storage.load(matchId))!;
      expect(resumed.match.status).toBe("countdown");
      expect(resumed.startLobby?.countdownEndsAt).toBe(
        new Date(now + 2000).toISOString(),
      );
      now += 1999;
      await vi.advanceTimersByTimeAsync(1999);
      expect((await storage.load(matchId))!.match.status).toBe("countdown");
      now++;
      await vi.advanceTimersByTimeAsync(1);
      expect((await storage.load(matchId))!.match.status).toBe("active");
    } finally {
      vi.useRealTimers();
      gate.close();
      service.closeStorage();
      rmSync(root, { recursive: true, force: true });
    }
  });
  it("flags a different state hash and cancels only explicitly bound games atomically", async () => {
    const root = mkdtempSync(join(tmpdir(), "netgrid-vps-test-"));
    const dbPath = join(root, "match.sqlite");
    const config = { dbPath, backupDir: join(root, "backups") };
    const storage = new SqliteMatchStorage(config);
    const service = new MultiplayerService(storage);
    try {
      const created = await service.createMatch({
        hostSide: "corp",
        mode: "human_corp_vs_runner_ai",
      });
      const lobby = await service.createMatch({ hostSide: "runner" });
      const report = await inspectUpdateCopy(dbPath);
      const game = report.matches.find((x) => x.id === created.matchId)!;
      expect(() =>
        cancelIncompatible(dbPath, [game, { ...game, id: "changed" }]),
      ).toThrow();
      expect(await inspectUpdateCopy(dbPath)).toEqual(report);
      const db = new DatabaseSync(dbPath);
      db.prepare(
        "UPDATE matches SET state_hash='different' WHERE match_id=?",
      ).run(game.id);
      db.close();
      const changedReport = await inspectUpdateCopy(dbPath);
      const changedGame = changedReport.matches.find((x) => x.id === game.id)!;
      expect(changedGame).toMatchObject({
        compatible: false,
        state: "different",
      });
      expect(() => cancelIncompatible(dbPath, [game])).toThrow(
        "update_match_changed",
      );
      expect(await inspectUpdateCopy(dbPath)).toEqual(changedReport);
      // Even the correct ID and state hash do not authorize a different revision.
      expect(() =>
        cancelIncompatible(dbPath, [
          { ...changedGame, matchVersion: changedGame.matchVersion + 1 },
        ]),
      ).toThrow("update_match_changed");
      expect(await inspectUpdateCopy(dbPath)).toEqual(changedReport);
      const beforeCancellation = (await storage.load(game.id))!;
      cancelIncompatible(dbPath, [changedGame]);
      const cancelled = (await storage.load(game.id))!;
      expect(cancelled.match.status).toBe("cancelled");
      expect(cancelled.gameState.winner).toBe(
        beforeCancellation.gameState.winner,
      );
      expect(hashState(cancelled.gameState)).toBe(
        hashState(beforeCancellation.gameState),
      );
      const afterCancellation = await inspectUpdateCopy(dbPath);
      expect(afterCancellation.matches.map((x) => x.id)).toEqual([
        lobby.matchId,
      ]);
      expect(afterCancellation.matches[0]).toEqual(
        changedReport.matches.find((x) => x.id === lobby.matchId),
      );
      expect(afterCancellation.players).toBe(changedReport.players);
    } finally {
      service.closeStorage();
      rmSync(root, { recursive: true, force: true });
    }
  });
});

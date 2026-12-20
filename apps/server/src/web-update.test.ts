import { describe, it, expect } from "vitest";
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
        resumeClocks(dbPath, stop, stop + 60000);
        resumeClocks(dbPath, stop, stop + 60000); // Retry must not extend the pause.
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
      expect(
        (await inspectUpdateCopy(dbPath)).matches.find((x) => x.id === game.id)
          ?.compatible,
      ).toBe(false);
      expect(() => cancelIncompatible(dbPath, [game])).toThrow();
      cancelIncompatible(dbPath, [{ ...game, state: "different" }]);
      expect((await storage.load(game.id))?.match.status).toBe("cancelled");
      expect(
        (await inspectUpdateCopy(dbPath)).matches.map((x) => x.id),
      ).toEqual([lobby.matchId]);
    } finally {
      service.closeStorage();
      rmSync(root, { recursive: true, force: true });
    }
  });
});

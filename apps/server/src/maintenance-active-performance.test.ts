import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it, vi } from "vitest";
import { getLegalActions, hashState } from "@netgrid/engine";
import { MultiplayerService } from "./multiplayer";
import { SqliteMatchStorage } from "./storage-sqlite";
import { measureStoredGame } from "./deck-performance";

it.each(["runner", "corp"] as const)(
  "deletes a confirmed active human %s game with VPS measurements enabled",
  async (side) => {
    const root = await mkdtemp(join(tmpdir(), "netgrid-active-cleanup-"));
    const target = {
      path: join(root, "measurements.sqlite"),
      revision: "a".repeat(40),
      channel: "vps" as const,
    };
    const storage = new SqliteMatchStorage({
      dbPath: join(root, "match.sqlite"),
      backupDir: join(root, "backups"),
      performanceTarget: target,
    });
    const service = new MultiplayerService(storage, {
      now: () => "2020-01-01T00:00:00.000Z",
    });
    try {
      const created = await service.createMatch({
        hostSide: side,
        playMode: "human_vs_ai",
        aiPacingMode: "manual",
        aiTraceMode: "off",
        seed: `active-cleanup-${side}`,
      });
      let record = (await storage.load(created.matchId))!;
      if (record.gameState.stateVersion === 0) {
        const keep = getLegalActions(record.gameState, side).find(
          (action) => action.type === "resolve_choice",
        )!;
        const result = await service.submitAction({
          matchId: created.matchId,
          side,
          sessionToken: created.hostSessionToken,
          actionId: keep.actionId,
          clientKnownMatchVersion: record.match.matchVersion,
          clientKnownStateVersion: record.gameState.stateVersion,
          idempotencyKey: "keep",
          selectedChoices: {
            choiceId: record.gameState.pendingChoice!.choiceId,
            selectedOptionIds: ["keep"],
          },
        });
        expect(result.ok).toBe(true);
        record = (await storage.load(created.matchId))!;
      }
      expect(record.match.status).toBe("active");
      expect(record.gameState.stateVersion).toBeGreaterThan(0);
      expect(measureStoredGame(record, storage)).toBeUndefined();
      expect(() =>
        storage.reconcilePerformance(created.matchId, target),
      ).toThrow("performance_not_terminal");
      const finalHash = hashState(record.gameState);
      const preview = (await service.storageMaintenanceCleanupPreview({
        statuses: ["active"],
        olderThanMinutes: 1,
      }))!;
      expect(preview.matches.map((match) => match.matchId)).toEqual([
        created.matchId,
      ]);
      const result = await service.storageMaintenanceCleanupApply({
        filters: preview.filters,
        previewId: preview.previewId,
      });
      expect(result?.deletedCount).toBe(1);
      expect(result?.deletedMatchIds).toEqual([created.matchId]);
      expect(await storage.load(created.matchId)).toBeUndefined();
      const db = new DatabaseSync(target.path, { readOnly: true });
      try {
        const rows = db
          .prepare("SELECT result FROM deck_performance_games")
          .all();
        expect(rows).toHaveLength(1);
        expect(JSON.parse(String(rows[0]!.result))).toMatchObject({
          status: "interrupted",
          reason: "maintenance_cleanup",
          winner: null,
          finalHash,
        });
      } finally {
        db.close();
      }
    } finally {
      service.closeStorage();
      await rm(root, { recursive: true, force: true });
    }
  },
  60000,
);

it("deletes the confirmed selection and measures the next active game after a hash mismatch", async () => {
  const root = await mkdtemp(join(tmpdir(), "netgrid-active-cleanup-invalid-"));
  const dbPath = join(root, "match.sqlite");
  const storage = new SqliteMatchStorage({
    dbPath,
    backupDir: join(root, "backups"),
    performanceTarget: {
      path: join(root, "measurements.sqlite"),
      revision: "a".repeat(40),
      channel: "vps",
    },
  });
  const service = new MultiplayerService(storage, {
    now: () => "2020-01-01T00:00:00.000Z",
  });
  const db = new DatabaseSync(dbPath);
  try {
    for (const seed of ["cleanup-valid", "cleanup-invalid"])
      await service.createMatch({
        hostSide: "corp",
        playMode: "human_vs_ai",
        aiPacingMode: "manual",
        aiTraceMode: "off",
        seed,
      });
    const filters = { statuses: ["active" as const], olderThanMinutes: 1 };
    const valid = await storage.maintenanceCleanupPreview(filters);
    expect(valid.matches).toHaveLength(2);
    for (const match of valid.matches) {
      const record = (await storage.load(match.matchId))!;
      expect(
        measureStoredGame(record, storage, "maintenance_cleanup")?.status,
      ).toBe("interrupted");
    }
    // The failed measurement must not prevent the next one.
    db.prepare(
      "UPDATE matches SET state_hash = 'invalid' WHERE match_id = ?",
    ).run(valid.matches[0]!.matchId);
    const preview = await storage.maintenanceCleanupPreview(filters);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const result = await service.storageMaintenanceCleanupApply({
        filters: preview.filters,
        previewId: preview.previewId,
      });
      expect(result?.deletedCount).toBe(2);
      expect(log).toHaveBeenCalledWith(
        JSON.stringify({
          component: "deck-performance",
          reason: "performance_journal_mismatch",
        }),
      );
    } finally {
      log.mockRestore();
    }
    expect(storage.performanceInventory()).toEqual([]);
    const measurements = new DatabaseSync(join(root, "measurements.sqlite"), {
      readOnly: true,
    });
    try {
      expect(
        measurements
          .prepare("SELECT COUNT(*) AS n FROM deck_performance_games")
          .get()?.n,
      ).toBe(1);
    } finally {
      measurements.close();
    }
  } finally {
    db.close();
    service.closeStorage();
    await rm(root, { recursive: true, force: true });
  }
}, 60000);

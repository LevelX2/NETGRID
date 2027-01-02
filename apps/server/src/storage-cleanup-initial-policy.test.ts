import { mkdtemp, rm } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { SqliteMatchStorage } from "./storage-sqlite";

describe("installed-product cleanup initialization", () => {
  it("deletes due games without a measurement target but rolls back a failed match deletion", async () => {
    const root = await mkdtemp(join(tmpdir(), "netgrid-cleanup-target-"));
    const dbPath = join(root, "netgrid.sqlite");
    const storage = new SqliteMatchStorage({
      dbPath,
      backupDir: join(root, "backups"),
      initialCleanupPolicy: { enabled: true, olderThanDays: 5 },
    });
    const db = new DatabaseSync(dbPath);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const now = new Date("2026-12-16T00:00:00Z");
      const insert = db.prepare(
        "INSERT INTO matches(match_id,status,mode,match_version,baseline_json,settings_json,record_json,created_at,updated_at) VALUES(?,'finished','human_vs_human',1,'{}','{}',?,?,?)",
      );
      const old = "2026-12-10T00:00:00Z";
      insert.run("first", '{"match":{}}', old, old);
      insert.run("second", '{"match":{}}', old, "2026-12-11T00:00:00Z");
      insert.run(
        "protected",
        '{"match":{"retentionProtection":{"protected":true}}}',
        old,
        old,
      );
      db.prepare(
        "INSERT INTO performance_origins VALUES('first',?,'vps','play','{}')",
      ).run("a".repeat(40));
      db.exec(`CREATE TRIGGER reject_delete BEFORE DELETE ON matches
        WHEN OLD.match_id='second' BEGIN SELECT RAISE(ABORT,'match_delete_failed'); END`);
      const failed = await storage.runMaintenanceCleanupPolicy(now);
      expect(failed.policy.lastRun).toMatchObject({
        matchedCount: 2,
        deletedCount: 0,
        errorCode: expect.stringContaining("match_delete_failed"),
      });
      expect(storage.performanceInventory()).toHaveLength(3);
      db.exec("DROP TRIGGER reject_delete");
      log.mockClear();
      const retried = await storage.runMaintenanceCleanupPolicy(now);
      expect(retried.applyResult?.deletedMatchIds).toEqual(["first", "second"]);
      expect(log).toHaveBeenCalledWith(
        JSON.stringify({
          component: "deck-performance",
          reason: "performance_target_unavailable",
        }),
      );
      expect(storage.performanceInventory().map((row) => row.id)).toEqual([
        "protected",
      ]);
    } finally {
      log.mockRestore();
      db.close();
      storage.close();
      await rm(root, { recursive: true, force: true });
    }
  });

  it("filters before limiting and retries compaction after the last live match ends", async () => {
    const root = await mkdtemp(join(tmpdir(), "netgrid-cleanup-retry-"));
    const dbPath = join(root, "netgrid.sqlite");
    const storage = new SqliteMatchStorage({
      dbPath,
      backupDir: join(root, "backups"),
    });
    const db = new DatabaseSync(dbPath);
    try {
      const now = new Date("2026-12-16T00:00:00Z");
      const old = "2026-12-11T00:00:00Z";
      const young = "2026-12-11T00:00:01Z";
      const insert = db.prepare(
        "INSERT INTO matches(match_id,status,mode,match_version,baseline_json,settings_json,record_json,created_at,updated_at) VALUES(?,?,'human_vs_human',1,'{}','{}',?,?,?)",
      );
      insert.run(
        "old",
        "finished",
        JSON.stringify({ match: {}, padding: "x".repeat(1500000) }),
        old,
        old,
      );
      insert.run(
        "protected",
        "finished",
        JSON.stringify({ match: { retentionProtection: { protected: true } } }),
        old,
        old,
      );
      insert.run("recent", "finished", '{"match":{}}', old, young);
      insert.run("live", "active", '{"match":{}}', old, old);
      await storage.setMaintenanceCleanupPolicy({
        enabled: true,
        olderThanDays: 5,
        statuses: ["finished"],
        limit: 1,
        vacuumAfter: true,
      });
      const result = await storage.runMaintenanceCleanupPolicy(now);
      expect(result.applyResult?.deletedMatchIds).toEqual(["old"]);
      const remaining = () =>
        db
          .prepare(
            "SELECT match_id,status,updated_at,record_json FROM matches ORDER BY match_id",
          )
          .all();
      const protectedJson = JSON.stringify({
        match: { retentionProtection: { protected: true } },
      });
      expect(remaining()).toEqual([
        {
          match_id: "live",
          status: "active",
          updated_at: old,
          record_json: '{"match":{}}',
        },
        {
          match_id: "protected",
          status: "finished",
          updated_at: old,
          record_json: protectedJson,
        },
        {
          match_id: "recent",
          status: "finished",
          updated_at: young,
          record_json: '{"match":{}}',
        },
      ]);
      expect(
        Number(db.prepare("PRAGMA freelist_count").get()?.freelist_count),
      ).toBeGreaterThan(0);
      db.prepare(
        "UPDATE matches SET status='finished',updated_at=? WHERE match_id='live'",
      ).run(young);
      expect(
        (await storage.runMaintenanceCleanupPolicy(now)).skippedReason,
      ).toBe("no_matches");
      expect(db.prepare("PRAGMA freelist_count").get()?.freelist_count).toBe(0);
      expect(remaining()).toEqual([
        {
          match_id: "live",
          status: "finished",
          updated_at: young,
          record_json: '{"match":{}}',
        },
        {
          match_id: "protected",
          status: "finished",
          updated_at: old,
          record_json: protectedJson,
        },
        {
          match_id: "recent",
          status: "finished",
          updated_at: young,
          record_json: '{"match":{}}',
        },
      ]);
    } finally {
      db.close();
      storage.close();
      await rm(root, { recursive: true, force: true });
    }
  });

  it("sets the selected initial policy once and preserves later policy ownership", async () => {
    const root = await mkdtemp(join(tmpdir(), "netgrid-cleanup-initial-"));
    const dbPath = join(root, "netgrid.sqlite");
    const backupDir = join(root, "backups");
    try {
      const initial = new SqliteMatchStorage({
        dbPath,
        backupDir,
        initialCleanupPolicy: { enabled: true, olderThanDays: 90 },
      });
      expect(await initial.maintenanceCleanupPolicy()).toMatchObject({
        enabled: true,
        olderThanDays: 90,
        includeProtected: false,
        createBackup: false,
      });
      await initial.setMaintenanceCleanupPolicy({
        enabled: false,
        statuses: ["abandoned"],
        olderThanDays: 365,
        includeProtected: false,
        createBackup: false,
      });
      initial.close();

      const reopened = new SqliteMatchStorage({
        dbPath,
        backupDir,
        initialCleanupPolicy: { enabled: true, olderThanDays: 7 },
      });
      expect(await reopened.maintenanceCleanupPolicy()).toMatchObject({
        enabled: false,
        olderThanDays: 365,
      });
      await reopened.setMaintenanceCleanupPolicy({
        enabled: true,
        statuses: ["finished"],
        olderThanDays: 4,
        limit: 500,
        includeProtected: false,
        createBackup: false,
        vacuumAfter: true,
      });
      reopened.close();
      const restarted = new SqliteMatchStorage({ dbPath, backupDir });
      try {
        expect(await restarted.runMaintenanceCleanupPolicy()).toMatchObject({
          skippedReason: "no_matches",
          policy: { enabled: true, olderThanDays: 4, statuses: ["finished"] },
        });
      } finally {
        restarted.close();
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it.each(["", "{", "{}", '{"enabled":true,"statuses":[],"olderThanDays":4}'])(
    "rejects a damaged stored policy %s",
    async (raw) => {
      const root = await mkdtemp(join(tmpdir(), "netgrid-cleanup-damaged-"));
      const dbPath = join(root, "netgrid.sqlite");
      const backupDir = join(root, "backups");
      try {
        new SqliteMatchStorage({
          dbPath,
          backupDir,
          initialCleanupPolicy: { enabled: true, olderThanDays: 4 },
        }).close();
        const db = new DatabaseSync(dbPath);
        db.prepare("UPDATE storage_meta SET value = ? WHERE key = ?").run(
          raw,
          "maintenance_cleanup_policy_json",
        );
        db.close();
        const damaged = new SqliteMatchStorage({
          dbPath,
          backupDir,
          initialCleanupPolicy: { enabled: true, olderThanDays: 7 },
        });
        try {
          await expect(
            damaged.runMaintenanceCleanupPolicy(),
          ).rejects.toMatchObject({ code: "storage_config_invalid" });
        } finally {
          damaged.close();
        }
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  );
});

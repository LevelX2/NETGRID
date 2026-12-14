import { mkdtemp, rm } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SqliteMatchStorage } from "./storage-sqlite";

describe("installed-product cleanup initialization", () => {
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

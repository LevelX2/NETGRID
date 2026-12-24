import { afterEach, describe, expect, it } from "vitest";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MultiplayerService } from "./multiplayer";
import {
  SqliteMatchStorage,
  inspectSqliteUpdateReadiness,
} from "./storage-sqlite";
import type { ApiMatchStatus } from "@netgrid/shared";

const roots: string[] = [];
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "netgrid-offline-readiness-"));
  roots.push(root);
  return {
    root,
    dbPath: join(root, "matches.sqlite"),
    backupDir: join(root, "backups"),
  };
}
afterEach(() => {
  for (const root of roots.splice(0)) {
    if (!root.startsWith(join(tmpdir(), "netgrid-offline-readiness-")))
      throw new Error("fixture_scope_invalid");
    rmSync(root, { recursive: true });
  }
});

describe("storage restore CLI", () => {
  it.each([true, false])(
    "restores a verified backup with argument separator %s",
    async (separator) => {
      const { root, dbPath, backupDir } = fixture();
      const storage = new SqliteMatchStorage({ dbPath, backupDir });
      const service = new MultiplayerService(storage, {
        tokenSalt: "offline-restore-fixture",
      });
      const match = await service.createMatch({ hostSide: "runner" });
      const original = new DatabaseSync(dbPath, { readOnly: true });
      const expectedRows = original
        .prepare("SELECT match_id, status, record_json FROM matches")
        .all();
      original.close();
      expect(expectedRows).toHaveLength(1);
      expect(expectedRows[0]?.match_id).toBe(match.matchId);
      const backup = await storage
        .backup("manual")
        .finally(() => storage.close());
      const target = join(root, "restored.sqlite");
      const result = spawnSync(
        process.execPath,
        [
          "--import",
          "tsx",
          fileURLToPath(new URL("./storage-cli.ts", import.meta.url)),
          "restore",
          ...(separator ? ["--"] : []),
          backup.backupDir,
        ],
        {
          env: {
            ...process.env,
            NETGRID_RUNTIME_PROFILE: "development",
            NETGRID_DATA_ROOT: root,
            NETGRID_SQLITE_STORAGE_PATH: target,
            NETGRID_ACCOUNT_SQLITE_PATH: target,
            NETGRID_STORAGE_BACKUP_DIR: backupDir,
          },
          encoding: "utf8",
          windowsHide: true,
          timeout: 30_000,
        },
      );
      expect(result.status, result.stderr).toBe(0);
      expect(JSON.parse(result.stdout)).toMatchObject({
        ok: true,
        restoredPath: target,
      });
      const restored = new DatabaseSync(target, { readOnly: true });
      try {
        expect(
          restored.prepare("PRAGMA integrity_check").get()?.integrity_check,
        ).toBe("ok");
        expect(restored.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
        expect(
          restored
            .prepare("SELECT match_id, status, record_json FROM matches")
            .all(),
        ).toEqual(expectedRows);
      } finally {
        restored.close();
      }
    },
    45_000,
  );
});

describe("offline installer readiness", () => {
  it("exposes the read-only CLI command without creating a database or authentication store", () => {
    const { root, dbPath } = fixture();
    const env = Object.fromEntries(
      Object.entries(process.env).filter(
        ([key]) =>
          !key.startsWith("NETGRID_") &&
          key !== "NODE_OPTIONS" &&
          key !== "NODE_PATH",
      ),
    );
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        "tsx",
        fileURLToPath(new URL("./storage-cli.ts", import.meta.url)),
        "update-readiness",
      ],
      {
        env: {
          ...env,
          NETGRID_RUNTIME_PROFILE: "release",
          NETGRID_DATA_ROOT: root,
          NETGRID_SQLITE_STORAGE_PATH: dbPath,
        },
        encoding: "utf8",
        timeout: 30_000,
        windowsHide: true,
      },
    );
    expect(result.error).toBeUndefined();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout.trim()).toBe(
      '{"ok":true,"updateAllowed":true,"activeMatchCount":0}',
    );
    expect(readdirSync(root)).toEqual([]);
  }, 35_000);

  it("does not initialize a never-created database", () => {
    const { root, dbPath } = fixture();
    expect(inspectSqliteUpdateReadiness(dbPath)).toEqual({
      ok: true,
      updateAllowed: true,
      activeMatchCount: 0,
    });
    expect(readdirSync(root)).toEqual([]);
  });

  it("uses the existing maintenance terminal policy for all persisted statuses, without writes", async () => {
    const options = fixture();
    const cases = {
      pending: false,
      waiting_for_runner: false,
      waiting_for_corp: false,
      waiting_for_joiner_decks: false,
      ready_check: false,
      countdown: false,
      active: false,
      cancelled: true,
      abandoned: true,
      forfeited: true,
      finished: true,
    } satisfies Record<ApiMatchStatus, boolean>;
    const storage = new SqliteMatchStorage(options);
    const service = new MultiplayerService(storage, {
      tokenSalt: "offline-readiness-fixture",
    });
    try {
      const match = await service.createMatch({
        hostSide: "runner",
      });
      const record = (await storage.load(match.matchId))!;
      for (const [status, allowed] of Object.entries(cases)) {
        record.match.status = status as ApiMatchStatus;
        await storage.save(record);
        const summary = await storage.maintenanceSummary();
        const actual = inspectSqliteUpdateReadiness(options.dbPath);
        expect(actual.activeMatchCount).toBe(summary.nonTerminalCount);
        expect(actual.activeMatchCount, status).toBe(allowed ? 0 : 1);
        expect(actual.updateAllowed).toBe(allowed);
      }
    } finally {
      storage.close();
    }
    for (const [status, allowed] of Object.entries(cases)) {
      // Isolate each artificial status, not an assertion of legal transitions.
      const db = new DatabaseSync(options.dbPath);
      db.prepare("UPDATE matches SET status = ?").run(status);
      db.close();
      const before = readFileSync(options.dbPath);
      const result = inspectSqliteUpdateReadiness(options.dbPath);
      expect(result.updateAllowed, status).toBe(allowed);
      expect(result.activeMatchCount, status).toBe(allowed ? 0 : 1);
      expect(readFileSync(options.dbPath)).toEqual(before);
    }
    const invalidStatus = new DatabaseSync(options.dbPath);
    invalidStatus.prepare("UPDATE matches SET status = 'unknown-status'").run();
    invalidStatus.close();
    expect(() => inspectSqliteUpdateReadiness(options.dbPath)).toThrow(
      "Spielstatus",
    );
  }, 30_000);

  it("rejects corruption, missing schema and unknown storage format", () => {
    const options = fixture();
    writeFileSync(options.dbPath, "not a SQLite database");
    expect(() => inspectSqliteUpdateReadiness(options.dbPath)).toThrow();
    rmSync(options.dbPath);
    let db = new DatabaseSync(options.dbPath);
    db.close();
    expect(() => inspectSqliteUpdateReadiness(options.dbPath)).toThrow();
    rmSync(options.dbPath);
    const storage = new SqliteMatchStorage(options);
    storage.close();
    db = new DatabaseSync(options.dbPath);
    db.prepare(
      "UPDATE storage_meta SET value = 'unknown' WHERE key = 'storage_format'",
    ).run();
    db.close();
    expect(() => inspectSqliteUpdateReadiness(options.dbPath)).toThrow(
      "Speicherformat",
    );
  });
});

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hashState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";
import { SqliteAccountDeckStorage } from "./account-decks";
import { SqliteAccountStorage } from "./account-session";
import { SqliteAccountStatisticsStorage } from "./account-statistics";
import { MultiplayerService } from "./multiplayer";
import {
  SQLITE_BUSY_TIMEOUT_MS,
  SqliteMatchStorage,
  StorageError,
} from "./storage-sqlite";

type StorageConnection = { db: DatabaseSync };

function databaseFor(storage: object): DatabaseSync {
  return (storage as StorageConnection).db;
}

function pragmaValue(database: DatabaseSync, name: string): string | number {
  const row = database.prepare(`PRAGMA ${name}`).get() as Record<
    string,
    string | number
  >;
  return Object.values(row)[0] ?? "";
}

describe("SQLite locking resilience", () => {
  it("uses WAL and a short common timeout, survives a reader overlap, and recovers after a writer lock", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-sqlite-locking-"));
    const dbPath = join(dir, "netgrid.sqlite");
    const backupDir = join(dir, "backups");
    const storage = new SqliteMatchStorage({ dbPath, backupDir });
    const accounts = new SqliteAccountStorage({ dbPath, backupDir });
    const decks = new SqliteAccountDeckStorage({ dbPath, backupDir });
    const statistics = new SqliteAccountStatisticsStorage({
      dbPath,
      backupDir,
    });
    const service = new MultiplayerService(storage, {
      tokenSalt: "sqlite-locking-test",
    });
    let reader: DatabaseSync | undefined;
    let writer: DatabaseSync | undefined;
    try {
      for (const connection of [storage, accounts, decks, statistics].map(
        databaseFor,
      ))
        expect(pragmaValue(connection, "busy_timeout")).toBe(
          SQLITE_BUSY_TIMEOUT_MS,
        );
      expect(pragmaValue(databaseFor(storage), "journal_mode")).toBe("wal");

      reader = new DatabaseSync(dbPath, { readOnly: true });
      reader.exec("BEGIN");
      reader.prepare("SELECT COUNT(*) FROM storage_meta").get();
      const first = await service.createMatch({
        hostSide: "runner",
        mode: "human_runner_vs_corp_ai",
        aiPacingMode: "manual",
        seed: "sqlite-reader-overlap",
      });
      const view = await service.bootstrap(
        first.matchId,
        "runner",
        first.hostSessionToken,
      );
      if ("error" in view) throw new Error("Missing test opening view");
      const action = view.playerView.legalActions.find(
        (offered) => offered.type === "resolve_choice",
      );
      const choice = view.playerView.pendingChoice;
      const keep = choice?.options.find((option) => option.id === "keep");
      if (!action || !choice || !keep)
        throw new Error("Missing test opening choice");
      const played = await service.submitAction({
        matchId: first.matchId,
        side: "runner",
        sessionToken: first.hostSessionToken,
        actionId: action.actionId,
        clientKnownMatchVersion: view.matchVersion,
        clientKnownStateVersion: view.playerView.stateVersion,
        idempotencyKey: "reader-overlap-opening",
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [keep.id],
        },
      });
      expect(played.ok).toBe(true);
      expect(played.receipt?.accepted).toBe(true);
      const committed = await storage.load(first.matchId);
      if (!committed) throw new Error("Missing committed test match");
      expect(committed.gameState.stateVersion).toBeGreaterThan(
        view.playerView.stateVersion,
      );

      const expectCommittedMatch = async (
        readerStorage: SqliteMatchStorage,
      ) => {
        const loaded = await readerStorage.load(first.matchId);
        if (!loaded) throw new Error("Missing committed test match");
        expect(loaded.match.matchVersion).toBe(committed.match.matchVersion);
        expect(hashState(loaded.gameState)).toBe(
          hashState(committed.gameState),
        );
        expect(loaded.eventLog).toEqual(committed.eventLog);
        expect(loaded.actionReceipts).toEqual(committed.actionReceipts);
      };
      reader.exec("ROLLBACK");
      reader.close();
      reader = undefined;

      writer = new DatabaseSync(dbPath);
      writer.exec("BEGIN IMMEDIATE");
      await expect(
        service.createMatch({ hostSide: "runner" }),
      ).rejects.toMatchObject({
        name: "StorageError",
        code: "storage_temporarily_unavailable",
      } satisfies Partial<StorageError>);
      expect(await storage.list()).toHaveLength(1);
      await expectCommittedMatch(storage);

      writer.exec("ROLLBACK");
      writer.close();
      writer = undefined;
      await expect(
        service.createMatch({ hostSide: "runner" }),
      ).resolves.toMatchObject({ matchId: expect.any(String) });
      expect(await storage.list()).toHaveLength(2);

      const backup = await storage.backup();
      expect(
        backup.manifest.files.some((file) => file.name === "netgrid.sqlite"),
      ).toBe(true);
      const backupDb = new DatabaseSync(
        join(backup.backupDir, "netgrid.sqlite"),
        {
          readOnly: true,
        },
      );
      try {
        expect(pragmaValue(backupDb, "integrity_check")).toBe("ok");
      } finally {
        backupDb.close();
      }
      const reopened = new SqliteMatchStorage({ dbPath, backupDir });
      try {
        await expectCommittedMatch(reopened);
        expect(await reopened.list()).toHaveLength(2);
      } finally {
        reopened.close();
      }
    } finally {
      reader?.close();
      writer?.close();
      statistics.close();
      decks.close();
      accounts.close();
      storage.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
});

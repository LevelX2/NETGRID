import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createNetgridHttpServer } from "./http-server";
import { MultiplayerService } from "./multiplayer";
import { SqliteMatchStorage } from "./storage-sqlite";

describe("stored public match card pools", () => {
  let directory: string;
  let storage: SqliteMatchStorage;
  let database: DatabaseSync;
  let service: MultiplayerService;
  let matchId: string;
  let serverHandle: ReturnType<typeof createNetgridHttpServer> | undefined;

  beforeEach(async () => {
    serverHandle = undefined;
    directory = await mkdtemp(join(tmpdir(), "netgrid-public-match-pool-"));
    const dbPath = join(directory, "matches.sqlite");
    storage = new SqliteMatchStorage({
      dbPath,
      backupDir: join(directory, "backups"),
    });
    service = new MultiplayerService(storage, {
      tokenSalt: "public-match-pool",
    });
    const match = await service.createMatch({
      mode: "human_vs_human",
      hostSide: "corp",
      seed: "public-match-pool",
      isPublic: true,
      settings: { cardPool: "originalset_classic_maintenance-window_proteus" },
    });
    matchId = match.matchId;
    database = new DatabaseSync(dbPath);
  });

  afterEach(async () => {
    database?.close();
    if (serverHandle) await serverHandle.close();
    else storage?.close();
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  it("round-trips the canonical pool through the lightweight public directory", async () => {
    expect(await storage.listPublicMatchSummaries()).toEqual([
      expect.objectContaining({
        match: expect.objectContaining({
          matchId,
          settings: expect.objectContaining({
            cardPool: "originalset_classic_maintenance-window_proteus",
          }),
        }),
      }),
    ]);
    expect(await service.listPublicMatches()).toEqual([
      expect.objectContaining({
        matchId,
        cardPool: "originalset_classic_maintenance-window_proteus",
      }),
    ]);
  });

  it("rejects an invalid pool before persisting it and preserves the valid record", async () => {
    const record = await storage.load(matchId);
    if (!record) throw new Error("Missing test match");
    record.match.settings.cardPool =
      "originalset_classic_proteus_maintenance_window";

    await expect(storage.save(record)).rejects.toMatchObject({
      code: "stored_match_invalid",
      message: `match_card_pool_invalid:${matchId}:match.settings.cardPool`,
    });
    expect((await storage.load(matchId))?.match.settings.cardPool).toBe(
      "originalset_classic_maintenance-window_proteus",
    );
  });

  it("rejects invalid stored metadata at the load and public summary boundaries", async () => {
    database
      .prepare(
        "UPDATE matches SET record_json = json_set(record_json, '$.match.settings.cardPool', ?) WHERE match_id = ?",
      )
      .run("originalset_classic_proteus_maintenance_window", matchId);

    const diagnostic = {
      code: "stored_match_invalid",
      message: `match_card_pool_invalid:${matchId}:match.settings.cardPool`,
    };
    await expect(storage.load(matchId)).rejects.toMatchObject(diagnostic);
    await expect(storage.listPublicMatchSummaries()).rejects.toMatchObject(
      diagnostic,
    );
    await expect(service.listPublicMatches()).rejects.toMatchObject(diagnostic);

    const handle = createNetgridHttpServer(service);
    serverHandle = handle;
    await new Promise<void>((resolve) =>
      handle.server.listen(0, "127.0.0.1", resolve),
    );
    const address = handle.server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing test server address");
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/public/matches`,
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: { code: "server_error", message: "Serverfehler." },
    });
  });
});

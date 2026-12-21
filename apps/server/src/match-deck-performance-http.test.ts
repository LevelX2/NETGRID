import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { SqliteMatchStorage } from "./storage-sqlite";

it("returns closed values only for a completed match and uses the participant's access independently of deck side", async () => {
  const dir = await mkdtemp(join(tmpdir(), "netgrid-match-performance-http-"));
  const file = join(dir, "measurements.sqlite");
  const storage = new SqliteMatchStorage({
    dbPath: join(dir, "matches.sqlite"),
    backupDir: join(dir, "backups"),
    performanceTarget: {
      path: file,
      channel: "local",
      revision: "a".repeat(40),
    },
  });
  const service = new MultiplayerService(storage);
  const handle = createNetgridHttpServer(service, {
    deploymentConfig: loadDeploymentConfig({} as NodeJS.ProcessEnv),
  });
  vi.stubEnv("NETGRID_SELFPLAY_EVIDENCE_DB", file);
  try {
    await new Promise<void>((resolve) =>
      handle.server.listen(0, "127.0.0.1", resolve),
    );
    const address = handle.server.address();
    if (!address || typeof address === "string")
      throw Error("missing_test_port");
    const mock = await service.createMatch({
      hostSide: "corp",
      mode: "human_corp_vs_runner_ai",
      aiPacingMode: "manual",
      aiTraceMode: "off",
      isPublic: false,
    });
    const read = (
      deckSide: string,
      side = "corp",
      token?: string,
      matchId = mock.matchId,
    ) =>
      fetch(
        `http://127.0.0.1:${address.port}/api/matches/${encodeURIComponent(matchId)}/deck-performance?deckSide=${deckSide}&side=${side}`,
        token ? { headers: { authorization: `Bearer ${token}` } } : {},
      );
    expect((await read("corp", "corp", mock.hostSessionToken)).status).toBe(
      404,
    );
    expect(
      (
        await service.forfeitMatch({
          matchId: mock.matchId,
          side: "corp",
          sessionToken: mock.hostSessionToken,
        })
      ).ok,
    ).toBe(true);
    expect((await read("runner")).status).toBe(404);
    expect((await read("runner", "runner", mock.hostSessionToken)).status).toBe(
      404,
    );
    expect(
      (await read("runner", "corp", mock.hostSessionToken, "unrelated-match"))
        .status,
    ).toBe(404);
    expect((await read("all", "corp", mock.hostSessionToken)).status).toBe(400);
    for (const [deckSide, controller] of [
      ["runner", "ai"],
      ["corp", "human"],
    ]) {
      const response = await read(deckSide!, "corp", mock.hostSessionToken);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(await response.json()).toEqual({
        controller,
        measurement: "ready",
        current: {
          economy: null,
          throughput: expect.toSatisfy(
            (x) => x === null || typeof x === "number",
          ),
          tempo: null,
          flow: expect.toSatisfy((x) => x === null || typeof x === "number"),
          effectiveness: null,
        },
        profiles: [],
      });
    }
  } finally {
    vi.unstubAllEnvs();
    await handle.close();
  }
}, 30_000);

it("gives a public observer side labels only, not a private AI-vs-AI match", async () => {
  const storage = new InMemoryMatchStorage();
  const service = new MultiplayerService(storage);
  // Start a real match to obtain valid seats and deck snapshots. A terminal
  // record fixture checks observer authorization without playing a new game.
  const match = await service.createMatch({
    hostSide: "corp",
    mode: "human_corp_vs_runner_ai",
    aiPacingMode: "manual",
    aiTraceMode: "off",
    isPublic: false,
  });
  const result = await service.forfeitMatch({
    matchId: match.matchId,
    side: "corp",
    sessionToken: match.hostSessionToken,
  });
  expect(result.ok).toBe(true);
  const completed = (await storage.load(match.matchId))!;
  completed.match.aiControllers = {
    ...completed.match.aiControllers,
    corp: { ...completed.match.aiControllers!.runner! },
  };
  await storage.save(completed);
  expect(
    await service.loadMatchDeckPerformanceBinding(match.matchId, "corp", {}),
  ).toBeUndefined();
  completed.match.isPublic = true;
  await storage.save(completed);
  for (const deckSide of ["corp", "runner"] as const) {
    expect(
      await service.loadMatchDeckPerformanceBinding(
        match.matchId,
        deckSide,
        {},
      ),
    ).toMatchObject({ controller: "ai", game: { side: deckSide } });
  }
});

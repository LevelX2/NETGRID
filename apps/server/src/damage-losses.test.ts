import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { mixedRepaymentDamage } from "../../../tests/fixtures/chronicle-run-damage";
import { projectReplayEventsForPerspective } from "./event-projection";
import { buildSidePayload } from "./multiplayer-payload";
import { spectatorEvent } from "./spectator-view";
import { SqliteMatchStorage } from "./storage-sqlite";
import { storedViacox, payloadDeps } from "./viacox-reveal.test-support";

it("keeps actual losses private to the Runner across live and SQLite connection views", async () => {
  const { ended } = mixedRepaymentDamage();
  const expected = ended.runner.heap.slice(-2).map(id => ended.cardInstances[id]!.definitionId);
  const record = storedViacox(ended);
  const dir = await mkdtemp(join(tmpdir(), "netgrid-damage-"));
  const storage = new SqliteMatchStorage({ dbPath: join(dir, "test.sqlite"), backupDir: dir });
  try {
    const replay = projectReplayEventsForPerspective(record.eventLog, "runner", ended);
    expect(replay.at(-1)!.publicPayload).not.toHaveProperty("runnerDamageLosses");
    await storage.save(record);
    const connection = await storage.loadForConnection(ended.matchId);
    if (!connection) throw Error("missing match");
    expect(connection.gameState.eventLog).toEqual([]);
    for (const match of [record, connection]) {
      const runner = buildSidePayload(match, "runner", payloadDeps).playerView.publicEvents.at(-1)!;
      expect(runner.publicPayload.runnerDamageLosses).toEqual(expected);
      expect(spectatorEvent(runner).publicPayload).not.toHaveProperty("runnerDamageLosses");
      expect(buildSidePayload(match, "corp", payloadDeps).playerView.publicEvents.at(-1)!.publicPayload)
        .not.toHaveProperty("runnerDamageLosses");
      expect(JSON.stringify(match.eventLog)).not.toContain("runnerDamageLosses");
    }
    connection.eventLog.at(-1)!.publicPayload.historyRevision = 1;
    expect(buildSidePayload(connection, "runner", payloadDeps).playerView.publicEvents.at(-1)!.publicPayload)
      .not.toHaveProperty("runnerDamageLosses");
  } finally {
    storage.close();
  }
});

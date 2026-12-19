import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { buildSync } from "esbuild";
import {
  exportPerformance,
  importPerformance,
  performanceCursor,
} from "../packages/ai/src/deck-performance-transfer.ts";
import { storePerformance } from "../packages/ai/src/deck-performance-local.ts";
import type { PerformanceGame } from "../packages/ai/src/deck-performance.ts";
import { simulateAiGame } from "../packages/ai/src/product-simulation.ts";
import { MultiplayerService } from "../apps/server/src/multiplayer.ts";
import { SqliteMatchStorage } from "../apps/server/src/storage-sqlite.ts";
import { getLegalActions } from "../packages/engine/src/index.ts";
import { resolveDeckSetup } from "../apps/server/src/deck-setup.ts";
import {
  importPairingBundle,
  openEvidenceRegistry,
  completeJob,
  jobPerformanceAudit,
} from "./lib/ai-selfplay-evidence-registry.mjs";
import { recoverPerformance } from "./lib/deck-performance-jobs.mts";
import { pull, vpsArguments } from "./deck-performance-transfer.mts";

const revision = "e".repeat(40);
const dir = mkdtempSync(join(tmpdir(), "netgrid-measure-"));
const file = (s: string) => join(dir, s + ".sqlite");
function sign(input: any) {
  const { digest, ...packet } = input;
  return {
    ...packet,
    digest: createHash("sha256").update(JSON.stringify(packet)).digest("hex"),
  };
}

test("Dot carries real deck identity and version, recomputes metrics, rejects corrupted or non-public payloads", () => {
  const setup = resolveDeckSetup(
    {
      runnerDeckSnapshotId:
        "standard_standard_runner_umweg_uebers_archiv_1.2.0",
      corpDeckSnapshotId: "standard_standard_corp_zoll_oder_zunder_1.2.0",
    },
    {
      rulesFormatId: "revised_constructed",
      cardPool: "originalset_classic_maintenance-window_proteus",
    },
  );
  const db = new DatabaseSync(file("dot")),
    central = new DatabaseSync(":memory:");
  try {
    const observations: PerformanceGame[] = [];
    simulateAiGame({
      rulesFormatId: "revised_constructed",
      deckSnapshots: { runner: setup.runnerSnapshot, corp: setup.corpSnapshot },
      seed: "internal-private-seed",
      maxActions: 8,
      deckPerformance: (g) => {
        observations.push(g);
      },
    });
    const [measured] = observations;
    assert.ok(measured);
    assert.equal(
      measured.players.runner.deckId,
      "standard_runner_umweg_uebers_archiv",
    );
    assert.equal(measured.players.runner.deckVersion, "1.2.0");
    measured.players.corp.name = "private deck title";
    storePerformance(db, measured, {
      source: "simulation",
      purpose: "reference",
      revision,
    });
    storePerformance(
      db,
      { ...measured, matchId: "internal-training" },
      { source: "simulation", purpose: "training", revision },
    );
    const packet = exportPerformance(db, "dot");
    assert.equal(packet.count, 1);
    assert.equal(packet.items[0]!.game.version, 3);
    const invalid = structuredClone(packet);
    invalid.items[0]!.game.turns[0]!.economy.corp.agendaCredits = -1;
    assert.throws(
      () => importPerformance(central, sign(invalid), "dot"),
      /number/,
    );
    const legacy = structuredClone(packet);
    legacy.items[0]!.game.version = 2;
    assert.throws(
      () => importPerformance(central, sign(legacy), "dot"),
      /fields/,
    );
    for (const t of legacy.items[0]!.game.turns) {
      delete t.economy.corp.agendaCredits;
      delete t.economy.runner.agendaCredits;
    }
    const previous = new DatabaseSync(":memory:");
    try {
      assert.equal(
        importPerformance(previous, sign(legacy), "dot").inserted,
        1,
      );
      assert.equal(
        importPerformance(previous, sign(legacy), "dot").alreadyPresent,
        1,
      );
      legacy.items[0]!.game.version = 3;
      assert.throws(
        () => importPerformance(previous, sign(legacy), "dot"),
        /fields/,
      );
    } finally {
      previous.close();
    }
    assert.doesNotMatch(
      JSON.stringify(packet),
      /internal-private-seed|private deck title|internal-training|privatePayload|cardInstances/,
    );
    assert.throws(
      () => importPerformance(central, { ...packet, count: 4 }, "dot"),
      /digest/,
    );
    const bad = structuredClone(packet);
    Object.assign(bad.items[0]!.game.players.corp, { hand: ["private"] });
    assert.throws(() => importPerformance(central, sign(bad), "dot"), /fields/);
    const forged = structuredClone(packet);
    forged.items[0]!.game.players.corp.deckId = "standard_corp_private_alias";
    assert.throws(
      () => importPerformance(central, sign(forged), "dot"),
      /identifier/,
    );
    assert.equal(importPerformance(central, packet, "dot").inserted, 1);
    assert.equal(importPerformance(central, packet, "dot").alreadyPresent, 1);
    assert.equal(
      central.prepare("select count(*) n from deck_performance_sides").get()?.n,
      2,
    );
    const run = (...args: string[]) =>
      JSON.parse(
        execFileSync(
          process.execPath,
          ["--import", "tsx", "scripts/deck-performance-transfer.mts", ...args],
          { encoding: "utf8", windowsHide: true },
        ),
      );
    const out = join(dir, "dot.json");
    assert.equal(
      run(
        "export-dot",
        "--source",
        file("dot"),
        "--out",
        out,
        "--expected",
        "1",
      ).digest,
      packet.digest,
    );
    assert.equal(
      run(
        "import-dot",
        "--input",
        out,
        "--db",
        file("received"),
        "--expected",
        "1",
      ).inserted,
      1,
    );
  } finally {
    db.close();
    central.close();
  }
});

async function play(channel: "local" | "vps", label: string) {
  const target = { channel, revision, path: file(label + "-target") };
  const source = file(label);
  const storage = new SqliteMatchStorage({
    dbPath: source,
    backupDir: join(dir, "backups"),
    performanceTarget: target,
  });
  const service = new MultiplayerService(storage);
  try {
    const game = await service.createMatch({
      hostSide: "runner",
      mode: "human_runner_vs_corp_ai",
      aiPacingMode: "manual",
      aiTraceMode: "off",
      seed: "private-" + label,
    });
    const id = game.matchId,
      auth = {
        matchId: id,
        side: "runner" as const,
        sessionToken: game.hostSessionToken,
      };
    const initial = (await storage.load(id))!;
    const keep = getLegalActions(initial.gameState, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const result = await service.submitAction({
      ...auth,
      actionId: keep.actionId,
      clientKnownMatchVersion: initial.match.matchVersion,
      clientKnownStateVersion: initial.gameState.stateVersion,
      idempotencyKey: "keep",
      selectedChoices: {
        choiceId: initial.gameState.pendingChoice!.choiceId,
        selectedOptionIds: ["keep"],
      },
    });
    assert.ok(result.ok);
    for (let i = 0; i < 2; i++)
      assert.ok((await service.advanceAi({ ...auth, mode: "single_step" })).ok);
    assert.ok((await service.forfeitMatch(auth)).ok);
    return { source, target, id, record: (await storage.load(id))! };
  } finally {
    service.closeStorage();
  }
}

test("a private server spools only anonymized facts, resumes after a disconnected pull and rejects conflicting duplicates atomically", async () => {
  const { target, id } = await play("vps", "online");
  const source = new DatabaseSync(target.path),
    db = new DatabaseSync(":memory:");
  try {
    const first = exportPerformance(source, "vps", null, 1);
    assert.equal(first.count, 1);
    const program = join(dir, "deck-export.mjs");
    buildSync({
      entryPoints: ["apps/server/src/deck-export-cli.ts"],
      outfile: program,
      platform: "node",
      target: "node24",
      format: "esm",
      bundle: true,
    });
    const result = execFileSync(process.execPath, [program, target.path], {
      encoding: "utf8",
      windowsHide: true,
    });
    assert.deepEqual(JSON.parse(result), first);
    assert.ok(!JSON.stringify(first).includes(id));
    assert.doesNotMatch(
      JSON.stringify(first),
      /private-online|displayName|sessionToken|cardInstances/,
    );
    const g = first.items[0]!.game;
    assert.equal(g.players.runner.controller, "human");
    storePerformance(
      source,
      { ...g, matchId: "a".repeat(64) },
      { source: "vps", purpose: "play", revision },
    );
    const page = (cursor: string | null) =>
      exportPerformance(source, "vps", cursor, 1);
    assert.throws(
      () =>
        pull(db, "vps-a", (after) => {
          if (after) throw Error("offline");
          return page(after);
        }),
      /offline/,
    );
    assert.equal(performanceCursor(db, "vps-a"), first.next);
    assert.equal(pull(db, "vps-a", page).inserted, 1);
    assert.equal(pull(db, "vps-a", page).total, 0);
    const collision = exportPerformance(source, "vps");
    collision.items[0]!.game.matchId = "b".repeat(64);
    collision.items[1]!.game.points.runner++;
    assert.throws(
      () => importPerformance(db, sign(collision), "vps"),
      /duplicate_conflict/,
    );
    assert.equal(
      db.prepare("select count(*) n from deck_performance_games").get()?.n,
      2,
    );
    assert.throws(() =>
      vpsArguments("-oProxyCommand", "/app/deck-export.mjs", target.path, null),
    );
    assert.throws(() =>
      vpsArguments(
        "server",
        "/app/../deck-export.mjs",
        "/db/deck-performance.sqlite",
        null,
      ),
    );
    assert.ok(
      vpsArguments(
        "netgrid",
        "/app/deck-export.mjs",
        "/db/deck-performance.sqlite",
        null,
      ).includes("BatchMode=yes"),
    );
  } finally {
    source.close();
    db.close();
  }
});

test("job checks exact parties, backfills from read-only snapshots, blocks missing or inconsistent branches and cleanup", async () => {
  const { source, target, record, id } = await play("local", "job");
  const central = file("central");
  const { db } = openEvidenceRegistry(central);
  try {
    const jobId = "check-one";
    importPairingBundle(db, {
      schemaVersion: 1,
      pairing: { id: "001", jobId, title: "performance test" },
      games: [
        {
          key: "one",
          matchId: id,
          seed: record.gameState.seed,
          stateHash: record.resultSnapshot!.finalStateHash,
          winner: "Aborted",
        },
      ],
    });
    assert.throws(() => completeJob(db, { jobId }), /incomplete/);
    const before = readFileSync(source);
    assert.equal(recoverPerformance(source, central).recovered, 1);
    assert.deepEqual(readFileSync(source), before);
    assert.equal(recoverPerformance(source, central).alreadyPresent, 1);
    assert.equal(jobPerformanceAudit(db, jobId).confirmed, 1);
    db.prepare("UPDATE games SET seed='other'").run();
    assert.throws(() => completeJob(db, { jobId }), /inconsistent/);
    db.prepare("UPDATE games SET seed=?").run(record.gameState.seed);
    const command = (name: string, ...args: string[]) =>
      execFileSync(
        process.execPath,
        [
          "scripts/ai-selfplay-evidence-registry.mjs",
          name,
          "--job-id",
          jobId,
          "--db",
          central,
          ...args,
        ],
        { encoding: "utf8", windowsHide: true },
      );
    command("register-job", "--match-db", source);
    const cli = command("complete-job");
    assert.equal(JSON.parse(cli).audit.confirmed, 1);
    assert.equal(JSON.parse(cli).recovery.alreadyPresent, 1);
    assert.equal(
      db.prepare("SELECT status FROM jobs WHERE job_id=?").get(jobId).status,
      "completed",
    );
  } finally {
    db.close();
  }
  const now = new Date(Date.now() + 86400000);
  const filters = { statuses: ["forfeited" as const], olderThanMinutes: 5 };
  const opened = new SqliteMatchStorage({
    dbPath: source,
    backupDir: join(dir, "backups"),
    performanceTarget: { ...target, revision: "c".repeat(40) },
  });
  try {
    assert.equal(
      opened.reconcilePerformance(id, { ...target, revision: "c".repeat(40) }),
      false,
    );
    assert.throws(
      () => opened.reconcilePerformance(id, target, "c".repeat(40)),
      /origin_mismatch/,
    );
    const measurements = new DatabaseSync(target.path, { readOnly: true });
    try {
      assert.equal(exportPerformance(measurements, "dot").count, 0);
      assert.equal(
        measurements
          .prepare("SELECT revision FROM deck_performance_games")
          .get()?.revision,
        revision,
      );
    } finally {
      measurements.close();
    }
    const preview = await opened.maintenanceCleanupPreview(filters, now);
    assert.equal(preview.matchCount, 1);
    const raw = new DatabaseSync(source);
    try {
      // Simulate a source from another catalogue release. The recorded
      // version, ID and exact list fingerprint travel together.
      raw
        .prepare(
          "UPDATE performance_origins SET decks=json_set(decks,'$.runner.version','0.9.4')",
        )
        .run();
      const historical = file("prior-version");
      assert.equal(recoverPerformance(source, historical).recovered, 1);
      const past = new DatabaseSync(historical, { readOnly: true });
      try {
        assert.equal(
          past
            .prepare(
              "SELECT deck_version FROM deck_performance_sides WHERE side='runner'",
            )
            .get()?.deck_version,
          "0.9.4",
        );
      } finally {
        past.close();
      }
      assert.throws(
        () => recoverPerformance(source, central),
        /duplicate_conflict/,
      );
      raw
        .prepare(
          "UPDATE state_snapshots SET state_hash='invalid' WHERE snapshot_id=2",
        )
        .run();
    } finally {
      raw.close();
    }
    assert.throws(
      () => recoverPerformance(source, central),
      /performance_snapshot_mismatch/,
    );
    await assert.rejects(
      opened.maintenanceCleanupApply(
        { filters, previewId: preview.previewId },
        now,
      ),
      /performance_snapshot_mismatch/,
    );
    assert.equal(opened.performanceInventory().length, 1);
  } finally {
    opened.close();
  }
});

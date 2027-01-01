import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { buildSync } from "esbuild";
import {
  checkedReferences,
  exportPerformance,
  importPerformance,
  performanceCursor,
} from "../packages/ai/src/deck-performance-transfer.ts";
import {
  initializeMatchPerformance,
  matchPerformanceTarget,
} from "../apps/server/src/deck-performance.ts";
import {
  deckProfiles,
  deckSummaries,
  setBuildExcluded,
  storePerformance,
} from "../packages/ai/src/deck-performance-local.ts";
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

test("release references are portable, deduplicated and reversible by original build", () => {
  const references = JSON.parse(
    readFileSync("data/decks/deck-references-1.json", "utf8"),
  );
  const [packet] = checkedReferences(references);
  const first = packet!.items[0]!;
  const build = { revision, buildNumber: "13000", references };
  const local = {
    NETGRID_RUNTIME_PROFILE: "release",
    NETGRID_DEPLOYMENT_PROFILE: "local",
  };
  const match = file("windows");
  const target = matchPerformanceTarget(match, local, build)!;
  assert.equal(target.path, file("deck-performance"));
  assert.equal(target.channel, "local");
  assert.equal(
    matchPerformanceTarget(
      match,
      { ...local, NETGRID_DEPLOYMENT_PROFILE: "private_lan" },
      build,
    )?.path,
    target.path,
  );
  const online = { ...local, NETGRID_DEPLOYMENT_PROFILE: "private_internet" };
  assert.equal(matchPerformanceTarget(match, online, build), undefined);
  assert.equal(
    matchPerformanceTarget(
      match,
      { ...online, NETGRID_VPS_DECK_PERFORMANCE: "enabled" },
      build,
    )?.channel,
    "vps",
  );
  assert.throws(
    () => matchPerformanceTarget(match, local, { ...build, revision: "" }),
    /build_missing/,
  );

  const total = references.reduce(
    (n: number, p: { count: number }) => n + p.count,
    0,
  );
  assert.equal(initializeMatchPerformance(target), total);
  assert.equal(initializeMatchPerformance(target), 0);
  const db = new DatabaseSync(target.path);
  try {
    const p = first.game.players.runner;
    const profiles = () =>
      deckSummaries(db, {
        side: "runner",
        id: p.deckId,
        version: p.deckVersion!,
        listHash: p.listHash,
      });
    const members = () =>
      db.prepare("SELECT COUNT(*) AS n FROM deck_performance_members").get()?.n;
    assert.equal(members(), 2 * total);
    assert.ok(profiles().every((row) => row.controller === "ai"));
    assert.equal(importPerformance(db, packet, "dot").inserted, 0);
    assert.equal(exportPerformance(db, "vps").count, 0);
    assert.equal(exportPerformance(db, "dot").count, 0);
    assert.ok(
      deckProfiles(db).some(
        (r) =>
          r.revision === first.revision && r.buildNumber === first.buildNumber,
      ),
    );
    const game = structuredClone(first.game);
    game.players.runner = {
      ...p,
      controller: "human",
      difficulty: null,
      profile: null,
    };
    game.matchId = "local-only";
    storePerformance(db, game, {
      source: "match",
      purpose: "play",
      revision,
      buildNumber: build.buildNumber,
    });
    assert.equal(profiles().find((r) => r.controller === "human")?.games, 1);
    const original = profiles();
    const update = {
      ...target,
      revision: "b".repeat(40),
      buildNumber: "13001",
    };
    assert.equal(initializeMatchPerformance(update), 0);
    assert.deepEqual(profiles(), original);
    assert.throws(
      () => setBuildExcluded(db, first.revision.slice(0, 9), true),
      /build_invalid/,
    );
    assert.equal(setBuildExcluded(db, first.revision, true), true);
    assert.equal(setBuildExcluded(db, first.revision, true), false);
    assert.equal(initializeMatchPerformance(update), 0);
    assert.equal(profiles().find((r) => r.controller === "human")?.games, 1);
    assert.ok(!deckProfiles(db).some((r) => r.revision === first.revision));
    assert.ok(Number(members()) < 2 * total + 2);
    assert.equal(
      db.prepare("SELECT count(*) n FROM deck_performance_games").get()?.n,
      total + 1,
    );
    assert.equal(setBuildExcluded(db, first.revision, false), true);
    assert.equal(members(), 2 * total + 2);
    assert.deepEqual(profiles(), original);
    assert.equal(exportPerformance(db, "dot").count, 0);
    const extra = structuredClone(packet!);
    extra.items = [extra.items[0]!];
    extra.count = 1;
    extra.items[0]!.game.matchId = "c".repeat(64);
    extra.items[0]!.game.seed = "d".repeat(64);
    const extended = { ...update, references: [...references, sign(extra)] };
    assert.equal(initializeMatchPerformance(extended), 1);
    assert.equal(initializeMatchPerformance(extended), 0);
    assert.equal(members(), 2 * total + 4);
    assert.equal(profiles().find((r) => r.controller === "human")?.games, 1);
    assert.throws(
      () =>
        storePerformance(db, game, {
          source: "match",
          purpose: "play",
          revision,
          buildNumber: "13001",
        }),
      /build_conflict/,
    );
  } finally {
    db.close();
  }
});

test("curated release rejects private decks, stale catalog versions, unverified games and extra fields even with a valid digest", () => {
  const [packet] = JSON.parse(
    readFileSync("data/decks/deck-references-1.json", "utf8"),
  );
  for (const change of [
    (g: PerformanceGame) => {
      g.players.corp.controller = "human";
    },
    (g: PerformanceGame) => {
      g.players.runner.deckId = "private-" + "a".repeat(64);
    },
    (g: PerformanceGame) => {
      g.players.runner.deckVersion = "900.0";
    },
    (g: PerformanceGame) => {
      g.players.runner.listHash = "b".repeat(64);
      g.players.runner.name = "deck-" + "b".repeat(12);
    },
    (g: PerformanceGame) => {
      g.replayOk = null;
    },
    (g: PerformanceGame) => {
      g.status = "interrupted";
    },
    (g: PerformanceGame) => {
      Object.assign(g, { secret: "no" });
    },
  ]) {
    const bad = structuredClone(packet);
    change(bad.items[0].game);
    assert.throws(() => checkedReferences([sign(bad)]), /performance_transfer/);
  }
  assert.throws(
    () => checkedReferences([{ ...packet, digest: "bad" }]),
    /digest/,
  );
});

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
      replayPolicy: "always",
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
  const target = {
    channel,
    revision,
    buildNumber: "13000",
    path: file(label + "-target"),
  };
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
    assert.equal(first.items[0]?.buildNumber, "13000");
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
    assert.equal(
      db
        .prepare(
          "SELECT turns->>'$.storage' AS storage FROM deck_performance_games",
        )
        .get()?.storage,
      "lab-gzip-1",
    );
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
    const completed = db
      .prepare("SELECT status FROM jobs WHERE job_id=?")
      .get(jobId);
    assert(completed, "completed job must remain in the evidence registry");
    assert.equal(completed.status, "completed");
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
    assert.deepEqual(
      opened.performanceInventory().map((row) => row.id),
      [id],
    );
  } finally {
    opened.close();
  }
});

test("Linux supplement is bound to the archive and adds only private internet references", () => {
  const refs = JSON.parse(
    readFileSync("data/decks/deck-references-1.json", "utf8"),
  );
  const extra = structuredClone(refs[0]);
  extra.items = extra.items.slice(0, 1);
  extra.count = 1;
  extra.items[0].game.seed = "7".repeat(64);
  extra.items[0].game.matchId = "7".repeat(64);
  const bytes = gzipSync(JSON.stringify([sign(extra)]));
  const hash = createHash("sha256").update(bytes).digest("hex");
  const base = {
    revision,
    buildNumber: "13000",
    references: refs,
    lab: bytes.toString("base64"),
  };
  const local = {
    NETGRID_RUNTIME_PROFILE: "release",
    NETGRID_DEPLOYMENT_PROFILE: "private_lan",
  };
  const online = {
    ...local,
    NETGRID_DEPLOYMENT_PROFILE: "private_internet",
    NETGRID_VPS_DECK_PERFORMANCE: "enabled",
  };
  const dbpath = join(dir, "linux", "netgrid.sqlite");
  assert.deepEqual(
    matchPerformanceTarget(dbpath, local, base)?.references,
    refs,
  );
  const target = matchPerformanceTarget(dbpath, online, base)!;
  assert.equal(initializeMatchPerformance(target), refs[0].count + 1);
  assert.equal(initializeMatchPerformance(target), 0);
  const root = process.cwd();
  const run = () =>
    execFileSync(
      process.execPath,
      [
        "--import",
        import.meta.resolve("tsx"),
        join(root, "scripts/deck-release.mts"),
        revision,
        "13000",
        hash,
      ],
      { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
  writeFileSync(join(dir, hash + ".json.gz"), bytes);
  assert.deepEqual(JSON.parse(run()), base);
  writeFileSync(join(dir, hash + ".json.gz"), gzipSync("[]"));
  assert.throws(run, /performance_lab_digest/);
});

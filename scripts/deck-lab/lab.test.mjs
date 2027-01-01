import { readPerformanceTurns } from "../../packages/ai/src/deck-performance-storage.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { bundle, plan, digest, slot, config } from "./plan.mjs";
import { simulateAiGame } from "../../packages/ai/src/product-simulation.ts";

process.env.NETGRID_LAB_TEST_DIR = mkdtempSync(join(tmpdir(), "netgrid-lab-"));
const { queue, enqueue, job, status, audit, control, adopt, home } =
  await import("./store.mjs");
const { execute, simulate, drain, inspectFailures, dispatcherActive } =
  await import("./dispatch.mjs");
const { collect, compare } = await import("./report.mjs");
const ref = JSON.parse(
  readFileSync(new URL("./reference.json", import.meta.url)),
);
const { field, ...opts } = ref;
const base = {
  ...opts,
  stages: [1, 2],
  runner: ["standard_runner_rd_express"],
  corp: ["standard_corp_neon_escrow", "standard_corp_zoll_oder_zunder"],
};
const { thresholds, intervals, triage } = await import("./stalls.mjs");
const { diagnostics, selectWork } = await import("./diagnostics.mjs");
const { verifyReplay, inspectTrace } = await import("./trace.mjs");
const { writeFileSync, existsSync } = await import("node:fs");
const { gzipSync } = await import("node:zlib");
const q = queue();
const open = (id, change = {}, bytes = Buffer.from("fixture")) =>
  job(q, enqueue(q, plan({ ...base, id, ...change }), bytes).id);
test.after(() => q.close());

// Deliberate storage-only model. Native matching of simulator and replay is checked separately.
function success(p, c) {
  const players = {};
  for (const side of ["runner", "corp"]) {
    const s = c.deckSnapshots[side];
    players[side] = {
      deckId: s.sourceDeckId,
      deckVersion: s.deckVersion,
      snapshot: s.deckSnapshotId,
      hash: s.deckHash,
      listHash: p.decks[side].find(
        (d) => d.snapshot.sourceDeckId === s.sourceDeckId,
      ).listHash,
      controller: "ai",
      difficulty: c[side + "Difficulty"],
      profile: c[side + "ProfileId"],
      name: s.name,
    };
  }
  const e = { net: 0, clicks: 0, agendaCredits: 0, unassigned: 0 };
  const turns = ["corp", "runner"].map((side, serial) => ({
    side,
    serial,
    complete: true,
    plays: 0,
    agenda: false,
    installs: 0,
    advances: 0,
    accesses: 0,
    progress: false,
    economy: { runner: e, corp: e },
  }));
  const g = {
    players,
    turns,
    status: "finished",
    winner: "runner",
    version: p.measurementVersion,
    matchId: c.matchId,
    seed: c.seed,
    format: c.rulesFormatId,
    target: c.agendaPointsToWin,
    rules: p.baseline.rulesVersion,
    traceRules: p.trace,
    ai: p.baseline.aiControllerSchemaVersion,
    engine: p.baseline.engineSchemaVersion,
    reason: "agenda_points",
    points: { runner: c.agendaPointsToWin, corp: 0 },
    finalHash: "fixture-end",
    replayOk: true,
  };
  return {
    terminationKind: "game_result",
    winner: g.winner,
    gameEndReason: g.reason,
    finalAgendaPoints: g.points,
    finalStateHash: g.finalHash,
    errors: 0,
    replayErrors: 0,
    replayOk: true,
    measurements: [g],
  };
}

test("reference plan and fixed seeds, invalid input and duplicate indexes", () => {
  const p = plan(ref);
  assert.equal(p.size, 36);
  const slots = Array.from({ length: 1440 }, (_, i) => slot(p, i));
  assert.equal(new Set(slots.map((x) => x.seed)).size, slots.length);
  assert.equal(new Set(slots.map((x) => x.matchId)).size, slots.length);
  for (const x of slots) {
    const seedDigest = digest([p.cfg.seedSet, x.key]);
    assert.equal(x.seed, "deck-lab-1-" + seedDigest);
    assert.equal(x.simulationRngSeed, x.seed + ":sim-rng");
    assert.ok(!x.matchId.includes(seedDigest));
  }
  const first = slots[0];
  const repeat = plan({ ...ref, id: "repeat-reference" });
  assert.deepEqual(slot(repeat, 0), first);
  const other = plan({ ...ref, seedSet: "other-seed-group" });
  assert.notEqual(slot(other, 0).matchId, first.matchId);
  assert.equal(digest(p), digest(plan(ref)));
  for (const bad of [
    { field: "missing" },
    { id: "../test" },
    { runner: [base.runner[0], base.runner[0]] },
    { corp: base.runner },
    { stages: [2, 1] },
    { stages: [] },
    { storage: "automatic" },
    { workers: 2 },
    { revision: "bad" },
    { extra: 1 },
  ]) {
    assert.throws(() => plan({ ...base, ...bad }), /lab_/);
  }
  const j = open("repeat");
  assert.equal(enqueue(q, j.p, Buffer.from("fixture")).dir, j.dir);
  assert.throws(() => open("repeat", { seedSet: "other" }), /conflict/);
  control(j, "pause");
  j.db.close();
});

test("only registered frozen plans retain the original binding for resume and audit", async () => {
  const p = plan({ ...base, id: "frozen-binding", stages: [1] });
  const { matchIdVersion, ...frozen } = p;
  assert.equal(matchIdVersion, 2);
  assert.throws(() => slot(frozen, 0), /lab_match_id_version/);
  assert.throws(
    () => slot({ ...p, matchIdVersion: 3 }, 0),
    /lab_match_id_version/,
  );
  assert.throws(
    () => enqueue(q, frozen, Buffer.from("fixture")),
    /lab_new_match_id_version/,
  );

  const { dir, id } = enqueue(q, p, Buffer.from("fixture"));
  writeFileSync(join(dir, "plan.json"), JSON.stringify(frozen));
  assert.throws(() => job(q, id), /lab_plan_changed/);
  q.prepare("update jobs set hash=? where id=?").run(digest(frozen), id);
  const j = job(q, id);
  try {
    const original = slot(j.p, 0);
    assert.equal(original.seed, slot(p, 0).seed);
    assert.equal(original.matchId, "lab:" + original.seed);
    assert.notEqual(original.matchId, slot(p, 0).matchId);
    await execute(j, async (_, c) => success(j.p, c));
    assert.equal(audit(j)[0].x.matchId, original.matchId);
  } finally {
    j.db.close();
  }
});

test("retain failures across blocks, collect, retry precisely, balanced report and idempotent transfer", async () => {
  const j = open("failures", { stages: [2] });
  let tries = 0;
  const play = async (_, c) =>
    ++tries === 1
      ? {
          terminationKind: "runtime_failure",
          failures: [{ code: "runtime_test", owner: "scheduler" }],
        }
      : success(j.p, c);
  await execute(j, play);
  assert.equal(tries, 4);
  assert.equal(status(j).state, "review");
  assert.equal(status(j).balancedGames, 2);
  await inspectFailures(j, async (_, c) => {
    assert.equal(c.seed, slot(j.p, 0).seed);
    return success(j.p, c);
  });
  const result = collect(j);
  assert.equal(result.issues[0].details.diagnosis.outcome, "not_reproduced");
  assert.equal(status(j).verified, 3);
  assert.equal(result.issues[0].details.owner, "scheduler");
  assert.equal(result.status.unchecked, 0);
  const d = JSON.parse(readFileSync(result.files.json));
  assert.equal(
    d.balanced.find((p) => p.side === "runner" && !p.opponent).games,
    2,
  );
  assert.equal(
    d.all.find((p) => p.side === "runner" && !p.opponent).missingEconomy,
    3,
  );
  const dest = new DatabaseSync(":memory:");
  assert.throws(() => adopt(j, dest, 2), /incomplete/);
  control(j, "retry", { case: "b1-r1-c1" });
  await execute(j, play);
  assert.equal(tries, 5);
  assert.equal(collect(j).issues[0].resolved, true);
  assert.equal(status(j).state, "completed");
  assert.equal(adopt(j, dest, 2).inserted, 4);
  assert.equal(adopt(j, dest, 2).inserted, 0);
  assert.equal(
    dest.prepare("select count(*) n from deck_performance_members").get().n,
    8,
  );
  dest.close();
  j.db.exec("update deck_performance_games set metrics='{}'");
  assert.throws(() => collect(j), /measurement_changed/);
  j.db.close();
});

test("pause, abandoned attempt, resume with same slot, stage and comparison", async () => {
  const j = open("recovery"),
    b = open("basis");
  const play = async (_, c) => success(j.p, c);
  await execute(j, async (f, c) => {
    control(j, "pause");
    return play(f, c);
  });
  assert.equal(status(j).state, "paused");
  assert.equal(status(j).verified, 1);
  control(j, "resume");
  j.db.exec(
    "update cases set state='running' where n=1;insert into attempts(n,started) values(1,'2026-01-01')",
  );
  await execute(j, play);
  assert.equal(status(j).state, "stage");
  assert.equal(collect(j).issues[0].error, "interrupted");
  assert.throws(() => control(j, "advance", { to: "3" }), /transition/);
  control(j, "advance", { to: "2" });
  await execute(j, play);
  await execute(b, play);
  assert.equal(compare(j, b).common, 2);
  assert.equal(compare(j, b).onlyLeft, 2);
  assert.equal(audit(j).length, 4);
  control(b, "stop");
  await execute(b, play);
  assert.equal(status(b).state, "stopped");
  j.db.close();
  b.db.close();
});

test("replay, deck binding, missing measurement and failed writes stop the affected job", async () => {
  for (const mode of ["replay", "binding", "missing", "sqlite"]) {
    const j = open(mode);
    if (mode === "sqlite")
      j.db.exec(
        "CREATE TRIGGER broken BEFORE INSERT ON deck_performance_games BEGIN SELECT RAISE(ABORT,'test'); END",
      );
    await execute(j, async (_, c) => {
      const m = success(j.p, c);
      if (mode === "replay") m.replayOk = false;
      if (mode === "binding") m.measurements[0].players.runner.hash = "other";
      if (mode === "missing") m.measurements = [];
      return m;
    });
    assert.equal(status(j).state, "blocked");
    assert.equal(status(j).verified, 0);
    assert.equal(status(j).attempts, 1);
    assert.equal(audit(j).length, 0);
    assert.equal(collect(j).issues.length, 1);
    j.db.close();
  }
});
test("real queue drains two distinct jobs despite action limits and serializes dispatchers", async () => {
  const bytes = await bundle();
  const a = open("first", { stages: [1], maxActions: 1 }, bytes);
  const b = open("second", { stages: [1], maxActions: 1 }, bytes);
  const lock = new DatabaseSync(join(home, "dispatch.sqlite"));
  lock.exec("BEGIN IMMEDIATE");
  assert.equal(dispatcherActive(), true);
  await drain(q, (s) => assert.equal(s, "active"));
  lock.close();
  assert.equal(dispatcherActive(), false);
  await drain(q);
  for (const j of [a, b]) {
    assert.equal(status(j).state, "review");
    assert.equal(status(j).failed, 2);
    await inspectFailures(j);
    const picked = collect(j);
    assert.equal(picked.groups[0].error, "action_limit");
    assert.deepEqual(
      picked.issues.map((f) => [f.name, f.details.diagnosis.outcome]).sort(),
      [0, 1].map((n) => [slot(j.p, n).key, "reproduced"]).sort(),
    );
    await inspectFailures(j, () => assert.fail("duplicate diagnosis"));
    j.db.close();
  }
});
test("frozen worker and native simulator agree on result, replay, hash and turn measurements", async () => {
  const j = open(
    "native",
    { seedSet: "lab-control", stages: [1], corp: [base.corp[0]] },
    await bundle(),
  );
  const c = { ...config(j.p, slot(j.p, 0)), replayPolicy: "always" };
  const result = await simulate(join(j.dir, "game.mjs"), c, 1800);
  const rows = [];
  const actors = new Set();
  const direct = simulateAiGame({
    ...c,
    deckPerformance: (g) => rows.push(g),
    testOnlyDecisionCheckpointCapture: {
      actionIndices: Array.from({ length: 20 }, (_, i) => i),
      capture({ state, input }) {
        assert.equal(state.seed, c.seed);
        assert.equal(state.matchId, c.matchId);
        assert.equal(input.matchId, c.matchId);
        assert.ok(!JSON.stringify(input).includes(c.seed));
        actors.add(input.side);
      },
    },
  });
  assert.deepEqual(actors, new Set(["runner", "corp"]));
  assert.equal(direct.terminationKind, "game_result");
  assert.equal(direct.replayOk, true);
  assert.equal(result.finalStateHash, direct.finalStateHash);
  assert.deepEqual(result.measurements, rows);
  await execute(j, async () => result);
  assert.equal(collect(j).verifiedSides, 2);
  const { capture } = await import("./trace.mjs");
  const trace = await capture(j, audit(j)[0], join(j.dir, "native.jsonl.gz"));
  assert.equal(trace.actions, result.actions);
  assert.equal(trace.debugged, result.actions);
  assert.equal(trace.index.length, result.actions);
  assert.equal(status(j).attempts, 1);
  j.db.close();
});

function stalledGame(p, c, count = 8) {
  const m = success(p, c);
  const original = m.measurements[0].turns;
  m.measurements[0].turns = Array.from({ length: count * 2 }, (_, serial) => ({
    ...structuredClone(original[serial % 2]),
    serial,
  }));
  return m;
}
test("count complete own turns, both sides, interruptions and exact thresholds", () => {
  const j = open("streaks");
  try {
    const g = stalledGame(j.p, config(j.p, slot(j.p, 0)), 13).measurements[0];
    g.turns[25].complete = false;
    g.turns[10].progress = true;
    g.turns[12].economy.corp = { clicks: 2, net: 6 };
    const rows = intervals(g.turns);
    assert.deepEqual(
      rows.map((x) => [x.side, x.from, x.to, x.length, x.priority, x.overlap]),
      [
        ["runner", 1, 12, 12, "urgent", true],
        ["corp", 7, 13, 7, "review", true],
        ["corp", 1, 5, 5, "review", true],
      ],
    );
    assert.equal(rows[1].clicks, 2);
    assert.equal(rows[1].net, 6);
    assert.equal(
      intervals(g.turns, thresholds({ notice: 4, review: 7, debug: 9 }))[2]
        .priority,
      "notice",
    );
    for (const bad of [{ debug: 0 }, { notice: 8 }, { unknown: 3 }, null])
      assert.throws(() => thresholds(bad), /threshold/);
  } finally {
    j.db.close();
  }
});
test("prioritize repeated stalls and avoid duplicate pair and side", async () => {
  const j = open("rank-stalls", { stages: [2] });
  try {
    let n = 0;
    await execute(j, async (_, c) => stalledGame(j.p, c, [8, 5, 12, 10][n++]));
    const scan = triage(audit(j));
    assert.deepEqual(scan.counts, {
      notice: 4,
      review: 4,
      debug: 3,
      urgent: 1,
    });
    assert.equal(scan.candidates[0].pauses[0].repeated, 2);
    assert.deepEqual(
      selectWork(scan, [], { limit: "3" }).map((a) => a.case),
      ["b2-r1-c1", "b2-r1-c2"],
    );
    assert.deepEqual(
      selectWork(scan, [{ name: "b2-r1-c1" }], { limit: "3" }).map(
        (a) => a.case,
      ),
      ["b2-r1-c2"],
    );
    assert.equal(
      selectWork(scan, [], { case: "b1-r1-c2" })[0].pauses[0].length,
      5,
    );
    assert.throws(() => selectWork(scan, [], { limit: "0" }), /limit/);
    assert.equal(status(j).lastStall.case, "b2-r1-c2");
    assert.deepEqual(
      JSON.parse(readFileSync(collect(j).files.json)).stalls.counts,
      scan.counts,
    );
  } finally {
    j.db.close();
  }
});
test("reject a single missing decision trace or a decision differing from its legal action", async () => {
  const j = open("trace-gaps");
  try {
    const x = slot(j.p, 0),
      g = success(j.p, config(j.p, x)).measurements[0];
    const path = join(j.dir, "trace.gz");
    const header = {
      kind: "deck-lab-trace-1",
      seed: x.seed,
      case: x.key,
      finalHash: g.finalHash,
    };
    const legalAction = { actionId: "a", side: "corp", type: "gain_credit" };
    const step = (i) => ({
      seed: x.seed,
      actionIndex: i,
      side: "corp",
      stateBefore: { stateVersion: i, turnSerial: 0, corp: {} },
      stateAfter: { stateVersion: i + 1, corp: {} },
      input: { side: "corp", legalActions: [legalAction] },
      legalAction,
      application: { kind: "direct", command: { actionId: "a" } },
      decision: { actionId: "a", decisionDebug: {} },
    });
    const checkLast = (decision) => {
      const rows = [header, step(0), { ...step(1), decision }];
      writeFileSync(
        path,
        gzipSync(rows.map((v) => JSON.stringify(v)).join("\n") + "\n"),
      );
      return inspectTrace(path, { x, g }, 2);
    };
    await assert.rejects(checkLast({ actionId: "a" }), /capture_incomplete/);
    await assert.rejects(
      checkLast({ actionId: "b", decisionDebug: {} }),
      /capture_binding/,
    );
    assert.equal((await checkLast(step(1).decision)).debugged, 2);
  } finally {
    j.db.close();
  }
});

test("diagnostic mismatch, missing evidence, closed finding and guarded cleanup preview", async () => {
  const j = open("evidence", {
    stages: [1],
    corp: [base.corp[0]],
    purpose: "selfplay",
  });
  try {
    const settings = config(j.p, slot(j.p, 0));
    assert.equal(settings.replayPolicy, "sample");
    const m = stalledGame(j.p, settings);
    const unchecked = structuredClone(m);
    unchecked.replayOk = unchecked.measurements[0].replayOk = null;
    await execute(j, async () => unchecked);
    const game = audit(j)[0],
      key = game.x.key;
    assert.equal(game.g.replayOk, null);
    assert.throws(
      () => verifyReplay(j, game, unchecked),
      /diagnostic_mismatch/,
    );
    verifyReplay(j, game, m);
    const wrong = structuredClone(m);
    wrong.measurements[0].turns[0].plays++;
    assert.throws(() => verifyReplay(j, game, wrong), /diagnostic_mismatch/);
    await assert.rejects(
      diagnostics(j, "diagnose", { case: key }, async () => {
        throw Error("lab_capture_gap");
      }),
      /capture_gap/,
    );
    const scan = await diagnostics(j, "scan");
    assert.equal(scan.records[0].error, "lab_capture_gap");
    const input = join(j.dir, "finding.json");
    const fixture = async (_, g, path) => {
      const data = gzipSync(
        JSON.stringify({
          kind: "deck-lab-trace-1",
          case: key,
          seed: g.x.seed,
          finalHash: g.g.finalHash,
        }) + "\n",
      );
      writeFileSync(path, data, { flag: "wx" });
      await assert.rejects(inspectTrace(path, g, 1), /capture_incomplete/);
      return {
        actions: 1,
        debugged: 1,
        index: [],
        sha256: digest(data),
        bytes: data.length,
      };
    };
    const diag = await diagnostics(j, "diagnose", { case: key }, fixture);
    assert.equal(diag.created.length, 1);
    const first = diag.created[0];
    const proof = JSON.parse(readFileSync(first.json));
    assert.equal(proof.finalHash, game.g.finalHash);
    assert.equal(status(j).verified, 1);
    assert.equal(status(j).attempts, 1);
    assert.equal(
      (await diagnostics(j, "diagnose", { limit: "1" }, fixture)).created
        .length,
      0,
    );
    assert.deepEqual((await diagnostics(j, "cleanup-plan")).eligible, []);
    const finding = {
      case: key,
      code: "unclear",
      note: "Analyse offen",
      sha256: proof.sha256,
      closed: true,
    };
    const send = async (f) => {
      writeFileSync(input, JSON.stringify(f));
      return diagnostics(j, "finding", { case: key, input });
    };
    await assert.rejects(send(finding), /finding_invalid/);
    await send({ ...finding, closed: false });
    assert.deepEqual((await diagnostics(j, "cleanup-plan")).eligible, []);
    await assert.rejects(
      send({ ...finding, code: "strategy", sha256: "wrong" }),
      /finding_invalid/,
    );
    await send({ ...finding, code: "strategy", note: "Abwarten belegt" });
    const preview = await diagnostics(j, "cleanup-plan");
    assert.equal(preview.eligible.length, 1);
    await assert.rejects(
      diagnostics(j, "cleanup-plan", { expect: preview.fingerprint }),
      /cleanup_arguments/,
    );
    await assert.rejects(diagnostics(j, "cleanup"), /cleanup_arguments/);
    await assert.rejects(
      diagnostics(j, "cleanup", { expect: "outdated" }),
      /cleanup_changed/,
    );
    assert(existsSync(first.trace));
    writeFileSync(first.trace, "damaged fixture");
    await assert.rejects(
      diagnostics(j, "cleanup", { expect: preview.fingerprint }),
      /trace_changed/,
    );
    assert(existsSync(first.trace));
  } finally {
    j.db.close();
  }
});

test("reviewed lab runs publish only audited games, survive retries and never export unrelated rows", async () => {
  const { reviewedJobs, syncReviewed, releaseSelection, synchronize } =
    await import("./sync.mjs");
  const { storePerformance } =
    await import("../../packages/ai/src/deck-performance-local.ts");
  const { installDeckReferences, exportPerformance } =
    await import("../../packages/ai/src/deck-performance-transfer.ts");
  const j = open("publish-lab", {
    seedSet: "publish-cases",
    stages: [1],
    purpose: "selfplay",
  });
  const other = open("publish-active", { seedSet: "active", stages: [1] });
  const diagnostics = open("publish-diagnostic", {
    seedSet: "debug",
    purpose: "diagnostic",
    stages: [1],
  });
  const dest = new DatabaseSync(":memory:"),
    vps = new DatabaseSync(":memory:");
  const play = (p, c) => {
    const m = success(p, c);
    m.finalStateHash = m.measurements[0].finalHash = "fnv1a:12345678";
    return m;
  };
  try {
    await assert.rejects(synchronize(q, [j.id]), /lab_test_no_central_access/);
    await execute(diagnostics, async (_, c) => play(diagnostics.p, c));
    let n = 0;
    await execute(j, async (_, c) =>
      ++n === 1
        ? {
            terminationKind: "runtime_failure",
            failures: [{ code: "fixture" }],
          }
        : play(j.p, c),
    );
    const { batches, skipped } = reviewedJobs(q, [
      j.id,
      other.id,
      diagnostics.id,
    ]);
    assert.deepEqual(
      skipped.map((x) => x.id),
      [other.id, diagnostics.id],
    );
    assert.equal(batches.length, 1);
    assert.equal(batches[0].failed, 1);
    const unrelated = structuredClone(batches[0].rows[0].g);
    unrelated.seed = "outside";
    unrelated.matchId = "outside";
    storePerformance(dest, unrelated, {
      source: "simulation",
      purpose: "reference",
      revision: j.p.cfg.revision,
      buildNumber: j.p.buildNumber,
    });
    assert.equal(releaseSelection(dest).count, 0);
    const wrong = structuredClone(batches);
    wrong[0].rows[0].sample = "corrupt";
    assert.throws(() => syncReviewed(dest, wrong), /lab_registry_binding/);
    assert.equal(
      dest.prepare("select count(*) n from deck_performance_games").get().n,
      1,
    );
    assert.equal(syncReviewed(dest, batches)[0].inserted, 1);
    assert.equal(syncReviewed(dest, batches)[0].selected, 0);
    const packet = releaseSelection(dest);
    assert.equal(packet.count, 1);
    assert.ok(!JSON.stringify(packet).includes(batches[0].rows[0].g.seed));
    assert.equal(packet.packets[0].items[0].purpose, "reference");
    assert.equal(
      installDeckReferences(vps, packet.packets, {
        revision: j.p.cfg.revision,
        buildNumber: j.p.buildNumber,
      }),
      1,
    );
    control(j, "retry", { case: "b1-r1-c1" });
    assert.equal(reviewedJobs(q, [j.id]).batches.length, 0);
    await execute(j, async (_, c) => play(j.p, c));
    const next = reviewedJobs(q, [j.id]).batches;
    assert.equal(syncReviewed(dest, next)[0].inserted, 1);
    const second = releaseSelection(dest);
    assert.equal(second.count, 2);
    const build = { revision: j.p.cfg.revision, buildNumber: j.p.buildNumber };
    assert.equal(installDeckReferences(vps, second.packets, build), 1);
    assert.equal(installDeckReferences(vps, second.packets, build), 0);
    assert.equal(exportPerformance(vps, "vps").count, 0);
    assert.equal(
      vps.prepare("SELECT count(*) n FROM deck_performance_members").get().n,
      4,
    );
    dest.exec(
      "UPDATE deck_performance_games SET turns='[]' WHERE id IN (SELECT game FROM deck_performance_lab)",
    );
    assert.throws(() => releaseSelection(dest), /lab_measurement_changed/);
    j.db.exec("UPDATE deck_performance_games SET metrics='{}'");
    assert.throws(() => reviewedJobs(q, [j.id]), /lab_measurement_changed/);
  } finally {
    dest.close();
    vps.close();
    j.db.close();
    other.db.close();
    diagnostics.db.close();
  }
});

test("session worker runs the bundled simulator from memory without a file", async () => {
  const p = plan({
    ...base,
    id: "memory-program",
    maxActions: 1,
    stages: [1],
    seedSet: "memory-check-0101",
  });
  const program = (await bundle()).toString("utf8");
  const m = await simulate({ program }, config(p, slot(p, 0)), 60);
  assert.equal(m.terminationKind, "action_limit");
  assert.equal(m.actions, 1);
});

test("session retry closes only the failed original across builds and archives after sync", async () => {
  const { prepareSeries } = await import("./start-current.mjs");
  const { reviewedJobs, syncReviewed } = await import("./sync.mjs");
  const { archiveDue, verifyRegistry } = await import("./archive.mjs");
  const { checkRetry } = await import("./store.mjs");
  const p = plan({
    ...base,
    id: "builds",
    stages: [1],
    purpose: "selfplay",
    seedSet: "builds-seeds",
  });
  const bytes = Buffer.from("one");
  const initial = job(q, enqueue(q, p, bytes, true).id);
  const registry = new DatabaseSync(":memory:");
  let j;
  try {
    j = await prepareSeries(initial, () => ({ p, bytes, validate() {} }));
    const first = slot(p, 0),
      second = slot(p, 1);
    await execute(j, async (_, c) =>
      c.seed === first.seed
        ? {
            terminationKind: "runtime_failure",
            failures: [{ code: "fixture", owner: "fixture-owner" }],
          }
        : success(p, c),
    );
    assert.equal(status(j).state, "review");
    const read = () => reviewedJobs(q, [j.id]);
    assert.equal(syncReviewed(registry, read().batches)[0].inserted, 1);
    assert.throws(() => checkRetry(j, 1, registry), /already_measured/);
    assert.throws(
      () => checkRetry({ ...j, id: "zufall-08-normal-b12472" }, 0, registry),
      /historical_retry_locked/,
    );
    assert.throws(
      () => checkRetry({ ...j, p: { ...p, matchIdVersion: 1 } }, 0, registry),
      /legacy_retry_locked/,
    );
    assert.throws(
      () => control(j, "retry", { case: second.key }),
      /not_failed/,
    );
    await inspectFailures(j, () => assert.fail("no automatic replay"));
    assert.equal(status(j).report, null);
    const firstReport = collect(j);
    const issue = firstReport.issues[0];
    assert.equal(issue.revision, p.cfg.revision);
    assert.equal(issue.details.owner, "fixture-owner");
    const partial = () => archiveDue(q, registry, home, new Set([j.id]));
    registry.exec(
      "SAVEPOINT corrupt; UPDATE deck_performance_games SET metrics='{}'",
    );
    assert.deepEqual(partial().errors, [
      { id: j.id, error: "lab_archive_registry" },
    ]);
    assert.ok(audit(j)[0].g.turns);
    registry.exec("ROLLBACK TO corrupt; RELEASE corrupt");
    assert.deepEqual(partial(), { completed: [], errors: [] });
    assert.equal(status(j).archiveError, null);
    assert.equal(status(j).state, "review");
    assert.equal(read().batches[0].rows.length, 0);
    assert.equal(read().archived[0].rows.length, 1);
    const again = collect(j);
    assert.deepEqual(again.files, firstReport.files);
    assert.equal(again.issues[0].details.owner, "fixture-owner");
    assert.ok(audit(j)[0].g.pauses);
    assert.equal(audit(j)[0].g.turns, undefined);
    const original = audit(j)[0];
    control(j, "retry", { case: first.key });
    j.db.close();
    j = job(q, p.cfg.id);
    const next = structuredClone(p);
    next.cfg.revision = "a".repeat(40);
    next.buildNumber = String(Number(p.buildNumber) + 1);
    const capture = () => ({
      p: next,
      bytes: Buffer.from("two"),
      validate() {},
    });
    await assert.rejects(
      prepareSeries(j, () => ({
        ...capture(),
        p: { ...next, trace: "wrong" },
      })),
      /inputs_changed/,
    );
    assert.equal(status(j).attempts, 2);
    await prepareSeries(j, capture);
    await execute(j, async (source, c) => {
      assert.equal(source.program, "two");
      assert.equal(c.replayPolicy, "always");
      assert.equal(c.seed, first.seed);
      assert.equal(c.matchId, first.matchId);
      assert.deepEqual(c.deckSnapshots, config(p, first).deckSnapshots);
      return success(next, c);
    });
    assert.equal(status(j).state, "completed", status(j).error);
    assert.equal(status(j).revision, next.cfg.revision);
    assert.equal(status(j).attempts, 3);
    await diagnostics(j, "scan");
    assert(!existsSync(join(j.dir, "diagnostics.sqlite")));
    assert.deepEqual(audit(j)[1], original);
    j.db.exec(
      "SAVEPOINT corrupt; UPDATE lab_attempt_builds SET build_number='99999999' WHERE attempt=3",
    );
    assert.throws(() => audit(j), /attempt_build_changed/);
    j.db.exec("ROLLBACK TO corrupt; RELEASE corrupt");
    assert.equal(collect(j).issues[0].resolved, true);
    assert.deepEqual(archiveDue(q, registry, home).completed, []);
    assert.equal(syncReviewed(registry, read().batches)[0].inserted, 1);
    assert.equal(syncReviewed(registry, read().batches)[0].inserted, 0);
    assert.deepEqual(archiveDue(q, registry, home).completed, [j.id]);
    const sealed = read().archived[0];
    verifyRegistry(registry, sealed, sealed.rows);
    assert.deepEqual(
      sealed.rows.map((x) => x.revision),
      [next.cfg.revision, p.cfg.revision],
    );
    assert.deepEqual(
      sealed.rows.map((x) => x.buildNumber),
      [next.buildNumber, p.buildNumber],
    );
    assert.equal(
      j.db.prepare("select details from attempts where error is not null").get()
        .details,
      null,
    );
    assert(!existsSync(join(j.dir, "game.mjs")));
  } finally {
    initial.db.close();
    j?.db.close();
    registry.close();
  }
});

test("session resume and advance bind only remaining games to fresh builds", async () => {
  const { prepareSeries } = await import("./start-current.mjs");
  const { reviewedJobs, syncReviewed } = await import("./sync.mjs");
  const { archiveDue } = await import("./archive.mjs");
  const p = plan({ ...base, id: "resume-builds", seedSet: "resume-builds" });
  const bytes = Buffer.from("initial");
  const initial = job(q, enqueue(q, p, bytes, true).id);
  const registry = new DatabaseSync(":memory:");
  let j;
  try {
    const capture = (letter, n) => () => ({
      p: {
        ...p,
        cfg: { ...p.cfg, revision: letter.repeat(40) },
        buildNumber: String(n),
      },
      bytes: Buffer.from(letter),
      validate() {},
    });
    j = await prepareSeries(initial, capture("a", 1));
    await execute(j, async (_, c) => {
      control(j, "pause");
      return success(p, c);
    });
    assert.equal(status(j).verified, 1);
    control(j, "resume");
    await prepareSeries(j, capture("b", 2));
    await execute(j, async (_, c) => success(p, c));
    assert.equal(status(j).state, "stage");
    control(j, "advance", { to: "2" });
    await prepareSeries(j, capture("c", 3));
    await execute(j, async (_, c) => success(p, c));
    assert.deepEqual(
      audit(j).map((x) => x.buildNumber),
      ["1", "2", "3", "3"],
    );
    assert.equal(status(j).attempts, 4);
    assert.equal(
      syncReviewed(registry, reviewedJobs(q, [j.id]).batches)[0].inserted,
      4,
    );
    assert.deepEqual(archiveDue(q, registry, home).completed, [j.id]);
    assert.deepEqual(
      audit(j).map((x) => x.buildNumber),
      ["1", "2", "3", "3"],
    );
    assert(!existsSync(join(j.dir, "game.mjs")));
  } finally {
    initial.db.close();
    j?.db.close();
    registry.close();
  }
});

test("slim storage defers workers, keeps metrics and release data and archives only confirmed series", async () => {
  const { storageMode } = await import("./store.mjs");
  const { archive, archiveDue, verifyRegistry } = await import("./archive.mjs");
  const { reviewedJobs, syncReviewed, releaseSelection } =
    await import("./sync.mjs");
  const { refreshUnstarted } = await import("./start-current.mjs");
  const { profiles } = await import("./report.mjs");
  const { exportPerformance } =
    await import("../../packages/ai/src/deck-performance-transfer.ts");
  const p = plan({
    ...base,
    id: "slim-a",
    corp: [base.corp[0]],
    stages: [2],
    purpose: "selfplay",
    seedSet: "slim-seeds",
  });
  const bytes = Buffer.from("slim worker fixture");
  const initial = job(q, enqueue(q, p, bytes, true).id);
  const registry = new DatabaseSync(":memory:");
  let j;
  try {
    assert.equal(storageMode(initial.db), "planned");
    assert(!existsSync(join(initial.dir, "game.mjs")));
    const snapshot = () => ({ p, bytes, validate() {} });
    await assert.rejects(
      refreshUnstarted(initial, () => ({
        ...snapshot(),
        p: { ...p, trace: "changed" },
      })),
      /inputs_changed/,
    );
    j = await refreshUnstarted(initial, snapshot);
    assert.equal(storageMode(j.db), "session");
    assert.equal(j.execution.program, bytes.toString());
    assert(!existsSync(join(j.dir, "game.mjs")));
    assert.throws(() => archive(j, registry), /archive_protected/);
    let num = 0;
    await execute(j, async (_, c) => {
      const m = success(j.p, c);
      m.finalStateHash = m.measurements[0].finalHash = "fnv1a:12345678";
      if (++num === 1) m.replayOk = m.measurements[0].replayOk = null;
      return m;
    });
    assert.equal(status(j).state, "completed", status(j).error);
    assert.equal(status(j).sequence, 0);
    assert.equal(status(j).report, null);
    const before = audit(j),
      oldProfiles = profiles(before);
    const read = (db) =>
      db
        .prepare(
          "SELECT turns,metrics FROM deck_performance_games ORDER BY rowid",
        )
        .all();
    assert(
      read(j.db).every((r) => JSON.parse(r.turns).storage === "lab-gzip-1"),
    );
    const { batches } = reviewedJobs(q, [j.id]);
    assert.equal(syncReviewed(registry, batches)[0].inserted, 2);
    assert.equal(syncReviewed(registry, batches)[0].inserted, 0);
    assert.deepEqual(
      read(registry).map((r) => JSON.parse(r.turns).storage),
      ["lab-gzip-1", "lab-gzip-1"],
    );
    assert.deepEqual(
      read(registry).map((r) => readPerformanceTurns(r.turns)),
      before.map((r) => r.g.turns),
    );
    assert.equal(JSON.parse(read(registry)[0].turns).localOnly, true);
    assert.deepEqual(
      read(registry).map((r) => JSON.parse(r.metrics)),
      before.map((r) => JSON.parse(JSON.stringify(r.metrics))),
    );
    const packet = releaseSelection(registry);
    assert.equal(packet.count, 1);
    assert.equal(packet.skipped, 1);
    assert.equal(exportPerformance(registry, "dot").count, 1);
    const due = () => archiveDue(q, registry, home);
    registry.exec(
      "SAVEPOINT partial; DELETE FROM deck_performance_lab WHERE rowid=1",
    );
    assert.deepEqual(due(), { completed: [], errors: [] });
    assert.equal(storageMode(j.db), "session");
    registry.exec("ROLLBACK TO partial; RELEASE partial");
    const preview = archive(j, registry);
    assert.throws(() => archive(j, registry, "wrong"), /archive_changed/);
    registry.exec(
      "SAVEPOINT damage; UPDATE deck_performance_games SET metrics='{}'",
    );
    assert.throws(
      () => archive(j, registry, preview.fingerprint),
      /archive_registry/,
    );
    assert.deepEqual(due().errors, [
      { id: j.id, error: "lab_archive_registry" },
    ]);
    assert.equal(status(j).archiveError, "lab_archive_registry");
    assert.equal(storageMode(j.db), "session");
    assert.throws(() => releaseSelection(registry), /measurement_changed/);
    registry.exec("ROLLBACK TO damage; RELEASE damage");
    assert.equal(preview.file, null);
    // A diagnostic file protects even a fully imported series.
    const diagnostic = new DatabaseSync(join(j.dir, "diagnostics.sqlite"));
    diagnostic.close();
    assert.deepEqual(due(), { completed: [], errors: [] });
    assert.equal(storageMode(j.db), "session");
    const { renameSync } = await import("node:fs");
    renameSync(
      join(j.dir, "diagnostics.sqlite"),
      join(j.dir, "fixture.sqlite"),
    );
    assert.deepEqual(due(), { completed: [j.id], errors: [] });
    assert.equal(status(j).archiveError, null);
    assert.deepEqual(due(), { completed: [], errors: [] });
    assert(!existsSync(join(j.dir, "game.mjs")));
    assert.equal(storageMode(j.db), "archived");
    const after = audit(j);
    assert.deepEqual(profiles(after), oldProfiles);
    assert.deepEqual(
      triage(after, thresholds({ notice: 1 })),
      triage(before, thresholds({ notice: 1 })),
    );
    assert.deepEqual(
      after.map((r) => r.checksum),
      before.map((r) => r.checksum),
    );
    assert.equal(collect(j).verifiedSides, 4);
    assert.deepEqual(releaseSelection(registry), packet);
    assert.throws(() => adopt(j, registry, 1), /already_archived/);
    const sealed = reviewedJobs(q, [j.id]);
    assert.equal(sealed.batches.length, 0);
    verifyRegistry(registry, sealed.archived[0], sealed.archived[0].rows);
    j.db.exec("UPDATE deck_performance_games SET metrics='{}'");
    assert.throws(() => audit(j), /measurement_changed/);
  } finally {
    initial.db.close();
    j?.db.close();
    registry.close();
  }
});

test("legacy selfplay needs a matching retained digest and never enters the automatic queue", async () => {
  const { archive, archiveAfterSync } = await import("./archive.mjs");
  const { reviewedJobs, syncReviewed } = await import("./sync.mjs");
  const { storageMode } = await import("./store.mjs");
  const qOld = new DatabaseSync(":memory:"),
    registry = new DatabaseSync(":memory:");
  qOld.exec(
    "CREATE TABLE jobs(id TEXT PRIMARY KEY,dir TEXT UNIQUE NOT NULL,hash TEXT NOT NULL,package TEXT NOT NULL)",
  );
  const p = plan({
    ...base,
    id: "legacy-archive",
    purpose: "selfplay",
    stages: [1],
    seedSet: "legacy-archive",
  });
  const j = job(qOld, enqueue(qOld, p, Buffer.from("legacy worker")).id);
  try {
    j.db.exec("DROP TABLE lab_storage");
    await execute(j, async (_, c) => success(p, c));
    const { batches } = reviewedJobs(qOld, [j.id]);
    assert.equal(syncReviewed(registry, batches)[0].inserted, 2);
    const before = audit(j);
    const retained = () =>
      digest(
        j.db
          .prepare(
            "select id,sample,recorded_at,source,purpose,revision,result,players,metrics from deck_performance_games order by rowid",
          )
          .all(),
      );
    const receipt = retained();
    assert.equal(archiveAfterSync(qOld), undefined);
    assert.throws(() => archive(j, registry), /archive_protected/);
    assert.throws(
      () => archive(j, registry, undefined, "wrong"),
      /legacy_changed/,
    );
    assert.equal(storageMode(j.db), "legacy");
    const preview = archive(j, registry, undefined, receipt);
    j.db.exec(
      "CREATE TRIGGER reject_update BEFORE UPDATE OF turns ON deck_performance_games BEGIN SELECT RAISE(ABORT,'write_rejected'); END",
    );
    assert.throws(
      () => archive(j, registry, preview.fingerprint, receipt),
      /write_rejected/,
    );
    assert.equal(storageMode(j.db), "legacy");
    assert(existsSync(preview.file));
    j.db.exec("DROP TRIGGER reject_update");
    archive(j, registry, preview.fingerprint, receipt);
    assert(!existsSync(preview.file));
    assert.equal(retained(), receipt);
    assert.equal(status(j).storage, "archived");
    assert.equal(status(j).archiveError, null);
    assert.deepEqual(triage(audit(j)), triage(before));
    assert.equal(reviewedJobs(qOld, [j.id]).archived.length, 1);
    assert.equal(archiveAfterSync(qOld), undefined);
  } finally {
    j.db.close();
    registry.close();
    qOld.close();
  }
});

test("session storage protects stopped, diagnostic and failed jobs without a permanent regular worker", async () => {
  const { storageMode } = await import("./store.mjs");
  const { archive } = await import("./archive.mjs");
  const { refreshUnstarted } = await import("./start-current.mjs");
  const bytes = Buffer.from("slim protected");
  for (const id of ["slim-stop", "slim-failure", "slim-diagnostic"]) {
    const p = plan({
      ...base,
      id,
      stages: [1],
      purpose: id === "slim-diagnostic" ? "diagnostic" : "selfplay",
    });
    const initial = job(q, enqueue(q, p, bytes, true).id);
    let j = initial;
    try {
      if (id === "slim-stop") {
        control(j, "stop");
        await execute(j);
        assert.equal(status(j).state, "stopped");
      } else {
        j = await refreshUnstarted(initial, () => ({
          p,
          bytes,
          validate() {},
        }));
        if (id === "slim-diagnostic") assert.equal(storageMode(j.db), "frozen");
        else {
          await execute(j, async () => ({
            terminationKind: "runtime_failure",
            failures: [{ code: "fixture" }],
          }));
          assert.equal(status(j).state, "review");
        }
        if (id === "slim-diagnostic")
          assert.deepEqual(readFileSync(join(j.dir, "game.mjs")), bytes);
        else assert(!existsSync(join(j.dir, "game.mjs")));
      }
      assert.throws(() => archive(j, null), /archive_protected/);
      assert.equal(
        !!q.prepare("select id from lab_archive_queue where id=?").get(id),
        id !== "slim-diagnostic",
      );
    } finally {
      if (j !== initial) j.db.close();
      initial.db.close();
    }
  }
});

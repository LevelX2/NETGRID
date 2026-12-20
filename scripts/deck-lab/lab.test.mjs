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
  assert.equal(
    new Set(Array.from({ length: 1440 }, (_, i) => slot(p, i).seed)).size,
    1440,
  );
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
    assert.ok(
      picked.issues.every((f) => f.details.diagnosis.outcome === "reproduced"),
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
  const c = config(j.p, slot(j.p, 0));
  const result = await simulate(join(j.dir, "game.mjs"), c, 1800);
  const rows = [];
  const direct = simulateAiGame({ ...c, deckPerformance: (g) => rows.push(g) });
  assert.equal(direct.terminationKind, "game_result");
  assert.equal(direct.replayOk, true);
  assert.equal(result.finalStateHash, direct.finalStateHash);
  assert.deepEqual(result.measurements, rows);
  await execute(j, async () => result);
  assert.equal(collect(j).verifiedSides, 2);
  j.db.close();
});

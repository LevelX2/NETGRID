import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { plan, slot, config, digest, bundle } from "./plan.mjs";
import { mainSource } from "./main-source.mjs";
import { freshSeries } from "./fresh-series.mjs";

process.env.NETGRID_LAB_TEST_DIR = mkdtempSync(
  join(tmpdir(), "netgrid-start-current-"),
);
const { queue, enqueue, job, control, status } = await import("./store.mjs");
const { refreshUnstarted, unstarted, currentSnapshot } =
  await import("./start-current.mjs");
const ref = JSON.parse(
  readFileSync(new URL("./reference.json", import.meta.url)),
);
const q = queue();
test.after(() => q.close());
const originalBytes = Buffer.from("original storage-only worker fixture");
const open = (id) =>
  job(
    q,
    enqueue(q, plan({ ...ref, id, resumeAtLogon: false }), originalBytes).id,
  );
const capture = (j, change = () => {}) => {
  const p = structuredClone(j.p);
  p.cfg.revision = "new-main-commit";
  p.buildNumber++;
  change(p);
  return {
    p,
    bytes: Buffer.from("new storage-only worker fixture"),
    validate() {},
  };
};

test("unstarted refresh preserves every planned game and atomically publishes a complete new binding", async () => {
  const old = open("replace"),
    nextInQueue = open("following");
  const order = q.prepare("select id,rowid from jobs order by rowid").all();
  const before = readFileSync(join(old.dir, "plan.json"));
  const beforeCases = old.db.prepare("select * from cases order by n").all();
  const updated = await refreshUnstarted(old, (j) => capture(j));
  assert.notEqual(updated.dir, old.dir);
  assert.equal(updated.id, old.id);
  assert.equal(updated.p.cfg.revision, "new-main-commit");
  assert.deepEqual(
    q.prepare("select id,rowid from jobs order by rowid").all(),
    order,
  );
  assert.deepEqual(
    updated.db.prepare("select * from cases order by n").all(),
    beforeCases,
  );
  for (const { n } of beforeCases) {
    assert.deepEqual(slot(updated.p, n), slot(old.p, n));
    assert.deepEqual(
      config(updated.p, slot(updated.p, n)),
      config(old.p, slot(old.p, n)),
    );
  }
  assert.deepEqual(readFileSync(join(old.dir, "plan.json")), before);
  assert.deepEqual(readFileSync(join(old.dir, "game.mjs")), originalBytes);
  const proof = JSON.parse(readFileSync(join(updated.dir, "refresh.json")));
  assert.equal(proof.previous.dir, old.dir);
  assert.equal(proof.current.hash, digest(updated.p));
  assert.throws(() => control(old, "pause"), /lab_job_changed/);
  control(updated, "pause");
  assert.equal(status(updated).state, "paused");
  old.db.close();
  updated.db.close();
  nextInQueue.db.close();
});

test("identical current snapshot retains the existing directory and fingerprint", async () => {
  const j = open("current");
  const same = await refreshUnstarted(j, () => ({
    p: j.p,
    bytes: originalBytes,
    validate() {},
  }));
  assert.equal(same, j);
  assert.equal(
    q.prepare("select dir from jobs where id=?").get(j.id).dir,
    j.dir,
  );
  j.db.close();
});

test("current snapshot uses the real planner and bundle and rejects a commit change during preparation", async () => {
  const j = open("snapshot");
  const revision = j.p.cfg.revision;
  let observed = revision;
  const current = await currentSnapshot(j, revision, () => observed);
  assert.deepEqual(current.p, j.p);
  assert.ok(current.bytes.length > originalBytes.length);
  current.validate();
  observed = "changed-after-bundle";
  assert.throws(() => current.validate(), /lab_refresh_main_changed/);
  let reads = 0;
  await assert.rejects(
    currentSnapshot(j, revision, () =>
      ++reads === 1 ? revision : "changed-during-bundle",
    ),
    /lab_refresh_main_changed/,
  );
  assert.equal(unstarted(j), true);
  j.db.close();
});

test("running, attempted, successful, later-stage, paused and diagnostic series keep their frozen state", async () => {
  const setups = [
    (j) => j.db.exec("update run set state='running'"),
    (j) =>
      j.db.exec(
        "insert into attempts(n,started,ended,error) values(0,'start','end','failure')",
      ),
    (j) => j.db.exec("insert into attempts(n,started) values(0,'start')"),
    (j) =>
      j.db.exec(
        "update cases set state='verified',game='success',checksum='hash' where n=0",
      ),
    (j) =>
      j.db.exec(
        "insert into deck_performance_games values('success','sample','now','simulation','reference','old-main','{}','{}','[]','{}')",
      ),
    (j) => j.db.exec("update run set stage=1"),
    (j) => control(j, "pause"),
  ];
  for (const [i, setup] of setups.entries()) {
    const j = open("frozen-" + i);
    setup(j);
    const before = j.db.prepare("select * from run").get();
    assert.equal(unstarted(j), false);
    assert.equal(
      await refreshUnstarted(j, () => assert.fail("must not refresh")),
      j,
    );
    assert.deepEqual(j.db.prepare("select * from run").get(), before);
    assert.deepEqual(readFileSync(join(j.dir, "game.mjs")), originalBytes);
    j.db.close();
  }
  const p = plan({
    ...ref,
    id: "diagnostic",
    purpose: "diagnostic",
    resumeAtLogon: false,
  });
  const j = job(q, enqueue(q, p, originalBytes).id);
  assert.equal(
    await refreshUnstarted(j, () => assert.fail("diagnostic must stay pinned")),
    j,
  );
  j.db.close();
});

test("changed decks, profiles, seeds, limits or rule bindings cannot replace an unstarted series", async () => {
  const changes = [
    (p) => (p.cfg.seedSet += "-other"),
    (p) => p.cfg.maxActions++,
    (p) => p.cfg.stages.push(80),
    (p) => (p.cfg.runnerDifficulty = "hard"),
    (p) => p.decks.runner.reverse(),
    (p) => (p.decks.corp[0].listHash = "other"),
    (p) => (p.profiles.runner = "other"),
    (p) => (p.baseline.rulesVersion = "other"),
    (p) => (p.trace = "other"),
    (p) => (p.formatRevision = "other"),
    (p) => p.measurementVersion++,
    (p) => (p.matchIdVersion = 1),
    (p) => (p.matchIdVersion = 3),
  ];
  for (const [i, change] of changes.entries()) {
    const j = open("incompatible-" + i);
    await assert.rejects(
      refreshUnstarted(j, (original) => capture(original, change)),
      /lab_refresh_inputs_changed/,
    );
    assert.equal(
      q.prepare("select dir from jobs where id=?").get(j.id).dir,
      j.dir,
    );
    assert.equal(status(j).attempts, 0);
    j.db.close();
  }
});

test("a source change before publication preserves the original binding without starting a game", async () => {
  const j = open("source-race");
  let checks = 0;
  await assert.rejects(
    refreshUnstarted(j, (original) => ({
      ...capture(original),
      validate() {
        if (++checks === 2) throw Error("lab_refresh_main_changed");
      },
    })),
    /lab_refresh_main_changed/,
  );
  assert.equal(checks, 2);
  assert.equal(
    q.prepare("select dir from jobs where id=?").get(j.id).dir,
    j.dir,
  );
  assert.equal(unstarted(j), true);
  j.db.close();
});

test("concurrent pause or first attempt prevents replacement after asynchronous preparation", async () => {
  for (const action of ["pause", "attempt"]) {
    const j = open("race-" + action);
    const result = await refreshUnstarted(j, async (original) => {
      await Promise.resolve();
      if (action === "pause") control(j, "pause");
      else j.db.exec("insert into attempts(n,started) values(0,'start')");
      return capture(original);
    });
    assert.equal(result, j);
    assert.equal(
      q.prepare("select dir from jobs where id=?").get(j.id).dir,
      j.dir,
    );
    assert.equal(status(j).state, action === "pause" ? "paused" : "queued");
    j.db.close();
  }
});

test("main source accepts clean main commits and rejects dirty sources and another branch", () => {
  const dir = mkdtempSync(join(tmpdir(), "netgrid-main-source-"));
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: dir,
      windowsHide: true,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  git("init", "-b", "main");
  mkdirSync(join(dir, "scripts"));
  writeFileSync(join(dir, "scripts", "source.mjs"), "first");
  git("add", ".");
  const commit = () =>
    git(
      "-c",
      "user.name=NETGRID test",
      "-c",
      "user.email=test@invalid",
      "commit",
      "-m",
      "test source",
    );
  commit();
  const first = mainSource(dir);
  writeFileSync(join(dir, "scripts", "source.mjs"), "second");
  assert.throws(() => mainSource(dir), /lab_refresh_source_dirty/);
  git("add", ".");
  commit();
  assert.notEqual(mainSource(dir), first);
  git("switch", "-c", "codex/test");
  assert.throws(() => mainSource(dir), /lab_refresh_main_required/);
});

test("every series child imports updated modules and child failures are visible", async () => {
  const dir = mkdtempSync(join(tmpdir(), "netgrid-fresh-series-"));
  const moduleFile = join(dir, "value.mjs"),
    entry = join(dir, "entry.mjs"),
    out = join(dir, "out");
  writeFileSync(
    entry,
    `import {value} from './value.mjs'; import {writeFileSync} from 'node:fs'; writeFileSync(${JSON.stringify(out)}, value);`,
  );
  for (const value of ["first", "second"]) {
    writeFileSync(moduleFile, `export const value=${JSON.stringify(value)};`);
    await freshSeries("fixture", pathToFileURL(entry));
    assert.equal(readFileSync(out, "utf8"), value);
  }
  writeFileSync(entry, "process.exit(1)");
  await assert.rejects(
    freshSeries("fixture", pathToFileURL(entry)),
    /lab_series_process_failed/,
  );
});

test("production series entry blocks an unstarted job outside primary main without a game attempt", async () => {
  const j = open("entry-fail-closed");
  await freshSeries(j.id);
  assert.equal(status(j).state, "blocked");
  assert.equal(status(j).error, "lab_refresh_main_required");
  assert.equal(status(j).attempts, 0);
  j.db.close();
});

test("fresh series process resumes a begun series on its frozen worker without main rebinding", async () => {
  const { field, ...opts } = ref;
  const p = plan({
    ...opts,
    id: "entry-begun",
    resumeAtLogon: false,
    runner: ["standard_runner_rd_express"],
    corp: ["standard_corp_neon_escrow"],
    stages: [1],
    maxActions: 1,
  });
  const j = job(q, enqueue(q, p, await bundle()).id);
  const bytes = readFileSync(join(j.dir, "game.mjs"));
  j.db.exec(
    "insert into attempts(n,started,ended,error) values(0,'start','end','interrupted')",
  );
  await freshSeries(j.id);
  assert.equal(status(j).state, "review");
  assert.equal(status(j).attempts, 2);
  assert.equal(status(j).failed, 1);
  assert.equal(
    j.db.prepare("select error from attempts order by id desc limit 1").get()
      .error,
    "action_limit",
  );
  assert.equal(
    q.prepare("select dir from jobs where id=?").get(j.id).dir,
    j.dir,
  );
  assert.deepEqual(readFileSync(join(j.dir, "game.mjs")), bytes);
  assert.deepEqual(JSON.parse(readFileSync(join(j.dir, "plan.json"))), p);
  j.db.close();
});

test("queue publication failure retains the old plan and does not create attempts", async () => {
  const j = open("publish-failure");
  q.exec(
    "CREATE TRIGGER reject_refresh BEFORE UPDATE ON jobs BEGIN SELECT RAISE(ABORT,'test publication failure'); END",
  );
  try {
    await assert.rejects(
      refreshUnstarted(j, (original) => capture(original)),
      /test publication failure/,
    );
    assert.equal(
      q.prepare("select dir from jobs where id=?").get(j.id).dir,
      j.dir,
    );
    assert.equal(unstarted(j), true);
  } finally {
    q.exec("DROP TRIGGER reject_refresh");
    j.db.close();
  }
});

test("dispatcher keeps the serial lock during fresh children and continues after one child failure", async () => {
  // Use a separate queue so earlier storage-only fixtures cannot be dispatched.
  const { DatabaseSync } = await import("node:sqlite");
  const isolated = new DatabaseSync(":memory:");
  isolated.exec(
    "CREATE TABLE jobs(id TEXT PRIMARY KEY,dir TEXT UNIQUE NOT NULL,hash TEXT NOT NULL,package TEXT NOT NULL)",
  );
  const { drain, dispatcherActive } = await import("./dispatch.mjs");
  const a = job(
    isolated,
    enqueue(
      isolated,
      plan({ ...ref, id: "child-a", resumeAtLogon: false }),
      originalBytes,
    ).id,
  );
  const b = job(
    isolated,
    enqueue(
      isolated,
      plan({ ...ref, id: "child-b", resumeAtLogon: false }),
      originalBytes,
    ).id,
  );
  const entry = join(
    mkdtempSync(join(tmpdir(), "netgrid-child-success-")),
    "entry.mjs",
  );
  const c = job(
    isolated,
    enqueue(
      isolated,
      plan({ ...ref, id: "child-c", resumeAtLogon: false }),
      originalBytes,
    ).id,
  );
  writeFileSync(entry, "process.exit(0)");
  const order = [];
  await drain(
    isolated,
    () => {},
    async (id) => {
      assert.equal(dispatcherActive(), true);
      order.push(id);
      if (id === a.id) throw Error("lab_series_process_failed");
      if (id === c.id) {
        control(c, "pause");
        throw Error("lab_series_process_failed");
      }
      await freshSeries(id, pathToFileURL(entry));
      control(b, "pause"); // Storage-only model of a completed child stopping its series.
    },
  );
  assert.deepEqual(order, [a.id, b.id, c.id]);
  assert.equal(status(a).error, "lab_series_process_failed");
  assert.equal(status(a).attempts, 0);
  assert.equal(status(b).attempts, 0);
  assert.equal(status(b).state, "paused");
  assert.equal(status(c).state, "paused");
  assert.equal(status(c).error, null);
  assert.equal(dispatcherActive(), false);
  a.db.close();
  b.db.close();
  c.db.close();
  isolated.close();
});

test("only wholly unstarted legacy plans receive current seed-free identities without changing a planned seed or deck", async () => {
  const initial = open("legacy-unstarted");
  const legacy = JSON.parse(readFileSync(join(initial.dir, "plan.json")));
  delete legacy.matchIdVersion;
  writeFileSync(join(initial.dir, "plan.json"), JSON.stringify(legacy));
  q.prepare("update jobs set hash=? where id=?").run(
    digest(legacy),
    initial.id,
  );
  initial.db.close();
  const old = job(q, initial.id);
  assert.equal(old.p.matchIdVersion, 1);
  const revision = old.p.cfg.revision;
  const candidate = await currentSnapshot(old, revision, () => revision);
  assert.equal(candidate.p.matchIdVersion, 2);
  const updated = await refreshUnstarted(old, () => candidate);
  for (let n = 0; n < old.p.size * old.p.cfg.stages.at(-1); n++) {
    const previous = config(old.p, slot(old.p, n));
    const current = config(updated.p, slot(updated.p, n));
    const { matchId: oldId, ...oldInput } = previous;
    const { matchId: newId, ...newInput } = current;
    assert.deepEqual(newInput, oldInput);
    assert.notEqual(newId, oldId);
    assert.equal(newId.includes(current.seed), false);
  }
  const proof = JSON.parse(readFileSync(join(updated.dir, "refresh.json")));
  assert.equal(proof.previous.matchIdVersion, 1);
  assert.equal(proof.current.matchIdVersion, 2);
  assert.equal(status(updated).attempts, 0);
  assert.equal(
    JSON.parse(readFileSync(join(old.dir, "plan.json"))).matchIdVersion,
    undefined,
  );
  old.db.close();
  updated.db.close();
});

test("a begun legacy plan never receives a replacement identity or worker", async () => {
  const initial = open("legacy-begun");
  const legacy = JSON.parse(readFileSync(join(initial.dir, "plan.json")));
  delete legacy.matchIdVersion;
  writeFileSync(join(initial.dir, "plan.json"), JSON.stringify(legacy));
  q.prepare("update jobs set hash=? where id=?").run(
    digest(legacy),
    initial.id,
  );
  initial.db.close();
  const old = job(q, initial.id);
  old.db.exec(
    "insert into attempts(n,started,ended,error) values(0,'start','end','failure')",
  );
  const before = config(old.p, slot(old.p, 0));
  assert.equal(
    await refreshUnstarted(old, () => assert.fail("must stay frozen")),
    old,
  );
  assert.deepEqual(config(old.p, slot(old.p, 0)), before);
  assert.equal(
    readFileSync(join(old.dir, "game.mjs"), "utf8"),
    originalBytes.toString(),
  );
  old.db.close();
});

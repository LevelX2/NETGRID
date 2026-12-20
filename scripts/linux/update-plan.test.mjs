import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { UpdatePlan } from "./update-plan.mjs";

function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const current = { commit: "old", build: "1" },
    target = { commit: "new", build: "2" };
  const state = {
    now: Date.now(),
    current,
    target,
    compatible: true,
    version: 4,
    active: true,
  };
  const calls = [];
  const host = {
    release: (name) => (name === "candidate" ? state.target : state.current),
    checkCapacity() {},
    hold() {
      calls.push("hold");
    },
    releaseHold() {
      calls.push("release");
    },
    async drain() {
      calls.push("drain");
    },
    async stop() {
      calls.push("stop");
    },
    async backup() {
      calls.push("backup");
    },
    async probe(r) {
      calls.push("probe " + r.commit);
      return {
        players: "protected",
        bindings: "stable",
        matches: state.active
          ? [
              {
                id: "private-match",
                status: "active",
                state: "private-hash",
                version: state.version,
                mode: "human_vs_human",
                matchVersion: 4,
                compatible: r === current || state.compatible,
              },
            ]
          : [],
      };
    },
    switchTo(r) {
      state.current = r;
      calls.push("switch " + r.commit);
    },
    async start(r) {
      calls.push("start " + r.commit);
    },
    async resume(r) {
      calls.push("resume " + r.commit);
    },
    async cancelMatches() {
      calls.push("cancelMatches");
      state.active = false;
    },
  };
  const open = () => new UpdatePlan(db, host, () => state.now);
  const plan = open();
  const run = async (action, input = {}) => {
    plan.command({
      revision: plan.data.revision,
      action,
      commit: "new",
      ...input,
    });
    await new Promise((resolve) => setImmediate(resolve));
  };
  return { plan, state, open, host, run, calls };
}
test("lead time, custom schedule, restart, notice, cancellation and stale controls", async (t) => {
  const { plan, state, open, run, calls } = setup(t);
  await run("schedule");
  assert.equal(plan.data.job.at, state.now + 900000);
  assert.deepEqual(plan.command({ action: "notice" }), {
    now: state.now,
    commit: "old",
    generation: 0,
    at: state.now + 900000,
    affected: false,
  });
  assert.ok(
    !JSON.stringify(plan.command({ action: "status" })).includes(
      "private-hash",
    ),
  );
  assert.throws(() => plan.command({ action: "cancel", revision: 0 }));
  await run("default", { minutes: 29 });
  assert.equal(plan.data.job.at, state.now + 900000);
  await run("schedule");
  assert.equal(plan.data.job.at, state.now + 29 * 60000);
  await run("schedule", { at: state.now + 62000 });
  assert.equal(open().data.job.at, state.now + 62000);
  await run("cancel");
  state.now += 62001;
  await plan.tick();
  assert.equal(open().data.history[0].phase, "cancelled");
  assert.equal(open().data.minutes, 29);
  assert.ok(!calls.includes("hold"));
  await assert.rejects(run("schedule", { at: state.now - 10 }));
  await assert.rejects(run("default", { minutes: -1 }));
});
test("switch once at the deadline with active players and verified recovery", async (t) => {
  const { plan, state, run, calls } = setup(t);
  await run("schedule", { minutes: 30 });
  state.now += 30 * 60000 - 1;
  await plan.tick();
  assert.equal(plan.data.phase, "scheduled");
  state.now++;
  await Promise.all([plan.tick(), plan.tick()]);
  assert.equal(plan.data.phase, "done");
  assert.deepEqual(calls, [
    "probe old",
    "probe new",
    "hold",
    "drain",
    "stop",
    "backup",
    "probe old",
    "probe new",
    "switch new",
    "start new",
    "probe new",
    "resume new",
    "release",
  ]);
});
test("incompatible before announcement or changed after confirmation", async (t) => {
  const { state, plan, run, calls } = setup(t);
  state.compatible = false;
  await run("schedule");
  assert.equal(plan.data.phase, "blocked");
  assert.equal(plan.command({ action: "notice" }).at, null);
  await run("schedule", { cancelConflicts: true, minutes: 1 });
  assert.equal(plan.data.phase, "scheduled");
  state.version++;
  state.now += 60000;
  await plan.tick();
  assert.equal(plan.data.phase, "blocked");
  assert.ok(!calls.includes("cancelMatches"));
  assert.equal(calls.at(-1), "release");
  await run("schedule", { cancelConflicts: true, minutes: 0 });
  assert.equal(plan.data.phase, "done");
  assert.ok(calls.indexOf("backup") < calls.indexOf("cancelMatches"));
});
test("new conflicts stop the switch even after a successful preflight", async (t) => {
  const { state, plan, run, calls } = setup(t);
  await run("schedule");
  state.compatible = false;
  state.now += 900000;
  await plan.tick();
  assert.equal(plan.data.phase, "blocked");
  assert.ok(!calls.includes("switch new"));
  assert.equal(calls.at(-1), "release");
});
test("capacity loss before activation leaves the current service open", async (t) => {
  const { plan, state, run, host, calls } = setup(t);
  await run("schedule");
  host.checkCapacity = () => {
    throw Error("full");
  };
  state.now += 900000;
  await plan.tick();
  assert.equal(plan.data.phase, "failed");
  assert.ok(!calls.includes("hold"));
});
test("a failed web check compensates the live pause before reopening admission", async (t) => {
  const { host, plan, run, calls, state } = setup(t);
  const from = state.now;
  host.drain = async () => {
    state.now += 90000;
    throw Error("health_timeout");
  };
  host.resumeLive = async (release, start) => {
    calls.push(["resumeLive", release.commit, start, state.now - start]);
  };
  await run("schedule", { minutes: 0 });
  assert.equal(plan.data.phase, "failed");
  assert.deepEqual(calls, [
    "probe old",
    "probe new",
    "hold",
    ["resumeLive", "old", from, 90000],
    "release",
  ]);
});
test("failed live compensation keeps admission closed", async (t) => {
  const { host, run, calls, open } = setup(t);
  host.drain = async () => {
    throw Error("health_timeout");
  };
  host.resumeLive = async () => {
    throw Error("update_hold_unconfirmed");
  };
  await run("schedule", { minutes: 0 });
  assert.equal(open().data.phase, "manual");
  assert.ok(!calls.includes("release"));
  assert.ok(!calls.includes("stop"));
});
test("missed appointments do not switch unexpectedly on boot", async (t) => {
  const { open, state, run } = setup(t);
  await run("schedule");
  state.now += 960000;
  assert.equal(open().data.phase, "failed");
});
test("interrupted switches require a local decision and verified recovery", async (t) => {
  const { plan, open, calls } = setup(t);
  plan.save({ phase: "switching", pauseFrom: 1000 });
  const restarted = open();
  assert.equal(restarted.data.phase, "manual");
  assert.throws(() =>
    restarted.command({
      action: "acknowledgeRecovery",
      revision: restarted.data.revision,
    }),
  );
  await restarted.acknowledgeRecovery(true);
  assert.deepEqual(calls, ["drain", "probe old", "resume old", "release"]);
  assert.equal(open().data.phase, "idle");
});
test("candidate replacement does not authorize another deployment", async (t) => {
  const { state, plan, run, calls } = setup(t);
  await run("schedule");
  state.target = { commit: "other", build: "3" };
  state.now += 900000;
  await plan.tick();
  assert.equal(plan.data.phase, "failed");
  assert.ok(!calls.includes("hold"));
});
test("failed health check verifies compatibility before returning to old binaries", async (t) => {
  const { host, plan, run, calls } = setup(t);
  host.start = async (r) => {
    if (r.commit === "new") throw Error("unhealthy");
  };
  await run("schedule", { minutes: 0 });
  assert.equal(plan.data.phase, "rolledBack");
  assert.deepEqual(calls.slice(-4), [
    "probe old",
    "switch old",
    "resume old",
    "release",
  ]);
});
test("data discrepancy keeps the server closed when rollback would be unsafe", async (t) => {
  const { host, state, plan, run, calls } = setup(t);
  const original = host.probe;
  host.probe = async (r) => ({
    ...(await original(r)),
    players: state.current.commit === "new" ? "changed" : "protected",
  });
  await run("schedule", { minutes: 0 });
  assert.equal(plan.data.phase, "manual");
  assert.ok(!calls.includes("release"));
  assert.ok(!calls.includes("switch old"));
});

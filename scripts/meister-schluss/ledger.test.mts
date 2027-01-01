import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { DatabaseSync } from "node:sqlite";
import type { Run } from "../meister-zwischen/capture.mts";
import {
  acceptSample,
  checkDraft,
  limits,
  timeSummary,
  type Measurement,
} from "./admission.mts";
import { inspect, pack, unpack, type Arm, type Deal } from "./evidence.mts";
import { initialize, Ledger, store, type Plan } from "./ledger.mts";
import { execute, type Execute } from "./runner.mts";
import { sample, result } from "./test-support.mts";

function setup(t: TestContext) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  initialize(db);
  const { plan } = sample(() => ["runner", "runner"]);
  const p: Plan = {
    draft: {
      ...plan,
      base: "test",
      digest: "test",
      stage: "preparation",
      candidate: "reference",
      baseline: "pre_stage_2",
      comparisons: [],
      familyGuides: [],
      salt: "test",
      pairs: 1280,
      limit: 600,
      difficulty: "hard",
      format: "unlimited",
      agendaPointsToWin: 7,
      details: false,
    },
    gate: {
      code: {
        revision: "one",
        runtime: "code",
        tools: "tools",
        node: process.version,
      },
      measuredAt: "one",
      rows: [],
      timing: { limits, loads: [], sampleHash: "test", measured: "test" },
    },
    previous: null,
    reason: "test",
    repeat: [],
    retained: [],
  };
  return new Ledger(db, store(db, p));
}

// A fabricated one-event journal exercises storage, never the game simulator.
function game(deal: Deal, method: Arm): Run {
  const action = "gain",
    type = "gain_credit";
  const window = {
    index: 0,
    kind: "plan",
    action,
    type,
    elapsed: 12,
    executor: "corp.economy",
    resolution: { kind: "plan", actionId: action, planId: "p" },
    choice: { index: 0, selected: 0, bindings: [{ action, plan: "p" }] },
  } as unknown as Run["windows"][number];
  const end = result("runner");
  return {
    start: deal.start,
    method,
    details: false,
    windows: [window],
    journal: [
      {
        index: 0,
        action,
        type,
        input: "i",
        side: "corp",
        binding: "b",
        state: end.hash,
        memory: "m",
        after: "after",
        saved: { plan: "p" },
        random: 1,
        step: "s",
      },
    ],
    result: { ...end, actions: 1 },
  };
}
const simulateRecords: Execute = async (
  { revision, deal, remaining },
  save,
) => {
  for (const arm of remaining) save(arm, pack(revision, game(deal, arm)));
};
const noProgress = () => {};

test("strict empirical time ranks apply separately, outliers trigger inspection only", () => {
  const rows = Array.from(
    { length: 256 },
    (_, i): Measurement => ({
      base: "base",
      plan: "plan",
      match: "m",
      actionIndex: i % 128,
      turn: 1,
      kind: "plan",
      clicks: 2,
      legal: 10,
      parallel: i < 128 ? 1 : 2,
      input: 20,
      total: 1000,
    }),
  );
  rows[127]!.total = 10001;
  rows[126]!.total = 4999.9999;
  for (let i = 122; i < 126; i++) rows[i]!.total = 3000;
  assert.deepEqual(
    timeSummary(rows).map((r) => [r.accepted, r.investigate.length]),
    [
      [true, 1],
      [true, 0],
    ],
  );
  assert.throws(() => acceptSample(rows), /wrong_positions/);
  rows[121]!.total = 3000;
  assert.equal(timeSummary(rows)[0]!.accepted, false);
  rows[121]!.total = 2999.9999;
  rows[254]!.total = rows[255]!.total = 5000;
  assert.deepEqual(
    timeSummary(rows).map((r) => r.accepted),
    [true, false],
  );
  assert.throws(() => timeSummary(rows.slice(1)), /sample_size/);
  rows[1]!.total = NaN;
  assert.throws(() => timeSummary(rows), /invalid_time/);
});

test("only matching starts, methods, sources, replay, plan bindings and state receipts pass", (t) => {
  const l = setup(t),
    deal = l.plan.draft.starts[0]!;
  assert.throws(() => checkDraft(l.plan.draft), /unexpected_draft/);
  const g = game(deal, "reference");
  const read = () => unpack(l.id, deal, "reference", pack(l.id, g));
  assert.equal(read().result.actions, 1);
  assert.throws(
    () => unpack(l.id, deal, "pre_stage_2", pack(l.id, g)),
    /method/,
  );
  assert.throws(
    () => unpack(l.id, l.plan.draft.starts[1]!, "reference", pack(l.id, g)),
    /start/,
  );
  assert.throws(
    () => unpack(l.id, deal, "reference", pack("other", g)),
    /revision/,
  );
  Object.assign(g.result, { replay: false });
  assert.throws(read, /replay/);
  g.result.replay = true;
  g.journal[0]!.state = "different";
  assert.throws(read, /final_state/);
  g.journal[0]!.state = g.result.hash;
  // The actual randomized action may differ from the planned offer.
  g.windows[0]!.action = g.journal[0]!.action = "other";
  assert.throws(read, /choice_binding/);
  g.windows[0]!.kind = "randomized";
  assert.equal(read().journal[0]!.action, "other");
  Object.assign(g.windows[0]!.choice!.bindings[0]!, { plan: "wrong" });
  assert.throws(read, /choice_binding/);
});

test("a memory divergence need not change state, unlike a mismatched input or RNG counter", (t) => {
  const l = setup(t),
    deal = l.plan.draft.starts[1]!;
  const a = game(deal, "pre_stage_2"),
    b = game(deal, "reference");
  const compare = () =>
    inspect(l.id, deal, {
      pre_stage_2: pack(l.id, a),
      reference: pack(l.id, b),
    });
  b.journal[0]!.after = "other";
  assert.equal(compare().row.first?.kind, "memory");
  assert.equal(compare().row.firstStateIndex, null);
  b.journal[0]!.random++;
  assert.throws(compare, /prefix/);
  b.journal[0]!.random--;
  b.journal[0]!.input = "other";
  assert.throws(compare, /prefix/);
});

test("resume verifies existing arms, seals both journals, and blocks damaged evidence", (t) => {
  const l = setup(t),
    [a, b] = l.plan.draft.starts;
  const add = (n: number, d: Deal, arm: Arm) =>
    l.save(n, arm, pack(l.id, game(d, arm)));
  assert.throws(() => add(1, a!, "reference"), /unexpected_arm/);
  add(1, a!, "pre_stage_2");
  add(2, b!, "reference");
  add(2, b!, "pre_stage_2");
  const resumed = new Ledger(l.db, l.id);
  assert.deepEqual(resumed.queue().next.slice(0, 2), [1, 3]);
  assert.deepEqual(resumed.missing(1), ["reference"]);
  assert.equal(resumed.status().completed, 1);
  assert.throws(() => resumed.finish(), /incomplete_sample/);
  l.db.exec("UPDATE journals SET digest='damaged' WHERE n=2");
  assert.throws(() => resumed.queue(), /journal_checksum/);
  assert.throws(() => resumed.queue(), /technical_stop/);
  assert.deepEqual(resumed.status().stops, [2]);
});

test("a stop on another pair preserves both verified journals even before receipt publication", (t) => {
  const l = setup(t);
  const first = l.plan.draft.starts[0]!;
  for (const arm of first.order) l.save(1, arm, pack(l.id, game(first, arm)));
  l.stop(2, "neighbour failed");
  const next = new Ledger(l.db, l.revise(l.plan.gate, "fixed neighbour", []));
  assert.equal(next.status().retained, 1);
  assert.deepEqual(next.queue().priority, [2]);
  assert.equal(next.queue().next[0], 3);
});

test("stop cancels outstanding work and excludes failed attempts until explicitly revised", async (t) => {
  const l = setup(t);
  let cancelled = false;
  await assert.rejects(
    execute(
      l,
      2,
      async ({ deal }, _save, signal) => {
        if (deal === l.plan.draft.starts[0]) throw Error("technical error");
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => {
            cancelled = true;
            resolve();
          }),
        );
      },
      noProgress,
    ),
    /stopped_at_pair:1/,
  );
  assert(cancelled);
  assert.throws(() => l.finish(), /technical_stop/);
  assert.throws(() => l.revise(l.plan.gate, "", []), /correction_reason/);
});

test("only affected pairs repeat, including both arms with identical seeds, once across revisions", async (t) => {
  const l = setup(t);
  const pair2 = l.plan.draft.starts[1]!;
  await assert.rejects(
    execute(
      l,
      1,
      async (job, save, signal) => {
        if (job.deal.start.id === pair2.start.id) {
          save("reference", pack(job.revision, game(job.deal, "reference")));
          throw Error("broken second arm");
        }
        await simulateRecords(job, save, signal);
      },
      noProgress,
    ),
    /stopped_at_pair:2/,
  );
  assert.equal(l.status().completed, 1);
  assert.equal(l.status().journals, 3);
  const next = structuredClone(l.plan.gate);
  next.code.revision = "two";
  const id = l.revise(next, "fixed second arm", []);
  const resumed = new Ledger(l.db, id);
  assert.throws(() => new Ledger(l.db, l.id), /unexpected_version/);
  assert.equal(resumed.status().retained, 1);
  const order: string[] = [];
  await execute(
    resumed,
    3,
    async (job, save, signal) => {
      if (!order.length) {
        assert.deepEqual(job.deal, pair2);
        assert.deepEqual(job.remaining, ["reference", "pre_stage_2"]);
      }
      order.push(job.deal.start.id);
      await simulateRecords(job, save, signal);
    },
    noProgress,
  );
  assert.equal(order.length, 1279);
  assert.equal(new Set(order).size, 1279);
  assert(!order.includes(l.plan.draft.starts[0]!.start.id));
  assert.throws(
    () =>
      resumed.revise(
        next,
        "all",
        Array.from({ length: 1280 }, (_, i) => i + 1),
      ),
    /full_restart_forbidden/,
  );
  const third = new Ledger(
    l.db,
    resumed.revise(next, "only pair 17 also affected", [17]),
  );
  assert.deepEqual(third.queue(), { priority: [17], next: [] });
  await execute(third, 1, simulateRecords, noProgress);
  const report = third.finish();
  assert.equal(report.overall.scored, 1280);
  assert.equal(report.origins[0]!.version, l.id);
  assert.equal(report.origins[1]!.version, id);
  assert.equal(report.origins[16]!.version, third.id);
  assert.deepEqual(
    report.history.map((h) => h.repeat),
    [[], [2], [17]],
  );
  assert.throws(() => third.finish(), /already_evaluated/);
  assert.throws(() => third.queue(), /already_evaluated/);
});

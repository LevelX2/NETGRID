import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { hash } from "../corp-paired-decks.mts";
import { read, save } from "../meister-c3/development.mts";
import { design, root, type Measured } from "./pilot.mts";
import type { play } from "./paired.mts";
import {
  validateWorld,
  original,
  variation,
  countWorld,
  type Lock,
} from "./worlds.mts";
import type { GameState, LegalAction } from "../../packages/shared/src/index";
import type { CorpStrategyBatch } from "../../packages/ai/src/simulation";
import { replayEvents } from "../../packages/engine/src/index";
import type { Effect } from "./pilot.mts";
import { diagnoseAccess } from "./diagnose.mts";

type Window = CorpStrategyBatch["windows"][number];
type Receipt = NonNullable<Window["domain"]>["search"]["strategicChoice"];
function coverage(base: string) {
  const windows: {
    index: number;
    kind: Window["kind"];
    choice: Receipt | null;
  }[] = read(base + "/offers.json");
  let complete = 0,
    partial = 0,
    open = 0,
    unpriced = 0;
  for (const w of windows) {
    const c = w.choice;
    if (!c?.competition) continue;
    assert.equal(c.index, w.index);
    const priced = new Set<number>();
    for (const row of c.competition.rows ?? []) {
      assert(
        !priced.has(row.index) &&
          c.options[row.index] &&
          Number.isFinite(row.total),
      );
      priced.add(row.index);
    }
    const missing = c.options.length - priced.size;
    unpriced += missing;
    if (!missing) complete++;
    else if (priced.size) partial++;
    else open++;
  }
  return { windows: windows.length, complete, partial, open, unpriced };
}

function defense(
  e: Effect,
  before: GameState,
  after: GameState,
  legal: LegalAction,
) {
  const from = before.cardInstances[legal.source],
    to = after.cardInstances[legal.source];
  const installed =
    legal.type === "install_card" &&
    from?.zone.zone !== "serverIce" &&
    to?.zone.zone === "serverIce" &&
    to.zone.side === "corp"
      ? { instance: legal.source, fort: to.zone.serverId }
      : null;
  assert.deepEqual(e.installedIce, installed, "pilot:ice");
  const a = before.run,
    b = after.run;
  if (!a && !b) {
    assert.equal(e.run, null, "pilot:run");
    return;
  }
  assert(e.run, "pilot:run");
  assert.equal(e.run.id, a?.runId ?? b!.runId, "pilot:run_id");
  assert.equal(e.run.ended, !!a && a.runId !== b?.runId, "pilot:ended");
  assert.equal(
    e.run.successful,
    a?.successful === true || b?.successful === true,
    "pilot:success",
  );
}

function effects(r: Measured) {
  const { game, events, effects: rows } = r;
  const at = game.choice.index;
  assert.equal(rows.length, game.result.actions - at, "pilot:coverage");
  const first = r.initial.eventLog.length + at;
  let previous = replayEvents(r.initial, events.slice(0, first));
  assert(previous.ok, "pilot:prefix_replay");
  let testedIce = false,
    testedRun = false;
  for (const [j, e] of rows.entries()) {
    const before = previous.state;
    const event = events[first + j]!;
    previous = replayEvents(before, [event]);
    assert(previous.ok, "pilot:action_replay");
    const after = previous.state;
    const legal = after.eventLog.at(-1)!.privatePayload?.[e.side]
      ?.legalAction as LegalAction;
    defense(e, before, after, legal);
    // Exercise both negative controls on real paired observations.
    if (!testedIce && e.installedIce) {
      assert.throws(
        () => defense({ ...e, installedIce: null }, before, after, legal),
        /pilot:ice/,
      );
      testedIce = true;
    }
    if (!testedRun && e.run?.ended) {
      const run = e.run;
      assert.throws(
        () =>
          defense(
            { ...e, run: { ...run, ended: false } },
            before,
            after,
            legal,
          ),
        /pilot:ended/,
      );
      assert.throws(
        () =>
          defense(
            { ...e, run: { ...run, successful: !run.successful } },
            before,
            after,
            legal,
          ),
        /pilot:success/,
      );
      testedRun = true;
    }
    assert.equal(e.index, at + j, "pilot:timeline");
    assert.equal(e.actionId, legal.actionId, "pilot:command");
    assert.equal(e.actionType, legal.type, "pilot:legal_type");
    assert.equal(
      e.scoreEvents,
      Number(event.type === "score_agenda"),
      "pilot:score",
    );
    assert.equal(
      e.theftEvents,
      Number(event.type === "steal_agenda"),
      "pilot:theft",
    );
  }
  assert.equal(previous.actualFinalStateHash, game.result.final, "pilot:final");
  assert.equal(rows[0]!.actionId, game.executed.executed.action);
  assert.equal(rows.at(-1)!.corpPointsAfter, game.result.points.corp);
  const runs = rows.flatMap((row) => (row.run?.ended ? [row.run] : []));
  const next = game.audit.windows.find((w) => w.index > at);
  const score = rows.reduce((n, r) => n + r.scoreEvents, 0);
  const theft = rows.reduce((n, r) => n + r.theftEvents, 0);
  return {
    first: game.executed.executed.type,
    next: next
      ? { type: next.executed.type, resolution: next.resolution }
      : null,
    score,
    theft,
    ice: rows.filter((r) => r.installedIce).length,
    success: runs.filter((r) => r.successful).length,
    failed: runs.filter((r) => !r.successful).length,
    points: game.result.points,
    winner: game.result.winner,
    actions: rows.length,
    seconds: game.result.seconds,
  };
}

type RecordOfRun = {
  id: string;
  n: number;
  at: number | null;
  status:
    | "failed"
    | "stopped"
    | "time_limit"
    | "valid"
    | "action_limit"
    | "duplicate";
  changes?: { corp: number; runner: number };
  finished?: number;
};
const name = process.argv[2];
assert(name && /^[a-z0-9-]+$/.test(name));
const dir = root + name;
const plan = design();
const manifest = read(dir + "/manifest.json");
assert.equal(hash(manifest.plan), hash(plan), "pilot:manifest");
const groups = plan.groups.map((g) => {
  const failed = dir + "/failed-" + g + ".json";
  const interrupted = existsSync(failed);
  const done = dir + "/done-" + g + ".json";
  const partial = dir + "/partial-" + g + ".json";
  assert.equal(existsSync(done), !interrupted);
  assert.equal(existsSync(partial), interrupted);
  const file = read(interrupted ? partial : done) as {
    timing?: string;
    error?: string;
    stage?: string;
    seconds: number;
    records: RecordOfRun[];
  };
  if (interrupted) {
    // A separate transcript is required. Only a missing H before the
    // retained branch starts is supported for partial measurement.
    assert.equal(read(failed).status, 1);
    assert(file.timing && file.stage === "H");
    assert.equal(file.error, "origin:missing_decision");
  }
  const ids = plan.planned.filter(
    (s, i) => i % 2 === g && read(dir + "/" + s.id + "/H.json").choice,
  );
  assert.deepEqual(
    file.records.map((r) => [r.id, r.n]),
    plan.worlds.flatMap((n) => ids.map((s) => [s.id, n])),
    "pilot:worker_order",
  );
  let last = read(dir + "/ready-" + g + ".json").seconds;
  let stopped = false;
  for (const r of file.records) {
    if (stopped) {
      assert.equal(r.status, "stopped");
      assert.equal(r.at, null);
      continue;
    }
    assert(
      r.status !== "stopped" &&
        r.at !== null &&
        r.at >= last &&
        r.at <= file.seconds,
    );
    assert.equal(r.at >= plan.seconds, r.status === "time_limit");
    if (r.status === "failed") {
      assert(interrupted && r.n > 0);
      stopped = true;
    } else if (r.status === "time_limit") last = r.at;
    else {
      assert(r.finished && r.finished >= r.at && r.finished <= file.seconds);
      last = r.finished;
    }
  }
  assert.equal(stopped, interrupted);
  return file;
});
const records = groups.flatMap((g) => g.records);
const seen = new Set<string>();
const origins = plan.planned.map((start) => {
  const base = dir + "/" + start.id;
  const control: ReturnType<typeof play> = read(base + "/H.json");
  assert.deepEqual(control.start, start);
  assert.equal(control.result.replay, true);
  const info = { start, control: control.result, coverage: coverage(base) };
  if (!control.choice) {
    assert(!existsSync(base + "/before.json"));
    return { ...info, status: "no_free_change", pairs: [] };
  }
  const lock: Lock = read(base + "/before.json");
  assert.deepEqual(lock, { start, choice: control.choice });
  let baseline: Measured | undefined;
  const pairs = records
    .filter((r) => r.id === start.id)
    .map((r) => {
      const path = base + "/" + r.n;
      if (
        r.status === "stopped" ||
        r.status === "time_limit" ||
        r.status === "failed"
      ) {
        assert(
          !existsSync(path + "-H.json") && !existsSync(path + "-retained.json"),
        );
        if (r.status === "failed") {
          const order = read(path + "-order.json");
          assert.deepEqual(order, variation(start, baseline!.touched, r.n));
          console.log(
            start.id,
            r.n,
            "ineligible",
            diagnoseAccess(lock, baseline!, order, r.n),
          );
        } else assert(!existsSync(path + "-order.json"));
        return { status: r.status, n: r.n } as const;
      }
      const order =
        r.n === 0 ? original(start) : variation(start, baseline!.touched, r.n);
      assert.deepEqual(read(path + "-order.json"), order);
      const a: Measured = read(path + "-H.json"),
        b: Measured = read(path + "-retained.json");
      if (!baseline) {
        assert.equal(r.n, 0);
        assert.equal(hash(a.game.audit), hash(control.audit), "pilot:baseline");
        assert.equal(a.game.result.final, control.result.final);
        baseline = a;
      }
      const changes = validateWorld(lock, order, baseline, a, b);
      assert.deepEqual(changes, r.changes);
      const terminal = [a, b].every(
        (x) => x.game.result.kind === "game_result",
      );
      const status = !countWorld(seen, a)
        ? "duplicate"
        : terminal
          ? "valid"
          : "action_limit";
      assert.equal(r.status, status);
      const h = effects(a),
        keep = effects(b);
      const delta =
        status === "valid"
          ? Number(keep.winner === "corp") - Number(h.winner === "corp")
          : null;
      return { n: r.n, status, changes, h, keep, delta };
    });
  const valid = pairs.filter((p) => p.status === "valid");
  return {
    ...info,
    index: lock.choice.index,
    status: valid.length ? "paired" : "incomplete",
    extraWins: valid.filter((p) => p.delta === 1).length,
    extraLosses: valid.filter((p) => p.delta === -1).length,
    pairs,
  };
});
const summary = {
  program: hash(manifest),
  groups,
  origins,
};
export type Summary = typeof summary;
const output = dir + "/measurements.json";
if (existsSync(output)) assert.deepEqual(read(output), summary);
else save(output, summary);
for (const o of origins)
  console.log(
    o.start.id,
    o.status,
    o.pairs.map((p) =>
      p.h && p.keep
        ? [
            p.n,
            p.status,
            p.delta,
            ...[p.h, p.keep].map((e) => [
              e.first,
              e.winner,
              e.score,
              e.theft,
              e.ice,
              e.success,
              e.failed,
            ]),
          ]
        : [p.n, p.status],
    ),
  );

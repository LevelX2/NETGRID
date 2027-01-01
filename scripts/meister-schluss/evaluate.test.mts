import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate } from "./evaluate.mts";

import { sample, result, type Winner } from "./test-support.mts";

test("all starts must match the planned ID and families exactly once", () => {
  const { plan, rows } = sample(() => ["runner", "runner"]);
  const first = rows[0]!,
    rest = rows.slice(1);
  assert.throws(() => evaluate(plan, rest), /sample_size/);
  assert.throws(() => evaluate(plan, [...rows, first]), /sample_size/);
  assert.throws(() => evaluate(plan, [rows[1]!, ...rest]), /duplicate_row/);
  assert.throws(
    () => evaluate(plan, [{ ...first, id: "foreign" }, ...rest]),
    /pair:/,
  );
  assert.throws(
    () => evaluate(plan, [{ ...first, runner: "r1" }, ...rest]),
    /pair:/,
  );
  const roster = { ...plan.roster, corp: ["c1", "c1", "c2", "c3"] };
  assert.throws(() => evaluate({ ...plan, roster }, rows), /families/);
  plan.starts[0]!.order.reverse();
  assert.throws(() => evaluate(plan, rows), /arm_balance/);
  plan.starts[0]!.start.runner = first.runner = "r1";
  plan.starts[0]!.start.runnerHash = "deck-r1";
  assert.throws(() => evaluate(plan, rows), /duplicate_cell/);
});

test("a technical failure or an invalid duration cannot silently change the sample", () => {
  const { plan, rows } = sample(() => ["limit", "runner"]);
  const row = rows[0]!;
  row.pre_stage_2.actions = 599;
  assert.throws(
    () => evaluate(plan, rows),
    /invalid_result:test-0:pre_stage_2/,
  );
  row.pre_stage_2 = result("limit");
  row.elapsed.reference = [Number.NaN];
  assert.throws(() => evaluate(plan, rows), /elapsed:test-0:reference/);
});

test("count limits once per pair and separately per arm, keeping durations, outcomes and divergences", () => {
  const cases: [Winner, Winner][] = [
    ["limit", "corp"],
    ["corp", "limit"],
    ["limit", "limit"],
    ["draw", "corp"],
    ["corp", "draw"],
    ["draw", "runner"],
    ["corp", "corp"],
  ];
  const { plan, rows } = sample((i) => cases[i] ?? ["runner", "runner"]);
  rows[6]!.reference.actions = rows[6]!.pre_stage_2.actions = 600;
  rows[7]!.first = { index: 3, kind: "memory", memoryChanges: ["plan"] };
  rows[8]!.first = { index: 2, kind: "binding", memoryChanges: [] };
  rows[8]!.firstStateIndex = 8;
  rows[1]!.elapsed.reference = [120_000];
  rows[2]!.elapsed.reference = Array.from({ length: 99 }, (_, i) => 99 - i);
  const report = evaluate(plan, [...rows].reverse());
  const { overall, byCorp, byRunner, arms, trajectories, pairs } = report;
  assert.equal(overall.excludedAtLimit, 3);
  assert.equal(overall.scored, 1277);
  assert.deepEqual(overall.counts, { plus: 1, zero: 1275, minus: 1 });
  assert.deepEqual(overall.corpWins, { pre_stage_2: 2, reference: 2 });
  assert.equal(overall.winnersFromBaselineToCandidate["draw/runner"], 1);
  assert.equal(overall.score95!.differencePp, 0);
  assert.deepEqual(overall.actionLimits, { pre_stage_2: 2, reference: 2 });
  assert.deepEqual(byCorp[0]!.actionLimits, overall.actionLimits);
  assert.equal(byCorp[0]!.scored, 317);
  assert.deepEqual(byRunner[0]!.actionLimits, { pre_stage_2: 1, reference: 0 });
  assert.equal(byRunner[0]!.scored, 319);
  assert.deepEqual(arms.pre_stage_2.limitStarts, ["test-0", "test-2"]);
  assert.deepEqual(arms.reference.limitStarts, ["test-1", "test-2"]);
  assert.equal(arms.reference.endReasons["corp/agenda_points"], 3);
  assert.equal(arms.reference.endReasons.action_limit, 2);
  assert.deepEqual(arms.reference.decisionMs, {
    n: 100,
    p50: 50,
    p95: 95,
    p99: 99,
    max: 120_000,
  });
  assert.equal(arms.reference.slowest[0]!.id, "test-1");
  assert.equal(arms.pre_stage_2.decisionMs.p50, null);
  assert.equal(rows[2]!.elapsed.reference[0], 99);
  assert.equal(trajectories.pairedMain, 1280);
  assert.equal(trajectories.first.memory, 1);
  assert.equal(trajectories.differentStates, 6);
  assert.deepEqual(trajectories.differentStatesByFirst, {
    action: 5,
    binding: 1,
  });
  assert.equal(pairs.length, 1280);
  assert.deepEqual(
    pairs.slice(0, 7).map((p) => p.corpWinDelta),
    [null, null, null, 1, -1, 0, 0],
  );
  assert.deepEqual(pairs[7]!.first, rows[7]!.first);
  assert.equal(pairs[7]!.firstStateIndex, null);
  assert.equal(pairs[8]!.firstStateIndex, 8);
  assert.equal(report.decision, "inconclusive");
  assert.equal(JSON.parse(JSON.stringify(report)).pairs.length, 1280);
});

test("use both gain conditions and the overall loss interval on the scored denominator", () => {
  function tally(plus: number, minus: number) {
    const { plan, rows } = sample((i) =>
      i >= 1000
        ? ["limit", "corp"]
        : i < plus
          ? ["runner", "corp"]
          : i < plus + minus
            ? ["corp", "runner"]
            : ["runner", "runner"],
    );
    return evaluate(plan, rows);
  }
  const gain = tally(30, 0);
  assert.equal(gain.decision, "gain");
  assert.equal(gain.overall.score95!.differencePp, 3);
  assert(gain.overall.score95!.lowerPp > 0);
  assert.equal(tally(29, 0).decision, "inconclusive");
  assert.equal(tally(515, 485).decision, "inconclusive");
  // For 1000 pairs and no gains, 20 + 1.96 * sqrt(19.6) is between 28 and 29.
  assert.equal(tally(0, 28).decision, "inconclusive");
  assert.equal(tally(0, 29).decision, "stop");
});

test("a loss in either family takes priority even over a proven overall gain", () => {
  for (const side of ["corp", "runner"] as const) {
    const { plan, rows } = sample((_, c, r) =>
      (side === "corp" ? c : r) === 2 ? ["corp", "runner"] : ["runner", "corp"],
    );
    const report = evaluate(plan, rows);
    const groups = side === "corp" ? report.byCorp : report.byRunner;
    assert.equal(groups.length, 4);
    assert.equal(groups[2]!.scored, 320);
    assert(groups[2]!.score95!.upperPp < -5);
    assert.equal(report.overall.score95!.differencePp, 50);
    assert.equal(report.overall.verdict, "gain");
    assert.equal(report.decision, "stop");
    assert.equal(report.stopForLoss, true);
  }
});

test("no scorable family blocks a gain but cannot cancel another family's loss stop", () => {
  const { plan, rows } = sample((_, c) =>
    c === 0 ? ["corp", "limit"] : ["runner", "corp"],
  );
  const report = evaluate(plan, rows);
  assert.equal(report.overall.verdict, "gain");
  assert.equal(report.byCorp[0]!.score95, null);
  assert.equal(report.byCorp[0]!.corpWinPct, null);
  assert.equal(report.decision, "no_data");
  assert.equal(report.stopForLoss, null);
  const mixed = sample((_, c, r) =>
    c === 0
      ? ["corp", "limit"]
      : r === 0
        ? ["corp", "runner"]
        : ["runner", "corp"],
  );
  assert.equal(evaluate(mixed.plan, mixed.rows).decision, "stop");
  const empty = sample(() => ["limit", "limit"]);
  const none = evaluate(empty.plan, empty.rows);
  assert.equal(none.decision, "no_data");
  assert.equal(none.overall.scored, 0);
  assert.equal(none.overall.score95, null);
});

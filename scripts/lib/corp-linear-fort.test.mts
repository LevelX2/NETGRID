import assert from "node:assert/strict";
import { test } from "node:test";
import { fortCohort, fortMetrics, type FortRun } from "./corp-linear-fort.mts";

type Sample = Parameters<typeof fortMetrics>[0][number];
function empty(): Sample {
  return { turns: [], runs: [], scores: [], thefts: [], installs: [] };
}
test("a missing score stays missing and no handover is inferred on a winning turn", () => {
  const game = empty();
  game.turns = [
    { turn: 1, first: 3, hand: 2, end: 1 },
    { turn: 2, first: 13, hand: 1, end: null },
  ];
  game.scores = [
    {
      turn: 2,
      index: 14,
      site: "r2",
      card: 405,
      reused: true,
      installedTurn: 1,
    },
  ];
  game.installs = [
    { turn: 1, index: 4, site: "r2", card: 405, layers: 2, reuse: true },
  ];
  const result = fortMetrics([empty(), game]);
  assert.equal(result.games, 2);
  assert.deepEqual(result.first, [2]);
  assert.deepEqual(result.second, []);
  assert.equal(result.scoredAfterReuse, 1);
  assert.equal(result.reusedAcrossTurns, 1);
  assert.equal(result.sameTurnScores, 0);
  assert.equal(result.turns, 2);
  assert.equal(result.handovers, 1);
  assert.equal(result.endHq, 1);
  assert.equal(result.startHq, 3);
  game.scores[0]!.installedTurn = 2;
  assert.equal(fortMetrics([game]).sameTurnScores, 1);
  assert.equal(fortMetrics([game]).reusedAcrossTurns, 0);
});
test("an unsuccessful run, a successful run without immediate points and a pending run differ", () => {
  const game = empty();
  const base: FortRun = {
    id: 1,
    start: 1,
    success: false,
    clicks: 1,
    target: "hq",
    points: 0,
    accesses: 0,
    ended: true,
    rez: 1,
    startType: "start_run",
    quote: 1,
  };
  game.runs = [
    base,
    { ...base, id: 2, start: 4, success: true, accesses: 1, rez: 0, clicks: 0 },
    { ...base, id: 3, start: 9, ended: false },
  ];
  game.thefts = [
    { turn: 1, site: "hq", card: 8, points: 3, index: 8, accessIndex: 6 },
  ];
  const { byTarget } = fortMetrics([game]);
  const hq = byTarget.find((t) => t.site === "hq")!;
  assert.equal(hq.failedClicks, 1);
  assert.equal(hq.failedWithRez, 1);
  assert.equal(hq.successWithoutImmediatePoints, 1);
  assert.equal(hq.open, 1);
  assert.equal(hq.points, 3);
  assert.equal(hq.later, 3);
});
test("theft is grouped by source, never silently assigned to an outside fort", () => {
  const game = empty();
  game.thefts = [{ turn: 1, site: "r3", card: 8, points: 3, index: 6 }];
  assert.equal(
    fortMetrics([game]).byTarget.find((t) => t.site === "remote")!.points,
    3,
  );
  game.thefts[0]!.site = "unknown";
  assert.throws(() => fortMetrics([game]), /unknown_site/);
});
test("an action limit excludes all three outcomes, shared times stop per start", () => {
  const game = (...values: (number | null)[]) => ({
    termination: "game_result",
    turns: values.map((end) => ({ end })),
  });
  const starts = [
    { arms: [game(1, null), game(2, 4), game(3)] },
    { arms: [game(2, 1, 4), game(0, 0), game(0, 3)] },
    { arms: [game(5), { ...game(5), termination: "action_limit" }, game(5)] },
  ];
  const { complete, matched } = fortCohort(starts);
  const signature = (row: (typeof starts)[number]) =>
    JSON.stringify(
      row.arms.map((arm) => [arm.termination, arm.turns.map((t) => t.end)]),
    );
  assert.deepEqual(
    complete.map(signature).sort(),
    starts.slice(0, 2).map(signature).sort(),
  );
  assert.deepEqual(matched, [
    { handovers: 3, endHq: 4, twoOrMore: 1, threeOrMore: 0 },
    { handovers: 3, endHq: 2, twoOrMore: 1, threeOrMore: 0 },
    { handovers: 3, endHq: 6, twoOrMore: 2, threeOrMore: 2 },
  ]);
});

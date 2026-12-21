import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply, applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import { netMatrixFixture } from "../../../../tests/cards/net-matrix-technology/fixture";
import { addCorpCardToHqForTest } from "../test-fixtures/index-test-helpers";
import {
  finishQuotaTurn,
  netPsychosis,
  netPsychosisFixture,
  playNetPsychosis,
} from "../../../../tests/cards/net-psychosis/fixture";
import type { GameState } from "@netgrid/shared";

const legalRemoval = (s: GameState) =>
  getLegalActions(s, "runner").filter(
    (a) => a.payload?.runnerAbility === "remove_runner_run_quota",
  );
function replay(s: GameState, result: GameState) {
  expect(
    replayEvents(s, result.eventLog.slice(s.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
}
function quotaEvent(state: GameState) {
  return state.eventLog
    .slice()
    .reverse()
    .find(
      (e) =>
        e.publicPayload.runnerRunQuotaStage === "damage" ||
        e.publicPayload.runnerRunQuotaStage === "met",
    )!;
}

it.each([
  [0, 3],
  [1, 0],
  [1, 1],
])(
  "does not offer free status operation with %i tags and %i prior runs",
  (tags, runs) => {
    const f = netPsychosisFixture({ tags, runs });
    expect(
      getLegalActions(f.state, "corp").some(
        (a) => a.type === "play_operation" && a.source === f.sources[0],
      ),
    ).toBe(false);
  },
);

it("counts two real, immediately ended Net Matrix runs and legally plays at zero credits", () => {
  const f = netMatrixFixture({ credits: 0, tags: 1 });
  const origin = f.state;
  let s = origin;
  for (let i = 0; i < 2; i++) {
    s = apply(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    expect(s.pendingChoice?.options.map((o) => o.id)).toEqual(["end"]);
    s = applyChoice(s, "runner", "end");
    expect(s.run).toBeUndefined();
  }
  const afterRuns = finishQuotaTurn(s, "runner");
  expect(afterRuns.runnerTurnFlags?.runAttemptsLastTurn).toBe(2);
  const corp = apply(afterRuns, "corp", (a) => a.type === "mandatory_draw");
  corp.corp.credits = 0;
  const source = addCorpCardToHqForTest(corp, netPsychosis, "real-run-quota");
  const operation = getLegalActions(corp, "corp").find(
    (a) => a.type === "play_operation" && a.source === source,
  )!;
  expect(operation.costs).toEqual([{ clicks: 1, credits: 0 }]);
  const result = playNetPsychosis(corp, source);
  expect(result.runnerRunQuota?.markers).toBe(1);
  expect(result.corp.credits).toBe(0);
  replay(origin, afterRuns);
  replay(corp, result);
});

it.each([
  [0, 1],
  [1, 1],
  [2, 0],
  [3, 0],
])(
  "two persistent markers with %i runs cause exactly %i damage, never damage per missing run",
  (runs, damage) => {
    const f = netPsychosisFixture();
    const marked = f.sources.reduce(playNetPsychosis, f.state);
    expect(marked.runnerRunQuota).toEqual({
      sourceDefinitionId: netPsychosis,
      markers: 2,
    });
    const runner = finishQuotaTurn(marked, "corp");
    expect(getPlayerView(runner, "runner").own.runnerRunQuota?.markers).toBe(2);
    expect(getPlayerView(runner, "corp").opponent.runnerRunQuota?.markers).toBe(
      2,
    );
    runner.runner.tags = 0;
    runner.runnerTurnFlags!.runAttemptsThisTurn = runs;
    const initial = runner.runner.grip.length;
    const result = apply(runner, "runner", (a) => a.type === "end_turn");
    expect(result.runner.grip.length).toBe(initial - damage);
    expect(result.runner.rig.resources).toContain(f.wasteland);
    expect(result.runnerRunQuota?.markers).toBe(2);
    expect(quotaEvent(result)?.publicPayload).toMatchObject({
      runnerRunQuotaDamage: damage,
      runnerRunQuotaRuns: runs,
      runnerRunQuotaMarkers: 2,
    });
    if (damage)
      expect(quotaEvent(result)?.publicPayload).not.toHaveProperty(
        "damagePrevented",
      );
    replay(runner, result);
  },
);

it("pays one click and one exact installed program per marker; prevents no damage in excess", () => {
  const f = netPsychosisFixture();
  const marked = f.sources.reduce(playNetPsychosis, f.state);
  const runner = finishQuotaTurn(marked, "corp");
  expect(legalRemoval(runner).map((a) => a.source)).toEqual(f.targets);
  const afterFirst = apply(runner, "runner", (a) =>
    legalRemoval(runner).some(
      (o) => a.actionId === o.actionId && o.source === f.targets[1],
    ),
  );
  expect(afterFirst.runner.clicks).toBe(runner.runner.clicks - 1);
  expect(afterFirst.runner.rig.programs).toContain(f.targets[0]);
  expect(afterFirst.runner.heap).toContain(f.targets[1]);
  expect(afterFirst.runnerRunQuota?.markers).toBe(1);
  const afterSecond = apply(afterFirst, "runner", (a) =>
    legalRemoval(afterFirst).some((o) => a.actionId === o.actionId),
  );
  expect(afterSecond.runnerRunQuota).toBeUndefined();
  expect(legalRemoval(afterSecond)).toEqual([]);
  expect(afterSecond.runner.heap).toContain(f.targets[0]);
  const end = finishQuotaTurn(afterSecond, "runner");
  expect(quotaEvent(end)).toBeUndefined();
  replay(runner, end);
});

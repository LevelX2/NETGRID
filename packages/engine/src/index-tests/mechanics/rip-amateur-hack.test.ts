import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  amateurHack,
  amateurHackFixture,
} from "../../../../../tests/cards/amateur-hack/fixture";
import { finishSurveillanceRun } from "../../../../../tests/cards/surveillance/fixture";

it("charges four and places three markers once on the selected Icebreaker, not its same-title peer", () => {
  const f = amateurHackFixture();
  const next = apply(
    f.state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === f.sourceIds[0] &&
      a.payload?.targetCardId === f.first,
  );
  expect(next.runner.credits).toBe(1);
  expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(next.runner.heap).toContain(f.sourceIds[0]);
  expect(next.runner.grip).not.toContain(f.sourceIds[0]);
  expect(next.cardInstances[f.sourceIds[0]!]?.zone).toEqual({ side: "runner", zone: "heap" });
  expect(cardCounterAmount(next, f.first, "hack")).toBe(3);
  expect(cardCounterAmount(next, f.second, "hack")).toBe(0);
  expect(
    getPlayerView(next, "runner").own.rig?.find((c) => c.instanceId === f.first)
      ?.strength,
  ).toBe(6);
  for (const side of ["corp", "runner"] as const) {
    expect(
      getPlayerView(next, side).publicEvents.at(-1)?.publicPayload
        .resolvedEffects,
    ).toContainEqual(
      expect.objectContaining({
        sourceDefinitionId: amateurHack,
        addedCounterAmount: 3,
        remainingCounters: 3,
      }),
    );
  }
  const offered = getLegalActions(next, "runner").filter(
    (a) => a.source === f.sourceIds[1],
  );
  expect(offered).toHaveLength(0);
  next.runner.credits = 4;
  expect(
    getLegalActions(next, "runner")
      .filter((a) => a.source === f.sourceIds[1])
      .map((a) => a.payload?.targetCardId),
  ).toEqual([f.second]);
});

it("queues exactly one public end-of-run choice among two marked copies, then decays to zero over later runs", () => {
  const f = amateurHackFixture({ credits: 8 });
  let next = apply(
    f.state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === f.sourceIds[0] &&
      a.payload?.targetCardId === f.first,
  );
  next = apply(
    next,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === f.sourceIds[1] &&
      a.payload?.targetCardId === f.second,
  );
  next = finishSurveillanceRun(next, true);
  expect(next.pendingChoice).toMatchObject({
    source: "run_end.hack_counter_decay",
    visibility: "public",
    side: "runner",
    minSelections: 1,
    maxSelections: 1,
  });
  expect(next.pendingChoice?.options.map((o) => o.value).sort()).toEqual(
    [f.first, f.second].sort(),
  );
  const closingAction = getLegalActions(next, "runner").find((action) => action.type === "resolve_choice")!;
  const choiceId = next.pendingChoice!.choiceId;
  const primary = applyChoice(next, "runner", `card_${f.first}`);
  const alternative = applyChoice(next, "runner", `card_${f.second}`);
  expect(
    [f.first, f.second].map((id) => cardCounterAmount(primary, id, "hack")),
  ).toEqual([2, 3]);
  expect(
    [f.first, f.second].map((id) => cardCounterAmount(alternative, id, "hack")),
  ).toEqual([3, 2]);
  expect(primary.pendingChoice).toBeUndefined();
  const expiredHash = hashState(primary);
  const expired = applyAction(primary, {
    matchId: primary.matchId,
    side: "runner",
    actionId: closingAction.actionId,
    clientKnownStateVersion: primary.stateVersion,
    selectedChoices: { choiceId, selectedOptionIds: [`card_${f.second}`] },
  });
  expect(expired.ok).toBe(false);
  expect(hashState(primary)).toBe(expiredHash);
  expect(
    replayEvents(f.state, primary.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(primary));
  expect(
    replayEvents(f.state, alternative.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(alternative));
});

it("decays the last marker after each run; no marker remains after the third", () => {
  const f = amateurHackFixture();
  let next = apply(
    f.state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === f.sourceIds[0] &&
      a.payload?.targetCardId === f.first,
  );
  for (const left of [2, 1, 0]) {
    next = finishSurveillanceRun(next, true);
    expect(next.pendingChoice).toBeUndefined();
    expect(cardCounterAmount(next, f.first, "hack")).toBe(left);
  }
  expect(
    getPlayerView(next, "runner").own.rig?.find((c) => c.instanceId === f.first)
      ?.strength,
  ).toBe(5);
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

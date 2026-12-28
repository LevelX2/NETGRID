import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  chosenProgram,
  forcedRecallFixture,
  offer,
  singleHardware,
} from "./fixture";

const valid = (state: ReturnType<typeof forcedRecallFixture>["state"]) =>
  getLegalActions(state, "corp").filter(
    (a) => a.payload?.runnerTitleRecall === true,
  );

it("uses two actual lifetime run attempts, not successes or last-turn count, and returns all installed copies at exactly seven credits", () => {
  const f = forcedRecallFixture();
  expect(f.state.runnerTurnFlags?.runAttemptsLastTurn).toBe(1);
  expect(f.state.runnerTurnFlags?.runAttemptsThisGame).toBe(2);
  expect(f.state.eventLog.filter((e) => e.type === "jack_out")).toHaveLength(2);
  const action = offer(
    f.state,
    "corp",
    (a) => a.payload?.runnerTitleRecallTargetDefinitionId === chosenProgram,
  );
  expect(action.costs).toEqual([{ clicks: 1, credits: 7 }]);
  const after = apply(f.state, action);
  expect(after.corp.credits).toBe(0);
  expect(after.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(after.corp.archives).toContain(f.source);
  expect(after.runner.grip.slice().sort()).toEqual(
    [...f.state.runner.grip, ...f.installed].sort(),
  );
  expect(after.runner.rig.programs).toHaveLength(0);
  expect(after.runner.memoryUsed).toBe(0);
  expect(after.runner.rig.hardware).toContain(f.hardware);
  if (f.heldCopy && f.state.runner.stack.includes(f.heldCopy))
    expect(after.runner.stack).toContain(f.heldCopy);
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(after, side);
    expect(view.publicEvents.at(-1)?.publicPayload).toMatchObject({
      runnerTitleRecallTargetDefinitionId: chosenProgram,
      runnerTitleRecallCopyCount: 2,
      runnerTitleRecallCredits: 2,
      runnerTitleRecallReturned: 2,
      runnerTitleRecallPaidCredits: 7,
    });
    for (const id of f.installed) {
      expect(view.publicEvents.at(-1)?.publicPayload).not.toHaveProperty(
        "titleRecallTargetCardIds",
      );
      expect(
        JSON.stringify(view.publicEvents.at(-1)?.publicPayload),
      ).not.toContain(JSON.stringify(id));
    }
  }
  assertReplay(f.state, after);
});

it("checks both prerequisites, refuses insufficient or forged offers and never returns a singleton", () => {
  expect(valid(forcedRecallFixture({ attempts: 1 }).state)).toEqual([]);
  expect(valid(forcedRecallFixture({ tags: 1 }).state)).toEqual([]);
  const exact = forcedRecallFixture();
  const prior = offer(
    exact.state,
    "corp",
    (a) => a.payload?.runnerTitleRecallTargetDefinitionId === chosenProgram,
  );
  const short = forcedRecallFixture({ credits: 6 });
  const actions = valid(short.state);
  expect(
    actions.map((a) => a.payload?.runnerTitleRecallTargetDefinitionId),
  ).toEqual([singleHardware]);
  const before = hashState(short.state);
  const rejected = applyAction(short.state, {
    matchId: short.state.matchId,
    side: "corp",
    actionId: prior.actionId,
    clientKnownStateVersion: short.state.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(short.state)).toBe(before);
  const after = apply(short.state, actions[0]!);
  expect(after.corp.credits).toBe(1);
  expect(after.runner.rig.hardware).toContain(short.hardware);
  expect(after.runner.grip).toEqual(short.state.runner.grip);
  assertReplay(short.state, after);
});

it("excludes stealth, daemon, cybernetics and chips while quoting three same-title copies at eight", () => {
  const f = forcedRecallFixture({ credits: 8, copies: 3, addExcluded: true });
  const actions = valid(f.state);
  expect(
    actions.map((a) => a.payload?.runnerTitleRecallTargetDefinitionId).sort(),
  ).toEqual([singleHardware, chosenProgram]);
  const title = actions.find(
    (a) => a.payload?.runnerTitleRecallTargetDefinitionId === chosenProgram,
  )!;
  expect(title.costs).toEqual([{ clicks: 1, credits: 8 }]);
  const after = apply(f.state, title);
  expect(after.corp.credits).toBe(0);
  expect(after.runner.grip).toEqual(expect.arrayContaining(f.installed));
  for (const id of f.barred)
    expect(after.cardInstances[id]?.zone).toEqual({
      side: "runner",
      zone: "rig",
    });
  assertReplay(f.state, after);
});

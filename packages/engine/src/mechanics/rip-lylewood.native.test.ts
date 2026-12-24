import { expect, it } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  apply,
  applyChoice,
  applyChoices,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  bufferCore,
  chooseRecallTarget,
  lylewood,
  prepareLylewood,
  powerGridOverload,
  miscForSale,
  playSelectiveRecall,
} from "../../../../tests/cards/negotiated-exchange/stack-recall-fixture";

function assertReplay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}

it("protects only installed hardware against a Corp sweep and skips redundant prevention payment, with public effects", () => {
  const f = prepareLylewood(1, true);
  const corp = toCorpTurnFromRunnerMain(f.runner);
  const result = chooseRecallTarget(
    playSelectiveRecall(corp, f.source),
    bufferCore,
  );
  expect(result.pendingChoice).toBeUndefined();
  expect(result.runner.credits).toBe(corp.runner.credits);
  expect(result.runner.rig.hardware).toEqual(
    expect.arrayContaining(f.installed),
  );
  expect(result.runner.heap).toEqual(expect.arrayContaining(f.stackCopies));
  expect(result.runner.grip).toContain(f.grip);
  for (const side of ["corp", "runner"] as const) {
    const effects = getPlayerView(result, side).publicEvents.at(-1)
      ?.publicPayload.resolvedEffects;
    expect(
      effects?.filter((e) => e.kind === "prohibit_installed_runner_trash"),
    ).toEqual([
      expect.objectContaining({
        sourceDefinitionId: lylewood,
        targetCardDefinitionId: bufferCore,
      }),
      expect.objectContaining({
        sourceDefinitionId: lylewood,
        targetCardDefinitionId: bufferCore,
      }),
    ]);
    expect(effects).toContainEqual(
      expect.objectContaining({
        kind: "runner_stack_recall",
        runnerRecallInstalledTrashed: 0,
        runnerRecallInstalledNotTrashed: 2,
      }),
    );
  }
  assertReplay(corp, result);
});

it("quotes one click and two credits, even untagged; only the last removed copy exposes hardware", () => {
  const f = prepareLylewood(2);
  const corp = toCorpTurnFromRunnerMain(f.runner);
  corp.runner.tags = 0;
  const trash = (target: string) => (a: LegalAction) =>
    a.source === target &&
    a.payload?.abilityKind === "corp_trash_installed_runner_resource";
  const first = apply(corp, "corp", trash(f.copies[0]!));
  expect(first.corp.credits).toBe(corp.corp.credits - 2);
  expect(first.corp.clicks).toBe(corp.corp.clicks - 1);
  expect(first.runner.heap).toContain(f.copies[0]);
  expect(first.runner.rig.resources).toContain(f.copies[1]);
  assertReplay(corp, first);
  const control = structuredClone(first);
  control.runner.tags = 1;
  const stillProtected = chooseRecallTarget(
    playSelectiveRecall(control, f.source),
    bufferCore,
  );
  expect(stillProtected.runner.rig.hardware).toEqual(
    expect.arrayContaining(f.installed),
  );
  const second = apply(first, "corp", trash(f.copies[1]!));
  assertReplay(corp, second);
  second.runner.tags = 1;
  const result = chooseRecallTarget(
    playSelectiveRecall(second, f.source),
    bufferCore,
  );
  expect(result.runner.heap).toEqual(expect.arrayContaining(f.installed));
  const poor = { ...corp, corp: { ...corp.corp, credits: 1 } };
  expect(getLegalActions(poor, "corp").some(trash(f.copies[0]!))).toBe(false);
});

it("allows the Runner to sell their own installed hardware with Lylewood active", () => {
  const f = prepareLylewood(1);
  const id = moveRunnerCardToGrip(f.runner, miscForSale);
  const offered = apply(
    f.runner,
    "runner",
    (a) => a.type === "play_event" && a.source === id,
  );
  const result = applyChoice(offered, "runner", `card_${f.installed[0]}`);
  expect(result.runner.heap).toContain(f.installed[0]);
  expect(result.runner.rig.resources).toContain(f.copies[0]);
  expect(result.runner.rig.hardware).toContain(f.installed[1]);
  assertReplay(f.runner, result);
});

it("does not falsely report a Corp ordered batch as trashed when no prevention prompt opens", () => {
  const f = prepareLylewood(1, false, true);
  const corp = toCorpTurnFromRunnerMain(f.runner);
  const source = moveCorpCardToHq(corp, powerGridOverload);
  const offered = apply(
    corp,
    "corp",
    (a) =>
      a.type === "play_operation" &&
      a.source === source &&
      a.payload?.hardwareTrashByCounterTrashCount === 2,
  );
  const options = offered.pendingChoice?.options.filter(
    (option) =>
      typeof option.value === "string" && f.installed.includes(option.value),
  );
  expect(options).toHaveLength(2);
  const after = applyChoices(
    offered,
    "corp",
    options!.map(({ id }) => id),
  );
  expect(after.pendingChoice).toBeUndefined();
  expect(after.runner.rig.hardware).toEqual(
    expect.arrayContaining(f.installed),
  );
  expect(
    getPlayerView(after, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    trashedHardwareCount: 0,
    preventedTrashCount: 2,
  });
  assertReplay(corp, after);
});

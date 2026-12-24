import { expect, it } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  apply,
  applyChoices,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  nash,
  hollow,
  playDetectiveAgency,
  prepareNash,
} from "../../../../tests/cards/negotiated-exchange/installed-resource-shield-fixture";

const paidRemoval = (id: string) => (a: LegalAction) =>
  a.source === id &&
  a.payload?.abilityKind === "corp_trash_installed_runner_resource";
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}

it("omits protected open and hidden resources from Corp trash quotes; either Nash is exposed and removing one is not enough", () => {
  const f = prepareNash(2);
  const start = toCorpTurnFromRunnerMain(f.runner);
  start.corp.credits = 12;
  const choices = getLegalActions(start, "corp");
  expect(choices.some(paidRemoval(f.visible))).toBe(false);
  expect(choices.some(paidRemoval(f.copies[0]!))).toBe(true);
  expect(choices.some(paidRemoval(f.copies[1]!))).toBe(true);
  expect(
    choices.some(
      (a) => a.type === "trash_resource" && a.payload?.cardId === f.visible,
    ),
  ).toBe(false);
  expect(JSON.stringify(choices)).not.toContain(f.hidden);
  expect(
    getPlayerView(start, "corp").opponent.rig?.find(
      (card) => card.definitionId === hollow,
    ),
  ).toBeUndefined();
  start.runner.tags = 0;
  const oneGone = apply(start, "corp", paidRemoval(f.copies[0]!));
  expect(oneGone.corp.credits).toBe(start.corp.credits - 2);
  expect(oneGone.corp.clicks).toBe(start.corp.clicks - 1);
  expect(oneGone.runner.heap).toContain(f.copies[0]);
  expect(getLegalActions(oneGone, "corp").some(paidRemoval(f.visible))).toBe(
    false,
  );
  const allGone = apply(oneGone, "corp", paidRemoval(f.copies[1]!));
  expect(getLegalActions(allGone, "corp").some(paidRemoval(f.visible))).toBe(
    true,
  );
  replay(start, allGone);
});

it("offers both Nash copies, and no protected resource, for a real simultaneous Corp removal", () => {
  const f = prepareNash(2);
  const corp = toCorpTurnFromRunnerMain(f.runner);
  corp.corp.credits = 12;
  const offered = playDetectiveAgency(corp, f.agency);
  const options = offered.pendingChoice!.options;
  expect(options.map((option) => option.value).sort()).toEqual(
    f.copies.slice().sort(),
  );
  expect(getPlayerView(offered, "runner").pendingChoice).toBeUndefined();
  const resolve = getLegalActions(offered, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const forged = applyAction(offered, {
    matchId: offered.matchId,
    side: "corp",
    actionId: resolve.actionId,
    clientKnownStateVersion: offered.stateVersion,
    selectedChoices: {
      choiceId: offered.pendingChoice!.choiceId,
      selectedOptionIds: [options[0]!.id, `target_${f.hidden}`],
    },
  });
  expect(forged.ok).toBe(false);
  expect(offered.runner.rig.resources).toContain(f.hidden);
  const after = applyChoices(
    offered,
    "corp",
    options.map((option) => option.id),
  );
  expect(after.runner.heap).toEqual(expect.arrayContaining(f.copies));
  expect(after.runner.rig.resources).toEqual(
    expect.arrayContaining([f.visible, f.returned, f.hidden]),
  );
  expect(after.cardInstances[f.hidden]?.faceup).toBe(false);
  expect(
    getPlayerView(after, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    trashedResourceCount: 2,
    trashedResourceDefinitionIds: `${nash},${nash}`,
  });
  replay(corp, after);
});

it("does not prevent the Corp from returning a protected resource to grip", () => {
  const f = prepareNash(1);
  const corp = toCorpTurnFromRunnerMain(f.runner);
  corp.corp.credits = 12;
  const returned = apply(
    corp,
    "corp",
    (a) =>
      a.source === f.returned &&
      a.payload?.abilityKind === "corp_return_installed_runner_resource",
  );
  expect(returned.runner.grip).toContain(f.returned);
  expect(returned.runner.heap).not.toContain(f.returned);
  expect(returned.runner.rig.resources).toContain(f.copies[0]);
  replay(corp, returned);
});

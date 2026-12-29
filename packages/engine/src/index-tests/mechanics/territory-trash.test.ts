import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  trashRunnerInstalledCardToHeap,
  trashRunnerInstalledCardsToHeapBatch,
} from "../../game/engine-runtime-internal/runtime-port-bindings";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { applyChoices } from "../../test-fixtures/mechanic-smoke-fixtures";
import { territoryTrash } from "../../test-fixtures/territory-trash";

function expectStable(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  const events = JSON.parse(
    JSON.stringify(after.eventLog.slice(before.eventLog.length)),
  );
  const replay = replayEvents(before, events);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
}

it.each([1271, 1272, 1273, 1274])(
  "excludes Territory %i from basic and multi-trash",
  (territory) => {
    const { before, played, ordinary, protectedId } = territoryTrash(territory);
    const basic = getLegalActions(before, "corp").filter(
      (a) => a.type === "trash_resource",
    );
    expect(basic.map((a) => a.payload?.cardId)).toEqual(ordinary);
    expect(played.pendingChoice?.options.map((o) => o.value)).toEqual(ordinary);
    expect(played.corp.credits).toBe(before.corp.credits - 1);
    const after = applyChoices(
      played,
      "corp",
      ordinary.map((id) => "target_" + id),
    );
    expect(after.runner.rig.resources).toEqual([protectedId]);
    expect(after.runner.heap).toEqual(ordinary);
    expect(after.corp.credits).toBe(played.corp.credits);
    expect(after.eventLog.at(-1)?.publicPayload.trashedResourceCount).toBe(2);
    expectStable(before, after);
  },
);

it("resolves the optional operation without a choice if only a Territory is installed", () => {
  const { before, played, protectedId } = territoryTrash(1273, 0);
  expect(played.pendingChoice).toBeUndefined();
  expect(played.runner.rig.resources).toEqual([protectedId]);
  expect(played.runner.heap).toEqual([]);
  expect(played.eventLog.at(-1)?.publicPayload.trashedResourceCount).toBe(0);
  expectStable(before, played);
});

it("bounds the choice to the one legal resource and allows declining it", () => {
  const { before, played, protectedId, ordinary } = territoryTrash(1273, 1);
  expect(played.pendingChoice).toMatchObject({
    minSelections: 0,
    maxSelections: 1,
  });
  expect(played.pendingChoice?.options.map((o) => o.value)).toEqual(ordinary);
  const declined = applyChoices(played, "corp", []);
  expect(declined.runner.rig.resources).toEqual([protectedId, ...ordinary]);
  expect(declined.eventLog.at(-1)?.publicPayload.trashedResourceCount).toBe(0);
  expectStable(before, declined);
  const taken = applyChoices(played, "corp", ["target_" + ordinary[0]]);
  expect(taken.runner.heap).toEqual(ordinary);
  expect(taken.eventLog.at(-1)?.publicPayload.trashedResourceCount).toBe(1);
  expectStable(before, taken);
});

it.each(["runner", "system"] as const)(
  "permits a %s departure during the Corp turn",
  (actor) => {
    const { before, protectedId } = territoryTrash(1273, 0);
    trashRunnerInstalledCardToHeap(before, protectedId, undefined, actor);
    expect(before.runner.heap).toEqual([protectedId]);
    expect(before.runner.rig.resources).toEqual([]);
  },
);

it("rejects a stale binding to a Territory before removing either selected target", () => {
  const { played, ordinary, protectedId } = territoryTrash(1273);
  const choice = played.pendingChoice!;
  // Recreate a formerly permitted choice, including the private target binding.
  const targetId = "target_" + protectedId;
  choice.options.push({
    id: targetId,
    value: protectedId,
    label: "The Wasteland",
  });
  played.pendingRunnerInstalledMultiTrash!.eligibleTargets.push({
    choiceValue: protectedId,
    cardInstanceId: protectedId,
  });
  const snapshot = structuredClone(played);
  const result = applyAction(played, {
    matchId: played.matchId,
    side: "corp",
    clientKnownStateVersion: played.stateVersion,
    idempotencyKey: "territory-stale",
    actionId: getLegalActions(played, "corp").find(
      (a) => a.type === "resolve_choice",
    )!.actionId,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: ["target_" + ordinary[0], targetId],
    },
  });
  expect(result.ok).toBe(false);
  expect(played).toEqual(snapshot);
});

it.each(["single", "batch"])(
  "protects the Territory at %s departure without charging prevention",
  (route) => {
    const { before, protectedId, ordinary } = territoryTrash(1273, 1);
    const credits = before.runner.credits;
    const action = getLegalActions(before, "corp").find(
      (a) => a.type === "trash_resource",
    )!;
    if (route === "single")
      trashRunnerInstalledCardToHeap(before, protectedId, action, "corp");
    else
      trashRunnerInstalledCardsToHeapBatch(
        before,
        [protectedId, ...ordinary],
        action,
        "corp",
      );
    expect(before.runner.rig.resources).toContain(protectedId);
    expect(before.runner.heap).toEqual(route === "batch" ? ordinary : []);
    expect(before.runner.credits).toBe(credits);
    expect(action.resolvedEffects).toMatchObject([
      {
        kind: "prohibit_installed_runner_trash",
        sourceDefinitionId: 1273,
        targetCardDefinitionId: 1273,
      },
    ]);
    expect(validateGameState(before).ok).toBe(true);
  },
);

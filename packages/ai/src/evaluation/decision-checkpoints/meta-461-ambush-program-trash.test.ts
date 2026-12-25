import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedCorpAccessInstalledTrashOptionIdsFromResidentAmbushPlan } from "../../corp/ambush/ambush-choice-binding";
import {
  fixture as nativeFixture,
  declineProgramProtection,
} from "../../corp/ambush/corp-access-installed-trash-choice.test-support";
import { apply } from "../../corp/ambush/corp-access-installed-trash-choice.test-support";
import { hashState, replayEvents } from "@netgrid/engine";

function fixture() {
  return nativeFixture().input;
}
afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [444, 710],
  [464, 711],
])("owns the native program-trash choice against ICE %s", (ice, expected) => {
  const { input, installed, state } = nativeFixture({ ice });
  const target = installed.find(
    (card) => card.definitionId === expected,
  )!.instanceId;
  const targetRef = state.cardInstances[target]?.publicInstallation;
  expect(targetRef).toMatch(/^installed-position-v2:\d+$/);
  expect(input.playerView.opponent.rig?.find(c => c.instanceId === targetRef)).toMatchObject({
    definitionId: expected,
  });
  expect(JSON.stringify({view: input.playerView, offers: input.legalActions})).not.toContain(`"${target}"`);
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(input.legalActions[0]!.actionId);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.selectedChoices).toEqual({
    choiceId: input.playerView.pendingChoice!.choiceId,
    selectedOptionIds: [`target_${targetRef}`],
  });
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (p) => p.instanceId === portfolio.executorInstanceId,
  )!;
  expect(executor.moduleId).toBe("corp.ambush_and_bluff");
  expect(executor.moduleState).toMatchObject({
    kind: "ambush",
    signal: {
      accessInstalledTrashChoiceBinding: {
        actionId: decision.actionId,
        observedAtStateVersion: input.playerView.stateVersion,
        selectedOptionIds: decision.selectedChoices!.selectedOptionIds,
      },
    },
  });
  const choice = input.playerView.pendingChoice!;
  expect(() =>
    selectedCorpAccessInstalledTrashOptionIdsFromResidentAmbushPlan(
      input,
      {
        ...input.legalActions[0]!,
        expiresAtStateVersion: input.playerView.stateVersion + 1,
      },
      choice,
      choice.options,
      portfolio,
    ),
  ).toThrow();
  expect(() =>
    selectedCorpAccessInstalledTrashOptionIdsFromResidentAmbushPlan(
      input,
      input.legalActions[0]!,
      { ...choice, sourceCardInstanceId: "other-source" },
      choice.options,
      portfolio,
    ),
  ).toThrow();
});
it.each(["source", "server", "target", "cardinality"])(
  "fails closed for a corrupted %s binding",
  (kind) => {
    const input = fixture();
    const choice = input.playerView.pendingChoice!;
    if (kind === "source") choice.sourceCardDefinitionId = 524;
    if (kind === "server") input.playerView.run!.attackedServerId = "rd";
    if (kind === "target") choice.options[0]!.value = "not-a-visible-program";
    if (kind === "cardinality") choice.minSelections = 2;
    expect(() => chooseAiAction(input)).toThrow();
  },
);
it("binds every required target once when two programs must be trashed", () => {
  const { input, state, installed } = nativeFixture({ trashCount: 2 });
  const choice = input.playerView.pendingChoice!;
  const decision = chooseAiAction(input);
  const selected = decision.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(selected) || selected.some((id) => typeof id !== "string"))
    throw Error("Expected bound program option IDs");
  expect(decision.selectedChoices!.choiceId).toBe(choice.choiceId);
  expect(selected).toHaveLength(2);
  expect(new Set(selected).size).toBe(2);
  expect(selected.every((id) => choice.options.some((o) => o.id === id))).toBe(
    true,
  );
  const selectedPhysicalIds = selected.map((id) => {
    const option = choice.options.find((o) => o.id === id);
    if (!option) throw Error("Missing selected option");
    const targets = installed.filter(card =>
      state.cardInstances[card.instanceId]?.publicInstallation === option.value);
    expect(targets).toHaveLength(1);
    expect(input.playerView.opponent.rig?.find(card => card.instanceId === option.value))
      .toMatchObject({ definitionId: targets[0]!.definitionId });
    expect(JSON.stringify({view: input.playerView, offers: input.legalActions}))
      .not.toContain(`"${targets[0]!.instanceId}"`);
    return targets[0]!.instanceId;
  });
  expect(new Set(selectedPhysicalIds).size).toBe(2);
  const after = declineProgramProtection(
    apply(state, input.legalActions[0]!, decision.selectedChoices),
  );
  for (const id of selectedPhysicalIds) {
    expect(after.runner.heap).toContain(id);
    expect(after.runner.rig.programs).not.toContain(id);
  }
  for (const { instanceId } of installed)
    if (!selectedPhysicalIds.includes(instanceId))
      expect(after.runner.rig.programs).toContain(instanceId);
  const replay = replayEvents(
    state,
    after.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
});

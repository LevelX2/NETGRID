import { afterEach, expect, it } from "vitest";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  nativeRunnerAuditState,
  nativeRunnerAuditFrame,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
afterEach(resetResidentPlanPortfolioMemory);
function fixture() {
  const state = nativeRunnerAuditState();
  const ice = [
    ...new Set(
      Object.values(state.cardInstances)
        .filter(
          (c) =>
            c.owner === "corp" &&
            planningCardByDefinitionId(c.definitionId)?.cardType === "ice",
        )
        .map((c) => c.definitionId),
    ),
  ];
  const agenda = Object.values(state.cardInstances).find(
    (c) =>
      c.owner === "corp" &&
      planningCardByDefinitionId(c.definitionId)?.cardType === "agenda",
  )!.definitionId;
  expect(ice.length).toBeGreaterThanOrEqual(3);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(169)
    .withCorpIceOnServer("r1", ice[0]!)
    .withCorpIceOnServer("r1", ice[1]!)
    .withCorpRemoteRoot("r1", agenda, 0)
    .withCorpIceOnServer("r2", ice[2]!);
  return state;
}
it("owns Special Report from its hand action through the chosen fort and every useful current card option", () => {
  let state = fixture(),
    f = nativeRunnerAuditFrame(state),
    d = chooseAiAction(f.input);
  const play = f.input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(play.type).toBe("play_event");
  expect(state.cardInstances[play.source]!.definitionId).toBe(169);
  expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.expose_information",
  );
  const root = d.decisionDebug!.planFirstDecision!.rootPlanInstanceId;

  state = applyNativeAuditAction(state, play, d.selectedChoices);
  expect(state.pendingChoice?.source).toContain(
    "expose_installed_cards_fort_select",
  );
  f = nativeRunnerAuditFrame(state);
  d = chooseAiAction(f.input);
  expect(d.selectedChoices?.selectedOptionIds).toEqual([
    state.pendingChoice!.options.find((option) => option.value === "r1")!.id,
  ]);
  expect(d.decisionDebug!.planFirstDecision!.rootPlanInstanceId).toBe(root);
  state = applyNativeAuditAction(
    state,
    f.input.legalActions.find((a) => a.actionId === d.actionId)!,
    d.selectedChoices,
  );
  expect(state.pendingChoice?.kind).toBe("select_cards");
  f = nativeRunnerAuditFrame(state);
  d = chooseAiAction(f.input);
  const offered = state.pendingChoice!.options.map((option) => option.id).sort();
  const selected = d.selectedChoices?.selectedOptionIds;
  expect(Array.isArray(selected) ? [...selected].sort() : selected).toEqual(offered);
  expect(d.decisionDebug!.planFirstDecision!.rootPlanInstanceId).toBe(root);
  state = applyNativeAuditAction(
    state,
    f.input.legalActions.find((a) => a.actionId === d.actionId)!,
    d.selectedChoices,
  );
  expect(state.pendingChoice).toBeUndefined();
  const after = nativeRunnerAuditFrame(state).input.playerView.servers.find(
    (s) => s.id === "r1",
  )!;
  expect([...after.ice, ...after.root].every((c) => c.known)).toBe(true);
  expect(
    nativeRunnerAuditFrame(state).input.playerView.servers.find(
      (s) => s.id === "r2",
    )!.ice[0]!.known,
  ).toBe(false);
});
it("fails closed when a native Special Report continuation has no selected source plan", () => {
  let state = fixture();
  const f = nativeRunnerAuditFrame(state);
  const play = f.input.legalActions.find(
    (a) =>
      a.type === "play_event" &&
      state.cardInstances[a.source]?.definitionId === 169,
  )!;
  state = applyNativeAuditAction(state, play);
  expect(() => chooseAiAction(nativeRunnerAuditFrame(state).input)).toThrow(
    /window_origin_missing/,
  );
});

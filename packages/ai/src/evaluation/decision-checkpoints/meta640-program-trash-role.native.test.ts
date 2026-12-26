import { afterEach, expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { programTrashCoverageLosses } from "../../corp/defense/program-trash-coverage";
import {
  fortFixture,
  encounter,
  apply,
  offered,
  assertReplay,
} from "../../../../../tests/maintenance-window/fort-strength-relay/fixture";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";

afterEach(resetResidentPlanPortfolioMemory);

it("uses the compiled breaker role when native affordable-coverage losses tie", () => {
  expect(AI_HINTS_BY_CARD.get(251)?.roles).toContain("icebreaker");
  expect(AI_HINTS_BY_CARD.get(258)?.roles).toContain("icebreaker_support");
  const f = fortFixture([251, 258]);
  f.state.runner.credits = 0;
  const encounterState = encounter(f);
  const state = apply(
    encounterState,
    offered(encounterState, "runner", (a) => a.type === "continue_run"),
  );
  const breakerRef = state.cardInstances[f.ids[0]!]?.publicInstallation;
  const supportRef = state.cardInstances[f.ids[1]!]?.publicInstallation;
  expect(breakerRef).toMatch(/^installed-position-v2:\d+$/);
  expect(supportRef).toMatch(/^installed-position-v2:\d+$/);
  expect(breakerRef).not.toBe(supportRef);
  const decisions = [0, 1].map(() => {
    resetResidentPlanPortfolioMemory();
    const input = nativeInput(state, "corp");
    const losses = programTrashCoverageLosses(
      input,
      input.playerView.opponent.rig!.filter((c) => c.type === "program"),
    );
    expect(losses.size).toBe(2);
    for (const [ref, definitionId] of [[breakerRef, 251], [supportRef, 258]] as const) {
      expect(input.playerView.opponent.rig?.find(c => c.instanceId === ref))
        .toMatchObject({ definitionId });
      expect(losses.get(ref!)).toMatchObject({
        status: "complete", lostAffordableIce: 0, additionalCredits: 0,
      });
    }
    for (const id of f.ids)
      expect(JSON.stringify({view: input.playerView, offers: input.legalActions})).not.toContain(`"${id}"`);
    const before = JSON.stringify(input.playerView);
    const decision = chooseAiAction(input);
    const selected = decision.selectedChoices?.selectedOptionIds;
    if (
      !decision.actionId ||
      !decision.selectedChoices ||
      !Array.isArray(selected) ||
      selected.some((id) => typeof id !== "string")
    )
      throw Error("Expected a bound program-trash action");
    expect(JSON.stringify(input.playerView)).toBe(before);
    const option = input.playerView.pendingChoice!.options.find((o) =>
      selected.includes(o.id),
    )!;
    expect(option.value).toBe(breakerRef);
    expect(decision).toMatchObject({
      actionId: input.legalActions[0]!.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.runner.heap).toContain(f.ids[0]);
    assertReplay(state, result.state);
    return decision.selectedChoices;
  });
  expect(decisions[0]).toEqual(decisions[1]);
});

import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { evaluateKnownRemoteAccessPayoff } from "../../known-remote-access-payoff";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function decide(index: number) {
  const capture = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-1700-d${index}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(capture.provenance).toBe(
    "reconstructed_from_persisted_decision_sources",
  );
  assertReplayFacts(capture.validation);

  const input: AiDecisionInputWithDeckCapabilities = {
    ...capture.input,
    ...buildAiDecisionInputDto(capture.input),
  };
  expect(input.matchId).toBe("match_1700de2defec798f");
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  const before = JSON.stringify({
    view: input.playerView,
    legal: input.legalActions,
  });
  const decision = chooseAiAction(input);
  expect(
    JSON.stringify({ view: input.playerView, legal: input.legalActions }) ===
      before,
  ).toBe(true);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(plan.route?.stepId).toBe(plan.selectedStep?.stepId);
  expect(plan.route?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  return { input, action, plan };
}

it("D35 does not pay another click for the same declined R&D card", () => {
  const { input, action } = decide(35);
  expect(action.actionId).not.toBe(currentOffer(input, "start_run", "rd").actionId);
});
it("D63 never buys an Archives replacement to reveal an unknown ICE", () => {
  const { action, plan } = decide(63);
  expect(
    plan.portfolio.some(
      (p) =>
        p.moduleId === "runner.expose_information" && p.viability === "ready",
    ),
  ).toBe(false);
  expect(action.type).toBe("draw_card");
  expect(plan.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
});
it("D133 first restores the four-card defense floor", () => {
  const { action, plan } = decide(133);
  expect(action.type).toBe("draw_card");
  expect(plan.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
});
it.each([135, 134])(
  "D%i restores the second packet of damage protection",
  (i) => {
    const { input, action, plan } = decide(i);
    const damaged = input.playerView.own.rig!.filter(
      (card) => card.definitionId === 733 && card.maintenance === true,
    );
    expect(damaged).toHaveLength(1);
    expect(action).toMatchObject({
      type: "repair_card",
      source: damaged[0]!.instanceId,
    });
    expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  },
);
it("D111 invests early when the income can rebuild the reserve this turn", () => {
  const { input, action, plan } = decide(111);
  expect(action.type).toBe("install_card");
  expect(input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === action.source,
  )?.definitionId).toBe(651);
  expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
});
it("D95 avoids a six-credit speculative contest at an occupied asset slot", () => {
  const { action } = decide(95);
  expect(action).toMatchObject({
    type: "start_run",
    payload: { serverId: "hq" },
  });
});
it.each([32, 37])("D%i respects the real decline at the same top card", (i) => {
  const { action, plan } = decide(i);
  expect(action.type).toBe("decline_trash");
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
});
it("D101 prices the toll once and excludes inaccessible upgrades", () => {
  const { input, plan } = decide(101);
  const quote = evaluateKnownRemoteAccessPayoff(input, "r1");
  expect(quote.evidence).toContain("remote_memory_credits_after_path:4");
  expect(quote.accessFacts.knownTargetDefinitionIds).not.toContain(725);
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
});
it("D116 finances the HQ run instead of delaying for installation", () => {
  const { action, plan } = decide(116);
  expect(action.type).toBe("gain_credit");
  expect(plan.selectedPlan?.moduleId).toBe("runner.economy");
  expect(plan.assessmentEvidenceCodes).toContain(
    "plan_priority_need:run-support:central:hq",
  );
});
it("D123 keeps the funded HQ event ahead of new income", () => {
  const { action, plan } = decide(123);
  expect(action).toMatchObject({
    type: "play_event",
    payload: { serverId: "hq" },
  });
  expect(plan.selectedPlan?.moduleId).toBe("runner.pressure_central");
});

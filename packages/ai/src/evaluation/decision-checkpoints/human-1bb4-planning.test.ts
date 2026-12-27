import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function decide(index: 7 | 12 | 62 | 139) {
  const capture = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-human-1bb4-runner-d${index}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(capture.provenance).toBe(
    "reconstructed_from_persisted_decision_sources",
  );
  expect(
    Object.values(capture.validation).every((value) => value === true),
  ).toBe(true);
  expect(capture.validation.humanPrivateHandExcluded).toBe(true);
  const input: AiDecisionInputWithDeckCapabilities = {
    ...capture.input,
    ...buildAiDecisionInputDto(capture.input),
  };
  expect(input.matchId).toBe("match_1bb4e52e316eb3b4");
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
  return { input, action, plan };
}

it("D7 yields after the first nonterminal Coverage draw to a held economic action", () => {
  const { input, action, plan } = decide(7);
  const draw = currentOffer(input, "draw_card");
  expect(["play_event", "install_card"]).toContain(action.type);
  expect(["c1wp", "c29e"]).toContain(action.source);
  expect(["runner.economy", "runner.credit_bank"]).toContain(
    plan.selectedPlan!.moduleId,
  );
  expect(
    plan.turnPlanning!.heads.some(
      (head) =>
        head.moduleId === "runner.rig_and_coverage" && head.actionId === draw.actionId,
    ),
  ).toBe(false);
});

it("D12 converts the successful unprotected run into affordable recurring-income denial", () => {
  const { input, action, plan } = decide(12);
  expect(input.playerView.run!.accessedCard).toMatchObject({
    definitionId: 706,
    instanceId: action.source,
  });
  expect(input.playerView.own.credits).toBe(5);
  expect(action).toMatchObject({
    type: "trash_accessed_card",
    costs: [{ credits: 3 }],
  });
  expect(plan.selectedPlan!.moduleId).toBe("runner.convert_run_window");
  expect(plan.selectedPlan!.parentInstanceId).toBeDefined();
});

it("D62 admits the known one-credit central path and chooses a strategic run instead of a sixteen-credit refill", () => {
  const { input, action, plan } = decide(62);
  expect(input.playerView.own.credits).toBe(10);
  expect(action.type).toBe("start_run");
  expect(["runner.pressure_central", "runner.contest_remote"]).toContain(
    plan.selectedPlan!.moduleId,
  );
  const knownPath = evaluateRunnerRunTargets({ input }).find(
    (t) =>
      t.targetServerId === "hq" &&
      t.runActionProjection.actionType === "start_run",
  )!;
  expect(knownPath).toMatchObject({
    pathPassability: "reachable",
    pathCost: 1,
    fundingNeed: { reason: "none" },
  });
  const selectedPath = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === action.actionId,
  )!;
  expect(selectedPath.pathPassability).toBe("reachable");
  expect(selectedPath.fundingNeed.reason).toBe("none");
  expect(plan.priority?.effectiveClass).toBe("P4");
});

it("D139 admits known unprotected recurring-income targets alongside other strategic runs", () => {
  const { input, action, plan } = decide(139);
  expect(input.playerView.own.credits).toBe(18);
  expect(action.type).toBe("start_run");
  for (const server of ["r1", "r2", "r4"]) {
    const { actionId } = currentOffer(input, "start_run", server);
    expect(
      plan.turnPlanning!.heads.some(
        (head) =>
          head.moduleId === "runner.contest_remote" &&
          head.actionId === actionId,
      ),
      actionId,
    ).toBe(true);
  }
  expect(plan.priority!.effectiveClass).toBe("P4");
});

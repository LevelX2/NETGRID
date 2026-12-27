import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-cross-role-recovery.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { bindSyntheticAgendaStealQuotes } from "../../agenda-steal-quotes.test-support";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function visibleCodeGateAnswer(input: AiDecisionInputWithDeckCapabilities) {
  const sources = input.playerView.own.gripOrHq.filter((card) => card.definitionId === 226);
  expect(sources).toHaveLength(1);
  return sources[0]!.instanceId;
}

it("SP-288 installs the visible Code Gate answer that funds the whole mixed ICE path", () => {
  const { input, runtime } = currentStoredAiInputs(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  bindSyntheticAgendaStealQuotes(input, "r1", 0, {});
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  expect(input.playerView.stateVersion).toBe(274);
  const source = visibleCodeGateAnswer(input);
  const install = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === source &&
      !action.payload?.runnerProgramTrashBeforeInstall,
  )!;
  expect(install.costs).toEqual([{ clicks: 1, credits: 2 }]);
  const { action, executor } = expectCurrentPlanBinding(input, chooseAiAction(input), {
    root: "runner.contest_remote",
    executor: "runner.rig_and_coverage",
    target: { kind: "server", id: "r1" },
  });
  expect(action.actionId).toBe(install.actionId);
  expect(executor.target).toEqual({ kind: "capability", id: "breaker_code_gate" });
});

it("searches cheaper Wall coverage without inventing the absent Code Gate installation", () => {
  const { input, runtime } = currentStoredAiInputs(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  bindSyntheticAgendaStealQuotes(input, "r1", 0, {});
  const source = visibleCodeGateAnswer(input);
  input.legalActions = input.legalActions.filter(
    (action) => action.source !== source,
  );
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const result = chooseAiAction(input);
  const { action, executor, plan } = expectCurrentPlanBinding(input, result, {
    root: "runner.contest_remote",
    executor: "runner.rig_and_coverage",
    target: { kind: "server", id: "r1" },
  });
  expect(executor.target).toEqual({ kind: "capability", id: "breaker_wall" });
  expect(plan.route?.capabilityId).toBe("draw_for_answer_breaker_wall");
  expect(action).toMatchObject({
    type: "draw_card",
    source: "basic_action",
    costs: [{ clicks: 1 }],
  });
  expect(
    input.legalActions.some(
      (action) => action.source === source,
    ),
  ).toBe(false);
  expect(result.evidence).toContain(
    "plan_assessment_evidence:coverage_efficiency_current_funding_gap:8",
  );
  expect(
    evaluateRunnerRunTargets({ input }).find(
      (target) => target.targetServerId === "r1",
    ),
  ).toMatchObject({
    pathPassability: "blocked_unpayable",
    accessPayoffContestable: false,
    accessPayoffRequiresFunding: true,
    fundingNeed: { reason: "route_funding_gap", routeFundingGap: 10 },
  });
});

it("does not invent a contest budget for the unmodified capture", () => {
  const input = currentStoredAiInputs(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  expect(
    evaluateRunnerRunTargets({ input }).find(
      (target) => target.targetServerId === "r1",
    ),
  ).toMatchObject({ accessPayoffContestable: false });
});

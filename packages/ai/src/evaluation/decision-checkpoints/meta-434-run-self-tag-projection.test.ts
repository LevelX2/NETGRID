import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function fixture() {
  return currentStoredAiInputs(JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r22-g19-d192.json",
        import.meta.url,
      ),
      "utf8",
    ),
  )) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
}
afterEach(resetResidentPlanPortfolioMemory);

it("preserves the current run capability's successful-run self tag in the existing risk assessment", () => {
  const { input } = fixture();
  const event = input.legalActions.find((a) => a.type === "play_event")!;
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === event.actionId,
  )!;
  expect(target.runActionProjection.riskSignals).toContain(
    "tag_self:successful_run",
  );
  expect(target.runActionProjection.successfulRunRunnerCreditGain).toBe(10);
  const { economyValue, riskPenalty, scoreBonus } = target.runActionPayoff;
  expect(riskPenalty).toBeGreaterThan(0);
  expect(scoreBonus).toBe(economyValue - riskPenalty);
});

it("does not transfer the held event's self tag to basic runs", () => {
  const { input } = fixture();
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) =>
      t.targetServerId === "hq" &&
      t.runActionProjection.sourceKind === "basic_action",
  )!;
  expect(target.runActionProjection.riskSignals).not.toContain(
    "tag_self:successful_run",
  );
  expect(target.runActionPayoff.riskPenalty).toBe(0);
});

it("prices the self-tagged paid HQ route below the currently funded basic access", () => {
  const { input, runtime } = fixture();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  expect(decision.fallbackUsed).toBe(false);
  const event = input.legalActions.find(
    (legalAction) =>
      legalAction.type === "play_event" &&
      legalAction.payload?.serverId === "hq",
  )!;
  const targets = evaluateRunnerRunTargets({ input });
  const paid = targets.find((t) => t.actionId === event.actionId)!;
  const basic = targets.find(
    (t) =>
      t.runActionProjection.actionType === "start_run" &&
      t.targetServerId === "hq",
  )!;
  expect(paid.fundingNeed.reason).toBe("none");
  expect(paid.runActionPayoff.riskPenalty).toBeGreaterThan(0);
  expect(paid.score).toBeGreaterThan(0);
  expect(paid.score).toBeLessThan(basic.score);
  // Both paid information paths exceed the current probe budget. A funded
  // path is not by itself a productive access contract.
  const central = decision.decisionDebug!.planFirstDecision!.portfolio.find(
    (p) => p.moduleId === "runner.pressure_central" && p.target?.id === "hq",
  )!;
  expect(central.viability).toBe("blocked");
  expect(central.evidenceCodes).toContain(
    "runner_central_information_probe_known_path_not_admitted:hq",
  );
  expect(decision.actionId).not.toBe(basic.actionId);
  expect(decision.actionId).not.toBe(event.actionId);
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === event.actionId,
  )!;
  expect(target.pathCost).toBeGreaterThan(0);
  expect(target.runActionProjection.riskSignals).toContain(
    "tag_self:successful_run",
  );
  expect(
    input.playerView.own.gripOrHq.some(
      (c) => c.instanceId === event.source && c.type === "event",
    ),
  ).toBe(true);
});

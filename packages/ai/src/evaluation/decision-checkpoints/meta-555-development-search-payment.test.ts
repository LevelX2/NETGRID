import type { PlanSchedulerResult } from "../../plans/plan-scheduler";
import { reconcileSelectedRunnerCostPenaltySupportOrigin } from "../../runner/run-window/run-window-cost-continuation";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { DevelopmentState } from "../../runner/hand-development/development-types";
function checkpoint(d: 155 | 156 | 157) {
  const suffix = d === 157 ? "-failed" : "";
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-555-r5-g11-d" +
          d +
          suffix +
          ".json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(cp.validation)).toEqual(Array(9).fill(true));
  return cp;
}
function begin() {
  const cp = checkpoint(155);
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const first = chooseAiAction(cp.input);
  const runtime = exportAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
  );
  const pending =
    runtime.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin!;
  expect(first.actionId).toBe(pending.originalActionId);
  expect(first.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe(
    "runner.develop_board_and_hand",
  );
  return { cp, runtime, pending };
}
afterEach(resetResidentPlanPortfolioMemory);
it("resumes the already payable search without consuming optional support and retains the original target selection", () => {
  const { runtime, pending } = begin();
  const selected = (
    runtime.residentPlanPortfolio!.instances.find(
      (i) => i.instanceId === pending.executorInstanceId,
    )!.moduleState as DevelopmentState
  ).signal.programSearchCommitment!;
  const input = checkpoint(156).input;
  const before = JSON.stringify([input.playerView, input.legalActions]);
  const continuation = input.legalActions.find(
    (a) => a.payload?.runnerCostPenaltySupportContinuation === true,
  )!;
  const support = input.legalActions.find(
    (a) =>
      a.payload?.costPenaltySupportOriginalActionId ===
      pending.originalActionId,
  )!;
  expect(support.payload?.costPenaltySupportRunnerCreditTarget).toBe(
    input.playerView.own.credits,
  );
  expect(continuation.actionId).toBe(pending.originalActionId);
  const resumed = chooseAiAction(input);
  expect(resumed.actionId).toBe(continuation.actionId);
  expect(resumed.actionId).not.toBe(support.actionId);
  expect(resumed.fallbackUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(portfolio.rootForegroundInstanceId).toBe(pending.rootPlanInstanceId);
  expect(portfolio.executorInstanceId).toBe(pending.executorInstanceId);
  const state = portfolio.instances.find(
    (i) => i.instanceId === pending.executorInstanceId,
  )!.moduleState as DevelopmentState;
  // The actual selected record comes from today's begin(), not a plan hash.
  expect(state.signal.programSearchCommitment).toMatchObject({
    sourceCardInstanceId: continuation.source,
    targetDefinitionId: selected.targetDefinitionId,
    selectedActionId: pending.originalActionId,
    plannedAtStateVersion: pending.selectedAtStateVersion,
    selectedAtStateVersion: pending.selectedAtStateVersion,
    engineContinuationAtStateVersion: input.playerView.stateVersion,
  });
  expect(portfolio.pendingRunnerCostPenaltySupportOrigin).toBeUndefined();
  expect(JSON.stringify([input.playerView, input.legalActions])).toBe(before);
});
it("retains the selected search through an explicitly selected optional support step and its funded continuation", () => {
  const { runtime, pending } = begin(),
    supportInput = checkpoint(156).input;
  const support = supportInput.legalActions.find(
    (a) =>
      a.payload?.costPenaltySupportOriginalActionId ===
      pending.originalActionId,
  )!;
  // Component control: this current legal optional bank is deliberately
  // selected. It does not claim that today's chooser prefers it when ready.
  const result: Extract<PlanSchedulerResult, { lane: "engine_window" }> = {
    lane: "engine_window",
    actionId: support.actionId,
    portfolio: structuredClone(runtime.residentPlanPortfolio!),
    origin: {
      rootPlanInstanceId: pending.rootPlanInstanceId,
      leafPlanInstanceId: pending.executorInstanceId,
      side: "runner",
      windowKind: "optional_ability",
      windowId: String(support.payload!.costPenaltySupportWindowId),
      stateVersion: supportInput.playerView.stateVersion,
      timingPoint: supportInput.playerView.timingPoint,
    },
    diagnostics: [
      {
        stage: "window",
        code: "plan_bound_runner_cost_penalty_support_action",
      },
    ],
  };
  reconcileSelectedRunnerCostPenaltySupportOrigin(
    supportInput,
    result,
    runtime.residentPlanPortfolio,
  );
  expect(result.portfolio!.pendingRunnerCostPenaltySupportOrigin).toMatchObject(
    {
      originalActionId: pending.originalActionId,
      selectedAtStateVersion: pending.selectedAtStateVersion,
      windowId: support.payload!.costPenaltySupportWindowId,
    },
  );
  const input = checkpoint(157).input;
  const gained = support.payload!.gainCreditsAmount;
  if (typeof gained !== "number") throw Error("Current bank gain missing");
  expect(input.playerView.own.credits).toBe(
    supportInput.playerView.own.credits -
      support.costs.reduce((n, c) => n + (c.credits ?? 0), 0) +
      gained,
  );
  expect(
    input.playerView.own.rig?.some((c) => c.instanceId === support.source),
  ).toBe(false);
  expect(
    input.playerView.own.heapOrArchives.some(
      (c) => c.instanceId === support.source,
    ),
  ).toBe(true);
  restoreAiRuntimeCheckpoint(input, input.ownDeckSnapshot!.deckSnapshotId, {
    ...runtime,
    residentPlanPortfolio: result.portfolio!,
  });
  const before = JSON.stringify(input.playerView),
    decision = chooseAiAction(input);
  expect(decision.actionId).toBe(pending.originalActionId);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(portfolio.rootForegroundInstanceId).toBe(pending.rootPlanInstanceId);
  expect(portfolio.executorInstanceId).toBe(pending.executorInstanceId);
  expect(
    (
      portfolio.instances.find(
        (i) => i.instanceId === pending.executorInstanceId,
      )!.moduleState as DevelopmentState
    ).signal.programSearchCommitment,
  ).toMatchObject({
    selectedActionId: pending.originalActionId,
    selectedAtStateVersion: pending.selectedAtStateVersion,
    engineContinuationAtStateVersion: input.playerView.stateVersion,
  });
  expect(JSON.stringify(input.playerView)).toBe(before);
});

it.each(["target", "source", "version", "missing-selection", "root"])(
  "fails closed rather than reconstructing a %s mismatch during native payment support",
  (kind) => {
    const { runtime, pending } = begin();
    const owner = runtime.residentPlanPortfolio!.instances.find(
      (i) => i.instanceId === pending.executorInstanceId,
    )!;
    const commitment = (owner.moduleState as DevelopmentState).signal
      .programSearchCommitment!;
    if (kind === "target") commitment.targetDefinitionId = 223;
    else if (kind === "source")
      commitment.sourceCardInstanceId = "different-source";
    else if (kind === "version") commitment.plannedAtStateVersion += 1;
    else if (kind === "missing-selection") delete commitment.selectedActionId;
    else
      runtime.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin = {
        ...runtime.residentPlanPortfolio!
          .pendingRunnerCostPenaltySupportOrigin!,
        rootPlanInstanceId: "different-root",
      };
    const input = checkpoint(156).input;
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    expect(() => chooseAiAction(input)).toThrow(
      expect.objectContaining({
        code:
          kind === "root" ? "window_origin_missing" : "invalid_support_graph",
        context: expect.objectContaining({
          owner: kind === "root" ? "continuation" : "support_graph",
          unresolvedActionIds: [pending.originalActionId],
        }),
      }),
    );
  },
);

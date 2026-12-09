import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { PlanSchedulerResult } from "../../plans/plan-scheduler";
import { reconcileSelectedRunnerCostPenaltySupportOrigin } from "../../runner/run-window/run-window-cost-continuation";
import { readFileSync } from "node:fs";
import { applyAction, getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import saved from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-555-r5-g11-d155.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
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

import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { currentRunnerMainBoardCompanion } from "./search-preparation-quote.test-support";

const snapshot = (saved.input as unknown as AiDecisionInputWithDeckCapabilities)
  .ownDeckSnapshot!;
function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: snapshot,
  });
}
function act(
  state: GameState,
  input: AiDecisionInputWithDeckCapabilities,
  decision: ReturnType<typeof chooseAiAction>,
) {
  expect(
    input.legalActions.some(
      (a) =>
        a.actionId === decision.actionId &&
        a.expiresAtStateVersion === state.stateVersion,
    ),
  ).toBe(true);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
function paidInstallation() {
  // Authored current component from the known board and complete own inventory.
  // The actual Grip already contains a usable Rent-I-Con; searching for Maven
  // is no longer a necessary prerequisite. Hidden ordering is not reconstructed.
  const blueprint = structuredClone(
    saved.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  const state = currentRunnerMainBoardCompanion(blueprint).state;
  expect(blueprint.playerView.specialZones!.setAside.length).toBeGreaterThan(0);
  for (const card of blueprint.playerView.specialZones!.setAside) {
    expect(state.specialZones!.setAside).toContain(card.instanceId);
    expect(state.cardInstances[card.instanceId]).toMatchObject({
      definitionId: card.definitionId,
      counters: card.counters,
      zone: { side: "special", zone: "set_aside" },
    });
  }
  expect(state.runner.stack).toHaveLength(
    blueprint.playerView.own.stackOrRdCount,
  );
  const input = inputFor(state);
  const first = chooseAiAction(input);
  const installed = input.playerView.own.gripOrHq.find(
    (c) => c.title === "Rent-I-Con",
  )!;
  expect(
    input.legalActions.find((a) => a.actionId === first.actionId),
  ).toMatchObject({ type: "install_card", source: installed.instanceId });
  const selected = exportAiRuntimeCheckpoint(input, snapshot.deckSnapshotId)
    .residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin!;
  const paymentState = act(state, input, first);
  const paymentInput = inputFor(paymentState);
  const payment = chooseAiAction(paymentInput);
  const source = paymentInput.playerView.own.rig!.find(
    (c) =>
      c.instanceId ===
      paymentInput.legalActions.find((a) => a.actionId === payment.actionId)!
        .source,
  )!;
  expect(source.title).toBe("Chiba Bank Account");
  const resumedState = act(paymentState, paymentInput, payment);
  const resumedInput = inputFor(resumedState);
  const runtime = exportAiRuntimeCheckpoint(
    paymentInput,
    snapshot.deckSnapshotId,
  );
  expect(resumedInput.playerView.own.credits).toBe(4);
  expect(
    resumedInput.playerView.own.heapOrArchives.some(
      (c) => c.title === "Chiba Bank Account",
    ),
  ).toBe(true);
  return {
    state: resumedState,
    input: resumedInput,
    runtime,
    selected,
    installed,
  };
}
it("installs the held Rent-I-Con through actual Chiba payment and restores the same executor", () => {
  const { state, input, runtime, selected, installed } = paidInstallation();
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(input, snapshot.deckSnapshotId, runtime, {
    preserveLiveCommitment: true,
  });
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(selected.originalActionId);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(portfolio.rootForegroundInstanceId).toBe(selected.rootPlanInstanceId);
  expect(portfolio.executorInstanceId).toBe(selected.executorInstanceId);
  expect(portfolio.pendingRunnerCostPenaltySupportOrigin).toBeUndefined();
  expect(JSON.stringify(input)).toBe(before);
  const after = act(state, input, decision),
    view = getPlayerView(after, "runner");
  expect(
    view.own.rig!.find((c) => c.instanceId === installed.instanceId)?.title,
  ).toBe("Rent-I-Con");
  expect(
    view.own.gripOrHq.some((c) => c.instanceId === installed.instanceId),
  ).toBe(false);
  expect(view.own).toMatchObject({ credits: 1, memoryUsed: 3 });
  expect(
    view.specialZones!.setAside.filter((c) => c.title === "Rent-I-Con"),
  ).toHaveLength(1);
  expect(view.opponent).not.toHaveProperty("gripOrHq");
});
it.each([
  "action",
  "expiry",
  "window",
  "root",
  "executor",
  "foreign-root",
  "foreign-executor",
] as const)("rejects a mismatched current payment %s binding", (kind) => {
  const { input, runtime } = paidInstallation();
  const pending =
    runtime.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin!;
  runtime.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin = {
    ...pending,
    ...(kind === "action" ? { originalActionId: "other-installation" } : {}),
    ...(kind === "window" ? { windowId: pending.windowId! + 1 } : {}),
    ...(kind === "root" ? { rootPlanInstanceId: "missing-owner" } : {}),
    ...(kind === "executor" ? { executorInstanceId: "missing-executor" } : {}),
  };
  if (kind === "foreign-root" || kind === "foreign-executor") {
    const foreign = runtime.residentPlanPortfolio!.instances.find(
      (p) =>
        p.instanceId !== pending.rootPlanInstanceId &&
        p.parentInstanceId === undefined,
    )!;
    expect(foreign).toBeDefined();
    runtime.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin = {
      ...pending,
      ...(kind === "foreign-root"
        ? { rootPlanInstanceId: foreign.instanceId }
        : { executorInstanceId: foreign.instanceId }),
    };
  }
  if (kind === "expiry")
    input.legalActions.find(
      (a) => a.payload?.runnerCostPenaltySupportContinuation === true,
    )!.expiresAtStateVersion--;
  resetResidentPlanPortfolioMemory();
  expect(() => {
    restoreAiRuntimeCheckpoint(input, snapshot.deckSnapshotId, runtime, {
      preserveLiveCommitment: true,
    });
    chooseAiAction(input);
  }).toThrow(PlanResolutionFailure);
});

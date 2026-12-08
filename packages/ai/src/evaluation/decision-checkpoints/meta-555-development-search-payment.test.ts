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
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { currentRunnerMainComponent } from "./search-preparation-quote.test-support";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);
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
  const state = currentRunnerMainComponent(
    structuredClone(
      saved.input,
    ) as unknown as AiDecisionInputWithDeckCapabilities,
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
it.each(["action", "expiry", "window", "root", "executor", "foreign-root", "foreign-executor"] as const)(
  "rejects a mismatched current payment %s binding",
  (kind) => {
    const { input, runtime } = paidInstallation();
    const pending =
      runtime.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin!;
    runtime.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin = {
      ...pending,
      ...(kind === "action" ? { originalActionId: "other-installation" } : {}),
      ...(kind === "window" ? { windowId: pending.windowId! + 1 } : {}),
      ...(kind === "root" ? { rootPlanInstanceId: "missing-owner" } : {}),
      ...(kind === "executor"
        ? { executorInstanceId: "missing-executor" }
        : {}),
    };
    if (kind === "foreign-root" || kind === "foreign-executor") {
      const foreign = runtime.residentPlanPortfolio!.instances.find(p => p.instanceId !== pending.rootPlanInstanceId && p.parentInstanceId === undefined)!;
      expect(foreign).toBeDefined();
      runtime.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin = {
        ...pending,
        ...(kind === "foreign-root" ? {rootPlanInstanceId: foreign.instanceId} : {executorInstanceId: foreign.instanceId}),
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
  },
);

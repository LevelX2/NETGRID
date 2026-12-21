import type { DevelopmentState } from "../../runner/hand-development/development-types";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { runnerCoverageInstallActionValues } from "../../runner/rig-coverage/coverage-recovery";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { deterministicOnPlayResourcePayload } from "../../../../engine/src/ability-engine/card-implementation-runtime-shared";
import recoveryJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-401-heap-recovery-d70.json";
import recoveryPaymentJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-401-recovery-payment-d195.json";
import recoveryBeforePaymentJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-401-recovery-before-payment-d194.json";
import recoveryChoiceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-401-recovery-choice-d196.json";
import installJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-401-coverage-install-d308.json";
import paymentJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-401-coverage-payment-d309.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  exportAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type Capture = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};
function restore(json: unknown) {
  const capture = structuredClone(json) as Capture;
  for (const action of capture.input.legalActions) {
    if (action.source !== "c1ux") continue;
    Object.assign(
      action.payload!,
      deterministicOnPlayResourcePayload(
        CARD_DEFINITIONS_BY_ID[301]!,
        "runner",
      ),
    );
  }
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    capture.input,
    capture.input.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    capture.input,
    capture.runtime.residentPlanPortfolio,
  );
  return capture.input;
}

describe("pairing 401 source-bound recovery and coverage", () => {
  it("rejects a search choice whose origin skipped the intervening payment version", () => {
    const input = restore(recoveryChoiceJson);
    expect(() => chooseAiAction(input as AiDecisionInput)).toThrow(
      "window_origin_missing",
    );
  });
  it("preserves the selected recovery target across payment and binds its exact choice version", () => {
    // This checkpoint has six cards before playing Pawnshop. Give the
    // continuation scenario room to retain its target: the recorded five-card
    // limit now correctly rejects this recovery before any payment is opened.
    const withRetentionCapacity = (json: unknown) => {
      const capture = structuredClone(json) as Capture;
      capture.input.playerView.own.maxHandSize = 6;
      return capture;
    };
    const before = restore(withRetentionCapacity(recoveryBeforePaymentJson));
    // Isolate the recovery-origin contract from the independently admitted HQ
    // run. The complete native action set is exercised by the overflow case.
    before.legalActions = before.legalActions.filter(
      (action) => action.source === "c1ux",
    );
    const beforeDecision = chooseAiAction(before as AiDecisionInput);
    const play = currentOffer(before, "play_event");
    expect(beforeDecision.actionId).toBe(play.actionId);
    const initial = residentPlanPortfolioSnapshot(before)!;
    const selected = initial.instances.find(
      (instance) => instance.instanceId === initial.executorInstanceId,
    )!;
    expect(selected.moduleId).toBe("runner.develop_board_and_hand");
    const commitment = (selected.moduleState as DevelopmentState).signal
      .recoverySearchCommitment!;
    expect(commitment).toMatchObject({
      sourceCardInstanceId: play.source,
      selectedActionId: play.actionId,
      targetPurpose: "generic_heap_recovery",
    });
    const target = before.playerView.own.heapOrArchives.find(
      (card) => card.instanceId === commitment.targetCardInstanceId,
    )!;
    expect(target.definitionId).toBe(commitment.targetDefinitionId);
    const beforeRuntime = exportAiRuntimeCheckpoint(
      before as AiDecisionInput,
      before.ownDeckSnapshot!.deckSnapshotId,
    );
    const input = restore({
      ...withRetentionCapacity(recoveryPaymentJson),
      runtime: beforeRuntime,
    });
    const decision = chooseAiAction(input as AiDecisionInput);
    expect(decision.actionId).toBe(beforeDecision.actionId);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const executor = portfolio.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    )!;
    expect(decision).toMatchObject({
      actionId: play.actionId,
      fallbackUsed: false,
    });
    expect(executor.moduleState).toMatchObject({
      signal: {
        recoverySearchCommitment: {
          plannedAtStateVersion: 193,
          selectedAtStateVersion: 193,
          selectedActionId: decision.actionId,
          engineContinuationAtStateVersion: 194,
          sourceCardInstanceId: play.source,
          targetCardInstanceId: target.instanceId,
          targetDefinitionId: target.definitionId,
        },
      },
    });
    const runtime = exportAiRuntimeCheckpoint(
      input as AiDecisionInput,
      input.ownDeckSnapshot!.deckSnapshotId,
    );
    const choiceInput = restore({
      ...withRetentionCapacity(recoveryChoiceJson),
      runtime,
    });
    const pending = choiceInput.playerView.pendingChoice!;
    const options = pending.options.filter(
      (option) => option.card?.instanceId === target.instanceId,
    );
    expect(options).toHaveLength(1);
    const choice = chooseAiAction(choiceInput as AiDecisionInput);
    expect(choice).toMatchObject({
      actionId: currentOffer(choiceInput, "resolve_choice").actionId,
      fallbackUsed: false,
      selectedChoices: {
        choiceId: pending.choiceId,
        selectedOptionIds: [options[0]!.id],
      },
    });
    expect(residentPlanPortfolioSnapshot(choiceInput)?.executorInstanceId).toBe(
      executor.instanceId,
    );
  });
  it("does not open the recorded recovery payment when its target would be discarded", () => {
    const input = restore(recoveryBeforePaymentJson);
    expect(input.playerView.own.gripOrHq).toHaveLength(6);
    expect(input.playerView.own.maxHandSize).toBe(5);
    expect(chooseAiAction(input as AiDecisionInput)).toMatchObject({
      actionId: currentOffer(input, "start_run", "hq").actionId,
      fallbackUsed: false,
    });
  });
  it("prepares the required hand buffer while retaining the planned source-bound heap target", () => {
    const input = restore(recoveryJson);
    const decision = chooseAiAction(input as AiDecisionInput);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const executor = portfolio.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    )!;
    expect(decision).toMatchObject({
      actionId: currentOffer(input, "draw_card").actionId,
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
    });
    expect(executor).toMatchObject({
      moduleId: "runner.defense_and_recovery",
      moduleState: {
        kind: "defense",
        phase: "build_hand_buffer",
        signals: { handSize: 3, minimumHandBuffer: 4 },
      },
    });
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      planInstanceId: executor.instanceId,
      stepId: `${executor.instanceId}:build_hand_buffer`,
      actionId: decision.actionId,
      stateVersion: 69,
    });
    // Discovery binds the useful target before play. The selected Defense
    // step must not give an unexecuted recovery plan action authority.
    const recovery = portfolio.instances.find(
      (instance) =>
        instance.instanceId ===
        expectedPlanId("runner.develop_board_and_hand", "recovery:c1ux:c1zm"),
    )!;
    expect(recovery).toMatchObject({
      moduleId: "runner.develop_board_and_hand",
      viability: "ready",
      moduleState: {
        signal: {
          recoverySearchCommitment: {
            plannedAtStateVersion: 69,
            sourceCardInstanceId: "c1ux",
            targetCardInstanceId: "c1zm",
            targetPurpose: "generic_heap_recovery",
          },
        },
      },
    });
    expect(recovery.instanceId).not.toBe(executor.instanceId);
    expect(recovery.moduleState).not.toHaveProperty(
      "signal.recoverySearchCommitment.selectedActionId",
    );
    expect(
      input.playerView.own.gripOrHq.map((card) => card.instanceId),
    ).toContain("c1ux");
    expect(
      input.playerView.own.heapOrArchives.map((card) => card.instanceId),
    ).toContain("c1zm");
  });

  it("keeps the exact selected install binding when its payment window first chooses support", () => {
    // Begin at the actual pending payment. A fresh global chooser may prefer
    // Shell Traders before the installation has been selected.
    const paymentCapture = structuredClone<unknown>(paymentJson) as Capture;
    const portfolio = paymentCapture.runtime.residentPlanPortfolio!;
    const origin = portfolio.pendingRunnerCostPenaltySupportOrigin!;
    const executor = portfolio.instances.find(p => p.instanceId === origin.executorInstanceId)!;
    const installActionId = origin.originalActionId;
    const installInput = structuredClone(installJson.input) as unknown as AiDecisionInputWithDeckCapabilities;
    const values = runnerCoverageInstallActionValues(installInput, buildActionSemanticCandidates({
      legalActions: installInput.legalActions,
      visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(installInput.playerView),
    }), undefined, "breaker_code_gate");
    expect(values[installActionId]).toBeGreaterThan(0);
    // Author the current selected-origin contract from the exact legal source
    // and current coverage valuation. Old installActionValues are not an
    // implicit substitute for the required installActionIds binding.
    Object.assign((executor.moduleState as { gap: object }).gap, {
      needKind: "missing_coverage", installActionIds: [installActionId], installActionValues: values,
    });
    const payment = restore(paymentCapture);
    const continuation = chooseAiAction(payment as AiDecisionInput);
    expect(continuation.fallbackUsed).toBe(false);
    const selected = payment.legalActions.find(
      (action) => action.actionId === continuation.actionId,
    )!;
    expect(selected.payload).toMatchObject({
      costPenaltySupportWindowId: payment.playerView.stateVersion,
      costPenaltySupportOriginalActionId: installActionId,
    });
    const continued = residentPlanPortfolioSnapshot(payment)!;
    expect(
      continued.instances.find(
        (instance) => instance.instanceId === executor.instanceId,
      )?.moduleState,
    ).toMatchObject({
      kind: "coverage",
      gap: { installActionIds: expect.arrayContaining([installActionId]) },
    });
    expect(continued.pendingRunnerCostPenaltySupportOrigin).toMatchObject(origin);
  });

  it("fails closed when the selected coverage installation has no payment origin", () => {
    const capture = structuredClone<unknown>(paymentJson) as Capture;
    delete capture.runtime.residentPlanPortfolio!
      .pendingRunnerCostPenaltySupportOrigin;
    const payment = restore(capture);
    expect(() => chooseAiAction(payment as AiDecisionInput)).toThrow(
      "window_origin_missing",
    );
  });

  it("fails closed when the exact selected installation is removed from the coverage binding", () => {
    const capture = structuredClone<unknown>(paymentJson) as Capture;
    const portfolio = capture.runtime.residentPlanPortfolio!;
    const origin = portfolio.pendingRunnerCostPenaltySupportOrigin!;
    const state = portfolio.instances.find(p => p.instanceId === origin.executorInstanceId)!.moduleState as { gap: { installActionIds?: string[] } };
    state.gap.installActionIds = [origin.originalActionId];
    delete state.gap.installActionIds;
    const payment = restore(capture);
    expect(() => chooseAiAction(payment)).toThrow("invalid_support_graph");
  });
});

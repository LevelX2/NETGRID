import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import storedShellDuplicateJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8047b3e-d40-replay.json";
import storedShellAccelerationJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8047b3e-d63-replay.json";
import storedConferenceHoldJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8047b3e-d72-replay.json";
import storedEncounterBudgetJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8047b3e-d78-replay.json";
import storedLethalTraceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8047b3e-d95-replay.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { assessTraceBidCandidates } from "../../runtime/trace-bid-assessment";
import { latestTraceContext } from "../../runtime/trace-context";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const shellDuplicateJson = currentStoredAiInputs(storedShellDuplicateJson);
const shellAccelerationJson = currentStoredAiInputs(storedShellAccelerationJson);
const conferenceHoldJson = currentStoredAiInputs(storedConferenceHoldJson);
const encounterBudgetJson = currentStoredAiInputs(storedEncounterBudgetJson);
const lethalTraceJson = currentStoredAiInputs(storedLethalTraceJson);

type ReconstructedRunnerDecisionCapture = {
  schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1";
  provenance: "reconstructed_from_persisted_decision_sources";
  actor: "runner";
  stateVersion: number;
  stateHash: string;
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

describe("match e8047b3e Runner remediation checkpoints", () => {
  it("does not prepare a second copy already waiting on Shell Traders", () => {
    const { input, decision } = replayDecision(shellDuplicateJson);
    const duplicatePreparation = input.legalActions.find((action) =>
      action.payload?.delayedInstallAbility === "set_aside_from_grip" &&
      input.playerView.own.gripOrHq.some(card =>
        card.instanceId === action.payload?.targetCardId &&
        input.playerView.specialZones?.setAside.some(pending =>
          pending.definitionId === card.definitionId && pending.instanceId !== card.instanceId &&
          (pending.counters?.shell ?? 0) > 0),
      ),
    );
    expect(duplicatePreparation).toBeDefined();

    expect(decision.actionId).not.toBe(duplicatePreparation?.actionId);
    expect(decision.decisionDebug?.planFirstDecision?.dispositions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actionId: duplicatePreparation?.actionId,
          disposition: "explicitly_nonproductive",
          ownerModuleId: "runner.shell_traders_pipeline",
          evidenceCode:
            "runner_shell_traders_rejected_pending_duplicate_definition",
        }),
      ]),
    );
  });

  it("does not pay to accelerate a Shell Traders card without a current-use need", () => {
    const { input, decision } = replayDecision(shellAccelerationJson);
    const paidAcceleration = input.legalActions.find(
      (action) =>
        action.type === "trigger_ability" &&
        action.payload?.delayedInstallAbility === "remove_shell_counter",
    );
    expect(paidAcceleration).toBeDefined();

    expect(decision.actionId).not.toBe(paidAcceleration?.actionId);
    expect(decision.decisionDebug?.planFirstDecision?.dispositions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actionId: paidAcceleration?.actionId,
          disposition: "explicitly_nonproductive",
          ownerModuleId: "runner.shell_traders_pipeline",
          evidenceCode: "runner_shell_traders_holds_unneeded_paid_acceleration",
        }),
      ]),
    );
  });

  it("lets Score! compete while Top Runners' Conference only defers runs", () => {
    const { input, decision } = replayDecision(conferenceHoldJson);
    const score = input.legalActions.find(
      (action) => action.type === "play_event" &&
        input.playerView.own.gripOrHq.some(card =>
          card.instanceId === action.source && card.definitionId === 320),
    );
    const selectedAction = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );
    expect(score).toBeDefined();
    expect(selectedAction).toBeDefined();

    expect(decision).toMatchObject({
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.develop_board_and_hand",
      },
    });
    expect(selectedAction?.type).not.toBe("start_run");
    expect(decision.decisionDebug?.planFirstDecision?.dispositions).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ actionId: score?.actionId }),
      ]),
    );
    expect(decision.decisionDebug?.planFirstDecision?.portfolio).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "runner.recurring_economy",
          phase: "hold",
          viability: "blocked",
        }),
      ]),
    );
  });

  it("preserves the contest parent and resolves the quoted trace without an unnecessary pump", () => {
    const { input, decision } = replayDecision(encounterBudgetJson);
    const snowballPump = input.legalActions.find(
      (action) =>
        action.type === "pump_breaker" &&
        input.playerView.own.rig?.some(card =>
          card.instanceId === action.source && card.definitionId === 278),
    );
    expect(snowballPump).toBeDefined();
    const currentPlan = decision.decisionDebug?.planFirstDecision;
    const boundContest = currentPlan?.portfolio.find(
      (instance) => instance.instanceId === currentPlan.rootPlanInstanceId,
    );
    expect(boundContest?.moduleId).toBe("runner.contest_remote");

    expect(decision).toMatchObject({
      actionId: currentOffer(input, "continue_run").actionId,
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          rootPlanInstanceId: boundContest?.instanceId,
          route: {
            actionType: "continue_run",
          },
        },
      },
    });
    expect(decision.evidence).not.toContain(
      "run_plan_information_budget_exceeded",
    );
  });

  it("rejects the old Neon Guillotine capture without Classic Link deltas", () => {
    const capture = currentStoredAiInputs<unknown>(
      lethalTraceJson,
    ) as ReconstructedRunnerDecisionCapture;
    const choice = capture.input.playerView.pendingChoice;
    if (!choice) throw new Error("Expected the persisted Trace choice.");

    expect(() =>
      assessTraceBidCandidates(
        capture.input as AiDecisionInput,
        choice,
        latestTraceContext(capture.input),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "missing_action_semantics",
        context: expect.objectContaining({ owner: "rules_contract" }),
      }),
    );
  });
});

function replayDecision(unchecked: unknown) {
  const capture = structuredClone(
    unchecked,
  ) as ReconstructedRunnerDecisionCapture;
  const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckSnapshotId) throw new Error("Expected a captured deck snapshot.");
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId, capture.runtime);
  return {
    input: capture.input,
    decision: chooseAiAction(capture.input as AiDecisionInput),
  };
}

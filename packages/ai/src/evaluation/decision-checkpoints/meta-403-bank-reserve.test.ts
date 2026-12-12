import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-bank-reserve-d204.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

describe("meta 403 bank funding materializes the bound run reserve", () => {
  it.each([0, 4])(
    "funds the remaining unknown ICE reserve of %i at the exact payment window",
    (reserve) => {
      const capture = structuredClone(checkpointJson) as unknown as {
        input: AiDecisionInputWithDeckCapabilities;
        previousInput: AiDecisionInputWithDeckCapabilities;
        runtime: AiRuntimeCheckpointV1;
      };
      const parent = capture.runtime.residentPlanPortfolio!.instances.find(
        (p) => p.moduleId === "runner.pressure_central",
      )!;
      const { signal } = parent.moduleState as {
        signal: {
          runRiskContract: { reserveQuote: { requiredCredits: number } };
        };
      };
      signal.runRiskContract.reserveQuote.requiredCredits = reserve;
      capture.input = {
        ...capture.input,
        ...buildAiDecisionInputDto(capture.input),
      };
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        capture.previousInput,
        capture.input.ownDeckSnapshot!.deckSnapshotId,
        capture.runtime,
      );
      const beforePayment = chooseAiAction(capture.previousInput);
      const owner = {
        root: "runner.pressure_central",
        executor: "runner.convert_run_window",
        target: { kind: "server", id: "rd" },
      };
      const previous = expectCurrentPlanBinding(
        capture.previousInput,
        beforePayment,
        owner,
      );
      const ice = capture.input.playerView.run!.encounteredIce!;
      expect(ice.definitionId).toBe(478);
      expect(previous.action).toMatchObject({
        type: "break_subroutine",
        costs: [{ credits: 2 }],
        payload: { iceId: ice.instanceId, subroutineIndex: 0 },
      });
      const result = chooseAiAction(capture.input);
      expect(previous.root.instanceId).toBe(parent.instanceId);
      expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      const plan = result.decisionDebug!.planFirstDecision!;
      expect(plan.rootPlanInstanceId).toBe(previous.root.instanceId);
      expect(plan.leafExecutorInstanceId).toBe(previous.executor.instanceId);
      expect(plan.selectedStep?.planInstanceId).toBe(previous.executor.instanceId);
      const continuation = capture.input.legalActions.find(
        (offer) => offer.payload?.runnerCostPenaltySupportContinuation === true,
      )!;
      expect(continuation).toMatchObject({
        actionId: previous.action.actionId,
        source: previous.action.source,
        type: "break_subroutine",
        costs: [{ credits: 2 }],
        payload: { iceId: ice.instanceId, subroutineIndex: 0 },
      });
      if (reserve === 0) {
        expect(result.actionId).toBe(continuation.actionId);
        expect(plan.selectedStep?.stepId).toBe(String(continuation.payload!.runnerCostPenaltySupportWindowId));
      } else {
        const { action } = expectCurrentPlanBinding(capture.input, result, owner);
        expect(action).toMatchObject({
          type: "activated_card_ability",
          costs: [{ credits: 1 }],
          payload: {
            costPenaltySupportOriginalActionId: continuation.actionId,
            costPenaltySupportWindowId: continuation.payload!.runnerCostPenaltySupportWindowId,
            cardImplementationTrashSourceCost: true,
            gainCreditsAmount: 4,
          },
        });
        expect(capture.input.playerView.own.rig).toContainEqual(
          expect.objectContaining({ instanceId: action.source, definitionId: 191 }),
        );
      }
    },
  );
});

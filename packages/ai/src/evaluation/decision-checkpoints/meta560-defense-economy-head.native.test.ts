import { currentRunnerResourceModel } from "../../test-fixtures/current-runner-resource-model.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { beforeEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

beforeEach(resetResidentPlanPortfolioMemory);
describe("pairing 560: current Defense draw-plus-credit head", () => {
  for (const stem of ["r2-g1-d145-failed", "r2-g5-d89-failed"]) {
    it.each([false, true])(
      stem + " keeps its exact legal Defense route through DTO=%s",
      (dto) => {
        const native = readCompactReplay(
          new URL(
            "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta560-" +
              stem +
              ".json",
            import.meta.url,
          ),
        );
        native.input = currentRunnerResourceModel(native.input);
        const input = dto
          ? { ...native.input, ...buildAiDecisionInputDto(native.input) }
          : structuredClone(native.input);
        input.planningStateIdentity = buildPlanningStateIdentity(input);
        restoreAiRuntimeCheckpoint(
          input,
          input.ownDeckSnapshot!.deckSnapshotId,
          native.runtime,
        );
        const before = JSON.stringify(input),
          result = chooseAiAction(input);
        expect(JSON.stringify(input)).toBe(before);
        expect(result.fallbackUsed).toBe(false);
        expect(result.timeoutUsed).toBe(false);
        const action = input.legalActions.find(
          (a) => a.actionId === result.actionId,
        );
        if (!action?.runnerDrawTaxQuote?.complete || !action.payload)
          throw Error("Expected a complete draw quote on the selected action");
        expect(
          input.playerView.own.rig?.find(
            (card) => card.instanceId === action.source,
          )?.definitionId,
        ).toBe(391);
        expect(action.payload).toMatchObject({
          gainCreditsAmount: 1,
          drawCardsAmount: action.runnerDrawTaxQuote.drawCount,
          projectedGrossDrawCount: action.runnerDrawTaxQuote.drawCount,
        });
        if (
          typeof action.payload.projectedGrossDrawCount !== "number" ||
          typeof action.payload.projectedPostDrawDispositionCount !== "number"
        )
          throw Error("Missing draw projection");
        expect(action.payload.projectedNetHandDelta).toBe(
          action.payload.projectedGrossDrawCount -
            action.payload.projectedPostDrawDispositionCount,
        );
        expect(action.payload.projectedNetHandDelta).toBe(1);
        const plan = result.decisionDebug!.planFirstDecision!;
        expect(plan.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
        expect(plan.selectedPlan?.phase).toBe("build_hand_buffer");
        expect(plan.route).toMatchObject({
          actionId: action.actionId,
          stateVersion: input.playerView.stateVersion,
          planInstanceId: plan.leafExecutorInstanceId,
        });
      },
    );
  }
});

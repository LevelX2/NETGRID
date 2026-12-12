import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-run-only-pump-d224.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

describe("meta 403 run-only credits survive the pump viability quote", () => {
  it.each([0, 1])(
    "funds the ten-credit encounter with nine cash and %i run credits",
    (runCredits) => {
      const capture = structuredClone(checkpointJson) as unknown as {
        input: AiDecisionInputWithDeckCapabilities;
        runtime: AiRuntimeCheckpointV1;
      };
      capture.input.playerView.run!.badPublicityCredits = runCredits;
      capture.input = {
        ...capture.input,
        ...buildAiDecisionInputDto(capture.input),
      };
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        capture.input,
        capture.input.ownDeckSnapshot!.deckSnapshotId,
        capture.runtime,
      );
      const decision = chooseAiAction(capture.input);
      const { action, executor } = expectCurrentPlanBinding(capture.input, decision, {
        root: "runner.pressure_central",
        executor: "runner.convert_run_window",
        target: { kind: "server", id: "hq" },
      });
      const run = capture.input.playerView.run!;
      expect(executor.target).toEqual({ kind: "window", id: `run:${run.runId}` });
      expect(capture.input.playerView.own.credits).toBe(9);
      const breaker = capture.input.playerView.own.rig!.find(
        (card) => card.definitionId === 251,
      )!;
      const ice = run.encounteredIce!;
      expect(ice.definitionId).toBe(478);
      const pump = capture.input.legalActions.find(
        (offer) => offer.type === "pump_breaker" && offer.source === breaker.instanceId,
      )!;
      expect(pump).toMatchObject({
        costs: [{ credits: 2 }],
        payload: { breakerId: breaker.instanceId, iceId: ice.instanceId, pumpStrengthAmount: 1 },
      });
      if (runCredits === 1) expect(action).toBe(pump);
      else expect(action).toMatchObject({ type: "continue_run", costs: [] });
    },
  );
});

import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-probe-damage-d152.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { activeRunRootPlan } from "../../runner/run-window/run-window-origin";
import { runnerCurrentEncounterRequiresDamagePreservingBreak } from "../../runner/run-window/run-window-assessment";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

describe("meta 403 information run preserves its bound damage reserve", () => {
  it.each([0, 2])(
    "preserves the information run's bound hand reserve of %i cards",
    (handReserve) => {
      const capture = structuredClone(checkpointJson) as unknown as {
        input: AiDecisionInputWithDeckCapabilities;
        runtime: AiRuntimeCheckpointV1;
      };
      // A zero floor permits nonlethal damage; it does not force losing four
      // cards when the current exact break is affordable. Check the obligation
      // separately from the chooser's useful optional mitigation.
      const parent = capture.runtime.residentPlanPortfolio!.instances.find(
        (instance) => instance.moduleId === "runner.contest_remote",
      )!;
      const { signal } = parent.moduleState as {
        signal: {
          runRiskContract: { reserveQuote: { requiredHandBuffer: number } };
        };
      };
      signal.runRiskContract.reserveQuote.requiredHandBuffer = handReserve;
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
      expect(capture.input.playerView.own.credits).toBe(15);
      expect(capture.input.playerView.own.gripOrHq).toHaveLength(4);
      const origin = activeRunRootPlan(
        capture.runtime.residentPlanPortfolio,
        capture.input,
      );
      expect(
        runnerCurrentEncounterRequiresDamagePreservingBreak(
          capture.input,
          origin,
        ),
      ).toBe(handReserve === 2);
      const result = chooseAiAction(capture.input);
      const { action, executor, root } = expectCurrentPlanBinding(capture.input, result, {
        root: "runner.contest_remote",
        executor: "runner.convert_run_window",
        target: { kind: "server", id: "r1" },
      });
      const run = capture.input.playerView.run!;
      expect(executor.target).toEqual({ kind: "window", id: `run:${run.runId}` });
      expect(root.instanceId).toBe(parent.instanceId);
      const breaker = capture.input.playerView.own.rig!.find(
        (card) => card.definitionId === 251,
      )!;
      const ice = run.encounteredIce!;
      expect(ice.definitionId).toBe(436);
      const pump = capture.input.legalActions.find(
        (offer) => offer.type === "pump_breaker" && offer.source === breaker.instanceId,
      )!;
      expect(pump).toMatchObject({
        costs: [{ credits: 2 }],
        payload: { breakerId: breaker.instanceId, iceId: ice.instanceId, pumpStrengthAmount: 1 },
      });
      expect(action).toBe(pump);
    },
  );
});

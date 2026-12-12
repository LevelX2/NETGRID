import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-409-zero-damage-break-d456.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

describe("meta 409 zero-damage encounter purpose", () => {
  it.each([false, true])(
    "preserves the run owner with ETR already broken=%s",
    (etrBroken) => {
      const capture = structuredClone(checkpoint);
      const input =
        capture.input as unknown as AiDecisionInputWithDeckCapabilities;
      const zeroBreak = input.legalActions.find(
        (a) =>
          a.type === "break_subroutine" && a.payload?.subroutineIndex === 0,
      )!;
      const etrBreak = input.legalActions.find(
        (a) =>
          a.type === "break_subroutine" && a.payload?.subroutineIndex === 1,
      )!;
      // Only the newly emitted Engine certificate enriches the exact captured
      // action. Its mechanical producer and secondary-effect boundaries are
      // covered by encounter-actions.test.ts.
      zeroBreak.payload!.breakSubroutinePurpose =
        "zero_damage_no_secondary_effect";
      let expected = etrBreak;
      if (etrBroken) {
        input.legalActions = input.legalActions.filter((a) => a !== etrBreak);
        const continuation = input.legalActions.find(
          (a) => a.type === "continue_run",
        )!;
        // The companion offers only the unresolved damage subroutine.
        continuation.actionId = "r5.0";
        continuation.payload!.encounterWillEndRun = false;
        continuation.payload!.unbrokenSubroutineCount = 1;
        continuation.encounterSubroutineIds = ["0"];
        expected = continuation;
      }
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        capture.runtime as AiRuntimeCheckpointV1,
      );
      const decision = chooseAiAction(input as AiDecisionInput);
      const {
        root,
        executor,
        action: chosen,
        plan,
      } = expectCurrentPlanBinding(input, decision, {
        root: "runner.contest_remote",
        target: { kind: "server", id: "r1" },
        executor: "runner.convert_run_window",
      });
      const run = input.playerView.run!;
      expect(run.attackedServerId).toBe("r1");
      expect(executor).toMatchObject({
        parentInstanceId: root.instanceId,
        target: { kind: "window", id: "run:" + run.runId },
      });
      expect(plan).toMatchObject({
        selectedStep: { parentInstanceId: root.instanceId },
        route: { capabilityId: "convert_active_run_window" },
      });

      expect(decision.reasonCode).toBe("plan_first.runner.convert_run_window");
      expect(chosen.actionId).toBe(expected.actionId);
      expect(run.encounteredIce!.effectiveRunQuote!.subroutines).toMatchObject([
        { type: "do_damage", amount: 0 },
        { type: "end_the_run" },
      ]);
      if (etrBroken) {
        expect(chosen).toMatchObject({
          type: "continue_run",
          source: "game_rule",
          costs: [],
          payload: { encounterContinue: true, encounterWillEndRun: false },
          encounterSubroutineIds: ["0"],
        });
      } else {
        const ice = run.encounteredIce!;
        expect(ice.definitionId).toBe(79);
        expect(chosen).toMatchObject({
          type: "break_subroutine",
          costs: [{ credits: 2 }],
          payload: {
            iceId: ice.instanceId,
            breakerId: chosen.source,
            subroutineIndex: 1,
          },
        });
      }
    },
  );
});

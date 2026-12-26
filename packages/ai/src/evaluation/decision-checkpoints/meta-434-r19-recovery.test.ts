import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

it.each([5, 7])(
  "admits recovery only when the sequential cleanup retains it at hand limit %i",
  (maxHandSize) => {
    const { input, runtime } = currentStoredAiInputs(JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r19-g18-d162.json",
          import.meta.url,
        ),
        "utf8",
      ),
    )) as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    input.playerView.own.maxHandSize = maxHandSize;
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const top = input.playerView.own.heapOrArchives.at(-1)!;
    expect(top.definitionId).toBe(356);
    const recovery = input.legalActions.find(
      (a) =>
        a.payload?.targetCardId === top.instanceId &&
        a.payload.cardImplementationEffectKind === "move_top_trash_to_grip",
    )!;
    const result = chooseAiAction(input);
    expect(result.actionId).not.toBe(recovery.actionId);
    if (maxHandSize === 7) {
      const {
        root,
        executor: drawOwner,
        action,
      } = expectCurrentPlanBinding(input, result, {
        root: "runner.develop_board_and_hand",
        target: { kind: "capability", id: "runner_option_development" },
      });
      expect(drawOwner.instanceId).toBe(root.instanceId);
      expect(action).toMatchObject({
        type: "draw_card",
        source: "basic_action",
        costs: [{ clicks: 1 }],
        payload: { projectedNetHandDelta: 1 },
      });
      expect(residentPlanPortfolioSnapshot(input)!.instances).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            moduleId: "runner.develop_board_and_hand",
            viability: "ready",
            moduleState: expect.objectContaining({
              signal: expect.objectContaining({
                actionIds: expect.arrayContaining([recovery.actionId]),
                recoverySearchCommitment: expect.objectContaining({
                  targetCardInstanceId: top.instanceId,
                  targetPurpose: "generic_heap_recovery",
                }),
              }),
            }),
          }),
        ]),
      );
    }
    expect(result.fallbackUsed).toBe(false);
    expect(result.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: result.actionId,
      stateVersion: input.playerView.stateVersion,
    });
    const executor = residentPlanPortfolioSnapshot(input)!.instances.find(
      (instance) =>
        instance.instanceId ===
        result.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId:
        maxHandSize === 7 ? "runner.develop_board_and_hand" : "runner.economy",
      executionState: "executor",
    });
  },
);

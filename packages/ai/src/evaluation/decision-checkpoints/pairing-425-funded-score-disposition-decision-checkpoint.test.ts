import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { expect, it } from "vitest";
import captureJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-425-funded-score-disposition-d196.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

it.each([false, true])(
  "retains the funded score owner and exact first step with a two-click counter conversion=%s",
  (counterConversion) => {
    const capture = structuredClone<unknown>(captureJson) as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    if (counterConversion) {
      // Current resource contrast: three basic advances no longer fit, while
      // Systematic Layoffs plus one advance can pay six and retain the two-credit reserve.
      capture.input.playerView.own.credits = 8;
      capture.input.playerView.own.clicks = 2;
    }
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      capture.input,
      capture.input.ownDeckSnapshot!.deckSnapshotId,
      capture.runtime,
    );
    const decision = chooseAiAction(capture.input);
    const agenda = capture.input.playerView.servers.find(s => s.id === "r1")!.root
      .find(c => c.definitionId === 418)!.instanceId;
    const advance = capture.input.legalActions.find(
      a => a.type === "advance_card" && a.source === agenda,
    )!.actionId;
    const operationIds = capture.input.playerView.own.gripOrHq
      .filter(c => c.definitionId === 516).map(c => c.instanceId);
    const counter = capture.input.legalActions.filter(
      a => a.type === "play_operation" && operationIds.includes(a.source),
    ).map(a => a.actionId);
    expect(counterConversion ? counter : [advance]).toContain(decision.actionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      capture.input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan).toMatchObject({
      rootPlanInstanceId:
        expectedPlanId("corp.score_agenda", `agenda:${agenda}:r1`),
      leafExecutorInstanceId:
        expectedPlanId("corp.score_agenda", `agenda:${agenda}:r1`),
      turnPlanning: {
        coverage: {
          status: "pass",
          coveragePercent: 100,
          missingActionCount: 0,
          conflictingActionCount: 0,
        },
      },
    });
    if (counterConversion)
      expect(plan?.dispositions).toContainEqual(
        expect.objectContaining({
          actionId: advance,
          ownerModuleId: "corp.score_agenda",
          disposition: "explicitly_nonproductive",
          evidenceCode:
            "corp_same_turn_score_conversion_requires_committed_first_step:place_advancement",
        }),
      );
    else
      expect(
        plan?.dispositions?.find(
          (disposition) => disposition.actionId === advance,
        )?.disposition,
      ).not.toBe("explicitly_nonproductive");
  },
);

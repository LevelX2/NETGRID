import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const purgeCheckpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-purge-action-debt.json",
    import.meta.url,
  ),
);
const creditCheckpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-upfront-credit-admission.json",
    import.meta.url,
  ),
);

it.each([
  {
    id: "SP-290",
    checkpoint: purgeCheckpoint,
    actionType: "draw_card",
    semanticActionType: "draw.card",
  },
  {
    id: "SP-291",
    checkpoint: creditCheckpoint,
    actionType: "install_card",
    semanticActionType: "install.card",
  },
])(
  "$id funds only current executable score protection",
  ({ id, checkpoint, actionType, semanticActionType }) => {
    const captured = structuredClone(checkpoint) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const input =
      id === "SP-291"
        ? corpVisibleBoardCompanion(captured.input, {
            omitOpaqueRunnerInstallations: true,
            missingVisibility: "standard_installation",
          }).input
        : captured.input;
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      captured.runtime,
    );
    const decision = chooseAiAction(input);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      input,
      decision,
      {
        root: "corp.score_agenda",
        executor: "corp.defend_servers",
      },
    );
    expect(action.type).toBe(actionType);
    expect(
      action.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0),
    ).toBeLessThanOrEqual(input.playerView.own.clicks);
    expect(
      action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
    ).toBeLessThanOrEqual(input.playerView.own.credits);
    expect(plan.priority?.delegatedFromPlanInstanceId).toBe(root.instanceId);
    expect(plan.selectedStep?.parentInstanceId).toBe(root.instanceId);
    expect(plan.route).toMatchObject({
      planInstanceId: executor.instanceId,
      capabilityId: "develop_score_protection",
      semanticActionType,
    });
    expect(plan.turnPlanning?.coverage).toMatchObject({
      status: "pass",
      coveragePercent: 100,
    });
    if (id === "SP-290") {
      expect(input.playerView.own.clicks).toBe(1);
      expect(
        plan.assessmentEvidenceCodes.some((code) =>
          code.startsWith("score_plan_requires_effective_ice_draw:"),
        ),
      ).toBe(true);
    } else {
      expect(action.payload).toMatchObject({
        placement: "ice",
        serverId: "r1",
      });
      // The executable funded ICE route must not be preceded by an unnecessary
      // operation whose five-credit upfront payment used to be overlooked.
      expect(
        input.legalActions.some(
          (a) =>
            a.type === "play_operation" && a.costs.some((c) => c.credits === 5),
        ),
      ).toBe(true);
    }
  },
);

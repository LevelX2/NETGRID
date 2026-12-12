import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { describe, expect, it } from "vitest";
import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/corp-highlighter-purge-pressure.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("corp Highlighter purge pressure checkpoint", () => {
  it("keeps exact score-defense draw above noncritical virus pressure", () => {
    const result = runAiDecisionCheckpoint(
      structuredClone(checkpointJson) as unknown as AiDecisionCheckpointV1,
    );

    expect(result).toMatchObject({
      ok: true,
      decision: {
        reasonCode: "plan_first.corp.defend_servers",
      },
    });
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.score_agenda", executor: "corp.defend_servers" },
    );
    const project = (root.moduleState as ScoreState).signal;
    const agenda = result.input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 408,
    )!;
    expect(project).toMatchObject({
      agendaInstanceId: agenda.instanceId,
      serverId: "new_remote",
      protectionNeed: {
        targetServerId: "new_remote",
        observedAtStateVersion: result.input.playerView.stateVersion,
      },
    });
    expect(executor.parentNeedId).toBe(project.protectionNeed!.needId);
    expect(plan.selectedStep?.needId).toBe(project.protectionNeed!.needId);
    expect(plan.assessmentEvidenceCodes).toContain(
      `score_plan_requires_effective_ice_draw:${project.projectId}:${project.serverId}`,
    );
    expect(action).toMatchObject({
      type: "draw_card",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    expect(result.decision?.decisionDebug?.visibleReasons).toContain(
      "plan_priority_class:P4",
    );
  });
});

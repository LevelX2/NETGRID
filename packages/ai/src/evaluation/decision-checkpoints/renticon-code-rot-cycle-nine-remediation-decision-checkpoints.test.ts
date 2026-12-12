import { describe, expect, it } from "vitest";

import affordableHqIceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c9-01-affordable-hq-ice-seed002-d200.json";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyNativeDecision } from "./native-checkpoint-position.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("Rent-I-Con versus CODE ROT cycle-nine remediation checkpoint", () => {
  it("uses the last click for liquidity instead of over-layering HQ", () => {
    const checkpoint = structuredClone(
      affordableHqIceJson,
    ) as unknown as AiDecisionCheckpointV1;
    const result = runAiDecisionCheckpoint(checkpoint);

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);

    const state = checkpoint.engine.testOnlyGameState;
    state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    const { root, executor, action, portfolio, plan } =
      expectCurrentPlanBinding(result.input, result.decision!, {
        root: "corp.score_agenda",
        executor: "corp.economy",
      });
    const project = (root.moduleState as ScoreState).signal;
    expect(project).toMatchObject({
      agendaDefinitionId: 409,
      serverId: "r1",
      phase: "install_agenda",
      fundingGap: 1,
    });
    expect(state.corp.hq).toContain(project.agendaInstanceId);
    expect(state.cardInstances[project.agendaInstanceId!]!.definitionId).toBe(
      409,
    );
    expect(executor.parentNeedId).toBeDefined();
    expect(executor.parentNeedId).toBe(plan.priority?.parentNeedId);
    expect(plan.priority?.delegatedFromPlanInstanceId).toBe(root.instanceId);
    expect(action).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { gainCreditsAmount: 1 },
    });
    expect(state.corp.clicks).toBe(1);
    const after = applyNativeDecision(state, "corp", result.decision!);
    expect(after.corp.clicks).toBe(0);
    expect(after.corp.credits).toBe(state.corp.credits + 1);
    expect(after.corp.servers.find((s) => s.id === "hq")!.ice).toEqual(
      state.corp.servers.find((s) => s.id === "hq")!.ice,
    );
    const { actionId } = action;
    expect(result.decision?.evidence).toEqual(
      expect.arrayContaining([
        "plan_module:corp.economy",
        "plan_step_capability:develop_or_convert_corp_economy",
        "plan_assessment_evidence:corp_last_click_score_install_deferred:r1",
      ]),
    );

    const planning =
      result.decision?.decisionDebug?.planFirstDecision?.turnPlanning;
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.selectionAuthority,
    ).toBe("turn_plan_commitment");
    expect(planning).toMatchObject({
      mode: "cutover",
      shadowComparison: {
        liveActionId: actionId,
        shadowActionId: actionId,
        agreement: true,
      },
      commitment: {
        status: "active",
        rematerialization: {
          status: "executable",
          actionId,
        },
      },
    });

    expect(portfolio.rootForegroundInstanceId).toBe(root.instanceId);
    expect(portfolio.executorInstanceId).toBe(executor.instanceId);
    expect(result.decision?.evidence).toContain(
      `plan_priority_delegated_from:${root.instanceId}`,
    );
    expect(portfolio).toMatchObject({
      turnPlanCommitment: { status: "active" },
      turnPlanExecutionLease: {
        currentBinding: { actionId },
      },
    });
    expect(portfolio?.turnPlanExecutionLease?.sourcePlanId).toBe(
      portfolio?.turnPlanCommitment?.sourcePlanId,
    );
    expect(portfolio?.turnPlanExecutionLease?.commitmentId).toBe(
      portfolio?.turnPlanCommitment?.commitmentId,
    );
    const cursor = portfolio?.turnPlanCommitment?.cursor;
    const committedNode = cursor
      ? portfolio?.turnPlanCommitment?.phases[cursor.phaseIndex]?.nodes[
          cursor.nodeIndex
        ]
      : undefined;
    expect(committedNode).toBeDefined();
    expect(portfolio.turnPlanExecutionLease!.routeKey).toBe(
      committedNode?.invocation.routeKey,
    );
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { hashGameState, validateGameState } from "@netgrid/engine";
import { apply as applyFixtureAction } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

import affordableHqIceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c9-01-affordable-hq-ice-seed002-d200.json";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import {
  applyNativeDecision,
  currentNativeDecision,
  expectNativeReplay,
} from "./native-checkpoint-position.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

afterEach(resetResidentPlanPortfolioMemory);

describe("Rent-I-Con versus CODE ROT cycle-nine remediation checkpoint", () => {
  it("uses the funded last-click Hostile Takeover route through the mature remote and scores next turn", () => {
    const checkpoint = structuredClone(
      affordableHqIceJson,
    ) as unknown as AiDecisionCheckpointV1;
    // The historical JSON retains its old scheduler expectation. Today's
    // Score contract admits the funded three-advance agenda in this same board.
    checkpoint.expectation = {
      acceptableActions: [
        { type: "install_card", sourceDefinitionId: 415, targetServerId: "r1" },
      ],
      planExecution: {
        acceptablePlanKinds: ["corp.score_agenda"],
        acceptableCapabilities: ["install_score_agenda"],
        requiredAssessmentEvidence: [
          "corp_engine_certified_mature_remote_score_install:r1",
        ],
      },
    };
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const state = checkpoint.engine.testOnlyGameState;
    state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    expect(validateGameState(state).errors).toEqual([]);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.score_agenda", executor: "corp.score_agenda" },
    );
    const project = (root.moduleState as ScoreState).signal;
    expect(project).toMatchObject({
      agendaDefinitionId: 415,
      agendaInstanceId: action.source,
      serverId: "r1",
      phase: "install_agenda",
      feasible: true,
      routeAssessment: "corp_engine_certified_mature_remote_score_install",
      protectionNeed: {
        parentProjectId: project.projectId,
        targetServerId: "r1",
        observedAtStateVersion: state.stateVersion,
        agendaInstallProtection: {
          actionId: action.actionId,
          observedAtStateVersion: state.stateVersion,
          assessment: {
            knowledge: "known",
            fundedProtection: true,
            creditsAfterDefense: 3,
            totalScoreReserveCredits: 3,
            preservesScoreCreditReserve: true,
            protection: {
              protectsScore: true,
              runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
            },
          },
        },
      },
    });
    expect(project.fundingGap ?? 0).toBe(0);
    expect(executor.instanceId).toBe(root.instanceId);
    expect(action).toMatchObject({
      type: "install_card",
      costs: [{ clicks: 1 }],
      payload: {
        serverId: "r1",
        placement: "root",
        agendaInstallScoreHorizonQuoteComplete: true,
        agendaInstallScoreHorizonQuoteCardId: action.source,
        agendaInstallScoreHorizonQuoteTargetServerId: "r1",
        agendaInstallScoreHorizonQuoteExpiresAtStateVersion: state.stateVersion,
        agendaInstallScoreHorizonQuoteAdvancementRequirement: 3,
        agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: 0,
        agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: 3,
        agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: 3,
      },
    });
    expect(plan.selectionAuthority).toBe("turn_plan_commitment");
    expect(plan.turnPlanning?.commitment).toMatchObject({
      status: "active",
      rematerialization: { status: "executable", actionId: action.actionId },
    });
    expect(
      result.input.legalActions.some(
        (a) =>
          a.type === "install_card" &&
          a.payload?.serverId === "hq" &&
          a.payload?.placement === "ice",
      ),
    ).toBe(true);
    const agenda = action.source;
    let after = applyNativeDecision(state, "corp", result.decision!);
    expect(after.corp).toMatchObject({ credits: 3, clicks: 0 });
    expect(after.cardInstances[agenda]).toMatchObject({
      advancementCounters: 0,
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    });
    expect(after.corp.servers.find((s) => s.id === "hq")!.ice).toEqual(
      state.corp.servers.find((s) => s.id === "hq")!.ice,
    );
    // Controlled opponent-turn handoff. This proves native score continuation,
    // while the independently asserted current protection quote owns its risk.
    after = applyFixtureAction(after, "corp", (a) => a.type === "end_turn");
    after = applyFixtureAction(after, "runner", (a) => a.type === "end_turn");
    after = applyFixtureAction(
      after,
      "corp",
      (a) => a.type === "mandatory_draw",
    );
    const currentInput = () =>
      buildAiDecisionInput(after, "corp", {
        ownDeckSnapshot: checkpoint.deckSnapshot,
        difficulty: checkpoint.difficulty,
        profileId: checkpoint.profileId,
        decisionId: `${checkpoint.source.decisionScopeId}:${after.stateVersion}:corp`,
        actionNumber: after.stateVersion,
        eventTail: after.eventLog,
      });
    for (let advances = 1; advances <= 3; advances++) {
      const input = currentInput();
      const next = currentNativeDecision(input);
      expectCurrentPlanBinding(input, next.decision, {
        root: "corp.score_agenda",
      });
      expect(next.action).toMatchObject({
        type: "advance_card",
        source: agenda,
        costs: [{ clicks: 1, credits: 1 }],
      });
      after = applyNativeDecision(after, "corp", next.decision);
      expect(after.cardInstances[agenda]!.advancementCounters).toBe(advances);
      expect(after.corp.credits).toBe(3 - advances);
    }
    const input = currentInput();
    const score = currentNativeDecision(input);
    expectCurrentPlanBinding(input, score.decision, {
      root: "corp.score_agenda",
    });
    expect(score.action).toMatchObject({
      type: "score_agenda",
      source: agenda,
    });
    after = applyNativeDecision(after, "corp", score.decision);
    expect(after.corp.scoreArea).toContain(agenda);
    expect(after.corp.credits).toBe(5);
    expect(validateGameState(after).errors).toEqual([]);
    expectNativeReplay(state, after);
  });

  it.each([
    { credits: 3, removeShortAgenda: true, agendaDefinitionId: 409 },
    { credits: 2, removeShortAgenda: false, agendaDefinitionId: 415 },
  ])(
    "funds the one-credit shortfall for $agendaDefinitionId instead of over-layering HQ",
    ({ credits, removeShortAgenda, agendaDefinitionId }) => {
      const checkpoint = structuredClone(
        affordableHqIceJson,
      ) as unknown as AiDecisionCheckpointV1;
      const position = checkpoint.engine.testOnlyGameState;
      position.corp.credits = credits;
      if (removeShortAgenda) {
        // Preserve the original four-advance funding regression in a controlled
        // hand without the newly admitted, already funded three-advance sibling.
        const shortAgendas = position.corp.hq.filter(
          (id) => position.cardInstances[id]!.definitionId === 415,
        );
        position.corp.hq = position.corp.hq.filter(
          (id) => !shortAgendas.includes(id),
        );
        for (const id of shortAgendas) {
          position.corp.rd.push(id);
          position.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
        }
      }
      checkpoint.engine.stateHash = hashGameState(position);
      expect(validateGameState(position).errors).toEqual([]);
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
        agendaDefinitionId,
        serverId: "r1",
        phase: "install_agenda",
        fundingGap: 1,
      });
      expect(state.corp.hq).toContain(project.agendaInstanceId);
      expect(state.cardInstances[project.agendaInstanceId!]!.definitionId).toBe(
        agendaDefinitionId,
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
      expectNativeReplay(state, after);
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
    },
  );
});

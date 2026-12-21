import {
  getPlayerView,
  hashGameState,
  validateGameState,
} from "@netgrid/engine";
import { afterEach, describe, expect, it } from "vitest";
import {
  apply as applyFixtureAction,
  applyChoice as applyFixtureChoice,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import scoreBeforeOveradvanceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c3-01-score-before-overadvance-seed001-d257.json";
import tagPayoffJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c3-02-tag-payoff-over-stale-remote-seed001-d331.json";
import avoidStaleRemoteJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c3-03-avoid-stale-remote-sprawl-seed001-d350.json";
import { type AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import {
  applyNativeDecision,
  currentNativeDecision,
  expectNativeReplay,
} from "./native-checkpoint-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);

const FIXTURES = [
  [
    "scores a ready agenda instead of overadvancing it",
    scoreBeforeOveradvanceJson,
  ],
  ["uses the tagged payoff instead of extending a stale remote", tagPayoffJson],
] as const;

describe("Rent-I-Con vs. CODE ROT cycle-three remediation checkpoints", () => {
  it.each(FIXTURES)("%s", (_label, checkpoint) => {
    const result = runAiDecisionCheckpoint(
      structuredClone(checkpoint) as unknown as AiDecisionCheckpointV1,
    );

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("uses the fully funded mature remote instead of stale funding or new remote sprawl", () => {
    const checkpoint = structuredClone(
      avoidStaleRemoteJson,
    ) as unknown as AiDecisionCheckpointV1;
    // Keep the historical prohibition on new remotes. The current native
    // contract admits a funded Hostile Takeover in the existing protected r1.
    checkpoint.expectation = {
      ...checkpoint.expectation,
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
    const initial = checkpoint.engine.testOnlyGameState;
    initial.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    expect(validateGameState(initial).errors).toEqual([]);
    expect(result.input.playerView.own).toMatchObject({
      credits: 4,
      clicks: 2,
      agendaPoints: 4,
    });
    const { action, root, executor, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.score_agenda", executor: "corp.score_agenda" },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(plan.selectionAuthority).toBe("turn_plan_commitment");
    expect(action).toMatchObject({
      type: "install_card",
      costs: [{ clicks: 1 }],
      payload: {
        serverId: "r1",
        placement: "root",
        agendaInstallScoreHorizonQuoteComplete: true,
        agendaInstallScoreHorizonQuoteCardId: action.source,
        agendaInstallScoreHorizonQuoteTargetServerId: "r1",
        agendaInstallScoreHorizonQuoteExpiresAtStateVersion:
          initial.stateVersion,
        agendaInstallScoreHorizonQuoteAdvancementRequirement: 3,
        agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: 1,
        agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: 2,
        agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: 3,
      },
      corpScoreDevelopmentQuote: {
        complete: true,
        actionId: action.actionId,
        stateVersion: initial.stateVersion,
        agendaCardId: action.source,
        targetServerId: "r1",
        before: { credits: 4, clicks: 2, agendaPoints: 4, advancement: 0 },
        after: { credits: 3, clicks: 0, agendaPoints: 4, advancement: 1 },
        outcome: {
          kind: "conditional_next_corp_turn",
          advancementRemaining: 2,
          flexibleClicks: 3,
        },
      },
    });
    const project = (root.moduleState as ScoreState).signal;
    expect(project).toMatchObject({
      agendaDefinitionId: 415,
      agendaInstanceId: action.source,
      serverId: "r1",
      phase: "install_agenda",
      feasible: true,
      routeAssessment: "corp_engine_certified_mature_remote_score_install",
      fundingMilestone: {
        targetCredits: 3,
        observedCredits: 4,
        remainingGap: 0,
      },
      protectionNeed: {
        parentProjectId: project.projectId,
        targetServerId: "r1",
        observedAtStateVersion: initial.stateVersion,
        agendaInstallProtection: {
          actionId: action.actionId,
          observedAtStateVersion: initial.stateVersion,
          assessment: {
            knowledge: "known",
            fundedProtection: true,
            creditsAfterDefense: 4,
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
    // The competing sprawl is still legal; the plan must choose the mature
    // existing fort instead of making that alternative impossible in the test.
    expect(
      result.input.legalActions.some(
        (candidate) =>
          candidate.type === "install_card" &&
          candidate.payload?.serverId === "new_remote",
      ),
    ).toBe(true);
    const agenda = action.source;
    let after = applyNativeDecision(initial, "corp", result.decision!);
    expect(after.corp).toMatchObject({ credits: 4, clicks: 1 });
    expect(after.cardInstances[agenda]).toMatchObject({
      advancementCounters: 0,
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    });
    const currentInput = () =>
      buildAiDecisionInput(after, "corp", {
        ownDeckSnapshot: checkpoint.deckSnapshot,
        difficulty: checkpoint.difficulty,
        profileId: checkpoint.profileId,
        actionNumber: after.stateVersion,
        eventTail: after.eventLog,
      });
    const advance = () => {
      const input = currentInput();
      const next = currentNativeDecision(input);
      const bound = expectCurrentPlanBinding(input, next.decision, {
        root: "corp.score_agenda",
      });
      expect(bound.root.instanceId).toBe(root.instanceId);
      expect(next.action).toMatchObject({
        type: "advance_card",
        source: agenda,
        costs: [{ clicks: 1, credits: 1 }],
      });
      after = applyNativeDecision(after, "corp", next.decision);
    };
    advance();
    expect(after.corp).toMatchObject({ credits: 3, clicks: 0 });
    expect(after.cardInstances[agenda]!.advancementCounters).toBe(1);
    expect(validateGameState(after).errors).toEqual([]);

    // Controlled opponent-turn handoff: current protection is independently
    // certified above; this continuation proves the native scoring result.
    after = applyFixtureAction(after, "corp", (a) => a.type === "end_turn");
    after = applyFixtureAction(after, "runner", (a) => a.type === "end_turn");
    after = applyFixtureAction(
      after,
      "corp",
      (a) => a.type === "mandatory_draw",
    );
    for (let counters = 2; counters <= 3; counters++) {
      advance();
      expect(after.cardInstances[agenda]!.advancementCounters).toBe(counters);
      expect(after.corp.credits).toBe(4 - counters);
    }
    const ready = currentInput();
    const score = currentNativeDecision(ready);
    const bound = expectCurrentPlanBinding(ready, score.decision, {
      root: "corp.score_agenda",
    });
    expect(bound.root.instanceId).toBe(root.instanceId);
    expect(score.action).toMatchObject({
      type: "score_agenda",
      source: agenda,
    });
    after = applyNativeDecision(after, "corp", score.decision);
    expect(after.corp.scoreArea).toContain(agenda);
    // Finish the private blind response before expecting the agenda payout.
    expect(after.pendingChoice).toMatchObject({
      source: "scored_agenda.runner_bonus_response",
      side: "runner",
      sourceCardDefinitionId: after.cardInstances[agenda]!.definitionId,
      options: [{ id: "pass" }],
    });
    after = applyFixtureChoice(after, "runner", "pass");
    expect(getPlayerView(after, "corp").own).toMatchObject({
      agendaPoints: 5,
      credits: 6,
      clicks: 1,
    });
    expect(after.corp.servers.map((server) => server.id)).toEqual(
      initial.corp.servers.map((server) => server.id),
    );
    expect(validateGameState(after).errors).toEqual([]);
    expectNativeReplay(initial, after);
  });

  it("funds a real one-credit shortfall before installing in the mature remote", () => {
    const checkpoint = structuredClone(
      avoidStaleRemoteJson,
    ) as unknown as AiDecisionCheckpointV1;
    const initial = checkpoint.engine.testOnlyGameState;
    // Preserve the same hand, protection and legal competing installations;
    // only current liquidity is below the three-credit score reserve.
    initial.corp.credits = 2;
    checkpoint.engine.stateHash = hashGameState(initial);
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    initial.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    expect(validateGameState(initial).errors).toEqual([]);
    const { action, root, executor, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.score_agenda", executor: "corp.economy" },
    );
    const project = (root.moduleState as ScoreState).signal;
    expect(project).toMatchObject({
      agendaDefinitionId: 415,
      serverId: "r1",
      phase: "install_agenda",
      fundingGap: 1,
      fundingMilestone: {
        targetCredits: 3,
        observedCredits: 2,
        remainingGap: 1,
      },
    });
    expect(action).toMatchObject({
      type: "gain_credit",
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { gainCreditsAmount: 1 },
    });
    expect(executor.parentNeedId).toBeDefined();
    expect(executor.parentNeedId).toBe(plan.priority?.parentNeedId);
    expect(plan.priority?.delegatedFromPlanInstanceId).toBe(root.instanceId);
    expect(
      result.input.legalActions.some(
        (candidate) =>
          candidate.type === "install_card" &&
          candidate.source === project.agendaInstanceId &&
          candidate.payload?.serverId === "r1",
      ),
    ).toBe(true);
    let after = applyNativeDecision(initial, "corp", result.decision!);
    expect(after.corp).toMatchObject({ credits: 3, clicks: 1 });
    const input = buildAiDecisionInput(after, "corp", {
      ownDeckSnapshot: checkpoint.deckSnapshot,
      difficulty: checkpoint.difficulty,
      profileId: checkpoint.profileId,
      eventTail: after.eventLog,
    });
    const install = currentNativeDecision(input);
    const bound = expectCurrentPlanBinding(input, install.decision, {
      root: "corp.score_agenda",
      executor: "corp.score_agenda",
    });
    expect(bound.root.instanceId).toBe(root.instanceId);
    expect(install.action).toMatchObject({
      type: "install_card",
      source: project.agendaInstanceId,
      payload: { serverId: "r1", placement: "root" },
    });
    after = applyNativeDecision(after, "corp", install.decision);
    expect(after.corp).toMatchObject({ credits: 3, clicks: 0 });
    expect(after.cardInstances[project.agendaInstanceId!]).toMatchObject({
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    });
    expect(after.corp.servers.map((server) => server.id)).toEqual(
      initial.corp.servers.map((server) => server.id),
    );
    expect(validateGameState(after).errors).toEqual([]);
    expectNativeReplay(initial, after);
  });
});

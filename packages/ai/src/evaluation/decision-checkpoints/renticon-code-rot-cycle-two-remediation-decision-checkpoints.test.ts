import {
  getPlayerView,
  hashGameState,
  validateGameState,
} from "@netgrid/engine";
import { afterEach, describe, expect, it } from "vitest";

import { apply as applyFixtureAction } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import contestableAdvanceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c2-01-contestable-advance-seed001-d344.json";
import scorelineOverbuildJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c2-02-scoreline-overbuild-seed001-d302.json";
import declinedRezContinueJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c2-03-declined-rez-continue-seed005-d109.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import {
  applyNativeDecision,
  currentNativeDecision,
  expectNativeReplay,
} from "./native-checkpoint-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);

const FIXTURES = [
  [
    "uses one bounded protection draw while HQ still has exact capacity",
    contestableAdvanceJson,
  ],
  [
    "continues a run when bad-publicity credits still fund the path",
    declinedRezContinueJson,
  ],
] as const;

describe("Rent-I-Con versus CODE ROT cycle-two remediation checkpoints", () => {
  it.each(FIXTURES)("%s", (_label, json) => {
    const result = runAiDecisionCheckpoint(fixture(json));
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("uses funded r1 instead of funding another fort or adding unfunded ICE", () => {
    const checkpoint = fixture(scorelineOverbuildJson);
    // Keep both historical ICE-install prohibitions. The current native r1
    // protection already covers Netwatch's five-credit score reserve.
    checkpoint.expectation = {
      ...checkpoint.expectation,
      acceptableActions: [
        { type: "install_card", sourceDefinitionId: 419, targetServerId: "r1" },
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
      credits: 7,
      clicks: 3,
      agendaPoints: 4,
    });
    const { action, root, executor, plan, portfolio } =
      expectCurrentPlanBinding(result.input, result.decision!, {
        root: "corp.score_agenda",
        executor: "corp.score_agenda",
      });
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
        agendaInstallScoreHorizonQuoteAdvancementRequirement: 5,
        agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: 2,
        agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: 3,
        agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: 3,
      },
      corpScoreDevelopmentQuote: {
        complete: true,
        actionId: action.actionId,
        stateVersion: initial.stateVersion,
        agendaCardId: action.source,
        targetServerId: "r1",
        before: { credits: 7, clicks: 3, agendaPoints: 4, advancement: 0 },
        after: { credits: 5, clicks: 0, agendaPoints: 4, advancement: 2 },
        outcome: {
          kind: "conditional_next_corp_turn",
          advancementRemaining: 3,
          flexibleClicks: 3,
        },
      },
    });
    const project = (root.moduleState as ScoreState).signal;
    expect(project).toMatchObject({
      agendaDefinitionId: 419,
      agendaInstanceId: action.source,
      serverId: "r1",
      phase: "install_agenda",
      feasible: true,
      routeAssessment: "corp_engine_certified_mature_remote_score_install",
      fundingMilestone: {
        targetCredits: 5,
        observedCredits: 7,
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
            totalSelectedRezCost: 0,
            creditsAfterDefense: 7,
            totalScoreReserveCredits: 5,
            preservesScoreCreditReserve: true,
            protection: {
              protectsScore: true,
              runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
            },
          },
        },
      },
    });
    // The old two-credit need is still real for the same agenda in r2. It
    // must not block an already funded route through the protected r1.
    const unfunded = portfolio.instances
      .filter((entry) => entry.moduleId === "corp.score_agenda")
      .map((entry) => (entry.moduleState as ScoreState).signal)
      .find(
        (signal) =>
          signal.agendaInstanceId === action.source && signal.serverId === "r2",
      );
    expect(unfunded).toMatchObject({
      feasible: false,
      fundingGap: 2,
      routeAssessment: "corp_ready_score_sibling_dominates_preparation",
      evidenceCode: `corp_ready_score_sibling_dominates_preparation:${project.projectId}`,
      protectionNeed: {
        targetServerId: "r2",
        observedAtStateVersion: initial.stateVersion,
        agendaInstallProtection: {
          observedAtStateVersion: initial.stateVersion,
          assessment: {
            knowledge: "known",
            fundedProtection: false,
            totalScoreReserveCredits: 5,
            minimumSatisfyingRezCost: 4,
            minimumSatisfyingRezCosts: [
              {
                iceDefinitionId: 464,
                credits: 4,
                source: "engine_rez_cost_quote",
              },
            ],
            minimumAdditionalCreditsToSatisfy: 2,
          },
        },
      },
    });
    // The competing fort still lacks two credits, but the funded install
    // consumes the available scoring window. No funding order for r2.
    expect(unfunded!.fundingMilestone).toBeUndefined();
    // Both historical overbuild alternatives remain legal. Their installation
    // alone costs five credits and would consume the live score reserve.
    for (const definitionId of [449, 463]) {
      const ice = initial.corp.hq.find(
        (cardId) =>
          initial.cardInstances[cardId]?.definitionId === definitionId,
      );
      expect(ice).toBeDefined();
      expect(
        result.input.legalActions.find(
          (candidate) =>
            candidate.type === "install_card" &&
            candidate.source === ice &&
            candidate.payload?.serverId === "r1",
        ),
      ).toMatchObject({
        costs: [{ clicks: 1, credits: 5 }],
        payload: { placement: "ice" },
      });
    }
    const agenda = action.source;
    let after = applyNativeDecision(initial, "corp", result.decision!);
    expect(after.corp).toMatchObject({ credits: 7, clicks: 2 });
    expect(after.cardInstances[agenda]).toMatchObject({
      advancementCounters: 0,
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    });
    const currentInput = () =>
      buildAiDecisionInput(after, "corp", {
        ownDeckSnapshot: checkpoint.deckSnapshot,
        difficulty: checkpoint.difficulty,
        profileId: checkpoint.profileId,
        eventTail: after.eventLog,
      });
    const advance = (counters: number) => {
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
      expect(after.cardInstances[agenda]!.advancementCounters).toBe(counters);
      expect(after.corp.credits).toBe(7 - counters);
    };
    advance(1);
    advance(2);
    expect(after.corp).toMatchObject({ credits: 5, clicks: 0 });
    expect(validateGameState(after).errors).toEqual([]);

    // Controlled opponent-turn handoff: the current protection is certified
    // above; this continuation checks actual advancement, scoring and replay.
    after = applyFixtureAction(after, "corp", (a) => a.type === "end_turn");
    after = applyFixtureAction(after, "runner", (a) => a.type === "end_turn");
    after = applyFixtureAction(
      after,
      "corp",
      (a) => a.type === "mandatory_draw",
    );
    for (let counters = 3; counters <= 5; counters++) advance(counters);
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
    expect(getPlayerView(after, "corp").own).toMatchObject({
      agendaPoints: 6,
      credits: 2,
      clicks: 0,
    });
    const board = (servers: typeof initial.corp.servers) =>
      servers.map(({ id, kind, ice, root }) => ({ id, kind, ice, root }));
    expect(board(after.corp.servers)).toEqual(board(initial.corp.servers));
    expect(validateGameState(after).errors).toEqual([]);
    expectNativeReplay(initial, after);
  });

  it("funds an actual score-reserve shortfall before installing in protected r1", () => {
    const checkpoint = fixture(scorelineOverbuildJson);
    const initial = checkpoint.engine.testOnlyGameState;
    // The same protected board still needs funding if even the cheapest
    // agenda's three-credit reserve exceeds the available cash.
    initial.corp.credits = 2;
    checkpoint.engine.stateHash = hashGameState(initial);
    checkpoint.expectation = {
      ...checkpoint.expectation,
      planExecution: {
        ...checkpoint.expectation.planExecution,
        requiredAssessmentEvidence: ["corp_score_protection_funding_gap:r1:1"],
      },
    };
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
      feasible: false,
      fundingGap: 1,
      fundingMilestone: {
        targetCredits: 3,
        observedCredits: 2,
        remainingGap: 1,
      },
      protectionNeed: {
        parentProjectId: project.projectId,
        observedAtStateVersion: initial.stateVersion,
        agendaInstallProtection: {
          observedAtStateVersion: initial.stateVersion,
          assessment: {
            knowledge: "known",
            fundedProtection: false,
            totalScoreReserveCredits: 3,
            minimumAdditionalCreditsToSatisfy: 1,
            preservesScoreCreditReserve: false,
            protection: {
              protectsScore: true,
              runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
            },
          },
        },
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
    expect(after.corp).toMatchObject({ credits: 3, clicks: 2 });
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
    expect(after.corp).toMatchObject({ credits: 3, clicks: 1 });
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

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

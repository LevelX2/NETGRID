import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import type { PunishState } from "../../corp/punish/punish-types";
import { isRemoteServerId } from "@netgrid/shared";
import { applyAction, hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import cp01Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-7bfe-01.json";
import cp02aJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-7bfe-02a.json";
import cp02bJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-7bfe-02b.json";
import cp03Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-7bfe-03.json";
import cp04Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-7bfe-04.json";
import cp05Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-7bfe-05.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import {
  expectConcealedRunnerFutureQuotesClosed,
  withPublicRunnerRigCompanion,
} from "./public-runner-rig-companion.test-support";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";

describe("match 7BFE exact decision checkpoints", () => {
  it.each([cp04Json, cp05Json])(
    "keeps concealed Runner background closed in capture $checkpointId",
    (json) => {
      expectConcealedRunnerFutureQuotesClosed(
        structuredClone(json) as unknown as AiDecisionCheckpointV1,
      );
    },
  );
  it.each([
    ["CP-7BFE-01 central protection", cp01Json],
    ["CP-7BFE-02a staged five-credit score campaign", cp02aJson],
    ["CP-7BFE-02b parent-bound score protection follow-up", cp02bJson],
    ["CP-7BFE-03 strategy-aware discard", cp03Json],
    [
      "CP-7BFE-05 directly protects pressured R&D instead of agenda-free HQ",
      cp05Json,
    ],
  ])("satisfies %s", (_label, json) => {
    const checkpoint = fixture(json);
    const result = expectCheckpointToPass(checkpoint);
    if (json === cp05Json) expectFifthRdLayer(checkpoint, result);
    if (json === cp02aJson || json === cp02bJson) {
      const { root, executor, action, plan } = expectCurrentPlanBinding(
        result.input,
        result.decision!,
        { root: "corp.score_agenda", executor: "corp.defend_servers" },
      );
      const { remote, agenda } = scorePosition(checkpoint);
      const project = (root.moduleState as ScoreState).signal;
      expect(project).toMatchObject({
        agendaDefinitionId: 408,
        agendaInstanceId: agenda,
        serverId: remote.id,
        phase: json === cp02aJson ? "install_agenda" : "advance_agenda",
        protectionNeed: {
          targetServerId: remote.id,
          observedAtStateVersion: result.input.playerView.stateVersion,
        },
      });
      expect(root.openNeedIds).toContain(project.protectionNeed!.needId);
      expect(executor.parentNeedId).toBe(project.protectionNeed!.needId);
      expect(plan.selectedStep?.needId).toBe(project.protectionNeed!.needId);
      expect(plan.assessmentEvidenceCodes).toContain(
        `score_plan_requires_effective_ice_draw:${project.projectId}:${remote.id}`,
      );
      expect(action).toMatchObject({
        type: "draw_card",
        source: "basic_action",
        costs: [{ clicks: 1 }],
      });
    }
  });

  it("retains the six-credit conversion while preserving the funded defense reserve", () => {
    const fixtureAtSix = mutateFixture(cp02aJson, (fixture) => {
      fixture.engine.testOnlyGameState.corp.credits = 6;
      fixture.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 521,
            targetServerId: "new_remote",
          },
        ],
      };
    });

    const result = expectCheckpointToPass(fixtureAtSix);
    const { remote, agenda } = scorePosition(fixtureAtSix);
    const { action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "corp.economy",
        target: { kind: "card", id: result.selectedAction!.source },
      },
    );
    expect(action).toMatchObject({
      costs: [{ clicks: 1 }],
      payload: { placement: "root" },
    });
    expect(corpSameTurnScoreConversionPaths(result.input)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          agendaCardId: agenda,
          sameTurnGuaranteed: true,
          creditsRequired: 6,
          clicksRequired: 3,
        }),
      ]),
    );
    const projects = residentPlanPortfolioSnapshot(result.input)!
      .instances.filter((p) => p.moduleId === "corp.score_agenda")
      .map((p) => (p.moduleState as ScoreState).signal)
      .filter((p) => p.agendaInstanceId === agenda && p.serverId === remote.id);
    expect(projects).toHaveLength(1);
    expect(projects[0]).toMatchObject({
      sameTurnCloseout: true,
      feasible: false,
      routeAssessment: "corp_same_turn_score_consumes_funded_defense_reserve",
    });
  });

  it("executes the same Corporate War route when its conditional payout restores the reserve", () => {
    const checkpoint = mutateFixture(cp02aJson, (fixture) => {
      // Six route credits leave the canonical twelve-credit payout threshold.
      fixture.engine.testOnlyGameState.corp.credits = 18;
      fixture.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 408,
          },
        ],
      };
    });
    expectCheckpointToPass(checkpoint);
  });

  it("funds Scorched Earth when Closed Accounts would remove zero credits", () => {
    const checkpoint = fixture(cp04Json);
    const state = checkpoint.engine.testOnlyGameState;
    expect(state.runner).toMatchObject({ credits: 0, tags: 1 });
    expect(state.corp).toMatchObject({ credits: 1, clicks: 3 });
    const result = expectCheckpointToPass(checkpoint);
    const { action, root, executor } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.punish_campaign", executor: "corp.economy" },
    );
    expect(action).toBe(currentOffer(result.input, "gain_credit"));
    expect(
      result.input.legalActions.some(
        (offer) =>
          offer.type === "play_operation" &&
          state.cardInstances[offer.source]?.definitionId === 497,
      ),
    ).toBe(true);
    const signal = (root.moduleState as PunishState).signal;
    expect(signal.sourceDefinitionIds).toEqual([514]);
    expect(signal.visibleTerminalProjection).toBe(false);
    const route = signal.routeContract!;
    expect(route).toMatchObject({
      quoteStateVersion: state.stateVersion,
      horizon: "fund",
      totalClicks: 1,
      totalCorpCredits: 3,
      fundingGap: 2,
      fundingActionIds: [action.actionId],
    });
    expect(executor).toMatchObject({
      parentInstanceId: root.instanceId,
      parentNeedId: route.fundingNeedId,
    });
    expect(result.decision!.evidence).toContain(
      `plan_assessment_evidence:corp_punish_route_selected:${route.routeId}`,
    );
  });

  it("funds development with a reusable fort when two clicks cannot cover Scorched Earth", () => {
    const checkpoint = mutateFixture(cp04Json, (current) => {
      current.engine.testOnlyGameState.corp.clicks = 2;
      current.expectation.planExecution!.requiredAssessmentEvidence = [
        "corp_engine_certified_basic_liquidity_development",
      ];
    });
    const result = expectCheckpointToPass(checkpoint);
    const { action } = expectCurrentPlanBinding(result.input, result.decision!, {
      root: "corp.economy",
      executor: "corp.economy",
    });
    expect(action).toBe(currentOffer(result.input, "gain_credit"));
  });

  it("stages ICE with two clicks when no fort can be reused", () => {
    const checkpoint = mutateFixture(cp04Json, (current) => {
      const state = current.engine.testOnlyGameState;
      state.corp.clicks = 2;
      const fort = state.corp.servers.find((s) => s.id === "r1")!;
      const archives = state.corp.servers.find((s) => s.id === "archives")!;
      expect(fort.root).toHaveLength(0);
      for (const id of fort.ice) {
        state.cardInstances[id]!.zone = {
          side: "corp",
          zone: "serverIce",
          serverId: "archives",
        };
        archives.ice.push(id);
      }
      state.corp.servers = state.corp.servers.filter((s) => s !== fort);
    });
    checkpoint.expectation = {
      ...checkpoint.expectation,
      acceptableActions: [
        {
          type: "install_card",
          sourceDefinitionId: 491,
          targetServerId: "new_remote",
        },
      ],
      planExecution: {
        acceptablePlanKinds: ["corp.defend_servers"],
        acceptableCapabilities: ["improve_remote_protection_path"],
      },
    };
    const result = expectCheckpointToPass(checkpoint);
    expect(
      result.decision?.evidence?.some((code) =>
        code.startsWith(
          "plan_assessment_evidence:corp_layered_remote_ice_staging:",
        ),
      ),
    ).toBe(true);
  });

  it("executes the currently quoted Closed Accounts payoff before background remote staging", () => {
    const fixtureWithCredits = mutateFixture(cp04Json, (fixture) => {
      fixture.engine.testOnlyGameState.runner.credits = 3;
      fixture.expectation = {
        acceptableActions: [
          {
            type: "play_operation",
            sourceDefinitionId: 497,
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.execute_punish_sequence"],
        },
      };
    });

    const result = expectCheckpointToPass(fixtureWithCredits);
    const before = structuredClone(fixtureWithCredits.engine.testOnlyGameState);
    before.eventLog = structuredClone(fixtureWithCredits.engine.eventPrefix);
    const applied = applyAction(before, {
      matchId: before.matchId,
      side: "corp",
      actionId: result.decision!.actionId!,
      clientKnownStateVersion: before.stateVersion,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw Error(JSON.stringify(applied.error));
    expect(before.runner.credits).toBe(3);
    expect(applied.state.runner.credits).toBe(0);
  });

  it("uses the earlier action for measurable R&D protection", () => {
    const earlierWindow = mutateFixture(cp05Json, (fixture) => {
      fixture.engine.testOnlyGameState.corp.clicks = 2;
      fixture.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 456,
            targetServerId: "rd",
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.defend_servers"],
          acceptableCapabilities: ["allocate_server_defense"],
          requiredAssessmentEvidence: [
            "engine_certified_global_defense_access_probability_reduced",
          ],
        },
      };
    });

    expectFifthRdLayer(earlierWindow, expectCheckpointToPass(earlierWindow));
  });

  it("keeps I Got a Rock when its agenda-point prerequisite is live", () => {
    const enabledPayoff = mutateFixture(cp03Json, (fixture) => {
      const state = fixture.engine.testOnlyGameState;
      const agendaId = state.runner.scoreArea.shift();
      if (!agendaId)
        throw new Error("Missing captured agenda for counterprobe");
      state.corp.scoreArea.push(agendaId);
      state.cardInstances[agendaId] = {
        ...state.cardInstances[agendaId]!,
        owner: "corp",
        controller: "corp",
        zone: { side: "corp", zone: "scoreArea" },
        faceup: true,
      };
      state.runner.tags = 2;
      fixture.expectation = {
        discardChoice: {
          mustRetainDefinitionIds: [539],
        },
      };
    });

    expectCheckpointToPass(enabledPayoff);
  });
});

function scorePosition(checkpoint: AiDecisionCheckpointV1) {
  const state = checkpoint.engine.testOnlyGameState;
  const remotes = state.corp.servers.filter(
    (s) => isRemoteServerId(s.id) && s.ice.length === 2,
  );
  expect(remotes).toHaveLength(1);
  const remote = remotes[0]!;
  const agendas = [...state.corp.hq, ...remote.root].filter(
    (id) => state.cardInstances[id]?.definitionId === 408,
  );
  expect(agendas).toHaveLength(1);
  return { remote, agenda: agendas[0]! };
}

function expectFifthRdLayer(
  checkpoint: AiDecisionCheckpointV1,
  result: ReturnType<typeof runAiDecisionCheckpoint>,
) {
  const before = structuredClone(checkpoint.engine.testOnlyGameState);
  before.eventLog = structuredClone(checkpoint.engine.eventPrefix);
  const rd = before.corp.servers.find((s) => s.id === "rd")!;
  expect(rd.ice).toHaveLength(4);
  const { action } = expectCurrentPlanBinding(result.input, result.decision!, {
    root: "corp.defend_servers",
    executor: "corp.defend_servers",
  });
  // Both copies in HQ are equivalent. The transition must install the chosen one.
  const copies = before.corp.hq.filter(
    (id) => before.cardInstances[id]?.definitionId === 456,
  );
  expect(copies).toHaveLength(2);
  expect(copies).toContain(action.source);
  expect(action).toMatchObject({
    type: "install_card",
    costs: [{ clicks: 1, credits: 4 }],
    payload: {
      serverId: "rd",
      placement: "ice",
      cardId: action.source,
      postInstallRezQuoteCardId: action.source,
      postInstallRezQuoteFinalCredits: 0,
    },
  });
  const applied = applyAction(before, {
    matchId: before.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: before.stateVersion,
  });
  if (!applied.ok) throw Error(applied.error.message);
  expect(applied.state.corp.servers.find((s) => s.id === "rd")!.ice).toEqual([
    ...rd.ice,
    action.source,
  ]);
  expect(applied.state.corp.hq).toEqual(
    before.corp.hq.filter((id) => id !== action.source),
  );
  expect(applied.state.corp.credits).toBe(before.corp.credits - 4);
  expect(applied.state.corp.clicks).toBe(before.corp.clicks - 1);
}

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
  );
  return value === cp04Json || value === cp05Json
    ? withPublicRunnerRigCompanion(checkpoint)
    : checkpoint;
}

function mutateFixture(
  value: unknown,
  mutation: (fixture: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const result = fixture(value);
  mutation(result);
  result.engine.stateHash = hashGameState(result.engine.testOnlyGameState);
  return result;
}

function expectCheckpointToPass(
  fixture: AiDecisionCheckpointV1,
): ReturnType<typeof runAiDecisionCheckpoint> {
  const result = runAiDecisionCheckpoint(fixture);
  expect(result.ok, result.message).toBe(true);
  return result;
}

import { terminalLayerImpact } from "../../corp/defense/corp-terminal-agenda-defense";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { applyAction } from "@netgrid/engine";

import scoredOnlyTimingJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3bb14-01-scored-only-tag-timing-d39.json";
import realisticScoreHorizonJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3bb14-02-realistic-score-horizon-d40.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import {
  expectConcealedRunnerFutureQuotesClosed,
  withPublicRunnerRigCompanion,
  hqFundingCompanion,
} from "./public-runner-rig-companion.test-support";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import { scoringWindowPostRezProtectionAssessment } from "../../runtime/corp-scoreline/semantic-runtime-corp-scoring-window-runner-pressure";

describe("match 3bb14 Corp remediation decision checkpoints", () => {
  it.each([scoredOnlyTimingJson, realisticScoreHorizonJson])(
    "keeps the concealed Runner capture $checkpointId unquoted",
    (json) => {
      expectConcealedRunnerFutureQuotesClosed(
        structuredClone(json) as unknown as AiDecisionCheckpointV1,
      );
    },
  );
  it("looks for HQ defense when the staged breaker can be installed", () => {
    const checkpoint = fixture(scoredOnlyTimingJson);
    checkpoint.expectation.acceptableActions = [{ type: "draw_card" }];
    checkpoint.expectation.planExecution = {
      ...checkpoint.expectation.planExecution,
      acceptablePlanKinds: ["corp.defend_servers"],
      acceptableCapabilities: ["allocate_server_defense"],
    };
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    expect(result.input.playerView.opponent.credits).toBe(5);
    const { plan } = expectCurrentPlanBinding(result.input, result.decision!, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    expect(plan.assessmentEvidenceCodes).toContain(
      "corp_missing_concrete_defense_draw:hq",
    );
  });

  it("funds terminal HQ defense while keeping both agendas and the independent Kali protection need open", () => {
    const checkpoint = hqFundingCompanion(
      bindHistoricalRunEventCadence(
        structuredClone(
          scoredOnlyTimingJson,
        ) as unknown as AiDecisionCheckpointV1,
      ),
    );
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    const { root, executor, action, plan, portfolio } =
      expectCurrentPlanBinding(result.input, result.decision!, {
        root: "corp.defend_servers",
        executor: "corp.economy",
      });
    const view = result.input.playerView;
    const hq = view.servers.find((s) => s.id === "hq")!;
    const blocker = hq.ice[0]!;
    expect(blocker).toMatchObject({
      definitionId: 471,
      rezzed: false,
      effectiveRezCostQuote: { complete: true, finalCredits: 5 },
    });
    expect(view.own).toMatchObject({ credits: 3, clicks: 2 });
    const need = executor.parentNeedId;
    expect(need).toBeDefined();
    expect(root.openNeedIds).toContain(need);
    expect(root.moduleState).toMatchObject({
      signals: expect.arrayContaining([
        expect.objectContaining({
          defenseId: need,
          phase: "fund_rez_reserve",
          serverId: hq.id,
          sourceDefinitionIds: [blocker.definitionId],
        }),
      ]),
    });
    expect(plan.selectedPlan).toMatchObject({
      moduleId: "corp.economy",
      instanceId: executor.instanceId,
      parentInstanceId: root.instanceId,
      parentNeedId: need,
    });
    expect(plan.selectedStep?.needId).toBe(need);
    expect(action).toMatchObject({
      type: "gain_credit",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    const evidence = `corp_terminal_central_rez_reserve_required:hq:${blocker.instanceId}:gap_2`;
    expect(executor.moduleState).toMatchObject({
      signal: {
        kind: "parent_funding",
        gap: 2,
        parentPlanInstanceId: root.instanceId,
        parentNeedId: need,
        incrementalDefenseReserve: {
          targetCredits: 5,
          serverId: hq.id,
          iceInstanceId: blocker.instanceId,
        },
        fundingRouteAssessment: {
          headActionId: action.actionId,
          fundingProgress: { targetCredits: 5, projectedCredits: 5 },
        },
        evidenceCode: evidence,
      },
    });
    expect(plan.assessmentEvidenceCodes).toContain(evidence);
    expect(result.decision!.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P2",
        `plan_priority_delegated_from:${root.instanceId}`,
      ]),
    );

    const agendas = view.own.gripOrHq.filter((c) => c.type === "agenda");
    expect(agendas).toHaveLength(2);
    const kali = agendas.find((c) => c.definitionId === 429)!;
    const remote = view.servers.find((s) =>
      s.root.some((c) => c.definitionId === 583),
    )!;
    const projects = portfolio.instances
      .filter((p) => p.moduleId === "corp.score_agenda")
      .map((p) => (p.moduleState as ScoreState).signal);
    expect(projects).toContainEqual(
      expect.objectContaining({
        agendaInstanceId: kali.instanceId,
        serverId: remote.id,
        phase: "install_agenda",
        protectionNeed: expect.objectContaining({ targetServerId: remote.id }),
      }),
    );
    expect(
      portfolio.instances.some((p) => p.moduleId === "corp.ambush_and_bluff"),
    ).toBe(true);

    const state = structuredClone(checkpoint.engine.testOnlyGameState);
    state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    const after = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!after.ok) throw Error(after.error.message);
    expect(after.state.corp).toMatchObject({ credits: 4, clicks: 1 });
    expect(after.state.corp.hq).toEqual(state.corp.hq);
    expect(after.state.corp.servers).toEqual(state.corp.servers);
  });

  it("funds HQ protection when another Shock.r cannot reduce R&D access", () => {
    const checkpoint = fixture(realisticScoreHorizonJson);
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.defend_servers", executor: "corp.economy" },
    );
    const hq = result.input.playerView.servers.find((s) => s.id === "hq")!;
    const blocker = hq.ice[0]!;
    expect(blocker).toMatchObject({
      definitionId: 471,
      rezzed: false,
      effectiveRezCostQuote: { complete: true, finalCredits: 5 },
    });
    expect(plan.priority?.effectiveClass).toBe("P2");
    expect(action.type).toBe("gain_credit");
    expect(root.openNeedIds).toContain(executor.parentNeedId);
    expect(executor.moduleState).toMatchObject({
      signal: {
        kind: "parent_funding",
        gap: 2,
        parentPlanInstanceId: root.instanceId,
        incrementalDefenseReserve: {
          targetCredits: 5,
          serverId: hq.id,
          iceInstanceId: blocker.instanceId,
        },
      },
    });
    expect(plan.assessmentEvidenceCodes).toContain(
      `corp_terminal_central_rez_reserve_required:hq:${blocker.instanceId}:gap_2`,
    );
    const state = structuredClone(checkpoint.engine.testOnlyGameState);
    state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    const rd = state.corp.servers.find((s) => s.id === "rd")!;
    expect(rd.ice).toHaveLength(1);
    expect(state.cardInstances[rd.ice[0]!]).toMatchObject({
      definitionId: 457,
      rezzed: true,
    });
    const shock = state.corp.hq.find(
      (id) => state.cardInstances[id]?.definitionId === 480,
    )!;
    const alternative = result.input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === shock &&
        a.payload?.serverId === "rd",
    )!;
    expect(terminalLayerImpact(result.input, "rd", alternative.actionId)).toBe(
      "no_reduction",
    );
    expect(alternative).toMatchObject({
      type: "install_card",
      source: shock,
      costs: [{ clicks: 1, credits: 1 }],
      payload: {
        placement: "ice",
        cardId: shock,
        serverId: "rd",
        postInstallRezQuoteCardId: shock,
        postInstallRezQuoteFinalCredits: 1,
      },
    });
    const after = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!after.ok) throw Error(after.error.message);
    expect(after.state.corp).toMatchObject({ credits: 4, clicks: 0 });
    expect(after.state.corp.hq).toEqual(state.corp.hq);
    expect(after.state.corp.servers).toEqual(state.corp.servers);
  });

  it("counts a public Shell-Traders breaker when it is reachable before scoring", () => {
    const result = runAiDecisionCheckpoint(fixture(realisticScoreHorizonJson));
    const remote = result.input.playerView.servers.find(
      (server) => server.id === "r1",
    );
    if (!remote) throw new Error("Missing captured scoring remote");

    const currentAccess = scoringWindowPostRezProtectionAssessment(
      result.input,
      remote,
    );
    const exposureAccess = scoringWindowPostRezProtectionAssessment(
      result.input,
      remote,
      3,
    );

    expect(currentAccess.runnerCanReachAccessNow).toBe(true);
    expect(currentAccess.evidence).toContain(
      "public_staged_breaker_install_credit_cost:2",
    );
    expect(exposureAccess.runnerCanReachAccessNow).toBe(true);
    expect(exposureAccess.visibleRunnerIcebreakerCount).toBe(1);
    expect(exposureAccess.evidence).toContain(
      "public_staged_breaker_used:true",
    );
    expect(exposureAccess.evidence).toContain(
      "public_staged_breaker_install_credit_cost:2",
    );

    const alreadyAtRunnerTurn = structuredClone(result.input);
    alreadyAtRunnerTurn.playerView.activeSide = "runner";
    const runnerTurnRemote = alreadyAtRunnerTurn.playerView.servers.find(
      (server) => server.id === "r1",
    );
    expect(
      scoringWindowPostRezProtectionAssessment(
        alreadyAtRunnerTurn,
        runnerTurnRemote,
      ).evidence,
    ).toContain("public_staged_breaker_install_credit_cost:3");
  });

  it("does not count the staged breaker without its visible install source", () => {
    const result = runAiDecisionCheckpoint(fixture(realisticScoreHorizonJson));
    const input = structuredClone(result.input);
    input.playerView.opponent.rig = (
      input.playerView.opponent.rig ?? []
    ).filter((card) => card.definitionId !== 388);
    const remote = input.playerView.servers.find(
      (server) => server.id === "r1",
    );
    if (!remote) throw new Error("Missing captured scoring remote");

    const exposureAccess = scoringWindowPostRezProtectionAssessment(
      input,
      remote,
      3,
    );

    expect(exposureAccess.runnerCanReachAccessNow).toBe(false);
    expect(exposureAccess.visibleRunnerIcebreakerCount).toBe(0);
    expect(exposureAccess.evidence).toContain(
      "public_staged_breaker_used:false",
    );
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
  );
  return withPublicRunnerRigCompanion(checkpoint);
}

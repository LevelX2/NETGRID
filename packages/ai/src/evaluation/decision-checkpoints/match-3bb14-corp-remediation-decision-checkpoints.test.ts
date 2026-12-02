import { describe, expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";

import scoredOnlyTimingJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3bb14-01-scored-only-tag-timing-d39.json";
import realisticScoreHorizonJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3bb14-02-realistic-score-horizon-d40.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import {
  expectConcealedRunnerFutureQuotesClosed,
  withPublicRunnerRigCompanion,
} from "./public-runner-rig-companion.test-support";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import { scoringWindowPostRezProtectionAssessment } from "../../runtime/corp-scoreline/semantic-runtime-corp-scoring-window-projection";

describe("match 3bb14 Corp remediation decision checkpoints", () => {
  it.each([scoredOnlyTimingJson, realisticScoreHorizonJson])(
    "keeps the concealed Runner capture $checkpointId unquoted",
    (json) => {
      expectConcealedRunnerFutureQuotesClosed(
        structuredClone(json) as unknown as AiDecisionCheckpointV1,
      );
    },
  );
  it.each([
    [
      "funds terminal HQ defense while keeping Kali protection open beside an independent ambush",
      scoredOnlyTimingJson,
      [
        "plan_priority_class:P2",
        "plan_priority_delegated_from:penw02zfrkklof54c2nuye5att",
      ],
    ],
    [
      "protects terminal central access before developing the slow Strike Force Kali score parent",
      realisticScoreHorizonJson,
      [
        "plan_priority_class:P2",
        "plan_module:corp.defend_servers",
        "plan_assessment_evidence:engine_certified_global_defense_access_probability_reduced",
      ],
    ],
  ] as const)("%s", (_label, json, requiredDecisionEvidence) => {
    const checkpoint = fixture(json);
    if (json === realisticScoreHorizonJson) {
      checkpoint.expectation.acceptableActions = [
        { actionId: "cc.c2yt.rd.c2yt.1" },
      ];
      checkpoint.expectation.planExecution = {
        acceptablePlanKinds: ["corp.defend_servers"],
        acceptableCapabilities: ["allocate_server_defense"],
        requiredAssessmentEvidence: [
          "engine_certified_global_defense_access_probability_reduced",
        ],
      };
    }
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    for (const evidence of requiredDecisionEvidence) {
      expect(result.decision?.evidence).toContain(evidence);
    }
  });

  it("keeps both agendas in HQ and the current score-maturity support bound after terminal-defense funding", () => {
    const checkpoint = fixture(scoredOnlyTimingJson);
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    const portfolio =
      result.decision?.decisionDebug?.planFirstDecision?.portfolio;
    expect(portfolio).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "corp.score_agenda",
          instanceId: "p1rgdikfrnp3ndp5yeqlx1qdaa",
          openNeedIds: expect.arrayContaining(["score-support:agenda:c2nh:r1"]),
          evidenceCodes: expect.arrayContaining([
            "corp_near_matchpoint_remote_maturity_required:r1",
          ]),
        }),
        expect.objectContaining({
          moduleId: "corp.economy",
          parentInstanceId: "p1rgdikfrnp3ndp5yeqlx1qdaa",
          parentNeedId: "score-support:agenda:c2nh:r1",
        }),
        expect.objectContaining({
          moduleId: "corp.ambush_and_bluff",
          phase: "install",
          viability: "ready",
        }),
      ]),
    );
    const state = structuredClone(checkpoint.engine.testOnlyGameState);
    state.eventLog = checkpoint.engine.eventPrefix.map((event) => ({
      ...event,
    }));
    const actionId = result.decision?.actionId;
    if (!actionId) throw new Error("Missing checkpoint action");
    const after = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!after.ok) throw new Error(after.error.message);
    expect(after.state.corp.credits).toBe(state.corp.credits + 1);
    expect(after.state.corp.hq).toEqual(state.corp.hq);
    expect(after.state.corp.servers).toEqual(state.corp.servers);
  });

  it("keeps the native terminal HQ reserve ahead of the independent Score funding need", () => {
    const checkpoint = fixture(scoredOnlyTimingJson);
    checkpoint.expectation = {
      acceptableActions: [{ actionId: "cb" }],
      planExecution: {
        acceptablePlanKinds: ["corp.economy"],
        acceptableCapabilities: ["develop_or_convert_corp_economy"],
        requiredAssessmentEvidence: [
          "corp_terminal_central_rez_reserve_required:hq:c2wt:gap_2",
        ],
      },
    };
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    expect(result.decision?.evidence).toContain("plan_priority_class:P2");
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    ).toBe("penw02zfrkklof54c2nuye5att");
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
  if (value === scoredOnlyTimingJson)
    checkpoint.expectation.planExecution = {
      acceptablePlanKinds: ["corp.economy"],
      acceptableCapabilities: ["develop_or_convert_corp_economy"],
      requiredAssessmentEvidence: [
        "corp_terminal_central_rez_reserve_required:hq:c2wt:gap_2",
      ],
    };
  return withPublicRunnerRigCompanion(checkpoint);
}

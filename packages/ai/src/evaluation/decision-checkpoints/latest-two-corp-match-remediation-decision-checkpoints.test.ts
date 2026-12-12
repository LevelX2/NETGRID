import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import convertScorelineJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-a759-01-convert-protected-scoreline-d45.json";
import keepScoreRemoteOpenJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-a759-02-keep-score-remote-root-open-d55.json";
import minimizeAgendaRiskJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-8107-01-minimize-contested-agenda-risk-d27.json";
import startMatchpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-8107-02-start-protected-matchpoint-d110.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import {
  expectConcealedRunnerFutureQuotesClosed,
  withPublicRunnerRigCompanion,
} from "./public-runner-rig-companion.test-support";

describe("latest two Corp matches remediation decision checkpoints", () => {
  it("keeps the original concealed Runner background unquoted", () => {
    const original = structuredClone(
      convertScorelineJson,
    ) as unknown as AiDecisionCheckpointV1;
    expectConcealedRunnerFutureQuotesClosed(original);
    expectCheckpointToPass(original);
  });
  it.each([
    [
      "allocates funded central defense before remote score preparation",
      convertScorelineJson,
    ],
    [
      "keeps the only protected score remote root open",
      keepScoreRemoteOpenJson,
    ],
    [
      "takes the currently certified comparable contested score window",
      minimizeAgendaRiskJson,
    ],
    [
      "honors terminal central defense before a protected matchpoint sibling",
      startMatchpointJson,
    ],
  ])("%s", (_label, json) => {
    const checkpoint = fixture(json);
    if (json === convertScorelineJson) {
      checkpoint.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            targetServerId: "rd",
            sourceDefinitionId: 448,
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
    }
    const result = runAiDecisionCheckpoint(checkpoint);
    if (json === startMatchpointJson) expectHeadquartersLayer(result);
    if (json === keepScoreRemoteOpenJson) {
      const matching = result.input.playerView.own.gripOrHq.filter(
        (c) => c.definitionId === 415,
      );
      expect(matching).toHaveLength(1);
      const agenda = matching[0]!;
      expect(result.decision?.evidence).toContain(
        `plan_assessment_evidence:score_plan_requires_effective_ice_draw:agenda:${agenda.instanceId}:r1:r1`,
      );
    }
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("stages score protection while the rich runner can contest it", () => {
    const checkpoint = mutateFixture(convertScorelineJson, (fixture) => {
      fixture.engine.testOnlyGameState.runner.credits = 30;
      // The public rich-Runner control quotes the installed remote from a
      // fully rezzed current board, rather than inventing its joint rez path.
      const state = fixture.engine.testOnlyGameState;
      for (const id of state.corp.servers.find((server) => server.id === "r1")!
        .ice) {
        state.cardInstances[id]!.rezzed = true;
        state.cardInstances[id]!.faceup = true;
      }
      fixture.source.kind = "synthetic_companion";
      fixture.source.findingId = "LATEST-CORP-A1-RICH-RUNNER-CONTROL";
      fixture.expectation = {
        acceptableActions: [
          {
            type: "draw_card",
          },
        ],
        forbiddenActions: [
          {
            type: "install_card",
            sourceDefinitionId: 415,
          },
          {
            type: "install_card",
            sourceDefinitionId: 405,
          },
        ],
      };
    });

    expectCheckpointToPass(checkpoint);
  });

  it("does not force central support or a blind draw when no agenda can use the remote", () => {
    const checkpoint = mutateFixture(keepScoreRemoteOpenJson, (fixture) => {
      const state = fixture.engine.testOnlyGameState;
      const agendas = state.corp.hq.filter((cardId) => {
        const definitionId = state.cardInstances[cardId]?.definitionId;
        return definitionId !== undefined && A759_AGENDAS.has(definitionId);
      });
      state.corp.hq = state.corp.hq.filter(
        (cardId) => !agendas.includes(cardId),
      );
      state.corp.archives.push(...agendas);
      for (const cardId of agendas) {
        state.cardInstances[cardId] = {
          ...state.cardInstances[cardId]!,
          zone: { side: "corp", zone: "archives" },
          faceup: true,
          rezzed: false,
        };
      }
      fixture.source.kind = "synthetic_companion";
      fixture.source.findingId = "LATEST-CORP-A2-NO-AGENDA-CONTROL";
      fixture.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 577,
            targetServerId: "r1",
          },
        ],
        forbiddenActions: [{ type: "draw_card" }],
        planExecution: {
          acceptablePlanKinds: ["corp.punish_campaign"],
          acceptableCapabilities: ["punish_prepare"],
          requiredAssessmentEvidence: ["visible_prepare_action"],
        },
      };
    });

    expectCheckpointToPass(checkpoint);
  });

  it("still develops the remote when it is no longer contestable", () => {
    const checkpoint = mutateFixture(minimizeAgendaRiskJson, (fixture) => {
      const state = fixture.engine.testOnlyGameState;
      state.runner.credits = 0;
      // A zero pool alone still permits three public preparation credits.
      // This control leaves only the run action and therefore no preparation.
      state.runnerActionsPerTurnOverride = 1;
      state.corp.credits = 20;
      const remote = state.corp.servers.find((server) => server.id === "r1");
      if (!remote) throw new Error("Missing agenda-risk control remote");
      for (const server of state.corp.servers) {
        if (server.id === remote.id) continue;
        const movedIce = [...server.ice];
        server.ice = [];
        remote.ice.push(...movedIce);
      }
      for (const iceId of remote.ice) {
        state.cardInstances[iceId] = {
          ...state.cardInstances[iceId]!,
          rezzed: true,
          zone: { side: "corp", zone: "serverIce", serverId: remote.id },
        };
      }
      fixture.source.kind = "synthetic_companion";
      fixture.source.findingId = "LATEST-CORP-B1-SAFE-REMOTE-CONTROL";
      fixture.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            targetServerId: "r1",
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.score_agenda"],
          acceptableCapabilities: ["install_score_agenda"],
          requiredAssessmentEvidence: [
            "corp_engine_certified_mature_remote_score_install:r1",
          ],
        },
        selectedScoreBreakdown: {
          forbiddenComponentKeys: ["corp_contested_agenda_point_risk"],
        },
      };
    });

    expectCheckpointToPass(checkpoint);
  });

  it("retains Data Raven's funded central-defense route without a competing Score material need", () => {
    const checkpoint = mutateFixture(convertScorelineJson, (fixture) => {
      const state = fixture.engine.testOnlyGameState;
      const agendas = state.corp.hq.filter((id) =>
        A759_AGENDAS.has(state.cardInstances[id]!.definitionId),
      );
      state.corp.hq = state.corp.hq.filter((id) => !agendas.includes(id));
      state.corp.rd.push(...agendas);
      for (const id of agendas)
        Object.assign(state.cardInstances[id]!, {
          zone: { side: "corp", zone: "rd" },
          faceup: false,
          rezzed: false,
        });
      fixture.source.kind = "synthetic_companion";
      fixture.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 448,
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
    expectCheckpointToPass(checkpoint);
  });

  it("keeps terminal central defense ahead of remote preparation below matchpoint", () => {
    const checkpoint = mutateFixture(startMatchpointJson, (fixture) => {
      const state = fixture.engine.testOnlyGameState;
      const scoredCardId = state.corp.scoreArea.find(
        (cardId) => state.cardInstances[cardId]?.definitionId === 418,
      );
      if (!scoredCardId) throw new Error("Missing matchpoint control agenda");
      state.corp.scoreArea = state.corp.scoreArea.filter(
        (cardId) => cardId !== scoredCardId,
      );
      state.corp.archives.push(scoredCardId);
      state.cardInstances[scoredCardId] = {
        ...state.cardInstances[scoredCardId]!,
        zone: { side: "corp", zone: "archives" },
        faceup: true,
        rezzed: false,
      };
      fixture.source.kind = "synthetic_companion";
      fixture.source.findingId = "LATEST-CORP-B2-NO-MATCHPOINT-CONTROL";
      fixture.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 443,
            targetServerId: "hq",
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.defend_servers"],
          acceptableCapabilities: ["allocate_server_defense"],
        },
      };
    });

    expectHeadquartersLayer(expectCheckpointToPass(checkpoint));
  });
});

const A759_AGENDAS = new Set([405, 415]);

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = structuredClone(value) as AiDecisionCheckpointV1;
  return value === convertScorelineJson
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

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  return result;
}
function expectHeadquartersLayer(
  result: ReturnType<typeof runAiDecisionCheckpoint>,
) {
  const action = result.selectedAction!;
  expect(action).toMatchObject({
    costs: [{ clicks: 1, credits: 1 }],
    payload: {
      placement: "ice",
      serverId: "hq",
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteFinalCredits: 7,
    },
  });
  expect(result.input.playerView.own.credits).toBe(6);
  expect(result.decision?.evidence).toContain(
    `plan_assessment_evidence:corp_terminal_central_additional_layer_staging:hq:${action.actionId}:rez_gap_2`,
  );
}

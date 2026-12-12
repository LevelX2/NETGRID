import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import avoidSuperiorNetBarriersJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f06f-01-avoid-unbounded-snb-score-install-d26.json";
import completeGvaScoreJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f06f-02-complete-gva-same-turn-score-d41.json";
import avoidEncryptionBreakthroughJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f06f-03-avoid-unbounded-encryption-score-install-d52.json";
import fundExistingRdDefenseJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f06f-04-fund-existing-rd-defense-before-seventh-layer-d102.json";
import unsafeCorporateWarJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-coup-selfplay-001.json";
import fundedRdLayerJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e6aca-08-avoid-unfunded-rd-overstack-d110.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match f06f Corp score and defense remediation checkpoints", () => {
  it.each([
    [
      "does not expose Superior Net Barriers without a bounded score horizon",
      avoidSuperiorNetBarriersJson,
    ],
    [
      "completes Genetics-Visionary Acquisition instead of taking free credits",
      completeGvaScoreJson,
    ],
    [
      "does not expose Encryption Breakthrough as immediate Runner matchpoint",
      avoidEncryptionBreakthroughJson,
    ],
  ])("passes the corrected historical behavior: %s", (_label, json) => {
    const result = runAiDecisionCheckpoint(fixture(json));

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("takes two certified campaign credits instead of searching for already installed R&D defense", () => {
    const checkpoint = fixture(fundExistingRdDefenseJson);
    checkpoint.expectation = {
      acceptableActions: [
        {
          type: "activated_card_ability",
          sourceDefinitionId: 521,
        },
      ],
      forbiddenActions: [
        {
          type: "install_card",
          sourceDefinitionId: 478,
          targetServerId: "rd",
        },
      ],
      planExecution: {
        acceptablePlanKinds: ["corp.economy"],
        acceptableCapabilities: ["develop_or_convert_corp_economy"],
        requiredAssessmentEvidence: [
          "corp_engine_certified_visible_card_payout:521",
        ],
      },
    };
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    expect(result.selectedAction?.payload?.gainCreditsAmount).toBe(2);
  });

  it("still starts a protected agenda line that can finish in the same turn", () => {
    const checkpoint = mutateFixture(unsafeCorporateWarJson, (value) => {
      value.engine.testOnlyGameState.corp.clicks = 4;
      value.engine.testOnlyGameState.corp.credits = 12;
      value.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 408,
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.score_agenda"],
          acceptableCapabilities: ["install_score_agenda"],
        },
      };
    });

    expectCheckpointToPass(checkpoint);
  });

  it("still permits a funded additional R&D layer against visible multiaccess", () => {
    const checkpoint = mutateFixture(fundedRdLayerJson, (value) => {
      const state = value.engine.testOnlyGameState;
      state.corp.credits = 20;
      // Quote only the newly installed source over an already rezzed fort.
      for (const id of state.corp.servers.find((server) => server.id === "rd")!
        .ice) {
        state.cardInstances[id]!.rezzed = true;
        state.cardInstances[id]!.faceup = true;
      }
      const interfaceId = state.runner.stack.find(
        (cardId) => state.cardInstances[cardId]?.definitionId === 351,
      );
      if (!interfaceId) throw new Error("Missing R&D Interface control card");
      state.runner.stack = state.runner.stack.filter(
        (cardId) => cardId !== interfaceId,
      );
      state.runner.rig.hardware.push(interfaceId);
      state.cardInstances[interfaceId] = {
        ...state.cardInstances[interfaceId]!,
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: false,
      };
      value.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 71,
            targetServerId: "rd",
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.defend_servers"],
          acceptableCapabilities: ["allocate_server_defense"],
        },
      };
    });

    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    expect(
      result.input.playerView.servers.find((s) => s.id === "rd")?.ice,
    ).toHaveLength(4);
    expect(result.selectedAction).toMatchObject({
      costs: [{ clicks: 1, credits: 4 }],
      payload: { placement: "ice" },
    });
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

function mutateFixture(
  value: unknown,
  mutation: (checkpoint: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const checkpoint = fixture(value);
  mutation(checkpoint);
  checkpoint.source.kind = "synthetic_companion";
  checkpoint.engine.stateHash = hashGameState(
    checkpoint.engine.testOnlyGameState,
  );
  return checkpoint;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
}

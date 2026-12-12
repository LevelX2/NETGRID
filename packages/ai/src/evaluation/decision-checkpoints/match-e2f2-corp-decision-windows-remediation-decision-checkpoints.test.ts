import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import declineZeroYieldDataWallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-01-decline-zero-yield-data-wall-rez.json";
import declineNegativeWallStaticJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-02-decline-negative-wall-static-rez.json";
import keepPositiveMenusRezJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-03-keep-positive-menus-rez.json";
import annualReviewsOverSaturatedCreditJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-04-annual-reviews-over-saturated-credit.json";
import keepPositiveRdWallRezJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-05-keep-positive-rd-wall-rez.json";
import rdBeforeEmptyHqProtectionJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-06-rd-before-empty-hq-protection.json";
import overtimeBeforeExtraHqLayerJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-07-overtime-before-extra-hq-layer.json";
import safeScorelineInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-08-safe-scoreline-install-has-no-exposure-penalty.json";
import safeScorelineAdvanceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-09-safe-scoreline-advance-has-no-exposure-penalty.json";
import safeScorelineSecondAdvanceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e2f2-10-safe-scoreline-second-advance-has-no-exposure-penalty.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match e2f2 Corp decision-window remediation checkpoints", () => {
  it.each([
    ["declines a zero-yield Data Wall rez", declineZeroYieldDataWallJson],
    [
      "rezzes Wall of Static for repeated tax despite a negative first-run exchange",
      declineNegativeWallStaticJson,
    ],
    [
      "rezzes Misleading Access Menus for certified qualitative encounter defense",
      keepPositiveMenusRezJson,
    ],
    [
      "keeps Overtime out of generic overflow without a bound follow-up line",
      annualReviewsOverSaturatedCreditJson,
    ],
    [
      "rezzes R&D Wall of Static for repeated tax against a funded visible breaker",
      keepPositiveRdWallRezJson,
    ],
    [
      "purges visible R&D-virus pressure before adding another R&D ICE",
      rdBeforeEmptyHqProtectionJson,
    ],
    [
      "starts the guaranteed Overtime scoreline before an extra HQ layer",
      overtimeBeforeExtraHqLayerJson,
    ],
    [
      "does not mark a safe scoreline install as exposed",
      safeScorelineInstallJson,
    ],
    [
      "does not mark the first safe scoreline advance as exposed",
      safeScorelineAdvanceJson,
    ],
    [
      "does not mark the second safe scoreline advance as exposed",
      safeScorelineSecondAdvanceJson,
    ],
  ])("%s", (_label, json) => {
    const result = runAiDecisionCheckpoint(fixture(json));

    expect(result.ok, `${result.code ?? "ok"}: ${result.message}`).toBe(true);
    if (json === keepPositiveMenusRezJson) {
      const pos = result.input.playerView.run?.position;
      if (pos?.kind !== "ice" || pos.serverId !== "rd")
        throw Error("Expected an R&D ICE approach");
      const ice = result.input.playerView.servers.find(
        (s) => s.id === pos.serverId,
      )!.ice[pos.iceIndex]!;
      expect(result.selectedAction).toMatchObject({
        source: ice.instanceId,
        costs: [{ credits: 0 }],
      });
      expect(result.decision?.evidence).toContain(
        `plan_assessment_evidence:engine_certified_ice_rez_qualitative_encounter_defense:rd:${result.selectedAction!.actionId}`,
      );
    }
    if (json === annualReviewsOverSaturatedCreditJson) {
      expect(result.decision?.evidence).toEqual(
        expect.arrayContaining([
          "plan_priority_class:P6",
          "plan_module:corp.economy",
          "plan_step_capability:develop_or_convert_corp_economy",
          "plan_assessment_evidence:corp_non_strategic_residual_capacity_use",
        ]),
      );
    }
  });

  it("does not route Annual Reviews after R&D has become empty", () => {
    const checkpoint = fixture(annualReviewsOverSaturatedCreditJson);
    checkpoint.source.kind = "synthetic_companion";
    const state = checkpoint.engine.testOnlyGameState;
    const movedCards = [...state.corp.rd];
    state.corp.rd = [];
    state.corp.archives.push(...movedCards);
    for (const cardId of movedCards) {
      state.cardInstances[cardId] = {
        ...state.cardInstances[cardId]!,
        zone: { side: "corp", zone: "archives" },
        faceup: true,
        rezzed: false,
      };
    }
    checkpoint.engine.stateHash = hashGameState(state);
    checkpoint.expectation = {
      contractKind: "correctness",
      forbiddenActions: [
        {
          type: "play_operation",
          sourceDefinitionId: 494,
        },
      ],
    };

    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code ?? "ok"}: ${result.message}`).toBe(true);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

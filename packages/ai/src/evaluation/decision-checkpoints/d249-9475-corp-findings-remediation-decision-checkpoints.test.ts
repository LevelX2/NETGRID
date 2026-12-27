import { describe, expect, it } from "vitest";
import { applyAction, hashGameState } from "@netgrid/engine";

import visibleAgendaRezD7Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d249-01-rez-visible-agenda-asp-d7.json";
import overtimeScoreD9Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9475-01-continue-overtime-score-d9.json";
import hardenRdOrDevelopAssetD43Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9475-02-harden-rd-or-develop-asset-d43.json";
import hardenRdOrDevelopAssetD47Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9475-03-harden-rd-or-develop-asset-d47.json";
import terminalDataWallRezD52Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9475-04-rez-data-wall-terminal-rd-d52.json";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { withPublicRunnerRigCompanion } from "./public-runner-rig-companion.test-support";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";

describe("d249 and 9475 Corp remediation checkpoints", () => {
  it.each([
    ["rezzes Asp for the visible agenda remote", visibleAgendaRezD7Json],
    ["uses Night Shift to find needed R&D defense", overtimeScoreD9Json],
    [
      "hardens pressured R&D or develops the installed counter asset at D43",
      hardenRdOrDevelopAssetD43Json,
    ],
    [
      "hardens terminally pressured R&D or develops the installed counter asset at D47",
      hardenRdOrDevelopAssetD47Json,
    ],
    ["rezzes Data Wall for terminal R&D access", terminalDataWallRezD52Json],
  ])("%s", (_label, json) => {
    const checkpoint =
      json === hardenRdOrDevelopAssetD47Json
        ? withPublicRunnerRigCompanion(fixture(json))
        : fixture(json);
    if (json === hardenRdOrDevelopAssetD47Json) {
      // Defense development competes here without an unrelated one-card HQ
      // overflow, which now has its own exact conversion owner.
      RealEngineFixtureBuilder.forState(
        checkpoint.engine.testOnlyGameState,
      ).withCorpHqSize(5);
      checkpoint.engine.stateHash = hashGameState(
        checkpoint.engine.testOnlyGameState,
      );
    }
    if (json === overtimeScoreD9Json) {
      checkpoint.expectation.acceptableActions = [
        {
          type: "play_operation", sourceDefinitionId: 507,
        },
      ];
    }
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    if (json === overtimeScoreD9Json) {
      const state = checkpoint.engine.testOnlyGameState;
      const next = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: result.decision!.actionId!,
        clientKnownStateVersion: state.stateVersion,
      });
      expect(next.ok).toBe(true);
      if (!next.ok) throw Error(JSON.stringify(next.error));
      expect(next.state.corp.credits).toBe(state.corp.credits + 2);
      expect(next.state.corp.clicks).toBe(state.corp.clicks - 1);
      expect(next.state.corp.hq).toHaveLength(state.corp.hq.length);
      expect(next.state.corp.rd).toHaveLength(state.corp.rd.length - 1);
    }
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

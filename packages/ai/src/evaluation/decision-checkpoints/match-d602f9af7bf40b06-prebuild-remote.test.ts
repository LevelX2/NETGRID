import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import d114CaptureJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d602f9af7bf40b06-01-prebuild-remote-d114.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildRemoteDoctrineProfile } from "../../remote-doctrine-profile";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type ReconstructedDecisionCapture = {
  schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1";
  provenance: "reconstructed_from_persisted_decision_sources";
  actor: "corp";
  stateVersion: number;
  stateHash: string;
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: {
    snapshotHashMatches: true;
    sideSafeInput: true;
    inputMatchesActor: true;
    inputMatchesStateVersion: true;
    legalActionSetMatchesHistoricalAudit: true;
    actorStateMatchesHistoricalSnapshot: true;
    publicEventPrefixComplete: true;
    deckConsumersMatchPersistedProjection: true;
    humanPrivateHandExcluded: true;
  };
};

const INSTALL_NERVE_LABYRINTH = "cc.c2wd.r2.c2wd.1";

describe("match d602f9af7bf40b06 strategic remote prebuild", () => {
  it("draws for missing HQ defense when no concrete installation remains", () => {
    const capture = structuredClone(
      d114CaptureJson,
    ) as unknown as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    const ice = new Set(
      capture.input.playerView.own.gripOrHq
        .filter((card) => card.type === "ice")
        .map((card) => card.instanceId),
    );
    capture.input.legalActions = capture.input.legalActions.filter(
      (action) => action.type !== "install_card" || !ice.has(action.source),
    );
    capture.input.ownRemoteDoctrineProfile = buildRemoteDoctrineProfile({
      ...(capture.input.ownDeckStrategyProfile
        ? { strategyProfile: capture.input.ownDeckStrategyProfile }
        : {}),
      ...(capture.input.ownDeckCapabilities
        ? { deckCapabilities: capture.input.ownDeckCapabilities }
        : {}),
      ...(capture.input.ownStrategicIntentState
        ? { strategicIntentState: capture.input.ownStrategicIntentState }
        : {}),
      plannerEffect: "plan_portfolio",
    });
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const decision = chooseAiAction(capture.input as AiDecisionInput);

    expect(decision.actionId).toBe("c8");
    expect(decision.decisionDebug?.planKind).toBe("corp.defend_servers");
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:allocate_server_defense",
        "plan_assessment_evidence:corp_missing_concrete_defense_draw:hq",
      ]),
    );
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan,
    ).toMatchObject({
      moduleId: "corp.defend_servers",
      instanceId:
        decision.decisionDebug!.planFirstDecision!.leafExecutorInstanceId,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.turnPlanning?.selectedLine?.phases.at(
        0,
      ),
    ).toMatchObject({
      rootPlanInstanceId:
        decision.decisionDebug!.planFirstDecision!.rootPlanInstanceId,
      rootModuleId: "corp.defend_servers",
      nodes: [{ semanticActionType: "draw.card" }],
    });
    expect(decision.actionId).not.toBe(INSTALL_NERVE_LABYRINTH);
  });

  it("funds current liquidity instead of adding ICE without a complete defense improvement", () => {
    const capture = structuredClone(
      d114CaptureJson,
    ) as unknown as ReconstructedDecisionCapture;
    capture.input = corpVisibleBoardCompanion(capture.input, {
      missingVisibility: "standard_installation",
    }).input;
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      capture.input,
      capture.input.ownDeckSnapshot!.deckSnapshotId,
      capture.runtime,
    );
    const decision = chooseAiAction(capture.input);
    const selected = capture.input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(selected).toMatchObject({
      type: "gain_credit",
      costs: [{ clicks: 1 }],
      payload: { gainCreditsAmount: 1 },
    });
    const hq = capture.input.playerView.servers.find((s) => s.id === "hq")!;
    expect(hq.ice.map((c) => c.title)).toEqual(["Nerve Labyrinth"]);
    expect(
      decision.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual(
      expect.objectContaining({
        ownerModuleId: "corp.defend_servers",
        evidenceCode:
          "corp_additional_central_ice_deferred_without_exact_route:hq",
      }),
    );
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });
});

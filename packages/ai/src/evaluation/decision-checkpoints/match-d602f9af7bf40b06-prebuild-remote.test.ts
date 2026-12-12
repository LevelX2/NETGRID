import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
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

const loadCapture = () =>
  readCompactReplay<ReconstructedDecisionCapture>(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-d602f9af7bf40b06-01-prebuild-remote-d114.json",
      import.meta.url,
    ),
  );

describe("match d602f9af7bf40b06 strategic remote prebuild", () => {
  it("draws for missing HQ defense when no concrete installation remains", () => {
    const capture = loadCapture();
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

    expect(decision.decisionDebug?.planKind).toBe("corp.defend_servers");
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:allocate_server_defense",
        "plan_assessment_evidence:corp_missing_concrete_defense_draw:hq",
      ]),
    );
    const { root, action } = expectCurrentPlanBinding(capture.input, decision, {
      root: "corp.defend_servers",
      target: { kind: "capability", id: "allocate_server_defense" },
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.turnPlanning?.selectedLine?.phases.at(
        0,
      ),
    ).toMatchObject({
      rootPlanInstanceId: root.instanceId,
      rootModuleId: "corp.defend_servers",
      nodes: [{ semanticActionType: "draw.card" }],
    });
    expect(action).toMatchObject({
      type: "draw_card",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
  });

  it.each([6, 7, 12])(
    "uses only actually funded central defense before extra remote staging: %i credits",
    (credits) => {
      const capture = loadCapture();
      capture.input.playerView.own.credits = credits;
      const model = corpVisibleBoardCompanion(capture.input, {
        missingVisibility: "standard_installation",
      });
      const before = structuredClone(model.state),
        input = model.input;
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        capture.runtime,
      );
      const decision = chooseAiAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      // The same HQ installation is legal on both sides of the funding boundary.
      const hqOffer = input.legalActions.find(
        (offer) =>
          offer.type === "install_card" &&
          offer.payload?.serverId === "hq" &&
          offer.payload.placement === "ice" &&
          offer.payload.postInstallRezQuoteFinalCredits === 6,
      );
      expect(hqOffer?.costs).toEqual([{ clicks: 1, credits: 1 }]);
      expectCurrentPlanBinding(input, decision, {
        root: "corp.defend_servers",
        executor: "corp.defend_servers",
      });
      if (credits === 6) {
        expect(action.type).toBe("draw_card");
      } else {
        expect(action).toMatchObject({
          type: "install_card",
          payload: { placement: "ice", serverId: credits === 7 ? "hq" : "rd" },
        });
        if (credits === 7) expect(action.actionId).toBe(hqOffer?.actionId);
      }
      if (!decision.actionId) throw Error("Missing current native action");
      const applied = applyAction(model.state, {
        matchId: model.state.matchId,
        side: "corp",
        actionId: decision.actionId,
        clientKnownStateVersion: model.state.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
      expect(applied.ok).toBe(true);
      if (!applied.ok) throw Error(JSON.stringify(applied.error));
      expect(validateGameState(applied.state).ok).toBe(true);
      if (action.type === "install_card") {
        expect(
          applied.state.corp.servers.find(
            (s) => s.id === action.payload?.serverId,
          )?.ice,
        ).toContain(action.source);
        expect(applied.state.corp.credits).toBe(
          before.corp.credits -
            action.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
        );
        expect(applied.state.corp.credits).toBeGreaterThanOrEqual(
          Number(action.payload?.postInstallRezQuoteFinalCredits),
        );
      } else {
        expect(applied.state.corp.hq).toHaveLength(before.corp.hq.length + 1);
        expect(applied.state.corp.credits).toBe(before.corp.credits);
      }
      const replay = replayEvents(
        before,
        applied.state.eventLog.filter(
          (e) => e.stateVersionAfter > before.stateVersion,
        ),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(applied.state));
    },
  );
});

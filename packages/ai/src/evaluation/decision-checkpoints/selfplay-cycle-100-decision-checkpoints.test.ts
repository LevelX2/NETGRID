import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";

import freeTraceIceRezJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-100-01-free-trace-ice-rez-d20.json";
import visibleArchivesWinJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-100-02-visible-archives-win-d209.json";
import {
  scoreCheckpoint,
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "../../corp/score/score-checkpoint.native.test-support";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { assessCorpIceLiquidation } from "../../corp/defense/corp-ice-liquidation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

import { bindExplicitZeroPublicStealQuotes } from "./synthetic-public-steal-quotes.test-support";

type ReconstructedDecisionCapture = {
  provenance: "reconstructed_from_persisted_decision_sources";
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

describe("selfplay cycle 100 decision checkpoints", () => {
  it("rezzes free current-encounter trace damage despite an incomplete hard-ETR quote", () => {
    const capture = structuredClone(
      freeTraceIceRezJson,
    ) as unknown as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    const view = capture.input.playerView;
    const run = view.run;
    expect(run).toMatchObject({
      attackedServerId: "rd",
      phase: "approach_ice",
    });
    if (run?.position?.kind !== "ice") throw Error("Expected approach to ICE");
    const { serverId, iceIndex } = run.position;
    expect(serverId).toBe(run.attackedServerId);
    const ice = view.servers.find((s) => s.id === serverId)!.ice[iceIndex]!;
    expect(ice).toMatchObject({
      rezzed: false,
      effectiveRezCostQuote: {
        cardId: ice.instanceId,
        expiresAtStateVersion: view.stateVersion,
        complete: true,
        finalCredits: 0,
      },
      effectivePostRezRunQuote: {
        cardId: ice.instanceId,
        targetServerId: serverId,
        expiresAtStateVersion: view.stateVersion,
        complete: false,
        reason: "on_rez_lifecycle_projection_required",
      },
    });
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const decision = chooseAiAction(capture.input);
    const { action, root, executor, plan } = expectCurrentPlanBinding(
      capture.input,
      decision,
      {
        root: "corp.defend_servers",
        target: { kind: "capability", id: "allocate_server_defense" },
      },
    );
    expect(action).toMatchObject({
      type: "rez_ice",
      source: ice.instanceId,
      timingPoint: "run.approach_ice",
      costs: [{ credits: 0 }],
    });
    expect(decision.decisionDebug?.planKind).toBe("corp.defend_servers");
    expect(executor.instanceId).toBe(root.instanceId);
    expect(plan.route?.actionType).toBe(action.type);
  });

  it("runs visible agenda Archives instead of classifying the selected route as inactive", () => {
    const capture = structuredClone<unknown>(
      visibleArchivesWinJson,
    ) as unknown as ReconstructedDecisionCapture;
    bindExplicitZeroPublicStealQuotes(capture.input, []);
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const archives = capture.input.playerView.servers.find(
      (server) => server.id === "archives",
    )!;
    expect(
      archives.root.some((card) => card.known && card.type === "agenda"),
    ).toBe(true);
    const decision = chooseAiAction(capture.input);
    const { action, root, executor, plan } = expectCurrentPlanBinding(
      capture.input,
      decision,
      {
        root: "runner.pressure_central",
        target: { kind: "server", id: archives.id },
      },
    );
    expect(action).toMatchObject({
      type: "start_run",
      payload: { serverId: archives.id },
    });
    expect(executor.instanceId).toBe(root.instanceId);
    expect(plan.route?.actionType).toBe(action.type);
  });

  it("keeps score funding bound without selling the last defense layer", () => {
    const p = scoreCheckpoint("cp-selfplay-100-03-exact-ice-cashout-d89");
    const loneIce = new Set(
      p.input.playerView.servers
        .filter((s) => s.ice.length === 1)
        .map((s) => s.ice[0]!.instanceId),
    );
    const cashouts = p.input.legalActions.filter(
      (a) =>
        a.type === "activated_card_ability" &&
        typeof a.payload?.targetCardId === "string" &&
        loneIce.has(a.payload.targetCardId) &&
        Number(a.payload.gainedCredits) > 0,
    );
    expect(cashouts.length).toBeGreaterThan(0);
    for (const cashout of cashouts)
      expect(assessCorpIceLiquidation(p.input, cashout)).toEqual({
        status: "blocked",
        reason: "last_defense_layer",
      });
    const result = scoreCheckpointDecision(p.input);
    expect(result.action.type).toBe("gain_credit");
    expect(result.root.moduleId).toBe("corp.score_agenda");
    expect(result.executor.moduleId).toBe("corp.economy");
    expect(result.executor.parentInstanceId).toBe(result.root.instanceId);
    expect(result.plan.selectedStep?.parentInstanceId).toBe(
      result.root.instanceId,
    );
    expect(cashouts.some((a) => a.actionId === result.action.actionId)).toBe(
      false,
    );
    const after = applyScoreCheckpointDecision(p.state, result.decision);
    expect(after.corp.credits).toBe(
      p.state.corp.credits + Number(result.action.payload!.gainCreditsAmount),
    );
    for (const server of p.state.corp.servers)
      for (const ice of server.ice)
        expect(
          after.corp.servers.find((s) => s.id === server.id)!.ice,
        ).toContain(ice);
    expectScoreCheckpointReplay(p.state, after);
  });
});

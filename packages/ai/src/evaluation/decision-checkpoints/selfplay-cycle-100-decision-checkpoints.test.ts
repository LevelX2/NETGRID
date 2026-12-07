import type { AiDecisionInput } from "@netgrid/shared";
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
    expect(
      capture.input.playerView.servers
        .find((server) => server.id === "rd")
        ?.ice.find((ice) => ice.instanceId === "cg6")?.effectivePostRezRunQuote,
    ).toMatchObject({
      complete: false,
      reason: "on_rez_lifecycle_projection_required",
    });
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const decision = chooseAiAction(capture.input as AiDecisionInput);
    const selectedAction = capture.input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );
    expect(selectedAction).toMatchObject({
      type: "rez_ice",
      source: "cg6",
      costs: [{ credits: 0 }],
    });
    expect(decision.decisionDebug?.planKind).toBe("corp.defend_servers");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: "penw02zfrkklof54c2nuye5att",
      leafExecutorInstanceId: "penw02zfrkklof54c2nuye5att",
      route: {
        actionId: selectedAction?.actionId,
        actionType: "rez_ice",
      },
    });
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

    const decision = chooseAiAction(capture.input as AiDecisionInput);
    const selectedAction = capture.input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );
    expect(selectedAction).toMatchObject({
      type: "start_run",
      payload: { serverId: "archives" },
    });
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: "p22f66p721g9dgs7gsawwpf6hs",
      leafExecutorInstanceId: "p22f66p721g9dgs7gsawwpf6hs",
      route: {
        actionId: selectedAction?.actionId,
        actionType: "start_run",
      },
    });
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

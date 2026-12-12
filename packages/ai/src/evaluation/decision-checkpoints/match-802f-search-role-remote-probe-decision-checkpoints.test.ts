import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import { hashGameState } from "@netgrid/engine";
import { buildDeckCapabilityProfile } from "../../deck-capabilities";

import remoteFundingJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-802f-03-remote-fund-before-score-threat-probe-d13.json";
import schematicsJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-802f-01-schematics-no-title-search-d17.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 802F search-role and remote-probe decision checkpoints", () => {
  it("does not classify Schematics Search Engine as a deck-search engine", () => {
    const cp = fixture(schematicsJson);
    // Six credits and the locked four-card damage buffer leave the current
    // reaction reserve unfinished. That safe current action is independent
    // of the search classification being tested.
    const result = runAiDecisionCheckpoint(cp);
    expect(result.ok, result.message).toBe(true);
    const { action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.defense_and_recovery",
        target: { kind: "player", id: "runner" },
      },
    );
    expect(action).toMatchObject({
      type: "gain_credit",
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { gainCreditsAmount: 1 },
    });
    const matador = result.input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 32,
    )!;
    expect(result.input.legalActions).toContainEqual(
      expect.objectContaining({
        type: "install_card",
        source: matador.instanceId,
        costs: [{ clicks: 1, credits: 4 }],
      }),
    );
    const id = 36;
    expect(cp.deckSnapshot.cards.some((card) => card.cardId === id)).toBe(true);
    const profile = buildDeckCapabilityProfile({
      side: "runner",
      playerView: result.input.playerView,
      legalActions: result.input.legalActions,
      deckSnapshot: cp.deckSnapshot,
    });
    expect(
      profile.runner?.searchAccess.tools.some((tool) => tool.cardId === id),
    ).toBe(false);
  });

  it("fills the actually missing Code Gate coverage once the reaction reserve is funded", () => {
    const cp = fixture(schematicsJson);
    cp.engine.testOnlyGameState.runner.credits = 10;
    cp.engine.stateHash = hashGameState(cp.engine.testOnlyGameState);
    cp.source.kind = "synthetic_companion";
    cp.expectation = {
      acceptableActions: [{ type: "draw_card" }],
      planExecution: {
        acceptablePlanKinds: ["runner.rig_and_coverage"],
        acceptableCapabilities: ["draw_for_answer_breaker_code_gate"],
      },
    };
    const result = runAiDecisionCheckpoint(cp);
    expect(result.ok, result.message).toBe(true);
    const { action, executor } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.rig_and_coverage",
        target: { kind: "capability", id: "breaker_code_gate" },
      },
    );
    expect(action).toMatchObject({
      type: "draw_card",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    expect(executor.moduleState).toMatchObject({
      gap: { requiredRole: "breaker_code_gate", deckHasAnswer: true },
    });
  });

  it("contests the hidden advanced remote through its P2 threat plan", () => {
    const result = runAiDecisionCheckpoint(fixture(remoteFundingJson));
    expect(result.ok, result.message).toBe(true);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "runner.contest_remote", target: { kind: "server", id: "r1" } },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(action).toMatchObject({
      type: "start_run",
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { serverId: "r1" },
    });
    expect(plan.priority?.effectiveClass).toBe("P2");
    expect(
      result.input.playerView.servers.find((s) => s.id === "r1")!.root,
    ).toContainEqual(
      expect.objectContaining({ known: false, advancementCounters: 2 }),
    );
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

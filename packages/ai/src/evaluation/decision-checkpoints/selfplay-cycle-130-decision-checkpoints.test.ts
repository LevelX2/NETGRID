import type { AiDecisionInput } from "@netgrid/shared";
import multiSourceDamagePreventionJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-130-01-multi-source-damage-prevention-d308.json";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
type ReconstructedDecisionCapture = {
  provenance: "reconstructed_from_persisted_decision_sources";
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};
import { afterEach, describe, expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import {
  fixture,
  encounter,
  fire,
  apply,
  offer,
  assertReplay,
} from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import type { GameState } from "@netgrid/shared";

let matchId: string | undefined;
afterEach(() => {
  if (matchId) releaseAiMatchRuntime(matchId);
});

it("retains the current native run-window owner through the second partial Force Shield prevention", () => {
  // The old isolated choice capture has no current Engine continuation. This
  // authored native window tests both actual selections and their consequence.
  const model = fixture([240, 240], 446);
  matchId = model.state.matchId;
  releaseAiMatchRuntime(matchId);
  RealEngineFixtureBuilder.forState(model.state).withRunnerGripSize(0);
  const initial = structuredClone(model.state);
  let state = fire(encounter(model));
  const inputFor = (current: GameState) => {
    const counts = new Map<number, number>();
    for (const c of Object.values(current.cardInstances))
      if (c.owner === "runner" && c.instanceId !== current.runner.identity)
        counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
    return buildAiDecisionInput(current, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "native-two-force-shields",
        side: "runner",
        cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
      },
    });
  };
  const usedShields: string[] = [];
  for (const amount of [2, 1]) {
    const input = inputFor(state),
      choice = input.playerView.pendingChoice!;
    expect(choice).toBeDefined();
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const ids = decision.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(ids) || ids.length !== 1 || typeof ids[0] !== "string")
      throw Error("Missing exact prevention selection");
    const selected = choice.options.find((o) => o.id === ids[0])!;
    expect(selected.metadata).toMatchObject({
      optionKind: "prevent_damage",
      amount,
    });
    usedShields.push(selected.metadata!.sourceCardInstanceId as string);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
    });
    expect(plan.selectedStep?.stepId).toBe(plan.route?.stepId);
    state = apply(
      state,
      offer(state, "runner", (a) => a.actionId === decision.actionId),
      decision.selectedChoices,
    );
  }
  expect(state.pendingChoice).toBeUndefined();
  expect(state.winner).toBeNull();
  expect(state.runner.grip).toHaveLength(0);
  expect(usedShields.sort()).toEqual([...model.installed[240]!].sort());
  assertReplay(initial, state);
});

describe("selfplay cycle 130 decision checkpoints", () => {
  it("rejects a second Force Shield prevention without the current run origin", () => {
    const capture = structuredClone<unknown>(
      multiSourceDamagePreventionJson,
    ) as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const shield = capture.input.playerView.own.rig?.find(
      (card) => card.definitionId === 240,
    );
    const prevention = capture.input.playerView.pendingChoice?.options.find(
      (option) =>
        option.value === 1 &&
        option.id ===
          `card_implementation_damage_prevent_${shield?.instanceId}_0_1__prevent_amount_1`,
    );
    if (!prevention)
      throw new Error("Expected the recorded Force Shield option");
    prevention.metadata = { optionKind: "prevent_damage", amount: 1 };
    expect(shield).toMatchObject({ definitionId: 240, type: "program" });
    expect(() => chooseAiAction(capture.input as AiDecisionInput)).toThrow(
      expect.objectContaining({
        code: "window_origin_missing",
        context: expect.objectContaining({ owner: "window_resolution" }),
      }),
    );
    // Positive multi-source prevention executes through today's native run
    // windows in runner/run-window/private-rd-order.native.test.ts.
  });
});

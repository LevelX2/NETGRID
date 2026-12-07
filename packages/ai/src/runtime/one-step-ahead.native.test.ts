import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { beforeEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  fixture,
  play,
  runnerDeck,
} from "../../../../tests/maintenance-window/one-step-ahead/fixture";

beforeEach(resetResidentPlanPortfolioMemory);
function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `one-step-${state.stateVersion}`,
    profileId: "one-step",
    ownDeckSnapshot: {
      deckSnapshotId: "one-step",
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  expect(JSON.stringify(input)).toBe(before);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.stateVersion).toBe(state.stateVersion);
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(true);
  if (!result.ok) throw Error(result.error.message);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return { state: result.state, action, decision, input, plan };
}
it.each([1, 3])(
  "resolves the actual free tag choice through Defense with %i tags and no remaining actions",
  (tags) => {
    const { state, sources } = fixture({ tags, clicks: 1 });
    const pending = play(state, sources[0]!);
    const result = decide(pending);
    expect(result.action.type).toBe("resolve_choice");
    expect(result.plan.selectedPlan?.moduleId).toBe(
      "runner.defense_and_recovery",
    );
    expect(result.decision.selectedChoices).toMatchObject({
      choiceId: pending.pendingChoice!.choiceId,
      selectedOptionIds: ["remove_1"],
    });
    expect(result.state.runner.tags).toBe(tags - 1);
    expect(result.state.runner.grip).toEqual(pending.runner.grip);
    expect(result.state.runner.credits).toBe(0);
    expect(result.state.runner.clicks).toBe(0);
    expect(result.state.pendingChoice).toBeUndefined();
  },
);
it("resolves newly acquired tags after native draw-tax decisions", () => {
  const { state, sources } = fixture({ drawTax: true, clicks: 1 });
  let current = play(state, sources[0]!);
  for (let i = 0; i < 3; i++) {
    const result = decide(current);
    expect(result.decision.selectedChoices?.selectedOptionIds).toEqual([
      "take_tag",
    ]);
    current = result.state;
  }
  expect(current.runner.tags).toBe(3);
  const result = decide(current);
  expect(result.plan.selectedPlan?.moduleId).toBe(
    "runner.defense_and_recovery",
  );
  expect(result.state.runner.tags).toBe(2);
});

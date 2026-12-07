import { afterEach, expect, it } from "vitest";
import type { GameState } from "../../../packages/shared/src/index";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { boundCurrentStepProjection } from "../../../packages/ai/src/plans/turn-projection";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { fixture, eventId, apply, assertReplay } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "through-the-sparks-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
it("chooses and executes the native central-run event and its run continuation under the existing owner", () => {
  const before = fixture(5);
  before.runner.clicks = 1;
  before.runner.credits = 5;
  const i = input(before),
    decision = chooseAiAction(i);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = i.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action).toMatchObject({
    type: "play_event",
    source: eventId,
    payload: { damageAmount: 1, damageType: "net", unpreventableDamage: true },
  });
  const candidate = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "runner",
    stateVersion: before.stateVersion,
  })[0]!;
  expect(boundCurrentStepProjection(i, candidate)).toMatchObject({
    liquidCreditCost: 0,
    boundaryKind: "private_observation",
    selfDamageOutcome: {
      handCountDelta: -2,
      handCapacityDelta: 0,
      forgetHandIdentities: true,
    },
  });
  const stale = structuredClone(i);
  stale.playerView.stateVersion++;
  expect(boundCurrentStepProjection(stale, candidate)).toBeUndefined();
  const preventable = structuredClone(i);
  const changedAction = preventable.legalActions.find(
    (a) => a.actionId === action.actionId,
  )!;
  changedAction.payload!.preventableDamage = true;
  changedAction.payload!.unpreventableDamage = false;
  expect(boundCurrentStepProjection(preventable, candidate)).toBeUndefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.pressure_central");
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: before.stateVersion,
  });
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  let state = apply(before, action, decision.selectedChoices);
  expect(state.runner.grip).toHaveLength(4);
  expect(state.run?.attackedServerId).toBe(action.payload?.serverId);
  for (let n = 0; n < 3 && state.run && state.activeSide === "runner"; n++) {
    const nextInput = input(state),
      next = chooseAiAction(nextInput);
    expect(next.fallbackUsed || next.timeoutUsed).toBe(false);
    state = apply(
      state,
      nextInput.legalActions.find((a) => a.actionId === next.actionId)!,
      next.selectedChoices,
    );
  }
  assertReplay(before, state);
});
it("does not choose a run event that would flatline before the run", () => {
  const state = fixture(0),
    i = input(state),
    decision = chooseAiAction(i);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = i.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action.source).not.toBe(eventId);
  const after = apply(state, action, decision.selectedChoices);
  expect(after.winner).toBeFalsy();
  assertReplay(state, after);
});

import { afterEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import {
  untilItSmokesFixture,
  advanceSmokeRunToAccess,
} from "../../../engine/src/test-fixtures/until-it-smokes-fixture";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, card] of Object.entries(state.cardInstances))
    if (card.owner === "runner" && id !== state.runner.identity)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "until-it-smokes-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

it("resolves the genuine overload choice through its native run owner, applies it, and earns the access bonus", () => {
  const f = untilItSmokesFixture();
  for (const id of f.state.runner.grip.filter((id) => id !== f.eventId)) {
    f.state.runner.grip = f.state.runner.grip.filter((card) => card !== id);
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  f.state.runner.clicks = 1;
  const before = structuredClone(f.state);
  const startInput = input(f.state);
  // Isolate this genuine initiating route; the choice itself receives every
  // current Engine action. This checks continuation, not strategic run ranking.
  startInput.legalActions = startInput.legalActions.filter(
    (a) =>
      a.type === "play_event" &&
      a.source === f.eventId &&
      a.payload?.serverId === "hq",
  );
  expect(startInput.legalActions).toHaveLength(1);
  const start = chooseAiAction(startInput);
  const startAction = startInput.legalActions.find(
    (a) => a.actionId === start.actionId,
  )!;
  expect(startAction).toMatchObject({
    type: "play_event",
    source: f.eventId,
    payload: { serverId: "hq" },
  });
  expect(start.fallbackUsed || start.timeoutUsed).toBe(false);
  const started = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: start.actionId!,
    clientKnownStateVersion: f.state.stateVersion,
    ...(start.selectedChoices
      ? { selectedChoices: start.selectedChoices }
      : {}),
  });
  if (!started.ok) throw new Error(JSON.stringify(started.error));
  let state = started.state;
  const i = input(state);
  const decision = chooseAiAction(i);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = i.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action.type).toBe("resolve_choice");
  expect(decision.selectedChoices).toMatchObject({
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [state.pendingChoice!.options[0]!.id],
  });
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.rootPlanInstanceId).toBe(
    start.decisionDebug!.planFirstDecision!.rootPlanInstanceId,
  );
  // The initiating central-pressure executor hands the real window to its
  // convert_run_window child. The root and exact current origin stay bound.
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(start.decisionDebug!.planFirstDecision!.route).toMatchObject({
    actionId: start.actionId,
    stateVersion: before.stateVersion,
  });
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  expect(plan.executionOrigin).toMatchObject({
    stateVersion: state.stateVersion,
    windowId: state.pendingChoice!.choiceId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  state = result.state;
  expect(state.cardInstances[f.lamps[0]!]!.maintenance).toBe(true);
  expect(state.runner.credits).toBe(18);
  const review = chooseAiAction(input(state));
  expect(review.fallbackUsed || review.timeoutUsed).toBe(false);
  expect(
    review.decisionDebug?.planFirstDecision?.engineWindowAction,
  ).toMatchObject({
    actionId: review.actionId,
    actionType: "resolve_choice",
  });
  expect(
    review.decisionDebug?.planFirstDecision?.executionOrigin,
  ).toMatchObject({
    stateVersion: state.stateVersion,
    rootPlanInstanceId: plan.rootPlanInstanceId,
  });
  expect(review.selectedChoices).toMatchObject({
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: ["done"],
  });
  const reviewed = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: review.actionId!,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: review.selectedChoices!,
  });
  if (!reviewed.ok) throw new Error(JSON.stringify(reviewed.error));
  state = advanceSmokeRunToAccess(reviewed.state);
  expect(state.run?.accessCount).toBe(3);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});

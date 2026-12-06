import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  DEMO_DECKS,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import {
  emptyRunnerGripForTest,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
const cp = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-human-1364-runner-d61.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const runnerDeck = {
  id: "human-1364-native-counterpart",
  name: "Runner finance counterpart",
  side: "runner",
  identity: 587,
  cards: cp.input.ownDeckSnapshot.cards.map(
    (c: { cardId: number; quantity: number }) => ({
      id: c.cardId,
      quantity: c.quantity,
    }),
  ),
} satisfies DeckDefinition;
function setup(handIds = [320, 286, 268, 285, 373]) {
  const corpDeck: DeckDefinition = {
    ...DEMO_DECKS.demo_corp_001,
    id: "human-1364-known-wall-counterpart",
    cards: DEMO_DECKS.demo_corp_001.cards.map((c) =>
      c.id === 589 ? { ...c, id: 457 } : c,
    ),
  };
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "human-1364-income-order",
      runnerDeck,
      corpDeck,
    }),
  );
  emptyRunnerGripForTest(state);
  for (const id of handIds) moveRunnerCardToGrip(state, id);
  expect(state.runner.grip).toHaveLength(handIds.length);
  state.runner.credits = 7;
  state.runner.clicks = 3;
  const ice = putCorpIceOnServer(state, "hq", 457);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  const rdIce = putCorpIceCopyOnServer(state, "rd", 457);
  state.cardInstances[rdIce]!.rezzed = true;
  state.cardInstances[rdIce]!.faceup = true;
  return state;
}
function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "normal",
    decisionId: `human-1364-native:${state.stateVersion}`,
    actionNumber: state.stateVersion,
    ownDeckSnapshot: {
      ...cp.input.ownDeckSnapshot,
      deckSnapshotId: runnerDeck.id,
    },
  });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = getLegalActions(state, "runner").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  return { action, decision };
}
function execute(
  state: GameState,
  decision: ReturnType<typeof decide>["decision"],
) {
  if (decision.actionId === undefined)
    throw new Error("Native counterpart requires a direct LegalAction decision");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.code);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(result.state));
  return result.state;
}

it("executes profitable income before installing the held Wall answer, with the same Coverage owner and deterministic replay", () => {
  // Deliberately constructed native counterpart; the captured human match
  // supplies the immutable Runner deck, not a fictional historical GameState.
  const initial = setup();
  const first = decide(initial);
  expect(first.action.type).toBe("play_event");
  expect(initial.cardInstances[first.action.source]!.definitionId).toBe(320);
  expect(
    first.decision.decisionDebug!.planFirstDecision!.selectedPlan,
  ).toMatchObject({
    moduleId: "runner.rig_and_coverage",
    phase: "prepare_coverage",
  });
  const funded = execute(initial, first.decision);
  expect(funded.runner.credits).toBe(11);
  expect(funded.runner.clicks).toBe(2);
  const next = decide(funded);
  expect(next.action.type).toBe("install_card");
  expect(funded.cardInstances[next.action.source]!.definitionId).toBe(286);
  expect(
    next.decision.decisionDebug!.planFirstDecision!.leafExecutorInstanceId,
  ).toBe(
    first.decision.decisionDebug!.planFirstDecision!.leafExecutorInstanceId,
  );
  const installed = execute(funded, next.decision);
  expect(installed.runner.credits).toBe(7);
  expect(installed.runner.clicks).toBe(1);
  expect(installed.runner.rig.programs).toContain(next.action.source);
});

it("keeps direct Coverage without spending another hand card on income when the hand buffer is short", () => {
  const initial = setup([320, 286, 373]);
  const first = decide(initial);
  expect(first.action.type).toBe("install_card");
  expect(initial.cardInstances[first.action.source]!.definitionId).toBe(286);
  expect(
    first.decision.decisionDebug!.planFirstDecision!.selectedPlan,
  ).toMatchObject({
    moduleId: "runner.rig_and_coverage",
    phase: "install_answer",
  });
  expect(execute(initial, first.decision).runner.credits).toBe(3);
});

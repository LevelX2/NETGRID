import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { toRunnerTurn } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  standardDeck,
  deckDefinition,
} from "../simulation/last-call-at-rd.test-support";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);
const deck = standardDeck("standard_runner_umweg_uebers_archiv");

function position(hand: number, stack: number) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "funding-grip",
      rulesFormatId: "revised_constructed",
      runnerDeck: deckDefinition(deck),
      corpDeck: deckDefinition(standardDeck("standard_corp_zoll_oder_zunder")),
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerResourceInstalled(1244)
    .withRunnerCredits(0)
    .withRunnerClicks(1)
    .withRezzedCorpIceOnServer("hq", 703)
    .withRezzedCorpIceOnServer("rd", 704)
    .withRezzedCorpIceOnServer("archives", 729);
  // Only programs without affordable installation compete for grip slots.
  for (const id of state.runner.stack
    .filter((id) =>
      [710, 711, 712].includes(state.cardInstances[id]!.definitionId),
    )
    .slice(0, hand)) {
    state.runner.stack.splice(state.runner.stack.indexOf(id), 1);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  for (const id of state.runner.stack.splice(stack)) {
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "heap" },
      faceup: true,
    });
  }
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return state;
}
function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.standardDeckId,
      side: "runner",
      cards: deck.cards,
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const plan = decision.decisionDebug?.planFirstDecision;
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!applied.ok) throw Error(applied.error.message);
  return { action, plan, input, decision, state: applied.state };
}
it.each([
  [5, 0],
  [4, 0],
  [5, 1],
  [5, 2],
  [4, 2],
])("compares income at %i grip and %i stack", (hand, stack) => {
  const start = position(hand, stack);
  const first = decide(start);
  const ability = first.input.legalActions.find(
    (a) => a.payload?.cardImplementationEffectKind === "draw_discard_gain",
  );
  expect(ability?.payload).toMatchObject({
    projectedGrossDrawCount: stack,
    projectedNetHandDelta: stack - 1,
  });
  expect(first.input.legalActions.some((a) => a.type === "gain_credit")).toBe(
    true,
  );
  expect(first.plan?.selectedPlan?.moduleId).toBe("runner.economy");
  expect(first.plan?.selectedStep?.planInstanceId).toBe(
    first.plan?.selectedPlan?.instanceId,
  );
  expect(first.plan?.route).toMatchObject({
    actionId: first.action.actionId,
    stateVersion: start.stateVersion,
  });
  const useful = hand < 5 && stack === 2;
  expect(first.action.type).toBe(
    useful ? "activated_card_ability" : "gain_credit",
  );
  let next = first.state;
  if (useful) {
    expect(next.runner.grip.length).toBe(hand + 2);
    const discard = decide(next);
    expect(discard.action.type).toBe("resolve_choice");
    expect(discard.plan?.selectedPlan?.moduleId).toBe(
      "runner.develop_board_and_hand",
    );
    expect(discard.decision.selectedChoices?.choiceId).toBe(
      next.pendingChoice?.choiceId,
    );
    expect(discard.decision.selectedChoices?.selectedOptionIds).toHaveLength(1);
    expect(discard.plan?.route).toMatchObject({
      actionId: discard.action.actionId,
      stateVersion: next.stateVersion,
    });
    next = discard.state;
  }
  expect(next.runner.grip.length).toBe(hand + Number(useful));
  expect(next.runner.stack.length).toBe(useful ? 0 : stack);
  expect(next.runner.credits).toBe(1);
  expect(validateGameState(next).ok).toBe(true);
  const replay = replayEvents(
    start,
    next.eventLog.slice(start.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(next));
});

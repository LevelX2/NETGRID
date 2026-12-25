import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { applyChoice, cardCounterAmount, setCardCounterForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { murphy, murphyAccessFixture } from "../../../../../tests/cards/murphy/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
function applyBound(
  state: GameState, side: Side, actionId: string,
  selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
) {
  const submitted = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "murphy-native-" + state.stateVersion + "-" + actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  expect(replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(submitted.state));
  return submitted.state;
}
function decide(state: GameState, side: Side) {
  const deck = side === "corp" ? DEMO_DECKS.demo_corp_001 : DEMO_DECKS.demo_runner_001;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      side,
      deckSnapshotId: "rip-murphy-" + side,
      cards: [...deck.cards, ...(side === "corp" ? [{ id: murphy, quantity: 1 }] : [])]
        .map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const result = chooseAiAction(input);
  const action = getLegalActions(state, side).find((a) => a.actionId === result.actionId);
  expect(action).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const next = applyBound(state, side, action!.actionId, result.selectedChoices);
  return { action: action!, next, result };
}
it("binds the Corp's more valuable offered breaker and executes that exact assignment", () => {
  const f = murphyAccessFixture();
  const choice = getPlayerView(f.offered, "corp").pendingChoice!;
  const preferred = publicInstallationOf(f.offered, f.breakers[0]!);
  const alternative = publicInstallationOf(f.offered, f.breakers[1]!);
  expect(preferred).not.toBe(alternative);
  const selected = decide(f.offered, "corp");
  expect(selected.action.type).toBe("resolve_choice");
  expect(selected.result.selectedChoices).toMatchObject({
    choiceId: choice.choiceId,
    selectedOptionIds: [choice.options.find(o => o.value === preferred)!.id],
  });
  expect(cardCounterAmount(selected.next, f.breakers[0]!, "murphy")).toBe(1);
  const other = applyChoice(f.offered, "corp", choice.options.find(o => o.value === alternative)!.id);
  expect(cardCounterAmount(other, f.breakers[1]!, "murphy")).toBe(1);
  expect(cardCounterAmount(other, f.breakers[0]!, "murphy")).toBe(0);
});
it("pays to reduce a real two-marker breaker risk rather than gain a credit", () => {
  const f = murphyAccessFixture();
  const target = f.breakers[0]!;
  f.state.runner.credits = 9;
  f.state.runner.clicks = 3;
  setCardCounterForTest(f.state, target, "murphy", 2);
  const taken = decide(f.state, "runner");
  expect(taken.result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
  expect(taken.action).toMatchObject({ type: "trigger_ability", source: target, payload: { runnerAbility: "remove_program_murphy_counter" } });
  expect(cardCounterAmount(taken.next, target, "murphy")).toBe(1);
  expect(taken.next.runner.credits).toBe(4);
  const alternative = getLegalActions(f.state, "runner").find((a) => a.type === "gain_credit")!;
  expect(cardCounterAmount(applyBound(f.state, "runner", alternative.actionId), target, "murphy")).toBe(2);
});

import { expect, it } from "vitest";
import {
  applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents,
} from "../../index";
import {
  apply, applyChoice, moveRunnerCardCopyToGrip, putRunnerCardOnTopOfStack,
  ONR_V1_1_2K_CORP_DECK, ONR_V1_1_2K_RUNNER_DECK, toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const EVENT = 633;
const HARDWARE = 689;
function fixture() {
  const decks = {
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards.filter((card) => ![EVENT, HARDWARE].includes(card.id)), { id: EVENT, quantity: 1 }, { id: HARDWARE, quantity: 1 }],
    },
  };
  const state = toRunnerTurn(createGameAfterSetup({ seed: "mw-r26-native", ...decks }));
  const event = moveRunnerCardCopyToGrip(state, EVENT);
  const target = putRunnerCardOnTopOfStack(state, HARDWARE);
  state.runner.credits = 0;
  return { state, event, target };
}

it.each(["decline", "show"] as const)("only pays and draws a third card on %s with a bound current hardware reveal", (mode) => {
  const { state, event, target } = fixture();
  const offer = getLegalActions(state, "runner").find((a) => a.type === "play_event" && a.source === event)!;
  expect(offer.payload?.drawCardsAmount).toBe(2);
  expect(offer.payload?.gainCreditsAmount ?? 0).toBe(0);
  const pending = apply(state, "runner", (a) => a.actionId === offer.actionId);
  expect(pending.runner.credits).toBe(0);
  expect(pending.runner.stack).toHaveLength(state.runner.stack.length - 2);
  expect(pending.runner.grip).toContain(target);
  const drawn = state.runner.stack.filter((id) => !pending.runner.stack.includes(id));
  expect(drawn).toHaveLength(2);
  expect(pending.runner.grip).toEqual([...state.runner.grip.filter((id) => id !== event), ...drawn]);
  expect(pending.runner.heap).toContain(event);
  expect(pending.pendingChoice?.source).toBe("runner.on_play_hardware_reveal");
  expect(getPlayerView(pending, "corp").pendingChoice).toBeUndefined();
  expect(pending.eventLog.at(-1)?.publicPayload.publicRevealDefinitionId).toBeUndefined();
  const after = applyChoice(pending, "runner", mode === "show" ? target : "decline");
  expect(after.runner.credits).toBe(mode === "show" ? 1 : 0);
  expect(after.runner.stack).toHaveLength(state.runner.stack.length - (mode === "show" ? 3 : 2));
  expect(after.runner.grip).toContain(target);
  const extra = pending.runner.stack.filter((id) => !after.runner.stack.includes(id));
  expect(extra).toHaveLength(mode === "show" ? 1 : 0);
  expect(after.runner.grip).toEqual([...pending.runner.grip, ...extra]);
  const payload = after.eventLog.at(-1)!.publicPayload;
  expect(payload.publicRevealDefinitionId).toBe(mode === "show" ? HARDWARE : undefined);
  expect(JSON.stringify(payload)).not.toContain(target);
  expect(replayEvents(state, after.eventLog.slice(state.eventLog.length))).toMatchObject({
    ok: true, actualFinalStateHash: hashState(after),
  });
});

it("rejects a stale reveal without paying or drawing", () => {
  const { state, event, target } = fixture();
  const pending = apply(state, "runner", (a) => a.type === "play_event" && a.source === event);
  const action = getLegalActions(pending, "runner").find((a) => a.type === "resolve_choice")!;
  const result = applyAction(pending, {
    matchId: pending.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: pending.stateVersion - 1,
    selectedChoices: { choiceId: pending.pendingChoice!.choiceId, selectedOptionIds: [target] },
  });
  expect(result.ok).toBe(false);
  expect(hashState(result.state)).toBe(hashState(pending));
});

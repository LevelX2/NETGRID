import { createGameAfterSetup } from "../index";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import {
  apply,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  toRunnerTurn,
  ONR_V1_0_5K_CORP_DECK,
} from "./mechanic-smoke-fixtures";
import {
  discardHandCard,
  removeFromAllZones,
} from "../game/state/zone-mutation";

export const HAND_DISCARD_RUNNER_DECK: DeckDefinition = {
  id: "hand-discard-fixture",
  name: "Hand discard fixture",
  side: "runner",
  identity: 587,
  cards: [
    { id: 1244, quantity: 2 },
    { id: 369, quantity: 1 },
    { id: 307, quantity: 5 },
    { id: 595, quantity: 10 },
    { id: 391, quantity: 2 },
  ],
};
export function handDiscardFixture(crash = false, city = false) {
  const corpDeck = city
    ? {
        ...ONR_V1_0_5K_CORP_DECK,
        cards: [...ONR_V1_0_5K_CORP_DECK.cards, { id: 525, quantity: 1 }],
      }
    : ONR_V1_0_5K_CORP_DECK;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "hand-discard",
      runnerDeck: HAND_DISCARD_RUNNER_DECK,
      corpDeck,
    }),
  );
  state.runner.credits = 20;
  const sourceId = moveRunnerCardToGrip(state, 1244);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === sourceId,
  );
  if (crash) installRunnerResourceForTest(state, 369);
  return { state, sourceId };
}
export function setHandAndStackSize(
  state: GameState,
  handCount: number,
  stackCount: number,
) {
  while (state.runner.grip.length > handCount)
    discardHandCard(state, "runner", state.runner.grip.at(-1)!);
  while (state.runner.stack.length > stackCount) {
    const id = state.runner.stack.at(-1)!;
    removeFromAllZones(state, id);
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
}
export function activateHandDiscard(state: GameState, sourceId: string) {
  return apply(
    state,
    "runner",
    (a) => a.type === "activated_card_ability" && a.source === sourceId,
  );
}

import { createGameAfterSetup } from "../index";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  toRunnerTurn,
  moveRunnerCardCopyToGrip,
} from "./mechanic-smoke-fixtures";
import { removeFromAllZones } from "../game/state/zone-mutation";

export function stackInspectionFixture(
  matchId = "stack-inspection",
  extraRunnerCards: readonly number[] = [],
) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      matchId,
      seed: "stack-inspection",
      runnerDeck: {
        id: "stack-inspection-runner",
        name: "Stack inspection fixture",
        side: "runner",
        identity: 587,
        cards: [
          { id: 1236, quantity: 3 },
          { id: 602, quantity: 3 },
          { id: 719, quantity: 3 },
          { id: 381, quantity: 3 },
          { id: 227, quantity: 3 },
          { id: 591, quantity: 30 - extraRunnerCards.length },
          ...[...new Set(extraRunnerCards)].map((id) => ({
            id, quantity: extraRunnerCards.filter(card => card === id).length,
          })),
        ],
      },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: 490, quantity: 1 },
          { id: 491, quantity: 1 },
        ],
      },
    }),
  );
  state.runner.credits = 20;
  const sourceId = moveRunnerCardCopyToGrip(state, 1236);
  return { state, sourceId };
}

export function inspectedStack(
  state: GameState,
  definitions: readonly number[],
) {
  // Put all uninstalled cards in the stack before choosing distinct top cards.
  for (const id of [...state.runner.grip]) {
    if (state.cardInstances[id]!.definitionId === 1236) continue;
    removeFromAllZones(state, id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const picked: string[] = [];
  for (const definition of definitions) {
    const id = state.runner.stack.find(
      (id) =>
        !picked.includes(id) &&
        state.cardInstances[id]!.definitionId === definition,
    );
    if (!id) throw Error(`fixture_stack_card_missing:${definition}`);
    picked.push(id);
  }
  state.runner.stack = [
    ...picked,
    ...state.runner.stack.filter((id) => !picked.includes(id)),
  ];
  return picked;
}

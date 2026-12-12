import { createGameAfterSetup } from "../index";
import type { GameState } from "@netgrid/shared";
import {
  ONR_V1_RUNNER_DECK,
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  toRunnerTurn,
  moveRunnerCardToGrip,
  installRunnerHardwareForTest,
  removeEverywhere,
  apply,
} from "./mechanic-smoke-fixtures";

export const STILL_WORTH_SOMETHING = 1224;
export const stillWorthSomethingDeck = {
  ...ONR_V1_RUNNER_DECK,
  cards: [
    { id: STILL_WORTH_SOMETHING, quantity: 3 },
    { id: 668, quantity: 2 },
    { id: 251, quantity: 5 },
    { id: 731, quantity: 35 },
  ],
};

/** Controlled current position; subsequent actions and cleanup are native. */
export function stillWorthSomethingFixture() {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "still-worth-something",
      runnerDeck: stillWorthSomethingDeck,
      corpDeck: {
        ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
        cards: [
          ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK.cards,
          { id: 491, quantity: 3 },
        ],
      },
    }),
  );
  for (const id of [...state.runner.grip]) {
    removeEverywhere(state, id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const source = moveRunnerCardToGrip(state, STILL_WORTH_SOMETHING);
  const target = installRunnerHardwareForTest(state, 668);
  state.runner.credits = 0;
  state.runner.clicks = 4;
  return { state, source, target };
}

export function sellHardware(state: GameState, source: string, target: string) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === source &&
      a.payload?.onPlayTrashCardId === target,
  );
}

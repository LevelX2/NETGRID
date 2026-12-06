import { createGameAfterSetup } from "../../../packages/engine/src/index";
import type {
  DeckDefinition,
  GameState,
} from "../../../packages/shared/src/index";
import {
  apply,
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  putCorpRootInRemote,
  removeEverywhere,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const CARD = 718;
export const CITY = 525;
export const runnerDeck = {
  ...ONR_V1_RUNNER_DECK,
  cards: [...ONR_V1_RUNNER_DECK.cards, { id: CARD, quantity: 2 }],
};

export function fixture(
  options: {
    emptyStack?: boolean;
    drawTax?: boolean;
    clicks?: number;
    runnerDeck?: DeckDefinition;
  } = {},
) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "just-a-small-favor",
      runnerDeck: options.runnerDeck ?? runnerDeck,
      corpDeck: ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
    }),
  );
  for (const id of state.runner.grip.splice(0)) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const sources = Object.entries(state.cardInstances)
    .filter(([, card]) => card.definitionId === CARD)
    .map(([id]) => id);
  for (const id of sources) {
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  if (options.emptyStack) {
    for (const id of state.runner.stack.splice(0)) {
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      state.cardInstances[id]!.faceup = true;
    }
  }
  if (options.drawTax) {
    const city = putCorpRootInRemote(state, CITY);
    state.cardInstances[city]!.rezzed = true;
    state.cardInstances[city]!.faceup = true;
  }
  state.runner.credits = 0;
  state.runner.clicks = options.clicks ?? 4;
  return { state, sources };
}

export function play(state: GameState, source: string): GameState {
  return apply(
    state,
    "runner",
    (action) => action.type === "play_event" && action.source === source,
  );
}

import { createGameAfterSetup } from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  putCorpRootInRemote,
  removeEverywhere,
  toRunnerTurn,
  installRunnerResourceForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const CARD = 1217;
export const CITY = 525;
export const runnerDeck = {
  ...ONR_V1_RUNNER_DECK,
  cards: [...ONR_V1_RUNNER_DECK.cards, { id: CARD, quantity: 2 }],
};
export function fixture(
  options: {
    tags?: number;
    stackSize?: number;
    drawTax?: boolean;
    clicks?: number;
    replacement?: boolean;
  } = {},
) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "one-step-ahead",
      runnerDeck: options.replacement
        ? {
            ...runnerDeck,
            cards: [...runnerDeck.cards, { id: 369, quantity: 1 }],
          }
        : runnerDeck,
      corpDeck: ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
    }),
  );
  for (const id of state.runner.grip.splice(0)) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const sources = Object.entries(state.cardInstances)
    .filter(([, c]) => c.definitionId === CARD)
    .map(([id]) => id);
  for (const id of sources) {
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  if (options.stackSize !== undefined)
    for (const id of state.runner.stack.splice(options.stackSize)) {
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      state.cardInstances[id]!.faceup = true;
    }
  if (options.drawTax) {
    const city = putCorpRootInRemote(state, CITY);
    state.cardInstances[city]!.rezzed = true;
    state.cardInstances[city]!.faceup = true;
  }
  if (options.replacement) installRunnerResourceForTest(state, 369);
  state.runner.credits = 1;
  state.runner.tags = options.tags ?? 0;
  state.runner.clicks = options.clicks ?? 4;
  return { state, sources };
}
export function play(state: GameState, source: string): GameState {
  return apply(
    state,
    "runner",
    (a) => a.type === "play_event" && a.source === source,
  );
}

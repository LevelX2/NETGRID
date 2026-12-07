import { createGameAfterSetup } from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  applyChoice,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  removeEverywhere,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const CARD = 730;
export const SHIELD = 273;
export const CRASH_CART = 676;
export const runnerDeck = {
  ...ONR_V1_RUNNER_DECK,
  cards: [
    ...ONR_V1_RUNNER_DECK.cards,
    { id: CARD, quantity: 2 },
    { id: SHIELD, quantity: 1 },
    { id: CRASH_CART, quantity: 1 },
    { id: 234, quantity: 1 },
  ],
};

export function fixture(
  options: {
    handAfterPlay?: number;
    copies?: number;
    shield?: boolean;
    paidPrevention?: boolean;
    credits?: number;
  } = {},
) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "paid-stress-test",
      runnerDeck,
      corpDeck: {
        ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
        cards: [
          ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK.cards,
          { id: 64, quantity: 1 },
        ],
      },
    }),
  );
  for (const id of state.runner.grip.splice(0)) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  if (options.shield) installRunnerProgramForTest(state, SHIELD);
  if (options.paidPrevention) installRunnerHardwareForTest(state, CRASH_CART);
  const sources = Object.entries(state.cardInstances)
    .filter(([, card]) => card.definitionId === CARD)
    .map(([id]) => id)
    .slice(0, options.copies ?? 1);
  function toGrip(id: string) {
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  for (const id of sources) toGrip(id);
  while (state.runner.grip.length < (options.handAfterPlay ?? 2) + 1) {
    const id = state.runner.stack.find(
      (candidate) => state.cardInstances[candidate]!.definitionId !== CARD,
    )!;
    toGrip(id);
  }
  state.runner.credits = options.credits ?? 0;
  state.runner.clicks = 4;
  return { state, sources };
}

export function play(state: GameState, source: string): GameState {
  return apply(
    state,
    "runner",
    (action) => action.type === "play_event" && action.source === source,
  );
}

export function prevent(state: GameState, amount: number): GameState {
  const option = state.pendingChoice?.options.find(
    (candidate) =>
      candidate.metadata?.optionKind === "prevent_damage" &&
      candidate.metadata.amount === amount,
  );
  if (!option) throw new Error("Missing native damage-prevention option");
  return applyChoice(state, "runner", option.id);
}

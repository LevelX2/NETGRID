import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const CARD = 723;
export const corpDeck = {
  ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  cards: [
    ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK.cards,
    { id: CARD, quantity: 2 },
  ],
};
export const runnerDeck = {
  ...ONR_V1_RUNNER_DECK,
  cards: [
    ...ONR_V1_RUNNER_DECK.cards.filter((card) => card.id !== 240),
    { id: 240, quantity: 2 },
  ],
};

export function fixture(
  options: { rezzed?: boolean; credits?: number; runnerTurn?: boolean } = {},
  deck = corpDeck,
) {
  let state = createGameAfterSetup({
    seed: "sealed-shipment",
    corpDeck: deck,
    runnerDeck,
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  const source = putCorpRootInRemote(state, CARD);
  state.cardInstances[source]!.rezzed = options.rezzed ?? false;
  state.cardInstances[source]!.faceup = options.rezzed ?? false;
  state.corp.credits = options.credits ?? 2;
  state.runner.credits = 10;
  if (options.runnerTurn !== false) state = toRunnerTurnFromCorpMain(state);
  return { state, source };
}

export function access(state: GameState, serverId = "r1"): GameState {
  let next = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === serverId,
  );
  for (let step = 0; step < 8; step += 1) {
    if (serverId === "archives" && !next.run) return next;
    if (
      getLegalActions(next, "runner").some(
        (action) => action.type === "access_card",
      )
    ) {
      return apply(next, "runner", (action) => action.type === "access_card");
    }
    const corpPass = getLegalActions(next, "corp").find(
      (action) => action.type === "decline_rez",
    );
    next = corpPass
      ? apply(next, "corp", (action) => action.actionId === corpPass.actionId)
      : apply(next, "runner", (action) => action.type === "continue_run");
  }
  throw new Error("Sealed Shipment fixture did not reach access.");
}

export function draw(state: GameState, source: string): GameState {
  return apply(
    state,
    "corp",
    (action) =>
      action.type === "activated_card_ability" && action.source === source,
  );
}

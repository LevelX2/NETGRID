import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  toRunnerTurn,
  moveRunnerCardCopyToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../repair-reactive-group/fixture";
export {
  apply,
  offer,
  choose,
  assertReplay,
} from "../repair-reactive-group/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 734, quantity: 3 },
    { id: 373, quantity: 1 },
    { id: 678, quantity: 1 },
  ],
};
export function install(state: GameState, id = 734) {
  const card = moveRunnerCardCopyToGrip(state, id);
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === card,
    ),
  );
}
export function fixture(copies = 1, avoidance = false) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      matchId: "an-open-tab-native",
      seed: "an-open-tab-native",
      runnerDeck,
      corpDeck: DEMO_DECKS.demo_corp_001,
    }),
  );
  state.runner.credits = 20;
  state.runner.clicks = 12;
  for (let i = 0; i < copies; i++) state = install(state);
  if (avoidance) state = install(state, 373);
  return state;
}
export function start(state: GameState) {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
}
export function advance(state: GameState) {
  for (
    let i = 0;
    i < 20 && state.run && !state.pendingChoice && !state.run.breach;
    i++
  ) {
    state = apply(
      state,
      offer(state, state.activeSide, (a) => a.type === "continue_run"),
    );
  }
  return state;
}
export function finish(state: GameState) {
  for (let i = 0; i < 30 && state.run; i++) {
    const legal = getLegalActions(state, state.activeSide);
    const action =
      legal.find((a) => a.type === "continue_run") ??
      legal.find((a) => a.type === "access_card") ??
      legal.find((a) => a.type === "decline_trash") ??
      legal.find((a) => a.type === "steal_agenda");
    if (!action) throw Error(JSON.stringify(legal));
    state = apply(state, action);
  }
  if (state.run) throw Error("run_not_finished");
  return state;
}

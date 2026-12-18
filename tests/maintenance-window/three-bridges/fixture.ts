import {
  getLegalActions,
  createGameAfterSetup,
} from "../../../packages/engine/src/index";
import {
  apply,
  moveRunnerCardToGrip,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";

export function fillThreeBridges(state: GameState) {
  return toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(state));
}
export const bridgeId = 1327;
export const threeBridgesRunnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "mw-three-bridges-test-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: bridgeId, quantity: 1 }],
};
export function installThreeBridges(seed: string) {
  const state0 = createGameAfterSetup({
    seed,
    runnerDeck: threeBridgesRunnerDeck,
    corpDeck: DEMO_DECKS.demo_corp_001,
  });
  const source = moveRunnerCardToGrip(state0, bridgeId);
  state0.runner.credits = 12;
  const start = toRunnerTurn(state0);
  const installed = apply(
    start,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  if (installed.runner.credits !== 5)
    throw Error("Three Bridges fixture expected the 7-credit installation");
  return { installed, start, source };
}

export function finishThreeBridgesRun(state: GameState, server = "archives") {
  let next = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  for (let i = 0; i < 32 && next.run; i++) {
    const offers = getLegalActions(next, next.activeSide);
    const action = [
      "decline_rez",
      "continue_run",
      "access_card",
      "decline_trash",
      "steal_agenda",
    ]
      .map((type) => offers.find((a) => a.type === type))
      .find(Boolean);
    if (!action)
      throw Error("No next action for test run: " + next.timingPoint);
    next = apply(next, action.side, (a) => a.actionId === action.actionId);
  }
  if (next.run) throw Error("Three Bridges fixture run did not finish");
  return next;
}

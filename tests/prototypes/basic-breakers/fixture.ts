import "./adapter";
import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../../packages/shared/src/index";
import {
  toRunnerTurn,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  encounterIce,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "basic-breaker-native-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[629, 630, 631].map((id) => ({ id, quantity: 1 })),
  ],
};
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "basic-breaker-native-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[473, 449, 461, 439].map((id) => ({ id, quantity: 1 })),
  ],
};
export function actionFor(
  state: GameState,
  side: "runner" | "corp",
  type: LegalAction["type"],
  definitionId?: number,
) {
  const action = getLegalActions(state, side).find(
    (action) =>
      action.type === type &&
      (definitionId === undefined ||
        state.cardInstances[action.source]?.definitionId === definitionId),
  );
  if (!action)
    throw Error(`Missing actual ${side} ${type} action for ${definitionId}`);
  return action;
}
export function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.code + ": " + result.error.message);
  return result.state;
}
export function runnerStart() {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "basic-breaker-native-v1",
      corpDeck,
      runnerDeck,
    }),
  );
  state.runner.credits = 30;
  state.corp.credits = 30;
  for (const id of [629, 630, 631]) moveRunnerCardToGrip(state, id);
  return state;
}
export function encounter(
  definitionId: number,
  iceId: number,
  innerIceId?: number,
) {
  let state = runnerStart();
  const install = getLegalActions(state, "runner").find(
    (action) =>
      action.type === "install_card" &&
      state.cardInstances[action.source]?.definitionId === definitionId,
  );
  if (!install) throw Error("Missing actual prototype installation");
  state = apply(state, install);
  if (innerIceId !== undefined) putCorpIceOnServer(state, "rd", innerIceId);
  putCorpIceOnServer(state, "rd", iceId);
  return encounterIce(state, "rd", iceId);
}
export function nextEncounter(state: GameState) {
  state = apply(state, actionFor(state, "runner", "continue_run"));
  state = apply(state, actionFor(state, "runner", "jack_out"));
  const start = getLegalActions(state, "runner").find(
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "rd",
  );
  if (!start) throw Error("Missing new R&D run");
  state = apply(state, start);
  for (let step = 0; step < 4 && state.run?.phase !== "encounter_ice"; step++) {
    const decline = getLegalActions(state, "corp").find(
      (action) => action.type === "decline_rez",
    );
    state = apply(state, decline ?? actionFor(state, "runner", "continue_run"));
  }
  if (state.run?.phase !== "encounter_ice")
    throw Error("Second encounter not reached");
  return state;
}
export function nextIce(state: GameState) {
  state = apply(state, actionFor(state, "runner", "continue_run"));
  for (let step = 0; step < 4 && state.run?.phase !== "encounter_ice"; step++) {
    const rez = getLegalActions(state, "corp").find(
      (action) => action.type === "rez_ice",
    );
    state = apply(state, rez ?? actionFor(state, "runner", "continue_run"));
  }
  if (state.run?.phase !== "encounter_ice") throw Error("Next ICE not reached");
  return state;
}

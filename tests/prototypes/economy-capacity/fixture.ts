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
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "econ-capacity-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 638, quantity: 2 },
    { id: 639, quantity: 2 },
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "econ-capacity-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 640, quantity: 2 },
    { id: 641, quantity: 2 },
    { id: 392, quantity: 1 },
  ],
};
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
export function actionFor(
  state: GameState,
  side: "runner" | "corp",
  type: LegalAction["type"],
  id?: number,
) {
  const action = getLegalActions(state, side).find(
    (a) =>
      a.type === type &&
      (id === undefined || state.cardInstances[a.source]?.definitionId === id),
  );
  if (!action) throw Error(`Missing ${side} ${type} for ${id}`);
  return action;
}
export function corpStart(id = 639, credits = 30) {
  let state = createGameAfterSetup({
    seed: "economy-capacity-v1",
    corpDeck,
    runnerDeck,
  });
  state = apply(state, actionFor(state, "corp", "mandatory_draw"));
  for (const ref of state.corp.hq) {
    state.cardInstances[ref]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(ref);
  }
  state.corp.hq = [];
  const source = state.corp.rd.find(
    (ref) => state.cardInstances[ref]!.definitionId === id,
  )!;
  state.corp.rd.splice(state.corp.rd.indexOf(source), 1);
  state.corp.hq.push(source);
  state.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
  state.corp.credits = credits;
  return state;
}
export function runnerStart() {
  const state = toRunnerTurn(
    createGameAfterSetup({ seed: "economy-capacity-v1", corpDeck, runnerDeck }),
  );
  state.runner.credits = 30;
  for (const id of [640, 641]) moveRunnerCardToGrip(state, id);
  return state;
}
export function moveNextHardware(state: GameState, id: number) {
  const source = state.runner.stack.find(
    (ref) => state.cardInstances[ref]!.definitionId === id,
  );
  if (!source) throw Error("Missing second hardware");
  state.runner.stack.splice(state.runner.stack.indexOf(source), 1);
  state.runner.grip.push(source);
  state.cardInstances[source]!.zone = { side: "runner", zone: "grip" };
}

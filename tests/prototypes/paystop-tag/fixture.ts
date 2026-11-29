import "./adapter";
import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  toRunnerTurnFromCorpMain,
  putCorpIceOnServer,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type Side,
} from "../../../packages/shared/src/index";
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "paystop-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 642, quantity: 2 }],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "tag-answer-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 643, quantity: 2 },
    { id: 44, quantity: 1 },
  ],
};
export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  if (!action) throw Error("Missing actual native offer");
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.code + ": " + r.error.message);
  return r.state;
}
export function offer(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  id?: number,
  serverId?: string,
) {
  const action = getLegalActions(state, side).find(
    (a) =>
      a.type === type &&
      (id === undefined ||
        state.cardInstances[a.source]?.definitionId === id) &&
      (serverId === undefined || a.payload?.serverId === serverId),
  );
  if (!action)
    throw Error(
      JSON.stringify({
        missing: type,
        side,
        id,
        timing: state.timingPoint,
        legal: getLegalActions(state, side),
      }),
    );
  return action;
}
export function setup() {
  let state = createGameAfterSetup({
    seed: "paystop-tag-v1",
    corpDeck,
    runnerDeck,
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 20;
  return state;
}
export function sibylEncounter(credits = 10) {
  const start = setup();
  putCorpIceOnServer(start, "rd", 642);
  let state = toRunnerTurnFromCorpMain(start);
  state.runner.credits = credits;
  state = apply(state, offer(state, "runner", "start_run", undefined, "rd"));
  state = apply(state, offer(state, "corp", "rez_ice", 642));
  return enterEncounterFromMovementWindow(state);
}
export function runnerStart(tags = 2, credits = 5) {
  const state = toRunnerTurnFromCorpMain(setup());
  state.runner.tags = tags;
  state.runner.credits = credits;
  moveRunnerCardToGrip(state, 643);
  return state;
}

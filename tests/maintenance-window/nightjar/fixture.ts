import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  encounterIce,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function offered(
  state: GameState,
  side: Side,
  predicate: (a: LegalAction) => boolean,
) {
  const action = getLegalActions(state, side).find(predicate);
  if (!action) throw Error(`Missing ${side} ${state.timingPoint} action`);
  return action;
}
export function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}
export function fixture(iceDefinitionId = 98) {
  let state = createGameAfterSetup({
    seed: "nightjar-normal-20261129",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 660, quantity: 3 }],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 98, quantity: 3 },
        { id: 635, quantity: 3 },
      ],
    },
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.runner.credits = 30;
  state.corp.credits = 30;
  const ice = putCorpIceOnServer(state, "hq", iceDefinitionId);
  state = toRunnerTurnFromCorpMain(state);
  const breaker = moveRunnerCardToGrip(state, 660);
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === breaker,
    ),
  );
  const before = structuredClone(state);
  return {
    state: encounterIce(state, "hq", iceDefinitionId),
    before,
    breaker,
    ice,
  };
}
export function isSpike(action: LegalAction) {
  return (
    action.type === "break_subroutine" &&
    action.costs.some((c) => c.maintenanceSourceCardId === action.source)
  );
}
export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok) throw Error(`Replay: ${JSON.stringify(replay.errors)}`);
  if (hashState(replay.state) !== hashState(after))
    throw Error("Replay state drift");
}

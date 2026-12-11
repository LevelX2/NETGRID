import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
  validateGameState,
} from "../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type TraceRulesProfile,
  type GameState,
} from "../../packages/shared/src/index";
import {
  apply,
  moveCorpCardToHq,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

/** Controlled last-turn premise; the trace itself starts through Manhunt's native play action. */
export function manhuntTraceChoice(
  profile: TraceRulesProfile = "modern_open",
): GameState {
  let state = createGameAfterSetup({
    seed: `trace-ui-${profile}`,
    traceRulesProfile: profile,
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 108, quantity: 1 }],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = 21;
  state.runnerTurnFlags = {
    ...state.runnerTurnFlags,
    stoleAgendaThisTurn: false,
    stoleAgendaLastTurn: false,
    runAttemptsLastTurn: 1,
    runAttemptsThisGame: 1,
  };
  const source = moveCorpCardToHq(state, 108);
  return apply(
    state,
    "corp",
    (action) =>
      action.type === "play_operation" && action.payload?.cardId === source,
  );
}

export function chooseTraceAmount(state: GameState, amount: number): GameState {
  const choice = state.pendingChoice!;
  const option = choice.options.find((option) => option.value === amount);
  const action = getLegalActions(state, choice.side).find(
    (action) => action.type === "resolve_choice",
  );
  if (!option || !action) throw Error("trace_test_amount_not_offered");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: choice.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [option.id],
    },
  });
  if (!result.ok) throw Error(result.error.code);
  const validation = validateGameState(result.state);
  if (!validation.ok) throw Error(validation.errors.join("|"));
  return result.state;
}

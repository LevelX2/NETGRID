import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const TOLLKEEPER = 704;
export const LATTICE = 629;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "tollkeeper-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: TOLLKEEPER, quantity: 1 }],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "tollkeeper-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: LATTICE, quantity: 1 }],
};

export function offer(
  state: GameState,
  side: "corp" | "runner",
  type: LegalAction["type"],
  predicate: (action: LegalAction) => boolean = () => true,
) {
  const action = getLegalActions(state, side).find(
    (candidate) => candidate.type === type && predicate(candidate),
  );
  if (!action)
    throw new Error(`Missing ${side} ${type} at ${state.timingPoint}`);
  return action;
}

export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  const validation = validateGameState(result.state);
  if (!validation.ok) throw new Error(JSON.stringify(validation));
  return result.state;
}

export function fixture(credits = 5, decoder = false) {
  let state = createGameAfterSetup({
    seed: "tollkeeper-native",
    corpDeck,
    runnerDeck,
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 10;
  state.runner.credits = 10;
  const ice = moveCorpCardToHq(state, TOLLKEEPER);
  const beforeInstall = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (action) => action.source === ice && action.payload?.serverId === "hq",
    ),
  );
  const installed = structuredClone(state);
  state = toRunnerTurnFromCorpMain(state);
  const breaker = decoder ? moveRunnerCardToGrip(state, LATTICE) : undefined;
  if (breaker) {
    state = apply(
      state,
      offer(
        state,
        "runner",
        "install_card",
        (action) => action.source === breaker,
      ),
    );
  }
  state.runner.credits = credits;
  const before = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      "start_run",
      (action) => action.payload?.serverId === "hq",
    ),
  );
  const approach = structuredClone(state);
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (action) => action.source === ice),
  );
  return { beforeInstall, installed, before, approach, state, ice, breaker };
}

export function breakSubroutine(state: GameState, index: number) {
  return apply(
    state,
    offer(
      state,
      "runner",
      "break_subroutine",
      (action) => action.payload?.subroutineIndex === index,
    ),
  );
}

export function resolveEncounter(state: GameState) {
  return apply(state, offer(state, "runner", "continue_run"));
}

export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok) throw new Error(JSON.stringify(replay));
  if (hashState(replay.state) !== hashState(after))
    throw new Error("Replay hash mismatch");
}

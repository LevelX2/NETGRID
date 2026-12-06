import {
  createGameAfterSetup,
  applyAction,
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
  scoreCorpAgendaForTest,
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect } from "vitest";

export function offer(
  state: GameState,
  predicate: (a: LegalAction) => boolean,
) {
  const action = [
    ...getLegalActions(state, "corp"),
    ...getLegalActions(state, "runner"),
  ].find(predicate);
  if (!action)
    throw Error(
      "Missing native offer: " +
        state.timingPoint +
        " " +
        JSON.stringify(
          getLegalActions(state, state.activeSide).map((a) => ({
            type: a.type,
            source: a.source,
          })),
        ),
    );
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
  if (!result.ok) throw Error(result.error.code + ": " + result.error.message);
  return result.state;
}
export function choice(state: GameState, id: string) {
  return apply(
    state,
    offer(state, (a) => a.type === "resolve_choice"),
    { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [id] },
  );
}
export function fixture(copies = 1, shield = false, runnerTurn = true) {
  let state = createGameAfterSetup({
    seed: "emergency-mandate",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 724, quantity: 3 },
        { id: 63, quantity: 1 },
        { id: 658, quantity: 1 },
        { id: 499, quantity: 2 },
        { id: 505, quantity: 2 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 165, quantity: 3 },
        { id: 273, quantity: 1 },
        { id: 373, quantity: 1 },
      ],
    },
  });
  state = apply(
    state,
    offer(state, (a) => a.type === "mandatory_draw"),
  );
  for (let n = 0; n < copies; n++) scoreCorpAgendaForTest(state, 724);
  if (shield) installRunnerProgramForTest(state, 273);
  if (runnerTurn) state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  moveRunnerCardToGrip(state, 165);
  // A full ordinary grip plus the played event; avoid fixture-induced flatlines.
  while (state.runner.grip.length < 6) {
    const id = state.runner.stack[0]!;
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  return state;
}
export function receiveTag(state: GameState) {
  return apply(
    state,
    offer(
      state,
      (a) =>
        a.type === "play_event" &&
        state.cardInstances[a.source]?.definitionId === 165,
    ),
  );
}
export function accessTag(state: GameState) {
  state = apply(
    state,
    offer(state, (a) => a.type === "start_run" && a.payload?.serverId === "r1"),
  );
  for (let n = 0; n < 8; n++) {
    const access = getLegalActions(state, "runner").find(
      (a) => a.type === "access_card",
    );
    if (access) return apply(state, access);
    state = apply(
      state,
      offer(
        state,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      ),
    );
  }
  throw Error("Native remote access was not reached");
}
export function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashState(result.state)).toBe(hashState(after));
  expect(result.state.randomDrawRecords).toEqual(after.randomDrawRecords);
}

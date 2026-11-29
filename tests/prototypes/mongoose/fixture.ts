import "./adapter";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  encounterIce,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "../../../packages/shared/src/index";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "mongoose-native-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 266, quantity: 1 },
    { id: 224, quantity: 1 },
  ],
};
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "mongoose-native-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 645, quantity: 2 }],
};

export function offered(
  state: GameState,
  side: "runner" | "corp",
  predicate: (action: LegalAction) => boolean,
): LegalAction {
  const action = getLegalActions(state, side).find(predicate);
  if (!action)
    throw Error(
      `Missing native ${side} action at ${state.stateVersion}/${state.timingPoint}`,
    );
  return action;
}
export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}
export function choice(state: GameState, optionId: string): GameState {
  if (!state.pendingChoice) throw Error("Missing native choice");
  return apply(
    state,
    offered(
      state,
      state.pendingChoice.side,
      (a) => a.type === "resolve_choice",
    ),
    { choiceId: state.pendingChoice.choiceId, selectedOptionIds: [optionId] },
  );
}
export function initial(programs: number[] = [266], copies = 1): GameState {
  const state = createGameAfterSetup({
    seed: "mw-mongoose-native-20261129",
    runnerDeck,
    corpDeck,
  });
  // Arrange a deterministic pre-action fixture, never substitute views or offers.
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  for (const id of state.runner.grip) {
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    state.runner.stack.push(id);
  }
  state.runner.grip = [];
  for (const id of state.corp.rd
    .filter((id) => state.cardInstances[id]!.definitionId === 645)
    .slice(0, copies)) {
    state.corp.rd = state.corp.rd.filter((other) => other !== id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  for (const id of programs) moveRunnerCardToGrip(state, id);
  state.corp.credits = 20;
  state.runner.credits = 30;
  return state;
}
export function installed(
  programs: number[] = [266],
  copies = 1,
): { before: GameState; state: GameState } {
  const before = initial(programs, copies);
  let state = apply(
    before,
    offered(before, "corp", (a) => a.type === "mandatory_draw"),
  );
  for (let index = 0; index < copies; index++)
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          state.cardInstances[a.source]?.definitionId === 645 &&
          a.payload?.serverId === "rd",
      ),
    );
  state = toRunnerTurnFromCorpMain(state);
  for (const id of programs)
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) =>
          a.type === "install_card" &&
          state.cardInstances[a.source]?.definitionId === id,
      ),
    );
  return { before, state };
}
export function encounter(programs: number[] = [266], copies = 1): GameState {
  return encounterIce(installed(programs, copies).state, "rd", 645);
}
export const pay = (state: GameState) =>
  offered(
    state,
    "runner",
    (a) =>
      a.type === "continue_run" &&
      a.payOrTrashProgramSubroutineIndexes?.join(",") === "0",
  );
export const refuse = (state: GameState) =>
  offered(
    state,
    "runner",
    (a) => a.type === "continue_run" && a.costs.length === 0,
  );

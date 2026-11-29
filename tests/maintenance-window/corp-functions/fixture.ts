import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  installRunnerProgramForTest,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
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
  id: "corp-functions-native-fixture",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 635, quantity: 2 },
    { id: 636, quantity: 2 },
    { id: 637, quantity: 3 },
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "corp-functions-runner-native-fixture",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 286, quantity: 1 },
    { id: 226, quantity: 1 },
  ],
};

export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
): GameState {
  if (!action) throw new Error("fixture requires a real native offer");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok)
    throw new Error(result.error.code + ": " + result.error.message);
  return result.state;
}
export function offer(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  definitionId?: number,
  serverId?: string,
) {
  const action = getLegalActions(state, side).find(
    (a) =>
      a.type === type &&
      (definitionId === undefined ||
        state.cardInstances[a.source]?.definitionId === definitionId) &&
      (serverId === undefined || a.payload?.serverId === serverId),
  );
  if (!action)
    throw new Error(
      JSON.stringify({
        missingNativeOffer: type,
        side,
        definitionId,
        serverId,
        timingPoint: state.timingPoint,
        legal: getLegalActions(state, side).map((a) => ({
          type: a.type,
          source: a.source,
          payload: a.payload,
        })),
      }),
    );
  return action;
}
export function corpMain(definitionId = 637, credits = 20) {
  let state = createGameAfterSetup({
    seed: "corp-functions-native-v1",
    corpDeck,
    runnerDeck,
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  moveCorpCardToHq(state, definitionId);
  state.corp.credits = credits;
  return state;
}
export function approach(definitionId: 635 | 636, credits = 10) {
  let state = corpMain(definitionId);
  const iceId = putCorpIceOnServer(state, "rd", definitionId);
  installRunnerProgramForTest(state, 286);
  installRunnerProgramForTest(state, 226);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = credits;
  state = apply(state, offer(state, "runner", "start_run", undefined, "rd"));
  return { state, iceId };
}
export function encounter(definitionId: 635 | 636, credits = 10) {
  const start = approach(definitionId, credits);
  return enterEncounterFromMovementWindow(
    apply(start.state, offer(start.state, "corp", "rez_ice", definitionId)),
  );
}
export function installExchange(state: GameState) {
  return apply(state, offer(state, "corp", "install_card", 637, "new_remote"));
}
export function rezExchange(state: GameState) {
  return apply(state, offer(state, "corp", "rez_card", 637));
}
export function corpChoice(state: GameState, selectedOptionId: string) {
  return apply(state, offer(state, "corp", "resolve_choice"), {
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [selectedOptionId],
  });
}
export function nextCorpStart(state: GameState) {
  const runner = toRunnerTurnFromCorpMain(state);
  return apply(runner, offer(runner, "runner", "end_turn"));
}
export function toCorpMain(state: GameState) {
  return apply(state, offer(state, "corp", "mandatory_draw"));
}

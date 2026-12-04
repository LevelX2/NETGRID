import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  encounterIce,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "../../../packages/shared/src/index";

export const TUNING_FORK = 711;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "tuning-fork-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: TUNING_FORK, quantity: 2 },
  ],
};
const iceIds = [17, 442, 449, 461, 613];
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "tuning-fork-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards.filter(
      (card) => !iceIds.includes(card.id),
    ),
    ...iceIds.map((id) => ({ id, quantity: 1 })),
  ],
};
export function offer(
  state: GameState,
  type: LegalAction["type"],
  predicate: (action: LegalAction) => boolean = () => true,
  side: "runner" | "corp" = "runner",
): LegalAction {
  const action = getLegalActions(state, side).find(
    (candidate) => candidate.type === type && predicate(candidate),
  );
  if (!action) throw Error(`Missing native ${side} ${type}`);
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
  if (!result.ok) throw Error(result.error.code + ": " + result.error.message);
  const validation = validateGameState(result.state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  return result.state;
}
export function runnerStart() {
  const state = toRunnerTurn(
    createGameAfterSetup({ seed: "tuning-fork-native", corpDeck, runnerDeck }),
  );
  state.runner.credits = 30;
  state.corp.credits = 30;
  moveRunnerCardToGrip(state, TUNING_FORK);
  return state;
}
export function fixture(ice = 613, copies = 1) {
  let state = runnerStart();
  const beforeInstall = structuredClone(state);
  for (let index = 0; index < copies; index++) {
    const source =
      state.runner.grip.find(
        (id) => state.cardInstances[id]!.definitionId === TUNING_FORK,
      ) ??
      state.runner.stack.find(
        (id) => state.cardInstances[id]!.definitionId === TUNING_FORK,
      );
    if (!source) throw Error("Missing Tuning Fork copy");
    if (!state.runner.grip.includes(source)) {
      state.runner.stack.splice(state.runner.stack.indexOf(source), 1);
      state.runner.grip.push(source);
      state.cardInstances[source]!.zone = { side: "runner", zone: "grip" };
    }
    state = apply(
      state,
      offer(state, "install_card", (a) => a.source === source),
    );
  }
  const installed = structuredClone(state);
  const target = putCorpIceOnServer(state, "rd", ice);
  const beforeRun = structuredClone(state);
  state = encounterIce(state, "rd", ice);
  const source = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === TUNING_FORK,
  )!;
  return { beforeInstall, installed, beforeRun, state, source, target };
}
export function breakOffer(state: GameState, count: number) {
  return offer(
    state,
    "break_subroutine",
    (action) =>
      state.cardInstances[action.source]?.definitionId === TUNING_FORK &&
      action.subroutineIndexes?.length === count,
  );
}
export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok || hashState(replay.state) !== hashState(after))
    throw Error("Tuning Fork replay mismatch");
}

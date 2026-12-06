import { getLegalActions } from "../../packages/engine/src/index";
import type { GameState } from "../../packages/shared/src/index";
import {
  applyChoices,
  installRunnerResourceForTest,
  moveCorpCardToArchives,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  fortFixture,
  offered,
} from "../maintenance-window/fort-strength-relay/fixture";

/** Premised presentation fixture; subsequent plays and choices use native actions. */
export function corporationOperationFixture(
  cardId: number,
  hiddenResources = false,
) {
  const resourceIds = hiddenResources ? [190, 191] : [360, 361];
  let state = fortFixture(
    [],
    491,
    [cardId, 400, 415, 444],
    resourceIds,
  ).corpMainState;
  state.corp.credits = 100;
  state.corp.clicks = 30;
  state.runner.credits = 100;
  state.runner.tags = 4;
  const first = putCorpRootInRemote(state, 400);
  state.cardInstances[first]!.advancementCounters = 3;
  const second = moveCorpCardToHq(state, 415);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "install_card" && a.source === second,
    ),
  );
  moveCorpCardToArchives(state, 444);
  const resources = resourceIds.map((id) =>
    installRunnerResourceForTest(state, id),
  );
  if (hiddenResources)
    for (const id of resources) {
      state.cardInstances[id]!.faceup = false;
      state.cardInstances[id]!.rezzed = false;
    }
  for (const id of [629, 630, 631, 664, 665, 666])
    moveRunnerCardToGrip(state, id);
  state.runnerTurnFlags = {
    ...state.runnerTurnFlags,
    stoleAgendaThisTurn: false,
    stoleAgendaLastTurn: true,
    stolenAgendaAdvancementCountersLastTurn: 4,
    runAttemptsLastTurn: 2,
    runAttemptsThisGame: 2,
    trashedNodeLastTurn: true,
    installedResourceIdsLastTurn: resources,
  };
  const source = moveCorpCardToHq(state, cardId);
  const plays = getLegalActions(state, "corp").filter(
    (a) => a.type === "play_operation" && a.source === source,
  );
  if (!plays.length) throw Error(`Missing native operation offer: ${cardId}`);
  return { state, source, plays, resources };
}

export function resolveOperationChoices(
  initial: GameState,
  runnerWinsTrace = false,
): GameState[] {
  const states: GameState[] = [];
  let state = initial;
  for (let step = 0; state.pendingChoice && step < 20; step++) {
    const choice = state.pendingChoice;
    const count = Math.max(
      choice.minSelections,
      Math.min(choice.maxSelections, 1),
    );
    const options =
      runnerWinsTrace &&
      choice.side === "runner" &&
      choice.source.startsWith("trace:")
        ? choice.options.slice(-count)
        : choice.options.slice(0, count);
    if (options.length < choice.minSelections)
      throw Error("Insufficient native operation choice options");
    const before = state;
    state = applyChoices(
      state,
      choice.side,
      options.map((option) => option.id),
    );
    assertReplay(before, state);
    states.push(state);
  }
  if (state.pendingChoice)
    throw Error("Native operation choice did not finish");
  return states;
}

import { createGameAfterSetup } from "../index";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  encounterIce,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";
import { patienceCorpDeck, finishPatienceRun } from "./patience-fixture";
export { apply, applyChoice, encounterIce };
export const finishRun = finishPatienceRun;

export const oneHandClappingRunnerDeck: DeckDefinition = {
  id: "one-hand-clapping-native-runner",
  name: "One Hand Clapping native",
  side: "runner",
  identity: 587,
  cards: [
    { id: 1046, quantity: 2 },
    { id: 223, quantity: 1 },
    { id: 283, quantity: 1 },
    { id: 591, quantity: 1 },
    { id: 595, quantity: 12 },
  ],
};

/** Controlled initial board; installations and all subsequent transitions are native. */
export function oneHandClappingSetup(
  iceDefinitionId = 449,
  installCloak = false,
) {
  let state = createGameAfterSetup({
    seed: "one-hand-clapping-native",
    runnerDeck: oneHandClappingRunnerDeck,
    corpDeck: patienceCorpDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.runner.credits = 30;
  state.corp.credits = 30;
  const ice = putCorpIceOnServer(state, "hq", iceDefinitionId);
  state = toRunnerTurnFromCorpMain(state);
  const breaker = moveRunnerCardToGrip(state, 1046);
  const before = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === breaker,
  );
  let cloak: string | undefined;
  if (installCloak) {
    cloak = moveRunnerCardToGrip(state, 223);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === cloak,
    );
  }
  return { state, before, breaker, ice, cloak };
}

export function endTurnAndDiscard(state: GameState): GameState {
  let next = apply(state, state.activeSide, (a) => a.type === "end_turn");
  while (next.pendingChoice?.source === "discard_phase")
    next = applyChoice(
      next,
      next.pendingChoice.side,
      String(next.pendingChoice.options[0]!.id),
    );
  return next;
}

export function nextRunnerTurn(state: GameState): GameState {
  let next = endTurnAndDiscard(state);
  next = apply(next, "corp", (a) => a.type === "mandatory_draw");
  return endTurnAndDiscard(next);
}

import { createGameAfterSetup, getLegalActions } from "../index";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  encounterIce,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";
export { apply, applyChoice, encounterIce };

export const patienceRunnerDeck: DeckDefinition = {
  id: "patience-native-runner",
  name: "Patience native",
  side: "runner",
  identity: 587,
  cards: [
    { id: 1041, quantity: 2 },
    { id: 223, quantity: 1 },
    { id: 283, quantity: 1 },
    { id: 591, quantity: 1 },
    { id: 595, quantity: 12 },
  ],
};
export const patienceCorpDeck: DeckDefinition = {
  id: "patience-native-corp",
  name: "Patience native",
  side: "corp",
  identity: 3,
  cards: [
    { id: 449, quantity: 1 },
    { id: 456, quantity: 1 },
    { id: 491, quantity: 1 },
    { id: 435, quantity: 1 },
    { id: 442, quantity: 1 },
    { id: 588, quantity: 12 },
    { id: 596, quantity: 12 },
  ],
};

/** Controlled initial position; every installation and subsequent transition is native. */
export function patienceSetup(iceDefinitionId = 449, installCloak = false) {
  let state = createGameAfterSetup({
    seed: "patience-native",
    runnerDeck: patienceRunnerDeck,
    corpDeck: patienceCorpDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.runner.credits = 20;
  state.corp.credits = 30;
  const ice = putCorpIceOnServer(state, "hq", iceDefinitionId);
  state = toRunnerTurnFromCorpMain(state);
  const patience = moveRunnerCardToGrip(state, 1041);
  const before = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === patience,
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
  return { state, before, patience, ice, cloak };
}

export function nextPatienceTurn(state: GameState): GameState {
  let next = apply(state, "runner", (a) => a.type === "end_turn");
  while (next.pendingChoice?.source === "discard_phase")
    next = applyChoice(
      next,
      next.pendingChoice.side,
      String(next.pendingChoice.options[0]!.id),
    );
  next = apply(next, "corp", (a) => a.type === "mandatory_draw");
  next = apply(next, "corp", (a) => a.type === "end_turn");
  while (next.pendingChoice?.source === "discard_phase")
    next = applyChoice(
      next,
      next.pendingChoice.side,
      String(next.pendingChoice.options[0]!.id),
    );
  return next;
}

export function finishPatienceRun(state: GameState): GameState {
  let next = state;
  for (let i = 0; next.run && i < 30; i++) {
    if (next.pendingChoice)
      throw new Error(
        "unexpected_patience_choice:" + next.pendingChoice.source,
      );
    const actions = getLegalActions(next, next.activeSide);
    const action = actions.find((a) =>
      ["continue_run", "access_card", "steal_agenda", "no_action"].includes(
        a.type,
      ),
    );
    if (!action)
      throw new Error(
        "patience_unhandled_run_step:" +
          next.timingPoint +
          ":" +
          actions.map((a) => a.type).join(","),
      );
    next = apply(next, next.activeSide, (a) => a.actionId === action.actionId);
  }
  if (next.run) throw new Error("patience_run_did_not_finish");
  return next;
}

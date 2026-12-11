import { createGameAfterSetup } from "../index";
import type { DeckDefinition } from "@netgrid/shared";
import { patienceCorpDeck } from "./patience-fixture";
import {
  apply,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

export {
  apply,
  encounterIce,
  moveRunnerCardToGrip,
} from "./mechanic-smoke-fixtures";
export {
  finishPatienceRun as finishRun,
  nextPatienceTurn as nextTurn,
} from "./patience-fixture";

export const tenebrumRunnerDeck: DeckDefinition = {
  id: "tenebrum-native-runner",
  name: "Runabout native",
  side: "runner",
  identity: 587,
  cards: [
    { id: 1053, quantity: 2 },
    { id: 1041, quantity: 2 },
    { id: 1044, quantity: 1 },
    { id: 1045, quantity: 1 },
    { id: 1046, quantity: 1 },
    { id: 223, quantity: 1 },
    { id: 224, quantity: 1 },
    { id: 251, quantity: 3 },
    { id: 149, quantity: 1 },
    { id: 283, quantity: 1 },
    { id: 388, quantity: 1 },
    { id: 226, quantity: 1 },
    { id: 52, quantity: 1 },
    { id: 600, quantity: 2 },
    { id: 591, quantity: 1 },
    { id: 595, quantity: 12 },
  ],
};

/** Controlled opening; subsequent installation, run and turn transitions are native. */
export function tenebrumSetup(
  iceDefinitionId = 449,
  install = true,
  breakerDefinitionId = 1041,
) {
  let state = createGameAfterSetup({
    seed: "tenebrum-native",
    runnerDeck: tenebrumRunnerDeck,
    corpDeck: patienceCorpDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.runner.credits = 30;
  state.corp.credits = 30;
  const ice = putCorpIceOnServer(state, "hq", iceDefinitionId);
  state = toRunnerTurnFromCorpMain(state);
  const breaker = moveRunnerCardToGrip(state, breakerDefinitionId);
  const runabout = moveRunnerCardToGrip(state, 1053);
  const before = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === breaker,
  );
  if (install)
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === runabout,
    );
  return { state, before, runabout, breaker, ice };
}

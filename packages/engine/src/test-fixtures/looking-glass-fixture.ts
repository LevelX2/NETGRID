import { createGameAfterSetup } from "../index";
import {
  apply,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";
import { patienceCorpDeck, patienceRunnerDeck } from "./patience-fixture";
export { apply, encounterIce } from "./mechanic-smoke-fixtures";
export {
  nextPatienceTurn as nextTurn,
  finishPatienceRun as finishRun,
} from "./patience-fixture";

export const lookingGlassRunnerDeck = {
  ...patienceRunnerDeck,
  id: "looking-glass-native-runner",
  cards: patienceRunnerDeck.cards.map((c) =>
    c.id === 1041 ? { ...c, id: 1045 } : c,
  ),
};

/** Controlled known ICE strength; installation, funding, run and turn transitions are native. */
export function lookingGlassSetup(strength = 4, installCloak = false) {
  let state = createGameAfterSetup({
    seed: "looking-glass-native",
    runnerDeck: lookingGlassRunnerDeck,
    corpDeck: patienceCorpDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.runner.credits = 30;
  state.corp.credits = 30;
  const ice = putCorpIceOnServer(state, "hq", 449);
  state.cardInstances[ice]!.strengthModifier = strength;
  state = toRunnerTurnFromCorpMain(state);
  const glass = moveRunnerCardToGrip(state, 1045);
  const before = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === glass,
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
  return { before, state, ice, glass, cloak };
}

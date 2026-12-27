import { createGameAfterSetup } from "../../packages/engine/src/index";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { access, corpDeck, runnerDeck } from "../maintenance-window/recall-container/fixture";

export function markerAccess(credits: number, counters = 2) {
  let state = createGameAfterSetup({
    seed: "mika-noll-repo",
    corpDeck: { ...corpDeck, cards: [...corpDeck.cards, { id: 1245, quantity: 1 }] },
    runnerDeck,
  });
  state = apply(state, "corp", a => a.type === "mandatory_draw");
  const source = putCorpRootInRemote(state, 1245);
  for (let i = 0; i < counters; i++)
    state = apply(state, "corp", a => a.type === "advance_card" && a.source === source);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = credits;
  const opened = access(state);
  const declined = applyChoice(opened, "corp", "decline");
  const paid = applyChoice(opened, "corp", "pay");
  return { state, opened, declined, paid };
}

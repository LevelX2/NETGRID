import type { GameState } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import {
  apply,
  installRunnerResourceForTest,
  MECHANIC_SMOKE_DECKS,
  moveCorpCardToHq,
  putCorpRootInRemote,
} from "./mechanic-smoke-fixtures";

export function reclamationPosition(locked: boolean) {
  const { corp, runner } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const initial = createGameAfterSetup({
    seed: "reclamation-lock",
    runnerDeck: {
      ...runner,
      cards: [{ id: 204, quantity: 1 }, ...runner.cards],
    },
    corpDeck: {
      ...corp,
      cards: [
        { id: 409, quantity: 1 },
        { id: 449, quantity: 1 },
        { id: 563, quantity: 1 },
        ...corp.cards,
      ],
    },
  });
  const before = apply(initial, "corp", (a) => a.type === "mandatory_draw");
  before.corp.credits = 6;
  // The original fort survives scoring, so a newly created fort is distinguishable.
  putCorpRootInRemote(before, 563);
  const agenda = putCorpRootInRemote(before, 409);
  before.cardInstances[agenda]!.advancementCounters = 4;
  const wall = moveCorpCardToHq(before, 449);
  const lock = locked ? installRunnerResourceForTest(before, 204) : undefined;
  return { before, wall, agenda, lock };
}

export function scoreReclamation(state: GameState) {
  return apply(state, "corp", (a) => a.type === "score_agenda");
}

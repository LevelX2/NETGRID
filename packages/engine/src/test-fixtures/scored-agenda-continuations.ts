import { createGameAfterSetup } from "../index";
import {
  apply,
  MECHANIC_SMOKE_DECKS,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
  putCorpIceOnServer,
  moveCorpCardToArchives,
  moveCorpCardToHq,
} from "./mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "./index-test-helpers";

function corpMain(definitions: number[]) {
  const { corp, runner } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const state = apply(
    createGameAfterSetup({
      seed: "on-score-" + definitions.join("-"),
      runnerDeck: runner,
      corpDeck: {
        ...corp,
        cards: [
          ...definitions.map((id) => ({ id, quantity: 1 })),
          ...corp.cards,
        ],
      },
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.corp.credits = 5;
  state.corp.maxHandSize = 100;
  return state;
}

export function scoredHeadhunters(withPdca: boolean) {
  const start = corpMain(withPdca ? [61, 64] : [61]);
  const agenda = scoreCorpAgendaForTest(start, 61);
  const pdca = withPdca ? scoreCorpAgendaForTest(start, 64) : undefined;
  start.runner.tags = 1;
  return { start, agenda, pdca };
}

export function priorityWithScrapEater() {
  const start = corpMain([424, 1319, 1317]);
  const source = putCorpRootInRemote(start, 424);
  start.cardInstances[source]!.advancementCounters = 5;
  const ice = putCorpIceOnServer(start, "rd", 1319);
  const target = moveCorpCardToArchives(start, 1317);
  return { start, ice, target };
}

export function fundedReclamation(first: number) {
  const start = corpMain([409, first, 491]);
  const source = putCorpRootInRemote(start, 409);
  start.cardInstances[source]!.advancementCounters = 4;
  const contract = addRezzedCorpRootForTest(start, 117, "r2", "contract");
  start.cardInstances[contract]!.advancementCounters = 1;
  const firstIce = moveCorpCardToHq(start, first);
  const next = moveCorpCardToHq(start, 491);
  const funded = apply(
    start,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === contract,
  );
  return { start, firstIce, next, funded };
}

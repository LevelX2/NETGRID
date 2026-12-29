import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import {
  apply,
  applyChoices,
  scoreCorpAgendaForTest,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

export function boardMemberStart(copies = 2, seed = "mixed-board") {
  const corp = DEMO_DECKS.demo_corp_001;
  const before = toRunnerTurn(
    createGameAfterSetup({
      seed,
      agendaPointsToWin: 7,
      corpDeck: {
        ...corp,
        cards: [...corp.cards, { id: 59, quantity: copies }],
      },
      runnerDeck: DEMO_DECKS.demo_runner_001,
    }),
  );
  const sources = Array.from({ length: copies }, () =>
    scoreCorpAgendaForTest(before, 59),
  ).sort();
  before.corp.scoreArea.reverse();
  const start = apply(before, "runner", (a) => a.type === "end_turn");
  const drawn = apply(start, "corp", (a) => a.type === "mandatory_draw");
  return { before, sources, start, drawn };
}

export function answerBoardMember(state: GameState, accept: boolean) {
  const ability = accept
    ? "accept_extra_action_offer"
    : "decline_extra_action_offer";
  return apply(
    state,
    "corp",
    (a) => a.payload?.actionEconomyAbility === ability,
  );
}

export function virusLookStart(boardwalk = 2, thought = 3) {
  const state = createGameAfterSetup({
    seed: "two-private-looks",
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const before = apply(state, "corp", (a) => a.type === "mandatory_draw");
  before.corp.maxHandSize = 100;
  before.purgeableRunnerVirusCounters = { corp: { boardwalk, thought } };
  return before;
}

export function startRunnerWithLooks(state: GameState) {
  return apply(state, "corp", (a) => a.type === "end_turn");
}

export function finishLook(state: GameState) {
  return applyChoices(state, "runner", ["done"]);
}

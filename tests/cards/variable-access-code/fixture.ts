import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  installRunnerProgramForTest,
  putCorpIceOnServer,
  setCardCounterForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const variableAccessCode = 1142;
export const decoder = 1178;
export const otherBreaker = 248;
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: decoder, quantity: 1 },
    { id: otherBreaker, quantity: 1 },
  ],
};
export const variableRunnerDeck = runnerDeck.cards.map(({ id, quantity }) => ({
  cardId: id,
  quantity,
}));

export function approachVariableCode(state: GameState) {
  return apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
}

export function variableAccessFixture({
  marks = [2, 1],
  credits = 6,
  nonBreakerMarks = 0,
  scenarioKey = "engine",
}: {
  marks?: readonly number[];
  credits?: number;
  nonBreakerMarks?: number;
  scenarioKey?: string;
} = {}) {
  const otherProgram = 276; // Skivviss: installed Program, not an Icebreaker.
  let s = createGameAfterSetup({
    seed: "rip-variable-access-code-" + scenarioKey,
    matchId: "rip-variable-access-code-" + scenarioKey,
    runnerDeck: nonBreakerMarks
      ? {
          ...runnerDeck,
          cards: [...runnerDeck.cards, { id: otherProgram, quantity: 1 }],
        }
      : runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: variableAccessCode, quantity: 1 },
      ],
    },
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = credits;
  s.runner.clicks = 4;
  s.corp.credits = 5;
  const ice = putCorpIceOnServer(s, "rd", variableAccessCode);
  const primary = installRunnerProgramForTest(s, decoder);
  const secondary = installRunnerProgramForTest(s, otherBreaker);
  if (marks[0]) setCardCounterForTest(s, primary, "rip", marks[0]);
  if (marks[1]) setCardCounterForTest(s, secondary, "rip", marks[1]);
  if (nonBreakerMarks) {
    const nonBreaker = installRunnerProgramForTest(s, otherProgram);
    setCardCounterForTest(s, nonBreaker, "rip", nonBreakerMarks);
  }
  const approach = approachVariableCode(s);
  const encounter = apply(
    approach,
    "corp",
    (a) => a.type === "rez_ice" && a.source === ice,
  );
  return { before: s, approach, encounter, ice, primary, secondary };
}

export function pumpVariableDecoder(s: GameState, primary: string) {
  for (let i = 0; i < 2; i++)
    s = apply(
      s,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === primary,
    );
  return s;
}

import {
  addRezzedCorpRootForTest,
  addCorpCardToHqForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
  validateGameState,
  replayEvents,
  hashState,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../../packages/shared/src/index";
import {
  encounterIce,
  moveRunnerCardToGrip,
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
  breakCurrentSubroutine,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "puzzle-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1021, quantity: 2 }],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "puzzle-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![228, 266].includes(c.id),
    ),
    { id: 228, quantity: 1 },
    { id: 266, quantity: 1 },
  ],
};
export function offer(
  s: GameState,
  side: "corp" | "runner",
  type: LegalAction["type"],
  pred: (a: LegalAction) => boolean = () => true,
) {
  const a = getLegalActions(s, side).find((a) => a.type === type && pred(a));
  if (!a)
    throw Error(
      JSON.stringify({
        missing: type,
        side,
        timing: s.timingPoint,
        actions: getLegalActions(s, side),
      }),
    );
  return a;
}
export function apply(s: GameState, a: LegalAction) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  const v = validateGameState(r.state);
  if (!v.ok) throw Error(JSON.stringify(v));
  return r.state;
}
export const strengthCounterCards = [
  {
    definitionId: 1021,
    title: "Chinese Finger Puzzle",
    counterType: "puzzle",
    counterLabel: "Puzzle",
    breakerId: 228,
    breakerStrength: 5,
    breakCreditCost: 2,
    rezCost: 5,
    printedStrength: 3,
    pumpBreakerId: 266,
    incompatibleSubtype: "sentry",
  },
  {
    definitionId: 1025,
    title: "Acid Wall",
    counterType: "acid",
    counterLabel: "Acid",
    breakerId: 286,
    breakerStrength: 2,
    breakCreditCost: 0,
    rezCost: 6,
    printedStrength: 3,
    pumpBreakerId: 266,
    incompatibleSubtype: "sentry",
  },
  {
    definitionId: 1029,
    title: "Leech",
    counterType: "leech",
    counterLabel: "Leech",
    breakerId: 266,
    breakerStrength: 1,
    breakCreditCost: 2,
    rezCost: 6,
    printedStrength: 2,
    pumpBreakerId: 226,
    incompatibleSubtype: "code_gate",
  },
] as const;

export function fixture(programs: number[] = [228, 266], definitionId = 1021) {
  const fixtureCorpDeck =
    definitionId === 1021
      ? corpDeck
      : {
          ...corpDeck,
          id: `strength-counter-corp-${definitionId}`,
          cards: [
            ...DEMO_DECKS.demo_corp_001.cards,
            { id: definitionId, quantity: 2 },
          ],
        };
  const fixtureRunnerDeck = {
    ...runnerDeck,
    cards: [
      ...runnerDeck.cards,
      ...programs
        .filter((id) => !runnerDeck.cards.some((c) => c.id === id))
        .map((id) => ({ id, quantity: 1 })),
    ],
  };
  let s = createGameAfterSetup({
    seed: "puzzle-native",
    corpDeck: fixtureCorpDeck,
    runnerDeck: fixtureRunnerDeck,
  });
  s = apply(s, offer(s, "corp", "mandatory_draw"));
  s.corp.credits = 40;
  s.runner.credits = 40;
  const ice = moveCorpCardToHq(s, definitionId);
  const preparation = structuredClone(s);
  s = apply(
    s,
    offer(
      s,
      "corp",
      "install_card",
      (a) => a.source === ice && a.payload?.serverId === "rd",
    ),
  );
  s = toRunnerTurnFromCorpMain(s);
  for (const id of programs) {
    const c = moveRunnerCardToGrip(s, id);
    s = apply(
      s,
      offer(s, "runner", "install_card", (a) => a.source === c),
    );
  }
  const before = structuredClone(s);
  s = encounterIce(s, "rd", definitionId);
  return {
    before,
    state: s,
    ice,
    preparation,
    corpDeck: fixtureCorpDeck,
    runnerDeck: fixtureRunnerDeck,
  };
}
export function passed(s: GameState, breaker = 228) {
  s = breakCurrentSubroutine(s, breaker, 0);
  return apply(s, offer(s, "runner", "continue_run"));
}
export function response(s: GameState, decision: string) {
  return apply(
    s,
    offer(s, "runner", "continue_run", (a) => a.payload?.decision === decision),
  );
}
export function target(s: GameState) {
  return apply(
    s,
    offer(s, "corp", "continue_run", (a) => a.payload?.decision === "target"),
  );
}
export function temporaryFixture(definitionId = 1021) {
  let s = fixture([], definitionId).before;
  addRezzedCorpRootForTest(s, 570, "r1", "dreff");
  const ice = addCorpCardToHqForTest(s, definitionId, "temporary-puzzle");
  const before = structuredClone(s);
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "r1"),
  );
  const choice = s.pendingChoice!;
  const r = applyAction(s, {
    matchId: s.matchId,
    side: choice.side,
    actionId: offer(s, choice.side, "resolve_choice").actionId,
    clientKnownStateVersion: s.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [choice.options.find((o) => o.value === ice)!.id],
    },
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  return { before, state: r.state, ice };
}
export function assertReplay(before: GameState, after: GameState) {
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  if (!r.ok) throw Error(JSON.stringify(r));
  if (hashState(r.state) !== hashState(after))
    throw Error("Replay hash mismatch");
}

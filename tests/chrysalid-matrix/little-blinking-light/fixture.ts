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
  type PlayerAction,
} from "../../../packages/shared/src/index";
import {
  encounterIce,
  moveRunnerCardToGrip,
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

import {
  addRezzedCorpRootForTest,
  addCorpCardToHqForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "little-blinking-light-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1027, quantity: 2 }],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "little-blinking-light-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![266, 226, 224].includes(c.id),
    ),
    { id: 266, quantity: 1 },
    { id: 226, quantity: 1 },
    { id: 224, quantity: 1 },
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
export function apply(
  s: GameState,
  a: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  const validation = validateGameState(result.state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  return result.state;
}
export function choose(s: GameState, target: string) {
  const choice = s.pendingChoice!;
  const option = choice.options.find((o) => o.value === target);
  if (!option) throw Error("missing target");
  return apply(s, offer(s, choice.side, "resolve_choice"), {
    choiceId: choice.choiceId,
    selectedOptionIds: [option.id],
  });
}
export function fixture(programs: number[] = [266, 226]) {
  let s = createGameAfterSetup({
    seed: "little-blinking-light-native",
    corpDeck,
    runnerDeck,
  });
  s = apply(s, offer(s, "corp", "mandatory_draw"));
  s.corp.credits = 30;
  s.runner.credits = 30;
  const ice = moveCorpCardToHq(s, 1027);
  const beforeInstall = structuredClone(s);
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
    const card = moveRunnerCardToGrip(s, id);
    s = apply(
      s,
      offer(s, "runner", "install_card", (a) => a.source === card),
    );
  }
  return {
    beforeInstall,
    before: structuredClone(s),
    state: encounterIce(s, "rd", 1027),
    ice,
  };
}
export function temporaryFixture() {
  let s = fixture([266, 226]).before;
  addRezzedCorpRootForTest(s, 570, "r1", "dreff");
  const ice = addCorpCardToHqForTest(s, 1027, "temporary-light");
  const before = structuredClone(s);
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "r1"),
  );
  if (!s.pendingChoice?.source.startsWith("p3_54.delayed_success"))
    throw Error("temporary_encounter_missing");
  s = choose(s, ice);
  return { before, state: s, ice };
}
export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok || hashState(replay.state) !== hashState(after))
    throw Error(JSON.stringify(replay));
}

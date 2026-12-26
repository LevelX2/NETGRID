import { it, expect } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  createGameAfterSetup,
  hashState,
  validateGameState,
  applyAction,
} from "../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../packages/shared/src/index";
import {
  apply,
  applyChoice,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
  scoreCorpAgendaForTest,
  putCorpRootInRemote,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  corpDeck,
  install,
  assertReplay,
} from "../maintenance-window/anika-pell/fixture";
import {
  main,
  startRun,
  select,
  replayMatches,
  finishTraceWithZeroBids,
} from "../maintenance-window/direction-finding-hub/fixture";
import {
  handDiscardFixture,
  activateHandDiscard,
} from "../../packages/engine/src/test-fixtures/hand-discard-fixture";

function followup(
  initial: GameState,
  choice: NonNullable<GameState["pendingChoice"]>,
  option: string,
) {
  const before = hashState(initial);
  const a = getLegalActions(initial, choice.side).find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(
    applyAction(initial, {
      matchId: initial.matchId,
      side: choice.side,
      clientKnownStateVersion: initial.stateVersion - 1,
      actionId: a.actionId,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [option],
      },
    }).ok,
  ).toBe(false);
  expect(hashState(initial)).toBe(before);
  expect(validateGameState(initial).errors).toEqual([]);
  expect(initial.activeSide).toBe(choice.side);
  expect(initial.pendingChoice).toMatchObject({
    side: choice.side,
    source: choice.source,
    stateVersion: initial.stateVersion,
    options: choice.options,
  });
  return applyChoice(initial, choice.side, option);
}

it("LION-14 restores the pharmacy after both run-end replacements", () => {
  let s = createGameAfterSetup({
    seed: "lion14",
    corpDeck,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 310, quantity: 1 },
        { id: 732, quantity: 1 },
      ],
    },
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s.corp.credits = 40;
  s.corp.clicks = 12;
  s = install(s, 449, "hq", false).state;
  s = install(s).state;
  s = install(s).state;
  s = install(s, 541, "new_remote").state;
  s = toRunnerTurnFromCorpMain(s);
  installRunnerResourceForTest(s, 732);
  const source = moveRunnerCardToGrip(s, 310);
  const initial = structuredClone(s);
  const clicks = s.runner.clicks;
  const cash = s.corp.credits;
  s = apply(
    s,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === source &&
      a.payload?.serverId === "hq",
  );
  for (let i = 0; i < 8 && s.run; i++) {
    const choices = getLegalActions(s, s.activeSide);
    const next =
      choices.find((a) => a.type === "jack_out") ??
      choices.find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    if (!next) throw Error("missing " + choices.map((a) => a.type));
    s = apply(s, next.side, (a) => a.actionId === next.actionId);
  }
  const parked = s.pendingRunEndCreditRewards!.suspendedChoice!;
  expect(parked.source).toBe("damage.first_suffered_draw");
  expect(s.runner.coreDamage).toBe(1);
  expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
  s = applyChoice(JSON.parse(JSON.stringify(s)), "corp", "redirect_1");
  expect(s.pendingRunEndCreditRewards!.suspendedChoice).toEqual(parked);
  const wrongSide = structuredClone(s);
  wrongSide.pendingRunEndCreditRewards!.returnActiveSide = "corp";
  expect(validateGameState(wrongSide).errors).toContain(
    "first_damage_suspended_choice_invalid",
  );
  expect(() => applyChoice(wrongSide, "corp", "redirect_0")).toThrow(
    "first_damage_suspended_choice_invalid",
  );
  const bad = structuredClone(s);
  bad.pendingRunEndCreditRewards!.suspendedChoice!.sourceCardDefinitionId =
    s.cardInstances[source]!.definitionId;
  expect(validateGameState(bad).errors).toContain(
    "first_damage_suspended_choice_invalid",
  );
  const hash = hashState(bad);
  expect(() => applyChoice(bad, "corp", "redirect_0")).toThrow();
  expect(hashState(bad)).toBe(hash);
  s = applyChoice(JSON.parse(JSON.stringify(s)), "corp", "redirect_0");
  const beforeDraw = s.runner.grip.length;
  expect(s.pendingChoice!.choiceId).not.toBe(parked.choiceId);
  expect(
    applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      clientKnownStateVersion: s.stateVersion,
      actionId: getLegalActions(s, "runner").find(
        (a) => a.type === "resolve_choice",
      )!.actionId,
      selectedChoices: {
        choiceId: parked.choiceId,
        selectedOptionIds: ["draw"],
      },
    }).ok,
  ).toBe(false);
  const end = followup(s, parked, "draw");
  expect(end.runner.grip).toHaveLength(beforeDraw + 1);
  expect(end.runner.clicks).toBe(clicks - 1);
  expect(end.corp.credits).toBe(cash + 3);
  expect(end.pendingRunEndCreditRewards).toBeUndefined();
  expect(end.pendingChoice).toBeUndefined();
  expect(end.runner.coreDamage).toBe(1);
  assertReplay(initial, end);
});
it("LION-14 restores the exact runner reaction after maintenance income", () => {
  const f = main();
  scoreCorpAgendaForTest(f.state, 638);
  const firm = putCorpRootInRemote(f.state, 541);
  Object.assign(f.state.cardInstances[firm]!, { rezzed: true, faceup: true });
  const begun = startRun(f, false, true);
  const paused = select(begun.state, "boost");
  const parked = paused.pendingMaintenanceEntryCreditRewards!.suspendedChoice!;
  expect(parked.side).toBe("runner");
  expect(getPlayerView(paused, "runner").pendingChoice).toBeUndefined();
  const resumed = select(JSON.parse(JSON.stringify(paused)), "redirect_0");
  const end = followup(resumed, parked, "pass");
  expect(end.corp.credits).toBe(begun.state.corp.credits + 2);
  replayMatches(begun.initial, finishTraceWithZeroBids(end));
});
it("LION-14 refuses a second return for one paid draw and discard", () => {
  const { state, sourceId } = handDiscardFixture(true);
  const drawing = activateHandDiscard(state, sourceId);
  const discard = applyChoice(
    drawing,
    "runner",
    drawing.pendingChoice!.options[0]!.id,
  );
  expect(discard.pendingCardEffectDrawContinuation).toBeUndefined();
  expect(discard.pendingCardEffectDiscardContinuation).toBeDefined();
  discard.pendingCardEffectDrawContinuation = structuredClone(
    drawing.pendingCardEffectDrawContinuation!,
  );
  expect(validateGameState(discard).ok).toBe(false);
  expect(() =>
    applyChoice(discard, "runner", discard.pendingChoice!.options[0]!.id),
  ).toThrow("card_effect_draw_discard_conflict");
});

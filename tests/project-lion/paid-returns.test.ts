import { paidReturnFixture } from "./paid-return-fixture";
import { it, expect } from "vitest";
import {
  replayEvents,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
  applyAction,
} from "../../packages/engine/src/index";
import type { GameState } from "../../packages/shared/src/index";
import {
  applyChoice,
  scoreCorpAgendaForTest,
  putCorpRootInRemote,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { assertReplay } from "../maintenance-window/anika-pell/fixture";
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
  const { initial, state, clicks, cash, source } = paidReturnFixture();
  let s = state;
  const parked = s.pendingRunEndCreditRewards!.suspendedChoice!;
  expect(parked.source).toBe("damage.first_suffered_draw");
  expect(s.runner.coreDamage).toBe(1);
  expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
  s = applyChoice(JSON.parse(JSON.stringify(s)), "corp", "redirect_1");
  expect(s.pendingRunEndCreditRewards!.suspendedChoice).toEqual(parked);
  const missingDraw = structuredClone(s);
  const saved = missingDraw.pendingRunEndCreditRewards!.suspendedChoice!;
  saved.options = saved.options.filter(o => o.id !== "draw");
  expect(validateGameState(missingDraw).errors).toContain(
    "first_damage_suspended_choice_invalid",
  );
  expect(() => applyChoice(missingDraw, "corp", "redirect_0")).toThrow(
    "first_damage_suspended_choice_invalid",
  );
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

it("LION-27 rejects a damaged run-end assignment before the first allocation", () => {
  const { state, source } = paidReturnFixture();
  expect(state.stateVersion).toBe(12);
  expect(state.cardInstances[source]!.definitionId).toBe(310);
  const row = (s: GameState) => s.pendingRunEndCreditRewards!.remaining[0]!;
  const edits: Array<(s: GameState) => void> = [
    (s) => {
      s.pendingChoice!.choiceId = "investment_firm_credit_gain_13";
    },
    (s) => {
      row(s).amount = 5;
    },
    (s) => {
      s.pendingRunEndCreditRewards!.remaining = [];
    },
    (s) => {
      Reflect.deleteProperty(s.pendingRunEndCreditRewards!, "remaining");
    },
    (s) => {
      delete s.pendingRunEndCreditRewards;
    },
    (s) => {
      row(s).sourceCardId = source;
    },
    (s) => {
      row(s).sourceDefinitionId = 310;
    },
    (s) => {
      row(s).sourceCardId = source;
      row(s).sourceDefinitionId = 310;
    },
    (s) => {
      row(s).runId = (Number(row(s).runId) - 1) as typeof rowRunId;
    },
    (s) => {
      row(s).serverId = "archives";
    },
    (s) => {
      row(s).sourceCardId = s.pendingCorpCreditGainReplacement!.sourceCardId!;
    },
    (s) => {
      s.pendingCorpCreditGainReplacement!.requestedAmount = 5;
    },
    (s) => {
      delete s.pendingCorpCreditGainReplacement!.runId;
    },
  ];
  const rowRunId = row(state).runId;
  for (const edit of edits) {
    const copy = structuredClone(state);
    edit(copy);
    const before = structuredClone(copy);
    expect(validateGameState(copy).errors).toContain(
      "run_end_credit_progress_invalid",
    );
    expect(() => applyChoice(copy, "corp", "redirect_1")).toThrow(
      "run_end_credit_progress_invalid",
    );
    expect(copy).toEqual(before);
  }
});

it.each([
  [1, 0],
  [0, 1],
])("LION-27 settles %i then %i once and returns the paid draw", (a, b) => {
  const { state, initial, clicks, cash } = paidReturnFixture();
  const firm =
    state.pendingCorpCreditGainReplacement!.investmentFirmSourceIds[0]!;
  const parked = state.pendingRunEndCreditRewards!.suspendedChoice!;
  const open =
    state.eventLog.at(-1)!.publicPayload.creditGainReplacement!.opened!;
  const middle = applyChoice(
    JSON.parse(JSON.stringify(state)),
    "corp",
    "redirect_" + a,
  );
  expect(middle.pendingRunEndCreditRewards!.remaining).toEqual([]);
  const p = middle.eventLog.at(-1)!.publicPayload.creditGainReplacement!;
  expect(p.resolved).toMatchObject({
    ...open,
    poolCredits: 2 - a,
    hostedCredits: 2 * a,
    redirectedCredits: a,
  });
  expect(p.opened).toMatchObject({
    sourceDefinitionId: 1233,
    serverId: "hq",
    requestedCredits: 2,
  });
  expect(p.opened!.sourceCardInstanceId).not.toBe(open.sourceCardInstanceId);
  expect(p.opened!.choiceId).not.toBe(open.choiceId);
  expect(middle.pendingRunEndCreditRewards!.suspendedChoice).toEqual(parked);
  const resumed = applyChoice(
    JSON.parse(JSON.stringify(middle)),
    "corp",
    "redirect_" + b,
  );
  const q = resumed.eventLog.at(-1)!.publicPayload.creditGainReplacement!;
  expect(q.opened).toBeUndefined();
  expect(q.resolved).toMatchObject({
    ...p.opened,
    poolCredits: 2 - b,
    hostedCredits: 2 * b,
    redirectedCredits: b,
  });
  expect(resumed.pendingChoice).toMatchObject({
    stateVersion: 14,
    source: parked.source,
    options: parked.options,
  });
  expect(resumed.pendingChoice!.choiceId).not.toBe(parked.choiceId);
  expect(resumed.pendingRunEndCreditRewards).toBeUndefined();
  expect(resumed.corp.credits).toBe(cash + 3);
  expect(resumed.cardInstances[firm]!.counters?.recurring_credit).toBe(2);
  const end = followup(resumed, parked, "draw");
  expect(end.runner.grip).toHaveLength(resumed.runner.grip.length + 1);
  expect(end.runner.clicks).toBe(clicks - 1);
  expect(end.pendingChoice).toBeUndefined();
  expect(end.corp.credits).toBe(cash + 3);
  expect(validateGameState(end).errors).toEqual([]);
  const replay = replayEvents(state, end.eventLog.slice(state.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(end));
  assertReplay(initial, end);
});

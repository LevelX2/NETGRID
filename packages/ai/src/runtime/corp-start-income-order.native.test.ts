import { expect, it } from "vitest";
import {
  aiVariationKey,
  DEMO_DECKS,
  type AiDecisionInput,
} from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
  scoreCorpAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { selectedCorpStartOfTurnOrderChoiceOptionId } from "./corp-start-of-turn-order-choice";
import { selectedByLiveCorp } from "../test-fixtures/mw-live-corp-choice.test-support";

it("ordnet beide fälligen Auszahlungen ohne erneute Umleitung vor dem Pflichtziehen", () => {
  let start = createGameAfterSetup({
    seed: "meister-start-income-order",
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  start = apply(start, "corp", (a) => a.type === "mandatory_draw");
  start = toRunnerTurnFromCorpMain(start);
  const campaign = addRezzedCorpRootForTest(start, 523, "r1", "campaign");
  const firm = addRezzedCorpRootForTest(start, 541, "r2", "firm");
  start.cardInstances[campaign]!.counters = { bit: 10 };
  start.cardInstances[firm]!.counters = { recurring_credit: 4 };
  const initial = structuredClone(start);
  let state = apply(start, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase")
    state = applyChoice(state, "runner", state.pendingChoice.options[0]!.id);
  const offered = state.pendingChoice!.options.map((option) => option.id);
  expect(offered).toEqual([campaign, firm].sort().map((id) => `source_${id}`));
  expect(selectedByLiveCorp(state)).toEqual([offered[0]]);

  // Neither an empty balance nor counters of the wrong kind establish
  // the offered payment. The other source still has a valid payout.
  const empty = structuredClone(state);
  empty.cardInstances[firm]!.counters = { recurring_credit: 0, bit: 4 };
  expect(() => selectedByLiveCorp(empty)).toThrow(/window_origin_missing/);

  for (const id of offered) {
    let paid = applyChoice(structuredClone(state), "corp", id);
    expect(paid.pendingChoice).toBeUndefined();
    expect(paid.corp.credits).toBe(initial.corp.credits + 3);
    expect(paid.cardInstances[campaign]!.counters?.bit).toBe(8);
    expect(paid.cardInstances[firm]!.counters?.recurring_credit).toBe(3);
    paid = apply(paid, "corp", (a) => a.type === "mandatory_draw");
    expect(paid.corp.hq).toHaveLength(initial.corp.hq.length + 1);
    expect(validateGameState(paid).ok).toBe(true);
    const replay = replayEvents(
      initial,
      paid.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.errors).toEqual([]);
    expect(replay.actualFinalStateHash).toBe(hashState(paid));
  }
});

it.each([1, 2])(
  "orders actual scored and finite installed start income, then lets the Engine resolve it (%i counters)",
  (bits) => {
    // Controlled fixture; the ordering window and both payments are native.
    let start = createGameAfterSetup({
      seed: `native-start-income-${bits}`,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 423, quantity: 1 }],
      },
      runnerDeck: DEMO_DECKS.demo_runner_001,
    });
    start = apply(start, "corp", (a) => a.type === "mandatory_draw");
    start = toRunnerTurnFromCorpMain(start);
    const agenda = scoreCorpAgendaForTest(start, 423);
    const campaign = addRezzedCorpRootForTest(start, 538, "r1", "start-income");
    start.cardInstances[campaign]!.counters = { bit: bits };
    const initial = structuredClone(start),
      credits = start.corp.credits;
    let state = apply(start, "runner", (a) => a.type === "end_turn");
    while (state.pendingChoice?.source === "discard_phase")
      state = applyChoice(state, "runner", state.pendingChoice.options[0]!.id);
    expect(state.timingPoint).toBe("corp_draw.mandatory_draw");
    expect(state.pendingChoice?.options.map((o) => o.value).sort()).toEqual(
      [agenda, campaign].sort(),
    );
    expect(getLegalActions(state, "corp").map((a) => a.type)).toEqual([
      "resolve_choice",
    ]);
    // Controlled invalid current source: an empty campaign cannot prove its offered payout.
    const stale = structuredClone(state);
    stale.cardInstances[campaign]!.counters = { bit: 0 };
    expect(() => selectedByLiveCorp(stale)).toThrow(/window_origin_missing/);
    const selected = selectedByLiveCorp(state);
    expect(selected).toEqual([`source_${[agenda, campaign].sort()[0]}`]);
    // Controlled view with a missing current scored source; the same Rule offer
    // no longer proves a complete start set, so the owner must not choose.
    const incomplete: AiDecisionInput = {
      matchId: state.matchId,
      eventTail: [],
      difficulty: "hard",
      variationKey: aiVariationKey(state.seed),
      actionNumber: state.stateVersion,
      profileId: "native-start-income",
      decisionId: `native:${state.stateVersion}`,
      side: "corp",
      playerView: getPlayerView(state, "corp"),
      legalActions: getLegalActions(state, "corp"),
    };
    const action = incomplete.legalActions.find(
      (a) => a.type === "resolve_choice",
    )!;
    const choice = incomplete.playerView.pendingChoice!;
    incomplete.playerView.own.scoreArea =
      incomplete.playerView.own.scoreArea!.filter(
        (card) => card.instanceId !== agenda,
      );
    expect(
      selectedCorpStartOfTurnOrderChoiceOptionId(
        incomplete,
        action,
        choice,
        choice.options,
      ),
    ).toBeUndefined();
    if (!Array.isArray(selected) || typeof selected[0] !== "string")
      throw Error("missing bound start choice");
    state = applyChoice(state, "corp", selected[0]);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.credits).toBe(credits + 2);
    if (bits === 1)
      expect(state.cardInstances[campaign]!.zone.zone).toBe("archives");
    else expect(state.cardInstances[campaign]!.counters?.bit).toBe(1);
    expect(state.corp.scoreArea).toContain(agenda);
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    expect(validateGameState(state).ok).toBe(true);
    expect(
      replayEvents(
        initial,
        state.eventLog.filter(
          (e) => e.stateVersionAfter > initial.stateVersion,
        ),
      ).actualFinalStateHash,
    ).toBe(hashState(state));
  },
);

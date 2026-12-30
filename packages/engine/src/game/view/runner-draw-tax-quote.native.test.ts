import { describe, expect, it } from "vitest";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  toRunnerTurn,
  putCorpRootInRemote,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import { runnerDrawTaxQuote } from "./runner-draw-tax-quote";
import { handDiscardFixture } from "../../test-fixtures/hand-discard-fixture";

// Synthetic setup with actual native turn/action history, not a played match.
const EVENT = 46,
  BANK = 191,
  CITY = 525;
function prepared(taxes: number, long: boolean, bank: boolean) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: `U19-native-${taxes}`,
      matchId: `U19-native-${taxes}`,
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards.filter(
            (c) => ![EVENT, BANK].includes(c.id),
          ),
          { id: EVENT, quantity: 2 },
          { id: BANK, quantity: 1 },
        ],
      },
    }),
  );
  state.corp.maxHandSize = 100;
  state.runner.maxHandSize = 100;
  if (long)
    for (let turn = 0; turn < 5; turn++) {
      state = apply(state, "runner", (a) => a.type === "gain_credit");
      state = apply(state, "runner", (a) => a.type === "gain_credit");
      state = apply(state, "runner", (a) => a.type === "end_turn");
      state = apply(state, "corp", (a) => a.type === "mandatory_draw");
      state = apply(state, "corp", (a) => a.type === "gain_credit");
      state = apply(state, "corp", (a) => a.type === "gain_credit");
      state = apply(state, "corp", (a) => a.type === "end_turn");
    }
  const resource = bank ? installRunnerResourceForTest(state, BANK) : undefined;
  const event = moveRunnerCardToGrip(state, EVENT);
  for (let n = 0; n < taxes; n++)
    addRezzedCorpRootForTest(state, CITY, `r${n + 1}`, `u19-tax-${n}`);
  state.runner.credits = taxes ? 1 : 8;
  return { state, event, resource };
}
function actual(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `u19:${state.stateVersion}`,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function expectReplay(initial: GameState, done: GameState) {
  const replay = replayEvents(
    initial,
    done.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(done));
  expect(replay.state.randomCounter).toBe(done.randomCounter);
  for (const side of ["runner", "corp"] as const) {
    // Replay starts from an already prepared state and receives only its suffix.
    const { publicEvents: replayEvents, ...replayBoard } = getPlayerView(
      replay.state,
      side,
    );
    const { publicEvents: actualEvents, ...actualBoard } = getPlayerView(
      done,
      side,
    );
    expect(replayBoard).toEqual(actualBoard);
    expect(
      replayEvents.filter((e) => e.stateVersionAfter > initial.stateVersion),
    ).toEqual(
      actualEvents.filter((e) => e.stateVersionAfter > initial.stateVersion),
    );
  }
}
function finishTaxes(state: GameState, taxes: number) {
  for (let n = 0; n < taxes * 2; n++) {
    expect(state.pendingChoice?.presentationKey).toBe("runner_draw_tax");
    state = applyChoice(
      state,
      "runner",
      state.runner.credits > 0 ? "pay_credit" : "take_tag",
    );
  }
  return state;
}

describe("RGE-U19 ordered draw tax quote", () => {
  it.each([
    [0, false],
    [0, true],
    [3, false],
    [3, true],
  ] as const)(
    "resumes printed draw with %i taxes (long history %s)",
    (taxes, long) => {
      const { state: initial, event, resource } = prepared(taxes, long, true);
      const before = structuredClone(initial);
      const draw = getLegalActions(initial, "runner").find(
        (a) => a.type === "play_event" && a.source === event,
      )!;
      expect(initial).toEqual(before);
      const opened = actual(initial, draw);
      expect(opened.runnerCostPenaltySupportWindow?.originalActionId).toBe(
        draw.actionId,
      );
      expect(opened.runner.credits).toBe(initial.runner.credits);
      expect(opened.runner.clicks).toBe(initial.runner.clicks);
      const openedBefore = structuredClone(opened);
      const resumed = getLegalActions(opened, "runner").find(
        (a) => a.actionId === draw.actionId,
      )!;
      const sourceAction = structuredClone(resumed);
      const quote = runnerDrawTaxQuote(opened, resumed);
      expect(quote).toEqual(resumed.runnerDrawTaxQuote);
      expect(quote).toMatchObject({
        complete: true,
        drawCount: 2,
        sourceCount: taxes,
        projectedCreditsPaid: taxes ? 4 : 0,
        projectedTagsAdded: taxes ? 2 : 0,
        creditsAfterResourceEffectsAndTaxes: taxes ? 0 : 11,
      });
      expect(runnerDrawTaxQuote(opened, resumed)).toEqual(quote);
      expect(opened).toEqual(openedBefore);
      expect(resumed).toEqual(sourceAction);
      expect(hashState(opened)).toBe(hashState(openedBefore));
      for (const side of ["runner", "corp"] as const)
        expect(getPlayerView(opened, side)).toEqual(
          getPlayerView(openedBefore, side),
        );
      const wrong = { ...resumed, actionId: resumed.actionId + "-wrong" };
      expect(runnerDrawTaxQuote(opened, wrong)).toMatchObject({
        complete: false,
      });
      const unpaid = structuredClone(opened);
      unpaid.runner.credits = 0;
      expect(
        getLegalActions(unpaid, "runner").some(
          (a) => a.actionId === resumed.actionId,
        ),
      ).toBe(false);
      expect(runnerDrawTaxQuote(unpaid, resumed)).toMatchObject({
        complete: false,
      });
      expect(() =>
        runnerDrawTaxQuote(opened, {
          ...resumed,
          expiresAtStateVersion: opened.stateVersion - 1,
        }),
      ).toThrow("runner_draw_tax_quote_action_unbound");
      const done = finishTaxes(actual(opened, resumed), taxes);
      expect(done.runner.credits).toBe(taxes ? 0 : 11);
      expect(done.runner.tags).toBe(taxes ? 2 : 0);
      expect(done.runnerCostPenaltySupportWindow).toBeUndefined();
      expect(done.pendingChoice).toBeUndefined();
      expect(done.runner.rig.resources).toContain(resource);
      expectReplay(initial, done);
    },
  );
  it.each([0, 3])("ordinary printed draw without bank, %i taxes", (taxes) => {
    const { state, event } = prepared(taxes, false, false);
    const original = structuredClone(state);
    const a = getLegalActions(state, "runner").find(
      (a) => a.type === "play_event" && a.source === event,
    )!;
    const offered = structuredClone(a);
    const quote = runnerDrawTaxQuote(state, a);
    expect(quote).toMatchObject({
      complete: true,
      drawCount: 2,
      sourceCount: taxes,
      creditsAfterResourceEffectsAndTaxes: taxes ? 0 : 11,
    });
    expect(runnerDrawTaxQuote(state, a)).toEqual(quote);
    expect(state).toEqual(original);
    expect(a).toEqual(offered);
    const done = finishTaxes(actual(state, a), taxes);
    expect(done.runner.credits).toBe(taxes ? 0 : 11);
    expectReplay(state, done);
  });
  it("keeps activated draw, ordered taxes and discard before the later income", () => {
    let { state, sourceId } = handDiscardFixture(false, true);
    const city = putCorpRootInRemote(state, CITY);
    Object.assign(state.cardInstances[city]!, { rezzed: true, faceup: true });
    state.runner.credits = 0;
    const initial = structuredClone(state);
    const offer = getLegalActions(state, "runner").find(
      (a) => a.type === "activated_card_ability" && a.source === sourceId,
    )!;
    expect(offer.runnerDrawTaxQuote).toMatchObject({
      complete: true,
      drawCount: 2,
      sourceCount: 1,
      projectedCreditsPaid: 0,
      projectedTagsAdded: 2,
      creditsAfterResourceEffectsAndTaxes: 1,
    });
    expect(state).toEqual(initial);
    state = actual(state, offer);
    for (let n = 0; n < 2; n++) {
      expect(state.pendingChoice?.presentationKey).toBe("runner_draw_tax");
      expect(state.runner.credits).toBe(0);
      state = applyChoice(state, "runner", "take_tag");
    }
    expect(state.pendingChoice?.source).toBe("card_effect.discard_from_grip");
    expect(state.runner.credits).toBe(0);
    state = applyChoice(state, "runner", state.pendingChoice!.options[0]!.id);
    expect(state.runner.credits).toBe(1);
    expect(state.runner.tags).toBe(2);
    expectReplay(initial, state);
  });
});

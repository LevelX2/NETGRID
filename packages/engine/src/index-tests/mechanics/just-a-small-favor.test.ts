import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type { GameState, Side } from "@netgrid/shared";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CARD,
  fixture,
  play,
} from "../../../../../tests/maintenance-window/just-a-small-favor/fixture";

function replayMatches(initial: GameState, final: GameState) {
  expect(validateGameState(final).ok).toBe(true);
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(final));
  expect(final.randomCounter).toBe(initial.randomCounter);
}

describe("Just a Small Favor", () => {
  it.each([true, false])(
    "binds the bonus to this turn's completed normal maintenance (%s)",
    (current) => {
      const { state, sources } = fixture({ clicks: 2 });
      state.normalMaintenanceThisTurn = {
        turnSerial: state.turnSerial! - (current ? 0 : 1),
        controllers: ["runner"],
      };
      const initial = structuredClone(state);
      const offer = getLegalActions(state, "runner").find(
        (a) => a.source === sources[0] && a.type === "play_event",
      )!;
      const final = play(state, sources[0]!);
      expect(final.runner.credits).toBe(current ? 3 : 1);
      expect(final.runner.grip).toHaveLength(initial.runner.grip.length);
      expect(offer.payload?.gainCreditsAmount).toBe(current ? 3 : 1);
      replayMatches(initial, final);
    },
  );
  it("plays from zero credits for one action, gains before drawing, and keeps the drawn identity private", () => {
    const { state, sources } = fixture({ clicks: 1 });
    const initial = structuredClone(state);
    const top = state.runner.stack[0]!;
    const action = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.type === "play_event" && candidate.source === sources[0],
    )!;
    expect(action).toBeDefined();
    const final = play(state, sources[0]!);
    expect([final.runner.credits, final.runner.clicks]).toEqual([1, 0]);
    expect(final.runner.grip).toHaveLength(initial.runner.grip.length);
    expect(final.runner.grip).toContain(top);
    expect(final.runner.stack).toEqual(initial.runner.stack.slice(1));
    expect(final.runner.heap).toContain(sources[0]);
    expect(final.pendingChoice).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(final, side).publicEvents.at(-1)!;
      expect(event.publicPayload.resolvedEffects).toEqual([
        expect.objectContaining({
          kind: "gain_credits",
          side: "runner",
          amount: 1,
          sourceDefinitionId: CARD,
        }),
        expect.objectContaining({
          kind: "draw_cards",
          side: "runner",
          amount: 1,
          sourceDefinitionId: CARD,
        }),
      ]);
      expect(JSON.stringify(event)).not.toContain(top);
    }
    expect(hashState(play(initial, sources[0]!))).toBe(hashState(final));
    replayMatches(initial, final);
  });

  it("allows two copies with an empty Stack, gains twice and reports zero actual draws", () => {
    const { state, sources } = fixture({ emptyStack: true, clicks: 2 });
    const initial = structuredClone(state);
    let final = state;
    for (const source of sources) {
      final = play(final, source);
      expect(
        getPlayerView(final, "runner").publicEvents.at(-1)!.publicPayload
          .resolvedEffects,
      ).toContainEqual(
        expect.objectContaining({ kind: "draw_cards", amount: 0 }),
      );
    }
    expect([final.runner.credits, final.runner.clicks]).toEqual([2, 0]);
    expect(final.runner.grip).toHaveLength(0);
    expect(final.runner.stack).toHaveLength(0);
    expect(final.pendingChoice).toBeUndefined();
    expect(
      getLegalActions(final, "runner").some((a) => a.type === "end_turn"),
    ).toBe(true);
    replayMatches(initial, final);
  });

  it.each(["pay_credit", "take_tag"])(
    "keeps gained credits available to the interrupted draw and resumes exactly once (%s)",
    (option) => {
      const { state, sources } = fixture({ drawTax: true, clicks: 1 });
      const initial = structuredClone(state);
      const top = state.runner.stack[0]!;
      let final = play(state, sources[0]!);
      expect(final.runner.credits).toBe(1);
      expect(final.runner.clicks).toBe(0);
      expect(final.pendingChoice?.presentationKey).toBe("runner_draw_tax");
      final = applyChoice(final, "runner", option);
      expect(final.runner.credits).toBe(option === "pay_credit" ? 0 : 1);
      expect(final.runner.tags).toBe(option === "pay_credit" ? 0 : 1);
      expect(final.runner.grip).toHaveLength(initial.runner.grip.length);
      expect(final.runner.grip).toContain(top);
      expect(final.runner.stack).toHaveLength(initial.runner.stack.length - 1);
      expect(final.runner.heap.filter((id) => id === sources[0])).toHaveLength(
        1,
      );
      expect(final.pendingChoice).toBeUndefined();
      expect(final.runnerDrawSequence).toBeUndefined();
      replayMatches(initial, final);
    },
  );

  it("rejects wrong-side, stale, actionless and out-of-turn play without any partial effect", () => {
    const { state, sources } = fixture();
    const action = getLegalActions(state, "runner").find(
      (a) => a.type === "play_event" && a.source === sources[0],
    )!;
    const reject = (
      candidate: GameState,
      side: Side,
      version = candidate.stateVersion,
    ) => {
      const before = hashState(candidate);
      expect(
        applyAction(candidate, {
          matchId: candidate.matchId,
          side,
          actionId: action.actionId,
          clientKnownStateVersion: version,
        }).ok,
      ).toBe(false);
      expect(hashState(candidate)).toBe(before);
    };
    reject(state, "corp");
    reject(state, "runner", state.stateVersion - 1);
    const noActions = structuredClone(state);
    noActions.runner.clicks = 0;
    expect(
      getLegalActions(noActions, "runner").some((a) => a.type === "play_event"),
    ).toBe(false);
    reject(noActions, "runner");
    const ended = apply(state, "runner", (a) => a.type === "end_turn");
    reject(ended, "runner");
  });
});

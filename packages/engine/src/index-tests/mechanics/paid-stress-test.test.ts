import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type { GameState } from "@netgrid/shared";
import {
  applyChoice,
  installRunnerProgramForTest,
  scoreCorpAgendaForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CARD,
  fixture,
  play,
  prevent,
} from "../../../../../tests/maintenance-window/paid-stress-test/fixture";

function replayMatches(initial: GameState, final: GameState) {
  expect(validateGameState(final)).toMatchObject({ ok: true });
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(final));
  expect(replay.state?.randomCounter).toBe(final.randomCounter);
}

describe("Paid Stress Test", () => {
  it.each([0, 1, 2, 4])(
    "resolves one damage packet before payment with %i remaining cards",
    (handAfterPlay) => {
      const { state, sources } = fixture({ handAfterPlay });
      const initial = structuredClone(state);
      const final = play(state, sources[0]!);
      expect(final.runner.heap).toContain(sources[0]);
      expect(final.runner.clicks).toBe(3);
      expect(final.runner.grip).toHaveLength(Math.max(0, handAfterPlay - 2));
      const lost = initial.runner.grip.filter((id) => id !== sources[0] && !final.runner.grip.includes(id));
      expect(lost).toHaveLength(Math.min(2, handAfterPlay));
      expect(final.runner.heap.filter((id) => !initial.runner.heap.includes(id)).sort()).toEqual([sources[0]!, ...lost].sort());
      for (const id of lost) expect(final.cardInstances[id]?.zone).toEqual({ side: "runner", zone: "heap" });
      expect(final.runner.credits).toBe(handAfterPlay < 2 ? 0 : 5);
      expect(Boolean(final.winner)).toBe(handAfterPlay < 2);
      expect(final.randomCounter - initial.randomCounter).toBe(
        Math.min(2, handAfterPlay),
      );
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(final, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          damageResolved: true,
          damageAmount: 2,
          cardsTrashed: Math.min(2, handAfterPlay),
        });
        const effects = event.publicPayload.resolvedEffects!;
        expect(effects[0]).toMatchObject({
          kind: "damage",
          amount: 2,
          sourceDefinitionId: CARD,
        });
        expect(
          effects.filter((effect) => effect.kind === "gain_credits"),
        ).toHaveLength(handAfterPlay < 2 ? 0 : 1);
        for (const id of final.runner.grip)
          expect(JSON.stringify(event)).not.toContain(id);
      }
      expect(hashState(play(initial, sources[0]!))).toBe(hashState(final));
      replayMatches(initial, final);
    },
  );

  it.each([0, 1, 2])(
    "suspends payment for prevention, then pays once after preventing %i",
    (amount) => {
      const { state, sources } = fixture({ shield: true });
      const initial = structuredClone(state);
      let final = play(state, sources[0]!);
      expect(final.pendingChoice?.presentationKey).toBe("damage_prevention");
      expect(final.runner.credits).toBe(0);
      expect(final.runner.grip).toHaveLength(2);
      expect(final.randomCounter).toBe(initial.randomCounter);
      final = JSON.parse(JSON.stringify(final)) as GameState;
      if (amount > 0) final = prevent(final, amount);
      if (final.pendingChoice) final = applyChoice(final, "runner", "pass");
      expect(final.runner.credits).toBe(5);
      expect(final.runner.grip).toHaveLength(amount);
      expect(final.pendingChoice).toBeUndefined();
      expect(final.executionStack).toBeUndefined();
      expect(final.runner.clicks).toBe(3);
      expect(final.randomCounter - initial.randomCounter).toBe(2 - amount);
      if (amount === 2)
        expect(final.runnerTurnFlags?.lastDamageRunnerActionOrdinal).toBe(
          initial.runnerTurnFlags?.lastDamageRunnerActionOrdinal,
        );
      replayMatches(initial, final);
    },
  );

  it("keeps self-inflicted damage out of the Corp's PDCA replacement", () => {
    const { state, sources } = fixture();
    scoreCorpAgendaForTest(state, 64);
    const initial = structuredClone(state);
    const final = play(state, sources[0]!);
    expect(final.pendingChoice).toBeUndefined();
    expect(final.runner.credits).toBe(5);
    expect(final.runner.grip).toHaveLength(0);
    replayMatches(initial, final);
  });

  it("keeps ordinary prevention after passing a lethal damage replacement", () => {
    const { state, sources } = fixture({ handAfterPlay: 1, shield: true });
    installRunnerProgramForTest(state, 234);
    const opened = play(state, sources[0]!);
    expect(opened.replacementWindow).toBeDefined();
    const pending = applyChoice(opened, "runner", "pass");
    expect(pending.winner).toBeNull();
    expect(pending.pendingChoice?.presentationKey).toBe("damage_prevention");
    expect(pending.runner.credits).toBe(0);
    expect(pending.randomCounter).toBe(state.randomCounter);
    expect(pending.executionStack?.at(-1)).toMatchObject({
      kind: "on_play_damage", step: "finish_damage",
    });
    const final = prevent(pending, 2);
    expect(final.runner.credits).toBe(5);
    expect(final.runner.grip).toHaveLength(1);
    expect(final.randomCounter).toBe(state.randomCounter);
    expect(final.executionStack).toBeUndefined();
    replayMatches(state, final);
    const lethal = applyChoice(pending, "runner", "pass");
    expect(lethal.gameEndReason).toBe("flatline");
    expect(lethal.runner.credits).toBe(0);
    expect(lethal.executionStack).toBeUndefined();
    replayMatches(state, lethal);
  });

  it("resumes once after a native flatline replacement instead of damage", () => {
    const { state, sources } = fixture({ handAfterPlay: 1 });
    installRunnerProgramForTest(state, 234);
    const initial = structuredClone(state);
    const pending = play(state, sources[0]!);
    expect(pending.replacementWindow).toBeDefined();
    expect(pending.runner.credits).toBe(0);
    const option = pending.pendingChoice!.options.find(
      (candidate) => candidate.id !== "pass",
    )!;
    const final = applyChoice(pending, "runner", option.id);
    expect(final.pendingChoice).toBeUndefined();
    expect(final.executionStack).toBeUndefined();
    expect(final.winner).toBeNull();
    expect(final.runner.credits).toBe(5);
    expect(final.runner.grip).toHaveLength(0);
    replayMatches(initial, final);
  });

  it("uses Shield's shared turn budget and permits another copy", () => {
    const { state, sources } = fixture({
      shield: true,
      copies: 2,
      handAfterPlay: 3,
    });
    const initial = structuredClone(state);
    const protectedState = prevent(play(state, sources[0]!), 2);
    expect(protectedState.runner.credits).toBe(5);
    const final = play(protectedState, sources[1]!);
    expect(final.pendingChoice).toBeUndefined();
    expect(final.runner.credits).toBe(10);
    expect(final.runner.grip).toHaveLength(0);
    expect(final.winner).toBeNull();
    replayMatches(initial, final);
  });

  it.each([0, 2])(
    "cannot borrow the later payout to fund prevention (%i credits)",
    (credits) => {
      const { state, sources } = fixture({ paidPrevention: true, credits });
      const initial = structuredClone(state);
      let final = play(state, sources[0]!);
      if (credits === 2) {
        expect(final.runner.credits).toBe(2);
        final = prevent(final, 1);
      }
      expect(final.pendingChoice).toBeUndefined();
      expect(final.runner.credits).toBe(5);
      expect(final.runner.grip).toHaveLength(credits === 2 ? 1 : 0);
      replayMatches(initial, final);
    },
  );

  it("flatlines after declining protection without paying, and rejects stale/wrong-side choices", () => {
    const { state, sources } = fixture({ shield: true, handAfterPlay: 1 });
    const initial = structuredClone(state);
    const pending = play(state, sources[0]!);
    const action = getLegalActions(pending, "runner").find(
      (candidate) => candidate.type === "resolve_choice",
    )!;
    for (const side of ["corp", "runner"] as const) {
      const before = hashState(pending);
      expect(
        applyAction(pending, {
          matchId: pending.matchId,
          side,
          actionId: action.actionId,
          clientKnownStateVersion:
            side === "runner" ? pending.stateVersion - 1 : pending.stateVersion,
          selectedChoices: {
            choiceId: pending.pendingChoice!.choiceId,
            selectedOptionIds: ["pass"],
          },
        }).ok,
      ).toBe(false);
      expect(hashState(pending)).toBe(before);
    }
    const final = applyChoice(pending, "runner", "pass");
    expect(final.winner).not.toBeNull();
    expect(final.runner.credits).toBe(0);
    expect(final.executionStack).toBeUndefined();
    replayMatches(initial, final);
  });
});

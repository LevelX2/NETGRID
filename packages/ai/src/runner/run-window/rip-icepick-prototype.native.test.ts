import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  icepickEncounter,
  icepickRunnerDeck,
} from "../../../../../tests/cards/icepick-prototype/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { creditsToBreakVisibleSubroutinesWithBreaker } from "../../run-analysis/visible-run-breaker-path";

it.each([false, true])(
  "spends a single credit and returns Icepick instead of paying two with Raptor (Dreff %s)",
  (temporary) => {
    const f = icepickEncounter({ contest: true, temporary });
    const input = buildAiDecisionInput(f.encounter, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "icepick-native-terminal",
        side: "runner",
        cards: icepickRunnerDeck,
      },
    });
    const actual = input.playerView.run?.encounteredIce!;
    const routines = actual.effectiveRunQuote!.subroutines;
    const source = input.playerView.own.rig!.find(
      (c) => c.instanceId === f.breaker,
    )!;
    const ice = {
      ...actual,
      strength: actual.effectiveRunQuote!.effectiveStrength,
    };
    expect(
      creditsToBreakVisibleSubroutinesWithBreaker(source, ice, [routines[1]!]),
    ).toMatchObject({ cost: 1, sourceReturnsToGrip: true });
    expect(
      creditsToBreakVisibleSubroutinesWithBreaker(source, ice, routines),
    ).toBeUndefined();
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(chooseAiAction(input).actionId).toBe(decision.actionId);
    const selected = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(selected).toMatchObject({
      source: f.breaker,
      type: "break_subroutine",
      payload: { subroutineIndex: 1 },
    });
    const alternative = input.legalActions.find(
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.secondBreaker &&
        a.payload?.subroutineIndex === 1,
    )!;
    const execute = (state: typeof f.encounter, actionId: string) => {
      const next = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "icepick-native-" + actionId,
      });
      if (!next.ok) throw Error(next.error.message);
      return next.state;
    };
    for (const [action, shouldReturn] of [
      [selected, true],
      [alternative, false],
    ] as const) {
      let next = execute(f.encounter, action.actionId);
      expect(next.runner.credits).toBe(shouldReturn ? 1 : 0);
      expect(next.runner.grip.includes(f.breaker)).toBe(shouldReturn);
      for (let i = 0; i < 10 && next.run && !next.winner; i++) {
        const legal = getLegalActions(next, "runner");
        const action = [
          "steal_agenda",
          "access_card",
          "decline_trash",
          "continue_run",
        ]
          .map((type) => legal.find((a) => a.type === type))
          .find(Boolean)!;
        next = execute(next, action.actionId);
      }
      expect(next.winner).toBe("runner");
      expect(next.runner.scoreArea).toContain(f.agenda);
      expect(
        replayEvents(f.before, next.eventLog.slice(f.before.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(next));
    }
  },
);

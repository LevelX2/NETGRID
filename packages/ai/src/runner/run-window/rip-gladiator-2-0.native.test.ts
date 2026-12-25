import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  gladiatorDeck,
  gladiatorEncounter,
} from "../../../../../tests/cards/gladiator-2-0/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([false, true])(
  "declines the pointless zero-damage break (Dreff %s)",
  (temporary) => {
    const { before, encounter, ice, breaker, agenda, secondCopy } =
      gladiatorEncounter({ contest: true, temporary });
    let state = encounter;
    for (let pump = 0; pump < 3; pump++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === breaker,
      );
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "gladiator-2-0",
        side: "runner",
        cards: gladiatorDeck,
      },
    });
    expect(JSON.stringify(input)).not.toContain(secondCopy);
    const quote = input.playerView.run?.encounteredIce?.effectiveRunQuote;
    expect(quote?.subroutines[0]).toMatchObject({
      amount: 0,
      type: "do_damage",
    });
    expect(quote?.subroutines[0]?.unbrokenRunEffect).toBeUndefined();
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const actions = getLegalActions(state, "runner");
    const breakActions = actions.filter((a) => a.type === "break_subroutine");
    const damageBreak = breakActions.find(
      (a) => a.source === breaker && a.payload?.iceId === ice && a.payload?.subroutineIndex === 0,
    )!;
    const runEndBreak = breakActions.find(
      (a) => a.source === breaker && a.payload?.iceId === ice && a.payload?.subroutineIndex === 1,
    )!;
    const play = (actionId: string) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "gladiator-2-0-" + actionId,
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    expect(decision.actionId).toBe(runEndBreak.actionId);
    const chosen = play(runEndBreak.actionId);
    const alternative = play(damageBreak.actionId);
    const stopped = apply(
      alternative,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(stopped.run).toBeUndefined();
    expect(stopped.winner).toBeNull();
    expect(stopped.runner.credits).toBe(0);
    expect(stopped.runner.grip).toEqual(encounter.runner.grip);
    expect(cardCounterAmount(chosen, breaker, "rip")).toBe(0);
    let passed = apply(chosen, "runner", (a) => a.type === "continue_run");
    expect(cardCounterAmount(passed, breaker, "rip")).toBe(1);
    expect(passed.runner.credits).toBe(0);
    if (temporary) expect(passed.corp.archives).toContain(ice);
    for (let i = 0; i < 10 && !passed.winner && passed.run; i++) {
      const legal = getLegalActions(passed, "runner");
      const action = [
        "steal_agenda",
        "access_card",
        "decline_trash",
        "continue_run",
      ]
        .map((type) => legal.find((a) => a.type === type))
        .find((a) => a !== undefined);
      if (!action) throw Error("missing access continuation");
      passed = apply(passed, "runner", (a) => a.actionId === action.actionId);
    }
    expect(passed.runner.scoreArea).toContain(agenda);
    expect(passed.winner).toBe("runner");
    for (const result of [stopped, passed]) {
      const replay = replayEvents(
        before,
        result.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result));
    }
  },
);

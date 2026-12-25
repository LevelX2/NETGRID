import { applyChoice } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  benderEncounter,
  benderRunnerDeck,
} from "../../../../../tests/cards/bender-harlow/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { creditsToBreakVisibleSubroutinesWithBreaker } from "../../run-analysis/visible-run-breaker-path";

it.each([false, true])(
  "prefers a grouped trace-and-Runende cut over a same-price trace-only cut (Dreff %s)",
  (temporary) => {
    const f = benderEncounter({ temporary, contest: true, credits: 3 });
    const input = buildAiDecisionInput(f.encounter, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "bender-harlow-runner",
        side: "runner",
        cards: benderRunnerDeck,
      },
    });
    const ice = input.playerView.run?.encounteredIce!;
    const quote = ice.effectiveRunQuote!;
    const breaker = input.playerView.own.rig?.find(
      (c) => c.instanceId === f.breaker,
    )!;
    expect(quote.subroutines.map((s) => s.additionalBreakCost ?? 0)).toEqual([
      2, 2, 2, 0,
    ]);
    const projectedCost = (indexes: number[]) =>
      creditsToBreakVisibleSubroutinesWithBreaker(
        breaker,
        { ...ice, strength: quote.effectiveStrength },
        indexes.map((index) => quote.subroutines[index]!),
      )?.cost;
    expect(projectedCost([3])).toBe(1);
    expect(projectedCost([0])).toBe(3);
    expect(projectedCost([0, 3])).toBe(3);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(chooseAiAction(input).actionId).toBe(decision.actionId);
    const cut = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(cut.type).toBe("break_subroutine");
    expect(cut.subroutineIndexes).toContain(3);
    expect(cut.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(3);
    const traceOnly = input.legalActions.find(
      (a) =>
        a.type === "break_subroutine" && a.subroutineIndexes?.join(",") === "0",
    )!;
    expect(traceOnly.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(3);
    const execute = (state: typeof f.encounter, actionId: string) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "bender-ai-" + actionId,
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    const chosen = execute(f.encounter, cut.actionId);
    expect(chosen.run?.brokenSubroutineIndexes).toContain(3);
    expect(chosen.run?.brokenSubroutineIndexes).toHaveLength(2);
    expect(chosen.runner.credits).toBe(0);
    const alternative = execute(f.encounter, traceOnly.actionId);
    expect(alternative.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(alternative.runner.credits).toBe(0);
    const complete = (start: typeof f.encounter) => {
      let state = start;
      for (let n = 0; n < 28 && state.run && !state.winner; n++) {
        if (state.pendingChoice?.options.some((o) => o.id === "bid_0")) {
          state = applyChoice(state, state.activeSide, "bid_0");
          continue;
        }
        const legal = getLegalActions(state, state.activeSide);
        const action = [
          "steal_agenda",
          "access_card",
          "decline_trash",
          "continue_run",
        ]
          .map((type) => legal.find((a) => a.type === type))
          .find(Boolean);
        if (!action || state.activeSide !== "runner")
          throw Error(
            "missing terminal continuation: " +
              JSON.stringify(legal.map((a) => a.type)),
          );
        state = execute(state, action.actionId);
      }
      return state;
    };
    const won = complete(chosen);
    const stopped = complete(alternative);
    expect(won.winner).toBe("runner");
    expect(won.runner.scoreArea).toContain(f.agenda);
    expect(stopped.run).toBeUndefined();
    expect(stopped.runner.scoreArea).not.toContain(f.agenda);
    for (const result of [won, stopped]) {
      const replay = replayEvents(
        f.before,
        result.eventLog.slice(f.before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result));
    }
  },
);

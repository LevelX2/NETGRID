import type { GameState, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { hashState, replayEvents, validateGameState } from "../../index";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
  createMechanicFixtureGameAfterSetup,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { returnUnusedCorpTraceWindowCredits } from "./temporary-trace-credit-lifecycle";

describe("temporary trace credit lifecycle", () => {
  it("returns the exact unused temporary amount to the bank", () => {
    const current = stateWithTemporaryTraceCredits(3);

    expect(returnUnusedCorpTraceWindowCredits(current)).toEqual({
      temporaryTraceCreditsReturned: 3,
      temporaryTraceCreditsSourceDefinitionId: 119,
      corpCreditsAfter: 6,
    });
    expect(current.corp.credits).toBe(6);
    expect(current.trace?.corpTemporaryTraceCredits?.remaining).toBe(0);
  });

  it.each([
    { bid: 0, unused: 5 },
    { bid: 2, unused: 3 },
    { bid: 5, unused: 0 },
  ])(
    "returns $unused from one five-credit LDL grant after a bid of $bid",
    ({ bid, unused }) => {
      const origin = toRunnerTurn(
        createMechanicFixtureGameAfterSetup({
          seed: `ldl-native-settlement-${bid}`,
          traceRulesProfile: "modern_open",
        }),
      );
      const permanentCredits = 4;
      origin.corp.credits = permanentCredits;
      const ldl = addRezzedCorpRootForTest(origin, 119, "r1", "ldl-trace");
      origin.cardInstances[ldl]!.advancementCounters = 1;
      addRezzedCorpIceForTest(origin, 461, "rd", "hunter");
      expect(validateGameState(origin).ok).toBe(true);
      let state = apply(
        origin,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      );
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );
      const beforeGrant = state.corp.credits;
      expect(beforeGrant).toBe(permanentCredits);
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "activated_card_ability" && action.source === ldl,
      );
      expect(state.cardInstances[ldl]?.advancementCounters).toBe(0);
      expect(state.corp.credits).toBe(permanentCredits + 5);
      expect(state.trace?.corpTemporaryTraceCredits?.remaining).toBe(5);
      state = chooseBid(state, "corp", bid);
      expect(state.corp.credits).toBe(permanentCredits + 5 - bid);
      expect(state.trace?.corpTemporaryTraceCredits?.remaining ?? 0).toBe(
        unused,
      );
      state = chooseBid(state, "runner", 0);
      expect(state.trace).toBeUndefined();
      expect(state.corp.credits).toBe(permanentCredits);
      const receipt = state.eventLog.at(-1)?.publicPayload;
      expect(receipt).toMatchObject({
        temporaryTraceCreditsReturned: unused,
        temporaryTraceCreditsSourceDefinitionId: 119,
        corpCreditsAfter: permanentCredits,
      });
      expect(validateGameState(state).ok).toBe(true);
      const replay = replayEvents(
        origin,
        state.eventLog.slice(origin.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
    },
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5])(
    "rejects invalid remaining amount %s without changing the state",
    (remaining) => {
      const current = stateWithTemporaryTraceCredits(remaining);
      const before = structuredClone(current);
      expect(() => returnUnusedCorpTraceWindowCredits(current)).toThrow(
        /temporäre Trace-Credit-Restbetrag.*ungültig/,
      );
      expect(current).toEqual(before);
    },
  );
});

function stateWithTemporaryTraceCredits(remaining: number): GameState {
  return {
    corp: { credits: 9 },
    trace: {
      corpTemporaryTraceCredits: {
        sourceCardInstanceId: "ldl_1",
        sourceDefinitionId: 119,
        remaining,
        includedInCorpCreditPool: true,
        usableFor: "unrestricted_during_current_trace",
        returnUnusedAtTraceEnd: true,
      },
    },
  } as unknown as GameState;
}

function chooseBid(state: GameState, side: Side, amount: number) {
  const bid = state.pendingChoice?.options.find(
    (option) => option.value === amount,
  );
  expect(bid).toBeDefined();
  return applyChoice(state, side, bid!.id);
}

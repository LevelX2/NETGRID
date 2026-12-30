import { DEMO_DECKS } from "@netgrid/shared";
import type { GameState, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
  setCorpRunBudgetForTest,
} from "../../test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
  createMechanicFixtureGameAfterSetup,
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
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
      let state = startHunterTrace(origin);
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

  it.each([2, 5])(
    "returns only unused LDL credits when Back Door cancels Hunter after bid %i",
    (bid) => {
      const origin = hunterWithRunnerCard(187);
      const door = installRunnerResourceForTest(origin, 187);
      origin.cardInstances[door]!.faceup = false;
      origin.cardInstances[door]!.rezzed = false;
      origin.runner.credits = 3;
      origin.corp.credits = 4;
      const ldl = addRezzedCorpRootForTest(origin, 119, "r1", "ldl-cancel");
      origin.cardInstances[ldl]!.advancementCounters = 1;
      const granted = apply(
        startHunterTrace(origin),
        "corp",
        (a) => a.type === "activated_card_ability" && a.source === ldl,
      );
      const window = chooseBid(chooseBid(granted, "corp", bid), "runner", 0);
      expect(window.trace?.corpTemporaryTraceCredits?.remaining).toBe(5 - bid);
      expect(JSON.stringify(getPlayerView(window, "corp"))).not.toContain(
        `trace_success_cancel_${door}`,
      );
      expect(
        getPlayerView(window, "runner").pendingChoice?.options.map((o) => o.id),
      ).toContain(`trace_success_cancel_${door}`);
      const cancelled = applyChoice(
        window,
        "runner",
        `trace_success_cancel_${door}`,
      );
      expect(cancelled.trace).toBeUndefined();
      expect(cancelled.pendingChoice).toBeUndefined();
      expect(cancelled.runner.tags).toBe(origin.runner.tags);
      expect(cancelled.runner.credits).toBe(0);
      expect(cancelled.runner.heap).toContain(door);
      expect(cancelled.corp.credits).toBe(4);
      expect(cancelled.eventLog.at(-1)?.publicPayload).toMatchObject({
        traceEffectCanceled: true,
        traceSuccessCancelCostPaid: 3,
        temporaryTraceCreditsReturned: 5 - bid,
        temporaryTraceCreditsSourceDefinitionId: 119,
        corpCreditsAfter: 4,
      });
      expect(validateGameState(cancelled).errors).toEqual([]);
      const replay = replayEvents(
        origin,
        cancelled.eventLog.slice(origin.eventLog.length),
      );
      expect(replay.actualFinalStateHash).toBe(hashState(cancelled));
      const passed = applyChoice(window, "runner", "pass");
      expect(passed.runner.tags).toBe(origin.runner.tags + 1);
      expect(passed.corp.credits).toBe(4);
    },
  );

  it("excludes the install/rez reserve from Hunter bids and the following Sidecar response", () => {
    const origin = hunterWithRunnerCard(1054);
    installRunnerHardwareForTest(origin, 1054);
    setCorpRunBudgetForTest(origin, "install_rez", 3);
    origin.corp.credits += 1;
    const before = startHunterTrace(origin);
    expect(before.pendingChoice?.options.map((o) => o.value)).toEqual([0, 1]);
    const after = chooseBid(chooseBid(before, "corp", 1), "runner", 0);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.runner.tags).toBe(origin.runner.tags);
    expect(after.corp.credits).toBe(3);
    expect(after.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(
      replayEvents(origin, after.eventLog.slice(origin.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
  });

  it("charges the LDL grant before run credits and preserves the permanent pool", () => {
    const origin = hunterWithRunnerCard(1054);
    installRunnerHardwareForTest(origin, 1054);
    const ldl = addRezzedCorpRootForTest(origin, 119, "r1", "mixed-grant");
    origin.cardInstances[ldl]!.advancementCounters = 1;
    const before = startHunterTrace(origin);
    setCorpRunBudgetForTest(before, "run", 2);
    before.corp.credits += 2;
    const granted = apply(
      before,
      "corp",
      (a) => a.type === "activated_card_ability" && a.source === ldl,
    );
    const bid = chooseBid(granted, "corp", 6);
    expect(bid.trace?.corpTemporaryTraceCredits?.remaining).toBe(0);
    expect(bid.run?.corpRunTemporaryCredits?.remaining).toBe(1);
    expect(bid.corp.credits).toBe(3);
    const paid = applyChoice(
      chooseBid(bid, "runner", 0),
      "corp",
      "buy_through_1",
    );
    expect(paid.run?.corpRunTemporaryCredits?.remaining).toBe(0);
    expect(paid.corp.credits).toBe(2);
    expect(
      replayEvents(before, paid.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(paid));
  });

  it("uses remaining run credits for the Sidecar payment after Hunter", () => {
    const origin = hunterWithRunnerCard(1054);
    installRunnerHardwareForTest(origin, 1054);
    const before = startHunterTrace(origin);
    setCorpRunBudgetForTest(before, "run", 2);
    before.corp.credits += 2;
    const window = chooseBid(chooseBid(before, "corp", 1), "runner", 0);
    expect(window.run?.corpRunTemporaryCredits?.remaining).toBe(1);
    const paid = applyChoice(window, "corp", "buy_through_1");
    expect(paid.run?.corpRunTemporaryCredits?.remaining).toBe(0);
    expect(paid.corp.credits).toBe(2);
    expect(paid.runner.tags).toBe(origin.runner.tags + 1);
    expect(
      replayEvents(before, paid.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(paid));
  });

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

function startHunterTrace(origin: GameState) {
  const run = apply(
    origin,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "rd",
  );
  return apply(run, "runner", (action) => action.type === "continue_run");
}

function hunterWithRunnerCard(id: number) {
  const deck = DEMO_DECKS.demo_runner_001;
  const origin = toRunnerTurn(
    createMechanicFixtureGameAfterSetup({
      seed: `hunter-response-${id}`,
      traceRulesProfile: "modern_open",
      runnerDeck: { ...deck, cards: [...deck.cards, { id, quantity: 1 }] },
    }),
  );
  addRezzedCorpIceForTest(origin, 461, "rd", "hunter");
  return origin;
}

function chooseBid(state: GameState, side: Side, amount: number) {
  const bid = state.pendingChoice?.options.find(
    (option) => option.value === amount,
  );
  expect(bid).toBeDefined();
  return applyChoice(state, side, bid!.id);
}

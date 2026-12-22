import {
  chooseTraceAmount,
  manhuntTraceChoice,
} from "../../../../../tests/fixtures/trace-choice";
import { describe, expect, it, vi } from "vitest";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  TraceState,
} from "@netgrid/shared";
import {
  assertCommittedCorpTraceBidPaymentQuoteValid,
  quoteCorpTracePaymentChoice,
  corpTracePaymentPublicPayload,
  payCorpTraceBidQuote,
  payCommittedCorpTraceBidQuote,
  quoteCorpTraceBidPayment,
  type CorpTracePaymentDependencies,
} from "./corp-trace-payment";
import {
  payRunnerTraceBidQuote,
  quotePostBidLinkPayment,
  quoteRunnerTraceBidPayment,
  runnerTracePaymentPublicPayload,
  type RunnerTracePaymentDependencies,
} from "./runner-trace-payment";

describe("trace payment pools", () => {
  it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
    "consumes actual pool credits when resolving a native %s trace",
    (profile) => {
      const start = manhuntTraceChoice(profile);
      const corpCredits = start.corp.credits;
      const runnerCredits = start.runner.credits;
      const corpBid = 2;
      const runnerBid = profile === "modern_open" ? 1 : 0;

      const afterCorp = chooseTraceAmount(start, corpBid);
      expect(afterCorp.pendingChoice?.side).toBe("runner");
      expect(afterCorp.corp.credits).toBe(
        corpCredits - (profile === "modern_open" ? corpBid : 0),
      );
      expect(afterCorp.runner.credits).toBe(runnerCredits);

      const resolved = chooseTraceAmount(afterCorp, runnerBid);
      expect(resolved.corp.credits).toBe(corpCredits - corpBid);
      expect(resolved.runner.credits).toBe(runnerCredits - runnerBid);
    },
  );

  it.each([0, 1, 3])(
    "bounds Modern Open Link payments by the remaining run budget after %s spent",
    (spent) => {
      const state = stateForTrace(
        runnerBidTrace({ traceRulesProfile: "modern_open" }),
        { runnerCredits: 22 },
      );
      state.run = {
        runActionSpendingCap: {
          sourceCardInstanceId: "run_source" as CardInstanceId,
          limit: 3,
          spent,
        },
      } as NonNullable<GameState["run"]>;
      const before = structuredClone(state);
      expect(
        quoteRunnerTraceBidPayment(runnerDeps(), state, 3 - spent).canPay,
      ).toBe(true);
      expect(
        quoteRunnerTraceBidPayment(runnerDeps(), state, 4 - spent).canPay,
      ).toBe(false);
      expect(
        quotePostBidLinkPayment(runnerDeps(), state, 4 - spent).canPay,
      ).toBe(false);
      expect(state).toEqual(before);
    },
  );

  it("records Modern Open Link spending and rejects a now stale payment before mutation", () => {
    const state = stateForTrace(
      runnerBidTrace({ traceRulesProfile: "modern_open" }),
      { runnerCredits: 22 },
    );
    state.run = {
      runActionSpendingCap: {
        sourceCardInstanceId: "run_source" as CardInstanceId,
        limit: 3,
        spent: 0,
      },
    } as NonNullable<GameState["run"]>;
    const deps = runnerDeps({
      recordRunActionSpendingCapSpend: (current, amount) => {
        current.run!.runActionSpendingCap!.spent += amount;
      },
    });
    const quote = quoteRunnerTraceBidPayment(deps, state, 3);
    payRunnerTraceBidQuote(deps, state, quote);
    expect(state.run.runActionSpendingCap?.spent).toBe(3);
    expect(state.runner.credits).toBe(19);
    const before = structuredClone(state);
    expect(() => payRunnerTraceBidQuote(deps, state, quote)).toThrow();
    expect(state).toEqual(before);
  });

  it.each(["classic_blind", "classic_blind_corp_ties"] as const)(
    "bounds the %s printed-card Link payment in credits as well",
    (traceRulesProfile) => {
      const state = stateForTrace(runnerBidTrace({ traceRulesProfile }), {
        runnerCredits: 22,
      });
      state.run = {
        runActionSpendingCap: {
          sourceCardInstanceId: "run_source" as CardInstanceId,
          limit: 3,
          spent: 3,
        },
      } as NonNullable<GameState["run"]>;
      expect(quoteRunnerTraceBidPayment(runnerDeps(), state, 5).canPay).toBe(
        false,
      );
      expect(quotePostBidLinkPayment(runnerDeps(), state, 1).canPay).toBe(
        false,
      );
    },
  );

  it("requires an actual Hacker Tracker counter for each point above the trace limit", () => {
    const trace = corpBidTrace({
      traceLimit: 2,
      traceRulesProfile: "classic_blind",
    });
    const state = stateForTrace(trace, { corpCredits: 10 });

    expect(
      quoteCorpTraceBidPayment(
        corpDeps({ corpTraceCounterPoolTotal: () => 0 }),
        state,
        trace,
        3,
      ),
    ).toMatchObject({ canPay: false, corpTraceCountersToPay: 0 });

    expect(
      quoteCorpTraceBidPayment(
        corpDeps({ corpTraceCounterPoolTotal: () => 1 }),
        state,
        trace,
        3,
      ),
    ).toMatchObject({ canPay: true, corpTraceCountersToPay: 1 });
  });

  it("quotes one entry per source and maximizes specialized spending within Classic limits", () => {
    const trace = corpBidTrace({
      traceLimit: 2,
      traceRulesProfile: "classic_blind",
    });
    const state = stateForTrace(trace, { corpCredits: 1 });
    const bitSource = vi.fn(() => [
      {
        kind: "corp_trace_bit_pool" as const,
        sourceCardInstanceId: "a_krumz" as CardInstanceId,
        sourceDefinitionId: 542 as CardDefinitionId,
        available: 2,
      },
    ]);
    const counterSource = vi.fn(() => [
      {
        kind: "corp_trace_counter_pool" as const,
        sourceCardInstanceId: "b_tracker" as CardInstanceId,
        sourceDefinitionId: 537 as CardDefinitionId,
        available: 3,
      },
    ]);
    const deps = corpDeps({
      corpTraceBitPoolSources: bitSource,
      corpTraceCounterPoolSources: counterSource,
      corpTraceCounterPoolTotal: () => 3,
    });

    const offer = quoteCorpTracePaymentChoice(deps, state, trace, 4)!;

    expect(bitSource).toHaveBeenCalledTimes(1);
    expect(counterSource).toHaveBeenCalledTimes(1);
    expect(offer.choice).toEqual({
      bid: 4,
      minimumSpecializedAmount: 3,
      requiredTraceCounters: 2,
    });
    expect(offer.hasAlternatives).toBe(true);
    expect(
      offer.sources.map(({ recommendedAmount }) => recommendedAmount),
    ).toEqual([2, 2]);
    const selected = offer.sources.map(
      ({ kind, sourceCardInstanceId, recommendedAmount }) => ({
        kind,
        sourceCardInstanceId,
        amount: recommendedAmount,
      }),
    );
    expect(
      quoteCorpTraceBidPayment(deps, state, trace, 4, selected).canPay,
    ).toBe(true);
  });

  it("does not apply the printed Trace N as a Modern Open bid limit", () => {
    const trace = corpBidTrace({
      traceLimit: 2,
      traceRulesProfile: "modern_open",
      corpBidMax: 10,
    });
    const state = stateForTrace(trace, { corpCredits: 10 });

    expect(quoteCorpTraceBidPayment(corpDeps(), state, trace, 7)).toMatchObject(
      {
        canPay: true,
        normalCreditsToPay: 7,
        corpTraceCountersToPay: 0,
      },
    );
  });

  it("quotes and spends Corp trace pools through shared priority allocation", () => {
    const fortPoolId = "fort_pool_1" as CardInstanceId;
    let fortBits = 2;
    let corpTraceBits = 1;
    let corpTraceCounters = 2;
    const trace = corpBidTrace({
      traceLimit: 5,
      fortTraceBitPoolSourceCardInstanceId: fortPoolId,
      fortTraceBitPoolServerId: "r1",
    });
    const state = stateForTrace(trace, { corpCredits: 2 });
    const deps = corpDeps({
      fortTraceBitPoolTotal: () => fortBits,
      spendFortTraceBitPool: (_state, sourceCardId, serverId, amount) => {
        expect(sourceCardId).toBe(fortPoolId);
        expect(serverId).toBe("r1");
        fortBits -= amount;
        return amount;
      },
      corpTraceBitPoolTotal: () => corpTraceBits,
      spendCorpTraceBitPool: (_state, amount) => {
        corpTraceBits -= amount;
        return amount;
      },
      corpTraceCounterPoolTotal: () => corpTraceCounters,
      spendCorpTraceCounterPool: (_state, amount) => {
        corpTraceCounters -= amount;
        return amount;
      },
      cardCounter: () => fortBits,
    });

    const quote = quoteCorpTraceBidPayment(deps, state, trace, 6);

    expect(quote).toMatchObject({
      canPay: true,
      fortTraceBitPoolToPay: 2,
      normalCreditsToPay: 2,
      corpTraceBitsToPay: 1,
      corpTraceCountersToPay: 1,
    });
    expect(quote.breakdown.map((entry) => entry.kind)).toEqual([
      "fort_trace_bit_pool",
      "corp_credits",
      "corp_trace_bit_pool",
      "corp_trace_counter_pool",
    ]);

    const receipt = payCorpTraceBidQuote(deps, state, trace, quote);
    const payload = corpTracePaymentPublicPayload(trace, quote, receipt);

    expect(receipt).toMatchObject({
      fortTraceBitPoolSpent: 2,
      corpCreditsSpent: 2,
      corpTraceBitsSpent: 1,
      corpTraceCountersSpent: 1,
    });
    expect(payload).toMatchObject({
      corpBid: 6,
      corpCreditBid: 2,
      fortTraceBitPoolSpent: 2,
      fortTraceBitPoolRemaining: 0,
      fortTraceBitPoolServerId: "r1",
      recurringTraceCreditPoolSpent: 1,
      hackerTrackerCountersSpent: 1,
      traceLimitAndValueBoost: 1,
    });
    expect(state.corp.credits).toBe(0);
    expect(fortBits).toBe(0);
    expect(corpTraceBits).toBe(0);
    expect(corpTraceCounters).toBe(1);
  });

  it("rejects stale Corp trace pool quotes when source availability changes", () => {
    const trace = corpBidTrace({
      fortTraceBitPoolSourceCardInstanceId: "fort_pool_1" as CardInstanceId,
      fortTraceBitPoolServerId: "r1",
    });
    const state = stateForTrace(trace, { corpCredits: 1 });
    let fortBits = 2;
    const deps = corpDeps({
      fortTraceBitPoolTotal: () => fortBits,
      spendFortTraceBitPool: () => 0,
      cardCounter: () => fortBits,
    });
    const quote = quoteCorpTraceBidPayment(deps, state, trace, 2);

    fortBits = 1;

    expect(() => payCorpTraceBidQuote(deps, state, trace, quote)).toThrow(
      /nicht mehr gueltig/,
    );
  });

  it("reserves a Blind Corp quote without mutation and pays it only at reveal", () => {
    const trace = corpBidTrace({
      traceRulesProfile: "classic_blind",
      traceLimit: 3,
      corpBidMax: 3,
    });
    const state = stateForTrace(trace, { corpCredits: 8 });
    const deps = corpDeps();
    const quote = quoteCorpTraceBidPayment(deps, state, trace, 3);

    trace.status = "runner_bid";
    trace.corpBid = 3;
    trace.bidsRevealed = false;
    trace.corpBidPaymentCommitment = quote;

    expect(state.corp.credits).toBe(8);
    expect(
      assertCommittedCorpTraceBidPaymentQuoteValid(deps, state, trace, quote),
    ).toEqual(quote);

    const receipt = payCommittedCorpTraceBidQuote(deps, state, trace, quote);

    expect(receipt.corpCreditsSpent).toBe(3);
    expect(state.corp.credits).toBe(5);
  });

  it("fails closed when a reserved Blind payment source is no longer available", () => {
    const sourceId = "reserved_trace_pool" as CardInstanceId;
    const trace = corpBidTrace({
      traceRulesProfile: "classic_blind",
      traceLimit: 3,
      corpBidMax: 3,
    });
    const state = stateForTrace(trace, { corpCredits: 0 });
    let available = 3;
    const deps = corpDeps({
      corpTraceBitPoolTotal: () => available,
      corpTraceBitPoolSources: () => [
        {
          kind: "corp_trace_bit_pool",
          sourceCardInstanceId: sourceId,
          sourceDefinitionId: 2011192609 as CardDefinitionId,
          available,
        },
      ],
      corpTraceCounterPoolSources: () => [],
      spendCorpTraceBitPoolSource: (_state, _sourceId, amount) => amount,
    });
    const quote = quoteCorpTraceBidPayment(deps, state, trace, 3, [
      {
        kind: "corp_trace_bit_pool",
        sourceCardInstanceId: sourceId,
        amount: 3,
      },
    ]);
    trace.status = "runner_bid";
    trace.corpBid = 3;
    trace.corpBidPaymentCommitment = quote;
    available = 2;

    expect(() =>
      payCommittedCorpTraceBidQuote(deps, state, trace, quote),
    ).toThrow(/nicht bezahlen|nicht mehr gueltig/);
    expect(state.corp.credits).toBe(0);
  });

  it("binds and spends the Corp-selected specialized trace source", () => {
    const krumzId = "krumz_1" as CardInstanceId;
    const trackerId = "tracker_1" as CardInstanceId;
    const trace = corpBidTrace({ traceLimit: 5 });
    const state = stateForTrace(trace, { corpCredits: 1 });
    const available = new Map<CardInstanceId, number>([
      [krumzId, 1],
      [trackerId, 1],
    ]);
    const deps = corpDeps({
      corpTraceBitPoolTotal: () => available.get(krumzId) ?? 0,
      corpTraceCounterPoolTotal: () => available.get(trackerId) ?? 0,
      corpTraceBitPoolSources: () => [
        {
          kind: "corp_trace_bit_pool",
          sourceCardInstanceId: krumzId,
          sourceDefinitionId: 542,
          available: available.get(krumzId) ?? 0,
        },
      ],
      corpTraceCounterPoolSources: () => [
        {
          kind: "corp_trace_counter_pool",
          sourceCardInstanceId: trackerId,
          sourceDefinitionId: 537,
          available: available.get(trackerId) ?? 0,
        },
      ],
      spendCorpTraceBitPoolSource: (_state, sourceId, amount) => {
        available.set(sourceId, (available.get(sourceId) ?? 0) - amount);
        return amount;
      },
      spendCorpTraceCounterPoolSource: (_state, sourceId, amount) => {
        available.set(sourceId, (available.get(sourceId) ?? 0) - amount);
        return amount;
      },
    });
    const quote = quoteCorpTraceBidPayment(deps, state, trace, 1, [
      {
        kind: "corp_trace_bit_pool",
        sourceCardInstanceId: krumzId,
        amount: 0,
      },
      {
        kind: "corp_trace_counter_pool",
        sourceCardInstanceId: trackerId,
        amount: 1,
      },
    ]);

    expect(quote).toMatchObject({
      canPay: true,
      normalCreditsToPay: 0,
      corpTraceBitsToPay: 0,
      corpTraceCountersToPay: 1,
    });
    expect(quote.breakdown).toContainEqual(
      expect.objectContaining({
        sourceCardInstanceId: trackerId,
        amount: 1,
      }),
    );

    payCorpTraceBidQuote(deps, state, trace, quote);

    expect(state.corp.credits).toBe(1);
    expect(available.get(krumzId)).toBe(1);
    expect(available.get(trackerId)).toBe(0);
  });

  it.each([NaN, Infinity, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid implementation temporary trace credits %s without mutation",
    (invalidAmount) => {
      const trace = corpBidTrace({
        corpTemporaryTraceCredits: {
          sourceCardInstanceId: "temporary_trace_source" as CardInstanceId,
          sourceDefinitionId: 437695242 as CardDefinitionId,
          remaining: invalidAmount,
          includedInCorpCreditPool: true,
          usableFor: "unrestricted_during_current_trace",
          returnUnusedAtTraceEnd: true,
        },
      });
      const state = stateForTrace(trace, { corpCredits: 5 });
      const before = structuredClone(state);

      expect(() =>
        quoteCorpTraceBidPayment(corpDeps(), state, trace, 1),
      ).toThrow(
        "runtime_invalid_trace_payment_pool_amount:temporary_trace_credit",
      );
      expect(state).toEqual(before);
    },
  );

  it.each([NaN, Infinity, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid specialized trace pools %s without mutation",
    (invalidAmount) => {
      const sourceCardInstanceId = "specialized_pool" as CardInstanceId;
      const trace = corpBidTrace();
      const state = stateForTrace(trace, { corpCredits: 1 });
      const before = structuredClone(state);
      const deps = corpDeps({
        corpTraceBitPoolSources: () => [
          {
            kind: "corp_trace_bit_pool",
            sourceCardInstanceId,
            sourceDefinitionId: 583524301 as CardDefinitionId,
            available: invalidAmount,
          },
        ],
        corpTraceCounterPoolSources: () => [],
      });

      expect(() => quoteCorpTraceBidPayment(deps, state, trace, 1)).toThrow(
        "runtime_invalid_trace_payment_pool_amount:corp_trace_bit_pool",
      );
      expect(state).toEqual(before);
    },
  );

  it("rejects invalid encounter, fort and Runner trace pools", () => {
    const invalid = 1.5;
    const trace = corpBidTrace({
      fortTraceBitPoolSourceCardInstanceId: "fort_pool" as CardInstanceId,
      fortTraceBitPoolServerId: "r1",
    });
    const state = stateForTrace(trace, { corpCredits: 1, runnerCredits: 1 });

    expect(() =>
      quoteCorpTraceBidPayment(
        corpDeps({ encounterTemporaryTraceCreditsAvailable: () => invalid }),
        state,
        trace,
        1,
      ),
    ).toThrow(
      "runtime_invalid_trace_payment_pool_amount:encounter_temporary_trace_credit",
    );
    expect(() =>
      quoteCorpTraceBidPayment(
        corpDeps({ fortTraceBitPoolTotal: () => invalid }),
        state,
        trace,
        1,
      ),
    ).toThrow("runtime_invalid_trace_payment_pool_amount:fort_trace_bit_pool");
    expect(() =>
      quoteRunnerTraceBidPayment(
        runnerDeps({ runnerCreditsAvailable: () => invalid }),
        state,
        1,
      ),
    ).toThrow("runtime_invalid_trace_payment_pool_amount:runner_credits");
  });

  it("quotes and spends Runner trace-link pools without a Hells Run payment kind", () => {
    const pkId = "pk_1" as CardInstanceId;
    const hellsId = "hells_1" as CardInstanceId;
    const pkDefinitionId = 2851424055 as CardDefinitionId;
    const hellsDefinitionId = 55983445 as CardDefinitionId;
    const trace = runnerBidTrace();
    const state = stateForTrace(trace, { runnerCredits: 2 });
    const hostedCredits = new Map<CardInstanceId, number>([
      [pkId, 1],
      [hellsId, 1],
    ]);
    const deps = runnerDeps({
      runnerTraceLinkCreditSources: () => [
        { sourceCardInstanceId: pkId, sourceDefinitionId: pkDefinitionId },
        {
          sourceCardInstanceId: hellsId,
          sourceDefinitionId: hellsDefinitionId,
          publicKind: "runner_trace_link_bonus_credit",
        },
      ],
      hostedPaymentCredits: (_state, cardId) => hostedCredits.get(cardId) ?? 0,
      spendHostedPaymentCredits: (_state, cardId, amount) => {
        hostedCredits.set(cardId, (hostedCredits.get(cardId) ?? 0) - amount);
      },
      definitionIdForCard: (_state, cardId) =>
        cardId === hellsId ? hellsDefinitionId : pkDefinitionId,
    });

    const quote = quoteRunnerTraceBidPayment(deps, state, 4);

    expect(quote).toMatchObject({
      canPay: true,
      traceLinkCreditsToPay: 2,
      bonusTraceLinkCreditsToPay: 1,
      normalCreditsToPay: 2,
    });
    expect(quote.breakdown.map((entry) => entry.kind)).toEqual([
      "runner_trace_link_credit",
      "runner_trace_link_credit",
      "runner_credits",
    ]);
    expect(quote.breakdown[1]).toMatchObject({
      publicKind: "runner_trace_link_bonus_credit",
    });
    expect(state.runner.credits).toBe(2);
    expect(hostedCredits.get(pkId)).toBe(1);
    expect(hostedCredits.get(hellsId)).toBe(1);

    const receipt = payRunnerTraceBidQuote(deps, state, quote);
    const payload = runnerTracePaymentPublicPayload(receipt);

    expect(receipt).toMatchObject({
      traceLinkCreditsSpent: 2,
      bonusTraceLinkCreditsSpent: 1,
      runnerCreditsSpent: 2,
      sourceDefinitionIds: [hellsDefinitionId, pkDefinitionId],
    });
    expect(payload).toMatchObject({
      traceLinkCreditsSpent: 2,
      bonusTraceLinkCreditsSpent: 1,
      runnerCreditsSpent: 2,
      traceLinkCreditSourceDefinitionIds: "55983445,2851424055",
    });
    expect(hostedCredits.get(pkId)).toBe(0);
    expect(hostedCredits.get(hellsId)).toBe(0);
    expect(state.runner.credits).toBe(0);
  });
});

function corpDeps(
  overrides: Partial<CorpTracePaymentDependencies> = {},
): CorpTracePaymentDependencies {
  return {
    encounterTemporaryTraceCreditsAvailable: () => 0,
    spendEncounterTemporaryTraceCredits: () => 0,
    fortTraceBitPoolTotal: () => 0,
    spendFortTraceBitPool: () => 0,
    corpCreditsAvailable: (state) => state.corp.credits,
    spendCorpCredits: (state, amount) => {
      state.corp.credits -= amount;
    },
    corpTraceBitPoolTotal: () => 0,
    spendCorpTraceBitPool: () => 0,
    corpTraceCounterPoolTotal: () => 0,
    spendCorpTraceCounterPool: () => 0,
    cardCounter: () => 0,
    ...overrides,
  };
}

function runnerDeps(
  overrides: Partial<RunnerTracePaymentDependencies> = {},
): RunnerTracePaymentDependencies {
  return {
    runnerTraceLinkCreditSources: () => [],
    hostedPaymentCredits: () => 0,
    spendHostedPaymentCredits: () => undefined,
    runnerCreditsAvailable: (state) => state.runner.credits,
    spendRunnerCredits: (state, amount) => {
      state.runner.credits -= amount;
    },
    recordRunnerRunCreditSpend: () => undefined,
    recordRunActionSpendingCapSpend: () => undefined,
    definitionIdForCard: (state, cardId) =>
      state.cardInstances[cardId]!.definitionId,
    ...overrides,
  };
}

function stateForTrace(
  trace: TraceState,
  options: { corpCredits?: number; runnerCredits?: number } = {},
): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 1,
    randomCounter: 0,
    activeSide: "corp",
    phase: "corp_action_phase",
    timingPoint: "corp_action.main",
    corp: {
      credits: options.corpCredits ?? 0,
    },
    runner: {
      credits: options.runnerCredits ?? 0,
    },
    trace,
    cardInstances: {},
  } as unknown as GameState;
}

function corpBidTrace(extras: Partial<TraceState> = {}): TraceState {
  return {
    traceId: 1,
    sourceCardInstanceId: "source_1" as CardInstanceId,
    sourceDefinitionId: 2680416230 as CardDefinitionId,
    traceLimit: 2,
    status: "corp_bid",
    successEffect: { type: "add_tag", amount: 1 },
    ...extras,
  };
}

function runnerBidTrace(extras: Partial<TraceState> = {}): TraceState {
  return {
    ...corpBidTrace(),
    status: "runner_bid",
    ...extras,
  };
}

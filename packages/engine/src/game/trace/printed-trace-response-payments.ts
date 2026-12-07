import type {
  CardInstanceId,
  GameState,
  SubroutineDefinition,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { spendCredits } from "../state/economy-mutation";
import { cardCounter, spendCardCounter } from "../state/turn-flags-counters";
import {
  recordRunActionSpendingCapSpend,
  recordRunnerRunCreditSpend,
  hostedPaymentCounterTypeForSource,
  restrictedHostedCreditSourceForDefinition,
  restrictedHostedCreditSourceIds,
  runDurationPaymentHost,
} from "../run/run-duration-payment";
import {
  payRunnerTraceBidQuote,
  quoteRunnerTraceBidPayment,
  type RunnerTracePaymentDependencies,
  type RunnerTracePaymentQuote,
} from "../payment/runner-trace-payment";
import { visibleRunnerTraceSupportQuote } from "../view/visible-runner-trace-support-quote";
import {
  quoteTraceBaseLinkChoices,
  traceBaseLinkCardImplementationQuotesForDefinition,
} from "./base-link";
import { buildClassicRunnerLinkBidOptions } from "./trace-orchestration";
import { traceRulesDefinitionForState } from "./trace-rules-profile";

/** The same payment ports as the runtime; prices and allocations remain owned
 * by runner-trace-payment. No runtime/bootstrap or action-discovery import. */
const paymentDeps: RunnerTracePaymentDependencies = {
  runnerTraceLinkCreditSources: (state) =>
    restrictedHostedCreditSourceIds(state, "increase_link").map((id) => {
      const definition = definitionFor(state, id);
      return {
        sourceCardInstanceId: id,
        sourceDefinitionId: definition.id,
        ...(restrictedHostedCreditSourceForDefinition(
          definition,
        )?.usableFor.includes("increase_link")
          ? { publicKind: "runner_trace_link_bonus_credit" as const }
          : {}),
      };
    }),
  hostedPaymentCredits: (state, id) => cardCounter(state, id, "bit"),
  spendHostedPaymentCredits: (state, id, amount) =>
    spendCardCounter(state, id, "bit", amount),
  runnerCreditsAvailable: (state) => state.runner.credits,
  spendRunnerCredits: (state, amount) => spendCredits(state, "runner", amount),
  recordRunnerRunCreditSpend: (state, amount) => {
    if (state.run)
      recordRunnerRunCreditSpend(runDurationPaymentHost(state), amount);
  },
  recordRunActionSpendingCapSpend: (state, amount) => {
    if (state.run)
      recordRunActionSpendingCapSpend(runDurationPaymentHost(state), amount);
  },
  definitionIdForCard: (state, id) => definitionFor(state, id).id,
};

export type PrintedTraceInput = {
  sourceId: CardInstanceId;
  subroutine: SubroutineDefinition;
  bids: readonly number[];
};
export type PublicBaseLinkChoice = {
  id: string;
  link: number;
  activationCost: number;
  rewardCredits: number;
  classicModifier?: { creditCost: number; linkDelta: number };
};
export type PaidTraceResponse = {
  state: GameState;
  id: string;
  generalSpent: number;
  restrictedSpent: number;
};

/** This is only the real payment owner's phase context on a private clone.
 * It is never offered as an Action or returned as a future Trace. */
function paymentContext(state: GameState, input: PrintedTraceInput): void {
  // Tag-avoidance eligibility is evaluated at the real Runner reply, after
  // the Corp mode/bid stages; keeping the earlier Corp chooser would hide it.
  state.activeSide = "runner";
  state.trace = {
    traceId: state.stateVersion + 1,
    sourceCardInstanceId: input.sourceId,
    sourceDefinitionId: definitionFor(state, input.sourceId).id,
    traceRulesProfile: traceRulesDefinitionForState(state).profile,
    traceLimit: input.subroutine.traceLimit!,
    status: "runner_bid",
    successEffect: input.subroutine.traceSuccessEffect!,
    ...(state.run ? { sourceRunId: state.run.runId } : {}),
  };
}

export function publicBaseLinkChoices(
  state: GameState,
  input: PrintedTraceInput,
): PublicBaseLinkChoice[] | undefined {
  const support = visibleRunnerTraceSupportQuote(state);
  const runLink = state.run?.runTraceLinkBonus ?? 0;
  const result: PublicBaseLinkChoice[] = [
    {
      id: "core",
      link: support.baseLinkOptions[0]!.baseLink + runLink,
      activationCost: 0,
      rewardCredits: 0,
    },
  ];
  const probe = cloneGameStateForAction(state);
  paymentContext(probe, input);
  probe.trace!.status = "base_link";
  for (const quote of quoteTraceBaseLinkChoices(probe)) {
    const implementation = traceBaseLinkCardImplementationQuotesForDefinition(
      quote.sourceDefinitionId,
    ).find(
      (q) =>
        q.baseLinkValue === quote.baseLinkValue &&
        q.creditCost === quote.creditCost,
    );
    if (!implementation || implementation.endsRunAfterEncounter) return;
    const publicOption = support.baseLinkOptions.find(
      (q) =>
        q.sourceDefinitionId === quote.sourceDefinitionId &&
        q.activationCost === quote.creditCost,
    );
    if (!publicOption)
      throw Error("printed_trace_public_base_link_quote_missing");
    result.push({
      id:
        quote.sourceCardInstanceId +
        ":" +
        quote.baseLinkValue +
        ":" +
        quote.creditCost,
      link: publicOption.baseLink + runLink,
      activationCost: quote.creditCost,
      rewardCredits: quote.rewardCreditsOnAvoidTrace ?? 0,
      ...(implementation.classicLinkModifier
        ? { classicModifier: implementation.classicLinkModifier }
        : {}),
    });
  }
  return result;
}

export function traceLinkPaymentAmounts(
  state: GameState,
  base: PublicBaseLinkChoice,
): Array<{ paymentAmount: number; linkDelta: number }> {
  const capacity =
    state.runner.credits -
    base.activationCost +
    paymentDeps
      .runnerTraceLinkCreditSources(state)
      .reduce(
        (sum, s) =>
          sum + paymentDeps.hostedPaymentCredits(state, s.sourceCardInstanceId),
        0,
      );
  return traceRulesDefinitionForState(state).runnerLinkSpendMode ===
    "printed_card_modifiers"
    ? buildClassicRunnerLinkBidOptions(capacity, base.classicModifier)
    : Array.from({ length: Math.max(0, capacity) + 1 }, (_, amount) => ({
        paymentAmount: amount,
        linkDelta: amount,
      }));
}

/** Every material allocation of the minimum winning payment. A restricted
 * source may be left unused; equal totals need not leave equal future pools. */
export function projectTracePayments(
  state: GameState,
  input: PrintedTraceInput,
  base: PublicBaseLinkChoice,
  amount: number,
): PaidTraceResponse[] {
  const paidBase = cloneGameStateForAction(state);
  spendCredits(paidBase, "runner", base.activationCost);
  recordRunActionSpendingCapSpend(
    runDurationPaymentHost(paidBase),
    base.activationCost,
  );
  paymentContext(paidBase, input);
  if (!quoteRunnerTraceBidPayment(paymentDeps, paidBase, amount).canPay)
    return [];
  const sources = paymentDeps.runnerTraceLinkCreditSources(paidBase);
  const result: PaidTraceResponse[] = [];
  const append = (quote: RunnerTracePaymentQuote): void => {
    const branch = cloneGameStateForAction(paidBase);
    payRunnerTraceBidQuote(paymentDeps, branch, quote);
    delete branch.trace;
    result.push({
      state: branch,
      id:
        base.id +
        ":link" +
        amount +
        ":" +
        quote.breakdown
          .filter((entry) => entry.kind === "runner_trace_link_credit")
          .map((entry) => entry.sourceCardInstanceId + "=" + entry.amount)
          .join(","),
      generalSpent: base.activationCost + quote.normalCreditsToPay,
      restrictedSpent: quote.traceLinkCreditsToPay,
    });
  };
  // Every available specialized source is optional, including a sole source.
  // Match the native payment choice instead of assuming automatic spending.
  if (sources.length === 0 || amount === 0) {
    append(quoteRunnerTraceBidPayment(paymentDeps, paidBase, amount));
    return result;
  }
  const visit = (
    index: number,
    remaining: number,
    allocations: Array<{
      sourceCardInstanceId: CardInstanceId;
      amount: number;
    }>,
  ): void => {
    if (index < sources.length) {
      const id = sources[index]!.sourceCardInstanceId;
      const limit = Math.min(
        remaining,
        paymentDeps.hostedPaymentCredits(paidBase, id),
      );
      for (let n = 0; n <= limit; n++)
        visit(index + 1, remaining - n, [
          ...allocations,
          { sourceCardInstanceId: id, amount: n },
        ]);
      return;
    }
    const quote = quoteRunnerTraceBidPayment(
      paymentDeps,
      paidBase,
      amount,
      allocations,
    );
    if (!quote.canPay) return;
    append(quote);
  };
  visit(0, amount, []);
  return result;
}

export function remainingPublicTraceCredits(
  state: GameState,
  before: GameState,
) {
  const remaining = new Set(
    paymentDeps
      .runnerTraceLinkCreditSources(state)
      .map((source) => source.sourceCardInstanceId),
  );
  const ids = [
    ...new Set([
      ...paymentDeps
        .runnerTraceLinkCreditSources(before)
        .map((source) => source.sourceCardInstanceId),
      ...remaining,
    ]),
  ].sort();
  return ids.map((id) => ({
    sourceCardInstanceId: id,
    counter: hostedPaymentCounterTypeForSource(state, id),
    amount: remaining.has(id) ? paymentDeps.hostedPaymentCredits(state, id) : 0,
  }));
}

export function hasUnmodeledTraceWindow(state: GameState): boolean {
  const support = visibleRunnerTraceSupportQuote(state);
  if (support.traceSuccessCancelOptions.length) return true;
  const classic =
    traceRulesDefinitionForState(state).runnerLinkSpendMode ===
    "printed_card_modifiers";
  return (
    support.postBidLinkOptions.some((option) => {
      if (!classic || option.tapSource || option.trashSource) return true;
      return !traceBaseLinkCardImplementationQuotesForDefinition(
        option.sourceDefinitionId,
      ).some(
        (q) =>
          q.classicLinkModifier?.creditCost === option.activationCost &&
          q.classicLinkModifier.linkDelta === option.linkDelta,
      );
    }) ||
    runnerInstalledCardIds(state).some(
      (id) =>
        state.cardInstances[id]?.maintenance &&
        traceBaseLinkCardImplementationQuotesForDefinition(
          definitionFor(state, id).id,
        ).length > 0,
    )
  );
}

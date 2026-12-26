import { totalPublicRunnerIcebreakerCounters } from "../../ability-engine/public-runner-icebreaker-counters";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardDefinition,
  type CardDefinitionId,
  type CardInstance,
  type CardInstanceId,
  type CounterType,
  type GameState,
  type LegalAction,
  type PublicRunCreditPayment,
} from "@netgrid/shared";
import type { RestrictedHostedCreditUse } from "../../ability-engine/definition-types";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { limitRunActionSpendingCapacity } from "../payment/run-action-spending-cap";
import { recordRunCreditPayment } from "../payment/run-credit-receipt";
import { runStartTaxForCorpRootAssets } from "./run-start-cost-facts";
import {
  closeRunnerCostPenaltySupportWindowForPayment,
  openRunnerCostPenaltySupportWindow,
  quoteRunnerCostPenaltySupportOpening,
  runnerCostPenaltySupportOriginalActionReady,
  runnerCostPenaltySupportCreditCapacity,
} from "../payment/runner-payment-support";

type ActiveRun = NonNullable<GameState["run"]>;

type RestrictedHostedCreditPaymentOptions = {
  breakerId?: CardInstanceId | undefined;
  accessedCardId?: CardInstanceId | undefined;
  installCardType?: CardDefinition["type"] | undefined;
  installTargetDefinition?: CardDefinition | undefined;
};

export type RunDurationPaymentHost = {
  state: GameState;
};

export type RunnerRunCreditSpendResult = {
  handled: boolean;
  paid?: boolean;
  amount?: number;
  normalCreditsSpent?: number;
  hostedCreditsSpent?: number;
  recurringCreditsSpent?: number;
  temporaryRunCreditsSpent?: number;
  badPublicityCreditsSpent?: number;
  remainingTemporaryRunCredits?: number;
  runSpendingCapUsed?: number;
  stateChanged?: boolean;
};

export type RunTaxPaymentResult = {
  handled: boolean;
  paid: boolean;
  amount: number;
  runShouldEnd?: boolean;
  resolvedPayload?: NonNullable<LegalAction["payload"]>;
  stateChanged?: boolean;
};

export type JackOutCostPaymentResult = RunTaxPaymentResult;
export type EncounterTaxPaymentResult = RunTaxPaymentResult;
export type RunOnlyCreditSpendResult = RunnerRunCreditSpendResult;
export type RunSpendingCapResult = {
  handled: boolean;
  runSpendingCapUsed?: number;
};

export function runDurationPaymentHost(
  state: GameState,
): RunDurationPaymentHost {
  return { state };
}

export function restrictedHostedCreditSourceForDefinition(
  definition: CardDefinition,
) {
  const source = cardImplementationForDefinitionId(
    definition.id,
  )?.restrictedHostedCreditSource;
  return source;
}

export function isRestrictedHostedCreditSource(
  definition: CardDefinition,
): boolean {
  return Boolean(restrictedHostedCreditSourceForDefinition(definition));
}

export function shouldLoadLegacyRecurringCredits(
  definition: CardDefinition,
): boolean {
  return (
    (definition.recurringCredits ?? 0) > 0 &&
    !isRestrictedHostedCreditSource(definition) &&
    !cardImplementationForDefinitionId(definition.id)?.virusCounter
  );
}

export function hostedPaymentCounterTypeForSource(
  state: GameState,
  cardId: CardInstanceId,
): Extract<CounterType, "bit" | "recurring_credit"> {
  return isRestrictedHostedCreditSource(definitionFor(state, cardId))
    ? "bit"
    : "recurring_credit";
}

export function hostedPaymentCredits(
  state: GameState,
  cardId: CardInstanceId,
): number {
  return cardCounter(
    state,
    cardId,
    hostedPaymentCounterTypeForSource(state, cardId),
  );
}

export function spendHostedPaymentCredits(
  state: GameState,
  cardId: CardInstanceId,
  amount: number,
): void {
  spendCardCounter(
    state,
    cardId,
    hostedPaymentCounterTypeForSource(state, cardId),
    amount,
  );
  if (
    restrictedHostedCreditSourceForDefinition(definitionFor(state, cardId))
      ?.refresh?.mode === "replace_spent_credits" &&
    amount > 0
  ) {
    const instance = state.cardInstances[cardId]!;
    instance.hostedCreditsSpentSinceRefresh =
      (instance.hostedCreditsSpentSinceRefresh ?? 0) + amount;
  }
}

/** A loss removes credits without creating a payment-replacement receipt. */
export function loseHostedPaymentCredits(
  state: GameState,
  cardId: CardInstanceId,
  amount: number,
): void {
  spendCardCounter(
    state,
    cardId,
    hostedPaymentCounterTypeForSource(state, cardId),
    amount,
  );
}

export function restrictedHostedCreditSourceIds(
  state: GameState,
  use: RestrictedHostedCreditUse,
  options: RestrictedHostedCreditPaymentOptions = {},
): CardInstanceId[] {
  return runnerInstalledCardIds(state)
    .filter((cardId) =>
      restrictedHostedCreditSourceMatchesUse(state, cardId, use, options),
    )
    .sort();
}

export function restrictedHostedCredits(
  state: GameState,
  use: RestrictedHostedCreditUse,
  options: RestrictedHostedCreditPaymentOptions = {},
): number {
  return restrictedHostedCreditSourceIds(state, use, options).reduce(
    (sum, cardId) => sum + cardCounter(state, cardId, "bit"),
    0,
  );
}

export function spendRestrictedHostedCredits(
  state: GameState,
  use: RestrictedHostedCreditUse,
  amount: number,
  options: RestrictedHostedCreditPaymentOptions = {},
): {
  spent: number;
  sourceDefinitionIds: number[];
} {
  let remaining = Math.max(0, Math.floor(amount));
  let spent = 0;
  const sourceDefinitionIds = new Set<CardDefinitionId>();
  for (const cardId of restrictedHostedCreditSourceIds(state, use, options)) {
    if (remaining <= 0) break;
    const cardSpent = Math.min(cardCounter(state, cardId, "bit"), remaining);
    if (cardSpent <= 0) continue;
    spendCardCounter(state, cardId, "bit", cardSpent);
    remaining -= cardSpent;
    spent += cardSpent;
    sourceDefinitionIds.add(definitionFor(state, cardId).id);
  }
  return {
    spent,
    sourceDefinitionIds: [...sourceDefinitionIds].sort(
      (left, right) => left - right,
    ),
  };
}

export function breakerRequiresStealthCredits(
  state: GameState,
  breakerId?: CardInstanceId,
): boolean {
  return Boolean(
    breakerId &&
    cardImplementationForDefinitionId(definitionFor(state, breakerId).id)
      ?.icebreakerCreditSourceRestriction === "stealth",
  );
}

export function runnerRunRecurringCreditSourceIds(
  host: RunDurationPaymentHost,
  breakerId?: CardInstanceId,
): CardInstanceId[] {
  const state = host.state;
  const noisyBreaker =
    breakerId &&
    state.cardInstances[breakerId] &&
    state.runner.rig.programs.includes(breakerId)
      ? cardHasSubtype(definitionFor(state, breakerId), "noisy")
      : false;
  const runnerRig = [
    ...state.runner.rig.hardware,
    ...state.runner.rig.programs,
    ...state.runner.rig.resources,
  ];
  const restrictedSources = [
    ...restrictedHostedCreditSourceIds(state, "using_icebreaker_during_run", {
      breakerId,
    }),
    ...restrictedHostedCreditSourceIds(
      state,
      "using_icebreaker_during_run_non_noisy",
      { breakerId },
    ),
    ...restrictedHostedCreditSourceIds(state, "using_killer_during_run", {
      breakerId,
    }),
  ];
  const legacySources = runnerRig.filter((cardId) => {
    if (isRestrictedHostedCreditSource(definitionFor(state, cardId)))
      return false;
    if (cardCounter(state, cardId, "recurring_credit") <= 0) return false;
    const definition = definitionFor(state, cardId);
    if (!noisyBreaker) return true;
    return !cardHasSubtype(definition, "stealth");
  });
  return [...new Set([...restrictedSources, ...legacySources])]
    .filter(
      (cardId) =>
        !breakerRequiresStealthCredits(state, breakerId) ||
        (cardHasSubtype(definitionFor(state, cardId), "stealth") &&
          !state.cardInstances[cardId]?.maintenance &&
          (!state.run ||
            !hasStealthPaymentBlockOnServer(
              state,
              state.run.attackedServerId,
            ))),
    )
    .sort((left, right) => {
      const priority = (cardId: CardInstanceId) => {
        const source = restrictedHostedCreditSourceForDefinition(
          definitionFor(state, cardId),
        );
        if (source?.refresh?.timing === "run_start") return 2;
        return Number(
          hostedPaymentCounterTypeForSource(state, cardId) ===
            "recurring_credit" || Boolean(source?.refresh),
        );
      };
      return (
        priority(right) - priority(left) ||
        (left < right ? -1 : left > right ? 1 : 0)
      );
    });
}

export function runnerRunRecurringCredits(
  host: RunDurationPaymentHost,
  breakerId?: CardInstanceId,
): number {
  return runnerRunRecurringCreditSourceIds(host, breakerId).reduce(
    (sum, cardId) => sum + hostedPaymentCredits(host.state, cardId),
    0,
  );
}

/** Eligible payment resources before an independent run action spending cap. */
export function availableRunnerRunCreditPool(
  host: RunDurationPaymentHost,
  breakerId?: CardInstanceId,
): number {
  const resources =
    availableRunnerRunCreditsWithoutSupport(host, breakerId) +
    (breakerRequiresStealthCredits(host.state, breakerId)
      ? 0
      : runnerCostPenaltySupportCreditCapacity(host.state));
  const remaining = remainingRunnerRunCreditSpend(host.state);
  return remaining === undefined ? resources : Math.min(resources, remaining);
}

/** Absence is an unlimited run; a declared receipt must be complete. */
export function remainingRunnerRunCreditSpend(
  state: GameState,
): number | undefined {
  const cap = state.run?.runCreditSpendCap;
  if (!cap) return undefined;
  if (
    !Number.isSafeInteger(cap.announcedSpendCap) ||
    cap.announcedSpendCap < 0 ||
    !Number.isSafeInteger(cap.spentDuringRun) ||
    cap.spentDuringRun < 0 ||
    cap.spentDuringRun > cap.announcedSpendCap
  )
    throw new Error("runner_run_spend_cap_invalid");
  return cap.announcedSpendCap - cap.spentDuringRun;
}

export function availableRunnerRunCredits(
  host: RunDurationPaymentHost,
  breakerId?: CardInstanceId,
): number {
  const available = availableRunnerRunCreditPool(host, breakerId);
  if (!breakerId) return available;
  return limitRunActionSpendingCapacity(host.state, available);
}

export function availableRunnerRunCreditsWithoutSupport(
  host: RunDurationPaymentHost,
  breakerId?: CardInstanceId,
): number {
  const state = host.state;
  if (breakerRequiresStealthCredits(state, breakerId))
    return runnerRunRecurringCredits(host, breakerId);
  return (
    state.runner.credits +
    (state.run?.badPublicityCredits ?? 0) +
    (state.run?.runnerRunTemporaryCredits?.remaining ?? 0) +
    runnerRunRecurringCredits(host, breakerId)
  );
}

/** Actor-private quote for a legal breaker action that must open payment support. */
export function bindRunnerBreakerPaymentSupportOpening(
  host: RunDurationPaymentHost,
  action: LegalAction,
): LegalAction {
  const amount = action.costs[0]?.credits;
  const breakerId = action.payload?.breakerId;
  const iceId = action.payload?.iceId;
  if (
    (action.type !== "pump_breaker" && action.type !== "break_subroutine") ||
    host.state.runnerCostPenaltySupportWindow ||
    (typeof breakerId === "string" &&
      breakerRequiresStealthCredits(host.state, breakerId)) ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= host.state.runner.credits ||
    typeof breakerId !== "string" ||
    breakerId !== action.source ||
    typeof iceId !== "string" ||
    iceId !== host.state.run?.encounteredIceId
  )
    return action;
  const availableWithoutSupport = availableRunnerRunCreditsWithoutSupport(
    host,
    breakerId,
  );
  if (availableWithoutSupport >= amount) return action;
  const opening = quoteRunnerCostPenaltySupportOpening(host.state, action, {
    amount,
    availableWithoutSupport,
    context: "runner_run",
  });
  if (!opening) return action;
  return {
    ...action,
    payload: {
      ...action.payload,
      runnerCostPenaltySupportOpeningCreditAmount: opening.amountDue,
    },
  };
}

export function availableRunnerRunStartCredits(
  host: RunDurationPaymentHost,
): number {
  return (
    availableRunnerRunStartCreditsWithoutSupport(host) +
    runnerCostPenaltySupportCreditCapacity(host.state)
  );
}

/** Pool credits left once run credits and then the pool paid a run start. */
export function runnerPoolCreditsAfterRunStartCost(
  host: RunDurationPaymentHost,
  amount: number,
): number {
  return (
    host.state.runner.credits -
    Math.max(0, amount - runnerRunRecurringCredits(host))
  );
}

function availableRunnerRunStartCreditsWithoutSupport(
  host: RunDurationPaymentHost,
): number {
  return host.state.runner.credits + runnerRunRecurringCredits(host);
}

export function payRunnerRunStartCreditAmount(
  host: RunDurationPaymentHost,
  amount: number,
  legalAction: LegalAction,
): RunnerRunCreditSpendResult {
  if (amount <= 0) return { handled: false };
  const availableWithoutSupport =
    availableRunnerRunStartCreditsWithoutSupport(host);
  if (
    openRunnerCostPenaltySupportWindow(host.state, legalAction, {
      amount,
      availableWithoutSupport,
      context: "runner_run_start",
    })
  )
    return { handled: true, paid: false, amount, stateChanged: true };
  closeRunnerCostPenaltySupportWindowForPayment(
    host.state,
    legalAction,
    amount,
  );
  if (availableRunnerRunStartCreditsWithoutSupport(host) < amount)
    throw new Error("Der Runner kann die Run-Start-Kosten nicht bezahlen.");
  let remaining = amount;
  let hostedCreditsSpent = 0;
  let recurringCreditsSpent = 0;
  const reserves: PublicRunCreditPayment["reserves"] = [];
  let hiddenHostedCredits = 0;
  for (const cardId of runnerRunRecurringCreditSourceIds(host)) {
    if (remaining <= 0) break;
    const available = hostedPaymentCredits(host.state, cardId);
    const spent = Math.min(available, remaining);
    if (spent <= 0) continue;
    const counterType = hostedPaymentCounterTypeForSource(host.state, cardId);
    spendHostedPaymentCredits(host.state, cardId, spent);
    const card = host.state.cardInstances[cardId]!;
    if (card.faceup)
      reserves.push({
        sourceDefinitionId: card.definitionId,
        counterType,
        amount: spent,
        remaining: available - spent,
      });
    else hiddenHostedCredits += spent;
    hostedCreditsSpent += spent;
    if (counterType === "recurring_credit") recurringCreditsSpent += spent;
    remaining -= spent;
  }
  spendRunnerPoolCredits(host.state, remaining);
  recordRunCreditPayment(legalAction, {
    purpose: "startTax",
    causeDefinitionIds: runStartTaxForCorpRootAssets(host.state).sourceDefinitionIds,
    amount,
    poolCredits: remaining,
    hiddenHostedCredits,
    reserves,
  });
  return {
    handled: true,
    paid: true,
    amount,
    normalCreditsSpent: remaining,
    hostedCreditsSpent,
    recurringCreditsSpent,
    stateChanged: true,
  };
}

/** Result receipt only: no offers, source identities of facedown cards or future funding. */
function recordBreakerCreditPayment(
  action: LegalAction | undefined,
  amount: number,
  sources: PublicRunCreditPayment["reserves"],
  hiddenHosted: number,
  pool: number,
  temporary: number,
  badPublicity: number,
): void {
  if (action?.type !== "break_subroutine" && action?.type !== "pump_breaker")
    return;
  action.payload = {
    ...action.payload,
    breakerCreditsPaid: amount,
    breakerCreditSourceDefinitionIds: sources
      .map((s) => s.sourceDefinitionId)
      .join(","),
    breakerCreditSourceAmounts: sources.map((s) => s.amount).join(","),
    breakerHiddenHostedCreditsPaid: hiddenHosted,
    breakerPoolCreditsPaid: pool,
    breakerTemporaryCreditsPaid: temporary,
    breakerBadPublicityCreditsPaid: badPublicity,
  };
}

export function spendRunnerRunCredits(
  host: RunDurationPaymentHost,
  amount: number,
  breakerId?: CardInstanceId,
  legalAction?: LegalAction,
  // Capture the result independently of eligibility for payment support.
  receipt?: {
    action: LegalAction;
    purpose: Exclude<PublicRunCreditPayment["purpose"], "startTax">;
  },
): RunnerRunCreditSpendResult {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error("runner_run_credit_amount_invalid");
  if (amount === 0) {
    recordBreakerCreditPayment(legalAction, 0, [], 0, 0, 0, 0);
    return {
      handled: true,
      paid: true,
      amount: 0,
      normalCreditsSpent: 0,
      hostedCreditsSpent: 0,
      recurringCreditsSpent: 0,
      temporaryRunCreditsSpent: 0,
      badPublicityCreditsSpent: 0,
      stateChanged: false,
    };
  }
  const availableWithoutSupport = availableRunnerRunCreditsWithoutSupport(
    host,
    breakerId,
  );
  if (
    legalAction &&
    !breakerRequiresStealthCredits(host.state, breakerId) &&
    openRunnerCostPenaltySupportWindow(host.state, legalAction, {
      amount,
      availableWithoutSupport,
      context: "runner_run",
    })
  )
    return { handled: true, paid: false, amount, stateChanged: true };
  // Legal-offer projection revisits the original action while support is still
  // being funded. Preserve that boundary until its exact payment is ready.
  const supportWindow = host.state.runnerCostPenaltySupportWindow;
  if (
    legalAction &&
    supportWindow &&
    supportWindow.originalActionId === legalAction.actionId &&
    supportWindow.kind === "cost" &&
    supportWindow.amountDue === amount &&
    !runnerCostPenaltySupportOriginalActionReady(host.state)
  )
    return { handled: true, paid: false, amount, stateChanged: false };
  if (legalAction)
    closeRunnerCostPenaltySupportWindowForPayment(
      host.state,
      legalAction,
      amount,
    );
  if (availableRunnerRunCreditsWithoutSupport(host, breakerId) < amount)
    throw new Error("Der Runner kann die Run-Kosten nicht bezahlen.");
  if (breakerId) recordRunActionSpendingCapSpend(host, amount);
  const run = mustRun(host.state);
  recordRunnerRunCreditSpend(host, amount);
  let remaining = amount;
  const stealthOnly = breakerRequiresStealthCredits(host.state, breakerId);
  const fromBadPublicity = stealthOnly
    ? 0
    : Math.min(run.badPublicityCredits ?? 0, remaining);
  if (fromBadPublicity > 0) {
    run.badPublicityCredits = (run.badPublicityCredits ?? 0) - fromBadPublicity;
    remaining -= fromBadPublicity;
  }
  const runTemporaryCredits = run.runnerRunTemporaryCredits;
  const fromRunTemporaryCredits = Math.min(
    stealthOnly ? 0 : (runTemporaryCredits?.remaining ?? 0),
    remaining,
  );
  if (runTemporaryCredits && fromRunTemporaryCredits > 0) {
    runTemporaryCredits.remaining -= fromRunTemporaryCredits;
    remaining -= fromRunTemporaryCredits;
  }
  let hostedCreditsSpent = 0;
  let recurringCreditsSpent = 0;
  const publicHostedPayments: PublicRunCreditPayment["reserves"] = [];
  let hiddenHostedCreditsSpent = 0;
  for (const cardId of runnerRunRecurringCreditSourceIds(host, breakerId)) {
    if (remaining <= 0) break;
    const available = hostedPaymentCredits(host.state, cardId);
    const spent = Math.min(available, remaining);
    if (spent > 0) {
      const counterType = hostedPaymentCounterTypeForSource(host.state, cardId);
      const source = host.state.cardInstances[cardId]!;
      if (source.faceup)
        publicHostedPayments.push({
          sourceDefinitionId: source.definitionId,
          amount: spent,
          remaining: available - spent,
          counterType,
        });
      else hiddenHostedCreditsSpent += spent;
      spendHostedPaymentCredits(host.state, cardId, spent);
      hostedCreditsSpent += spent;
      if (counterType === "recurring_credit") recurringCreditsSpent += spent;
      if (legalAction && breakerId && source.faceup) {
        const source = definitionFor(host.state, cardId);
        const breaker = definitionFor(host.state, breakerId);
        legalAction.resolvedEffects = [
          ...(legalAction.resolvedEffects ?? []),
          {
            effectId: `${host.state.stateVersion}.${cardId}.icebreaker_payment`,
            kind: "counter_change",
            visibility: "public",
            side: "runner",
            counterType,
            amount: spent,
            removedCounterAmount: spent,
            remainingCounters: hostedPaymentCredits(host.state, cardId),
            reason: "icebreaker_payment",
            sourceCardInstanceId: cardId,
            sourceDefinitionId: source.id,
            sourceTitle: source.title,
            cardDefinitionId: breaker.id,
            cardTitle: breaker.title,
          },
        ];
      }
      remaining -= spent;
    }
  }
  spendRunnerPoolCredits(host.state, remaining);
  if (receipt)
    recordRunCreditPayment(receipt.action, {
      purpose: receipt.purpose,
      runId: run.runId,
      amount,
      poolCredits: remaining,
      hiddenHostedCredits: hiddenHostedCreditsSpent,
      temporaryCredits: fromRunTemporaryCredits,
      badPublicityCredits: fromBadPublicity,
      reserves: publicHostedPayments,
    });
  recordBreakerCreditPayment(
    legalAction,
    amount,
    publicHostedPayments,
    hiddenHostedCreditsSpent,
    remaining,
    fromRunTemporaryCredits,
    fromBadPublicity,
  );
  return {
    handled: true,
    paid: true,
    amount,
    normalCreditsSpent: remaining,
    hostedCreditsSpent,
    recurringCreditsSpent,
    badPublicityCreditsSpent: fromBadPublicity,
    temporaryRunCreditsSpent: fromRunTemporaryCredits,
    ...(runTemporaryCredits
      ? { remainingTemporaryRunCredits: runTemporaryCredits.remaining }
      : {}),
    ...(breakerId ? { runSpendingCapUsed: amount } : {}),
    ...(run.runCreditSpendCap
      ? {
          runCreditSpendCap: run.runCreditSpendCap.announcedSpendCap,
          runCreditSpentDuringRun: run.runCreditSpendCap.spentDuringRun,
        }
      : {}),
    stateChanged: true,
  };
}

export function recordRunnerRunCreditSpend(
  host: RunDurationPaymentHost,
  amount: number,
): RunSpendingCapResult {
  const run = mustRun(host.state);
  if (!run.runCreditSpendCap) return { handled: false };
  const spend = Math.max(0, Math.floor(amount));
  const remaining = remainingRunnerRunCreditSpend(host.state)!;
  if (spend > remaining)
    throw new Error("Der Runner darf in diesem Run nicht mehr Bits ausgeben.");
  const nextSpent = run.runCreditSpendCap.spentDuringRun + spend;
  run.runCreditSpendCap.spentDuringRun = nextSpent;
  return {
    handled: true,
    runSpendingCapUsed: nextSpent,
  };
}

export function runJackOutAdditionalCost(
  run: ActiveRun,
  state?: GameState,
): number {
  const scale = run.jackOutRipMultiplierForRun;
  if (
    scale !== undefined &&
    (!Number.isSafeInteger(scale) ||
      scale <= 0 ||
      state?.run?.runId !== run.runId)
  )
    throw Error("run_jack_out_rip_quote_unbound");
  return (
    Math.max(0, Math.floor(run.jackOutAdditionalCostForRun ?? 0)) +
    (run.activeIceProgramTrashSourceIceId ? 1 : 0) +
    (scale !== undefined && state
      ? scale * totalPublicRunnerIcebreakerCounters(state, "rip")
      : 0)
  );
}

export function payRunStartTaxCredits(
  host: RunDurationPaymentHost,
  legalAction: LegalAction,
): RunTaxPaymentResult {
  if (typeof legalAction.payload?.runStartTaxCredits !== "number")
    return { handled: false, paid: false, amount: 0 };
  const taxCredits = legalAction.costs.reduce(
    (sum, cost) =>
      sum + (Number.isInteger(cost.credits) ? (cost.credits ?? 0) : 0),
    0,
  );
  const payment =
    taxCredits > 0
      ? payRunnerRunStartCreditAmount(host, taxCredits, legalAction)
      : { handled: false, paid: false, amount: 0 };
  if (payment.handled && payment.paid === false)
    return {
      handled: true,
      paid: false,
      amount: taxCredits,
      stateChanged: true,
      resolvedPayload: legalAction.payload,
    };
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    runStartTaxPaid: taxCredits,
    runnerCreditsAfter: host.state.runner.credits,
  };
  return {
    handled: true,
    paid: taxCredits > 0,
    amount: taxCredits,
    resolvedPayload: legalAction.payload,
    stateChanged: taxCredits > 0,
  };
}

export function payJackOutAdditionalCost(
  host: RunDurationPaymentHost,
  legalAction: LegalAction,
  payload: NonNullable<LegalAction["payload"]>,
): JackOutCostPaymentResult {
  const jackOutAdditionalCost = legalAction.costs.reduce(
    (sum, cost) => sum + (cost.credits ?? 0),
    0,
  );
  if (jackOutAdditionalCost > 0) {
    const payment = spendRunnerRunCredits(
      host,
      jackOutAdditionalCost,
      undefined,
      legalAction,
      { action: legalAction, purpose: "jackOut" },
    );
    if (payment.handled && payment.paid === false)
      return {
        handled: true,
        paid: false,
        amount: jackOutAdditionalCost,
        stateChanged: true,
      };
    legalAction.payload = {
      ...payload,
      ...legalAction.payload,
      jackOutAdditionalCost,
      runnerCreditsAfter: host.state.runner.credits,
    };
    return {
      handled: true,
      paid: true,
      amount: jackOutAdditionalCost,
      resolvedPayload: legalAction.payload,
      stateChanged: true,
    };
  }
  legalAction.payload = payload;
  return {
    handled: true,
    paid: false,
    amount: 0,
    resolvedPayload: legalAction.payload,
  };
}

export function payEncounterTaxForFutureIce(
  host: RunDurationPaymentHost,
  legalAction?: LegalAction,
  receiptAction = legalAction,
): EncounterTaxPaymentResult {
  const run = host.state.run;
  if (!run) return { handled: false, paid: false, amount: 0 };
  const encounterTax = Math.max(
    0,
    Math.floor(run.encounterTaxForFutureIce ?? 0),
  );
  if (encounterTax <= 0) return { handled: false, paid: false, amount: 0 };
  if (availableRunnerRunCredits(host) < encounterTax) {
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        encounterTaxForFutureIce: encounterTax,
        encounterTaxPaid: 0,
        encounterTaxSource: requiredEncounterTaxSourceDefinitionId(run),
      };
    }
    return {
      handled: true,
      paid: false,
      amount: encounterTax,
      runShouldEnd: true,
      ...(legalAction?.payload ? { resolvedPayload: legalAction.payload } : {}),
    };
  }
  const payment = spendRunnerRunCredits(
    host,
    encounterTax,
    undefined,
    legalAction,
    receiptAction ? { action: receiptAction, purpose: "encounterTax" } : undefined,
  );
  if (legalAction) {
    legalAction.payload = {
      ...legalAction.payload,
      encounterTaxForFutureIce: encounterTax,
      encounterTaxSource: requiredEncounterTaxSourceDefinitionId(run),
      ...(payment.paid ? { encounterTaxPaid: encounterTax } : {}),
    };
  }
  if (payment.handled && payment.paid === false)
    return {
      handled: true,
      paid: false,
      amount: encounterTax,
      ...(legalAction?.payload ? { resolvedPayload: legalAction.payload } : {}),
      stateChanged: true,
    };
  return {
    handled: true,
    paid: true,
    amount: encounterTax,
    ...(legalAction?.payload ? { resolvedPayload: legalAction.payload } : {}),
    stateChanged: true,
  };
}

function requiredEncounterTaxSourceDefinitionId(run: ActiveRun): number {
  if (!run.encounterTaxSourceDefinitionId)
    throw new Error("Run-weite Encounter-Steuer hat keine Quellenbindung.");
  return run.encounterTaxSourceDefinitionId;
}

export function payEncounterSubroutineRunCost(
  host: RunDurationPaymentHost,
  legalAction: LegalAction | undefined,
  expectedPayment: number,
): RunTaxPaymentResult {
  if (expectedPayment <= 0) return { handled: false, paid: false, amount: 0 };
  const declaredPayment = Math.max(
    0,
    Math.floor(
      Number(legalAction?.payload?.payOrEndRunSubroutinePayment ?? 0) +
        Number(legalAction?.payload?.payOrTrashProgramSubroutinePayment ?? 0),
    ),
  );
  const declaredCost = Math.max(
    0,
    Math.floor(
      (legalAction?.costs ?? []).reduce(
        (sum, cost) => sum + (cost.credits ?? 0),
        0,
      ),
    ),
  );
  if (declaredPayment !== expectedPayment || declaredCost !== expectedPayment)
    throw new Error("Die Pay-or-End-the-Run-Kosten sind nicht mehr gueltig.");
  const payment = spendRunnerRunCredits(
    host,
    expectedPayment,
    undefined,
    legalAction,
  );
  if (payment.handled && payment.paid === false)
    return {
      handled: true,
      paid: false,
      amount: expectedPayment,
      stateChanged: true,
    };
  return {
    handled: true,
    paid: true,
    amount: expectedPayment,
    stateChanged: true,
  };
}

export function recordRunActionSpendingCapSpend(
  host: RunDurationPaymentHost,
  amount: number,
): RunSpendingCapResult {
  const run = host.state.run;
  if (!run?.runActionSpendingCap) return { handled: false };
  if (limitRunActionSpendingCapacity(host.state, amount) < amount)
    throw new Error(
      "Diese Run-Aktion erlaubt maximal 3 Credits fuer Icebreaker oder Link.",
    );
  const nextSpent = run.runActionSpendingCap.spent + amount;
  run.runActionSpendingCap.spent = nextSpent;
  return {
    handled: true,
    runSpendingCapUsed: nextSpent,
  };
}

export function activeRunActionSpendingCapSourceIds(
  host: RunDurationPaymentHost,
): CardInstanceId[] {
  return host.state.runner.rig.resources
    .filter(
      (cardId) =>
        remainingReplacementLongtailKindForCard(host.state, cardId) ===
        "run_action_spending_cap",
    )
    .sort();
}

function restrictedHostedCreditSourceMatchesUse(
  state: GameState,
  cardId: CardInstanceId,
  use: RestrictedHostedCreditUse,
  options: RestrictedHostedCreditPaymentOptions = {},
): boolean {
  const instance = state.cardInstances[cardId];
  if (
    !instance?.faceup ||
    instance.controller !== "runner" ||
    instance.maintenance ||
    instance.hostedCreditsReserved
  )
    return false;
  if (!runnerInstalledCardIds(state).includes(cardId)) return false;
  const definition = definitionFor(state, cardId);
  const source = restrictedHostedCreditSourceForDefinition(definition);
  if (
    !source ||
    (!source.refresh && source.availability !== "runner_installed") ||
    source.counterType !== "bit" ||
    !source.usableFor.includes(use)
  )
    return false;
  if (cardCounter(state, cardId, "bit") <= 0) return false;
  if (
    state.run &&
    cardHasSubtype(definition, "stealth") &&
    hasStealthPaymentBlockOnServer(state, state.run.attackedServerId)
  )
    return false;
  if (
    use === "using_icebreaker_during_run" ||
    use === "using_icebreaker_during_run_non_noisy" ||
    use === "using_killer_during_run"
  ) {
    const breakerId = options.breakerId;
    if (
      !state.run ||
      !breakerId ||
      !state.runner.rig.programs.includes(breakerId)
    )
      return false;
    const breakerDefinition = definitionFor(state, breakerId);
    if (
      !cardHasSubtype(breakerDefinition, "icebreaker") &&
      !(
        cardHasSubtype(definition, "stealth") &&
        cardImplementationForDefinitionId(breakerDefinition.id)
          ?.runnerUtilityLongtail?.kind === "strength_bound_stealth_bypass"
      )
    )
      return false;
    if (
      source.requireHostedBreakerForIcebreakerUse &&
      state.cardInstances[breakerId]?.hostedOn !== cardId
    )
      return false;
    if (source.requireSelfBreakerForIcebreakerUse && breakerId !== cardId)
      return false;
    if (use === "using_icebreaker_during_run") return true;
    if (use === "using_icebreaker_during_run_non_noisy")
      return !cardHasSubtype(breakerDefinition, "noisy");
    return cardHasSubtype(breakerDefinition, "killer");
  }
  if (use === "trash_nodes" || use === "trash_upgrades") {
    const accessedCardId = options.accessedCardId;
    if (!accessedCardId || !state.cardInstances[accessedCardId]) return false;
    const accessedDefinition = definitionFor(state, accessedCardId);
    return use === "trash_nodes"
      ? accessedDefinition.type === "asset"
      : accessedDefinition.type === "upgrade";
  }
  if (use === "normal_maintenance")
    return (
      !state.run &&
      state.timingPoint === "runner_action.main" &&
      state.activeSide === "runner"
    );
  if (use === "install_programs") return options.installCardType === "program";
  if (use === "install_hardware")
    return options.installTargetDefinition?.type === "hardware";
  if (use === "install_decks")
    return (
      options.installTargetDefinition?.type === "hardware" &&
      cardImplementationForDefinitionId(options.installTargetDefinition.id)
        ?.hardwareDeck === true
    );
  return (
    use === "increase_link" || use === "remove_tags" || use === "play_events"
  );
}

function hasStealthPaymentBlockOnServer(
  state: GameState,
  serverId: Exclude<ActiveRun["attackedServerId"], "new_remote">,
): boolean {
  const server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) throw new Error(`Server fehlt: ${serverId}`);
  return server.root.some((cardId) => {
    const instance = state.cardInstances[cardId];
    return (
      instance?.rezzed === true &&
      cardImplementationForDefinitionId(
        definitionFor(state, cardId).id,
      )?.fortRunWindows?.some(
        (window) =>
          window.kind === "block_stealth_bits_during_runs_on_this_fort",
      ) === true
    );
  });
}

function remainingReplacementLongtailKindForCard(
  state: GameState,
  cardId: CardInstanceId,
) {
  return cardImplementationForDefinitionId(definitionFor(state, cardId).id)
    ?.remainingReplacementLongtail?.kind;
}

function runnerInstalledCardIds(state: GameState): CardInstanceId[] {
  return [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ];
}

function spendRunnerPoolCredits(state: GameState, amount: number): void {
  if (amount <= 0) return;
  if (state.runner.credits < amount)
    throw new Error("Der Runner kann die Kosten nicht bezahlen.");
  state.runner.credits -= amount;
}

function cardCounter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
): number {
  return mustInstance(state.cardInstances, cardId).counters?.[counterType] ?? 0;
}

function spendCardCounter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
  amount: number,
): void {
  if (!Number.isInteger(amount) || amount < 0)
    throw new Error("Counter amount ist ungueltig.");
  const current = cardCounter(state, cardId, counterType);
  if (current < amount) throw new Error("Nicht genug Counter vorhanden.");
  setCardCounter(state, cardId, counterType, current - amount);
}

function setCardCounter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
  amount: number,
): void {
  if (!Number.isInteger(amount) || amount < 0)
    throw new Error("Counter amount ist ungueltig.");
  const instance = mustInstance(state.cardInstances, cardId);
  const counters = { ...(instance.counters ?? {}) };
  if (amount === 0) delete counters[counterType];
  else counters[counterType] = amount;
  const { counters: _counters, ...withoutCounters } = instance;
  void _counters;
  state.cardInstances[cardId] =
    Object.keys(counters).length > 0
      ? { ...withoutCounters, counters }
      : withoutCounters;
}

function cardHasSubtype(definition: CardDefinition, subtype: string): boolean {
  const target = normalizeSubtypeLabel(subtype);
  return (definition.subtypes ?? []).some(
    (candidate) => normalizeSubtypeLabel(candidate) === target,
  );
}

function normalizeSubtypeLabel(subtype: string): string {
  return subtype
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function definitionFor(state: GameState, id: CardInstanceId): CardDefinition {
  const instance = mustInstance(state.cardInstances, id);
  const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition)
    throw new Error(`Unbekannte Karte: ${instance.definitionId}`);
  return definition;
}

function mustInstance(
  source: Record<CardInstanceId, CardInstance>,
  id: CardInstanceId,
): CardInstance {
  const instance = source[id];
  if (!instance) throw new Error(`CardInstance fehlt: ${id}`);
  return instance;
}

function mustRun(state: GameState): ActiveRun {
  if (!state.run) throw new Error("Es läuft kein Run.");
  return state.run;
}

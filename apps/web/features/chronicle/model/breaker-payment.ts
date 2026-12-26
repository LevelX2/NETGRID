import {
  isPublicResolvedGameEffectId,
  publicEventIdentity,
  type CardDefinitionId,
  type PublicGameEvent,
} from "@netgrid/shared";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import type { RunnerPayment } from "./credit-payment";
import type { ChronicleTranslate } from "./types";

type Reserve = {
  effectId: number;
  definitionId: CardDefinitionId;
  amount: number;
  counter: "bit" | "recurring_credit";
  remaining: number;
};

export type BreakerPayment = RunnerPayment & {
  kind: "breaker";
  reserves: Reserve[];
  hiddenHostedCredits: number;
  badPublicityCredits: number;
};

export function hasPumpDebt(event: PublicGameEvent): boolean {
  const p = event.publicPayload;
  return (
    (p.actionType ?? event.type) === "pump_breaker" &&
    (p.abilityId === "variable_pump_future_action_debt" ||
      p.futureActionDebtAdded !== undefined ||
      p.futureActionDebtPending !== undefined)
  );
}

export function pumpDebtText(
  event: PublicGameEvent,
  translate: ChronicleTranslate,
): string {
  const p = event.publicPayload;
  const added = p.futureActionDebtAdded;
  const pending = p.futureActionDebtPending;
  if (
    typeof added !== "number" ||
    !Number.isSafeInteger(added) ||
    added <= 0 ||
    typeof pending !== "number" ||
    !Number.isSafeInteger(pending) ||
    pending < added ||
    (p.abilityId === "variable_pump_future_action_debt" &&
      p.pumpStrengthAmount !== added)
  )
    throw Error("chronicle_pump_debt_invalid");
  return translate("details.futureRunnerActions", {
    added,
    pending,
    cumulative: pending > added ? "yes" : "no",
  });
}

export function breakerPause(
  action: unknown,
  payload: Record<string, unknown>,
): "funding" | "reaction" | undefined {
  if (action !== "pump_breaker" && action !== "break_subroutine") return;
  if (payload.hiddenZoneAction === "breaker_reaction_opened") return "reaction";
  if (payload.runnerCostPenaltySupportWindowOpened === true) return "funding";
}

export function breakerPauseTitle(
  pause: "funding" | "reaction",
  event: PublicGameEvent,
  subject: string,
  breaker: string,
  ice: string | undefined,
  translate: ChronicleTranslate,
): string {
  const p = event.publicPayload;
  const paid = pause === "reaction";
  if (paid && p.runnerCostPenaltySupportWindowOpened === true)
    throw Error("chronicle_breaker_pause_conflict");
  if (p.actor !== "runner" || Boolean(readBreakerPayment(event)) !== paid)
    throw Error(
      paid
        ? "chronicle_breaker_reaction_conflict"
        : "chronicle_breaker_funding_conflict",
    );
  if (!breaker || breaker === translate("card.unknown"))
    throw Error("chronicle_breaker_pause_source_missing");
  if ((p.actionType ?? event.type) === "pump_breaker")
    return translate(
      paid ? "event.pumpReactionOpened" : "event.pumpFundingOpened",
      { subject, breaker },
    );
  const indexes = p.subroutineIndexes ?? [p.subroutineIndex];
  if (
    !ice ||
    !Array.isArray(indexes) ||
    !indexes.length ||
    !indexes.every(
      (i) => typeof i === "number" && Number.isSafeInteger(i) && i >= 0,
    ) ||
    new Set(indexes).size !== indexes.length
  )
    throw Error("chronicle_breaker_pause_target_missing");
  return translate(
    paid ? "event.breakReactionOpened" : "event.breakFundingOpened",
    {
      subject,
      breaker,
      ice,
      count: indexes.length,
      numbers: indexes.map((index) => Number(index) + 1).join(", "),
    },
  );
}

function amount(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw Error("chronicle_breaker_payment_amount_missing");
  return value;
}

// spendRunnerRunCredits writes one ordered pair (source row and counter
// effect) per face-up installation in the very same loop. The other
// contributions have no such pairing, even when the amounts coincide.
export function breakerPayment(
  event: PublicGameEvent,
): BreakerPayment | undefined {
  const p = event.publicPayload;
  if ((p.actionType ?? event.type) !== "break_subroutine") return;
  return readBreakerPayment(event);
}

export function pumpPayment(
  event: PublicGameEvent,
): BreakerPayment | undefined {
  const p = event.publicPayload;
  if ((p.actionType ?? event.type) !== "pump_breaker") return;
  const payment = readBreakerPayment(event);
  if (p.runnerCostPenaltySupportWindowOpened === true) {
    if (payment) throw Error("chronicle_unsettled_pump_payment");
    return;
  }
  if (!payment) throw Error("chronicle_pump_payment_missing");
  const price =
    p.aiPumpPresentation === true
      ? p.pumpCreditCostTotal
      : p.pumpBreakerCreditCost;
  if (price !== payment.total || p.actor !== "runner")
    throw Error("chronicle_pump_payment_conflict");
  return payment;
}

function readBreakerPayment(
  event: PublicGameEvent,
): BreakerPayment | undefined {
  const p = event.publicPayload;
  if (
    p.breakerCreditsPaid === undefined &&
    p.breakerCreditSourceDefinitionIds === undefined &&
    p.breakerCreditSourceAmounts === undefined &&
    p.breakerHiddenHostedCreditsPaid === undefined &&
    p.breakerPoolCreditsPaid === undefined &&
    p.breakerTemporaryCreditsPaid === undefined &&
    p.breakerBadPublicityCreditsPaid === undefined &&
    p.paidBreakerReactionWindow !== true
  )
    return;
  const total = amount(p.breakerCreditsPaid);
  const poolCredits = amount(p.breakerPoolCreditsPaid);
  const hiddenHostedCredits = amount(p.breakerHiddenHostedCreditsPaid);
  const temporaryCredits = amount(p.breakerTemporaryCreditsPaid);
  const badPublicityCredits = amount(p.breakerBadPublicityCreditsPaid);
  const raw = p.breakerCreditSourceDefinitionIds;
  const csv = p.breakerCreditSourceAmounts;
  if (typeof raw !== "string" || typeof csv !== "string")
    throw Error("chronicle_breaker_payment_missing");
  const ids = cardDefinitionIdsFromCsv(raw);
  const amounts = csv ? csv.split(",") : [];
  const effects = (p.resolvedEffects ?? []).filter(
    (e) => e.reason === "icebreaker_payment",
  );
  if (
    (raw && !ids.length) ||
    ids.length !== amounts.length ||
    effects.length !== ids.length
  )
    throw Error("chronicle_breaker_payment_sources_invalid");
  const seen = new Set<string>();
  const reserves = ids.map((definitionId, i): Reserve => {
    const e = effects[i]!;
    const spent = amount(Number(amounts[i]));
    if (
      !spent ||
      String(spent) !== amounts[i] ||
      e.kind !== "counter_change" ||
      e.visibility !== "public" ||
      e.side !== "runner" ||
      e.sourceDefinitionId !== definitionId ||
      !e.sourceCardInstanceId ||
      seen.has(e.sourceCardInstanceId) ||
      !isPublicResolvedGameEffectId(e.effectId) ||
      (p.resolvedEffects ?? []).filter((other) => other.effectId === e.effectId)
        .length !== 1 ||
      (e.counterType !== "bit" && e.counterType !== "recurring_credit") ||
      !e.cardDefinitionId ||
      e.cardDefinitionId !== (p.breakerDefinitionId ?? p.cardDefinitionId) ||
      e.amount !== spent ||
      e.removedCounterAmount !== spent
    )
      throw Error("chronicle_breaker_payment_effect_invalid");
    seen.add(e.sourceCardInstanceId);
    return {
      definitionId,
      effectId: e.effectId,
      amount: spent,
      counter: e.counterType,
      remaining: amount(e.remainingCounters),
    };
  });
  const hostedCredits = reserves.reduce(
    (sum, r) => sum + r.amount,
    hiddenHostedCredits,
  );
  if (
    total !==
    hostedCredits + poolCredits + temporaryCredits + badPublicityCredits
  )
    throw Error("chronicle_breaker_payment_total_invalid");
  return {
    kind: "breaker",
    origin: publicEventIdentity(event),
    payer: "runner",
    total,
    poolCredits,
    hostedCredits,
    temporaryCredits,
    badPublicityCredits,
    hiddenHostedCredits,
    reserves,
  };
}

export function breakerPaymentText(
  payment: BreakerPayment,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  const { total, poolCredits } = payment;
  if (total === 0) return t("event.breakerPaymentFree");
  if (total === poolCredits)
    return t("event.breakerPaymentPoolOnly", { amount: total });
  const sources = payment.reserves.map((r) => {
    const source = name(r.definitionId);
    if (!source) throw Error("chronicle_breaker_payment_source_missing");
    const contribution = t("event.breakerPaymentSource", {
      amount: r.amount,
      source,
    });
    const remaining = t(
      r.counter === "bit"
        ? "event.breakerReserveLeft"
        : "event.breakerRecurringLeft",
      { remaining: r.remaining },
    );
    return `${contribution} (${remaining})`;
  });
  for (const [amount, key] of [
    [payment.hiddenHostedCredits, "event.breakerPaymentHidden"],
    [poolCredits, "event.breakerPaymentPool"],
    [payment.temporaryCredits, "event.breakerPaymentTemporary"],
    [payment.badPublicityCredits, "event.breakerPaymentBadPublicity"],
  ] as const)
    if (amount > 0) sources.push(t(key, { amount }));
  return t("event.breakerPayment", {
    amount: total,
    sources: sources.join(", "),
  });
}

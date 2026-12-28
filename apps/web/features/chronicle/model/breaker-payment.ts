import {
  isPublicResolvedGameEffectId,
  isCardDefinitionId,
  isRemoteServerId,
  isRunId,
  type PublicBreakCostReceipt,
  publicEventIdentity,
  type PublicGameEvent,
} from "@netgrid/shared";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import type { RunnerReservePayment } from "./credit-payment";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

type Reserve = RunnerReservePayment["reserves"][number] & { effectId: number };

export type BreakerPayment = Omit<RunnerReservePayment, "reserves"> & {
  kind: "breaker";
  reserves: Reserve[];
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

/** The paid price and its causes are distinct from the existing financing receipt. */
export function breakCostReceipt(
  event: PublicGameEvent,
): PublicBreakCostReceipt | undefined {
  const p = event.publicPayload;
  const raw: unknown = p.breakCostReceipt;
  const action = p.actionType ?? event.type;
  const declaresSurcharge =
    [
      p.breakSubroutineAdditionalCost,
      p.breakAbilityUseAdditionalCost,
      p.breakSubroutineSelectedAdditionalCost,
      p.breakSubroutineCostPerSubroutine,
      p.paidBreakRetryCredits,
    ].some((value) => value !== undefined && value !== 0) ||
    [
      p.breakSubroutineCostSourceDefinitionIds,
      p.breakAbilityUseCostSourceDefinitionIds,
      p.breakSubroutineSelectedCostSourceDefinitionIds,
    ].some((value) => value !== undefined) ||
    (typeof p.breakSubroutineBaseCost === "number" &&
      ((typeof p.breakSubroutineTotalCost === "number" &&
        p.breakSubroutineTotalCost > p.breakSubroutineBaseCost) ||
        (typeof p.breakerCreditsPaid === "number" &&
          p.breakerCreditsPaid > p.breakSubroutineBaseCost)));
  if (raw === undefined) {
    if (action === "break_subroutine" && declaresSurcharge)
      throw Error("chronicle_break_cost_receipt_missing");
    return;
  }
  const invalid = () => {
    throw Error("chronicle_break_cost_receipt_invalid");
  };
  if (
    action !== "break_subroutine" ||
    p.actor !== "runner" ||
    p.runnerCostPenaltySupportWindowOpened === true ||
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw)
  )
    return invalid();
  const r = raw as PublicBreakCostReceipt;
  if (
    Object.keys(r).some(
      (key) =>
        ![
          "runId",
          "serverId",
          "iceDefinitionId",
          "subroutineCount",
          "baseCredits",
          "sources",
        ].includes(key),
    )
  )
    return invalid();

  if (
    !isRunId(r.runId) ||
    !isCardDefinitionId(r.iceDefinitionId) ||
    !(
      r.serverId === "hq" ||
      r.serverId === "rd" ||
      r.serverId === "archives" ||
      isRemoteServerId(r.serverId)
    ) ||
    (p.runId !== undefined && p.runId !== r.runId) ||
    (p.serverId !== undefined && p.serverId !== r.serverId) ||
    p.targetIceDefinitionId !== r.iceDefinitionId ||
    !Number.isSafeInteger(r.subroutineCount) ||
    r.subroutineCount <= 0 ||
    !Number.isSafeInteger(r.baseCredits) ||
    r.baseCredits < 0 ||
    !Array.isArray(r.sources) ||
    r.sources.length === 0
  )
    return invalid();
  const indexes = p.subroutineIndexes ?? [p.subroutineIndex];
  if (
    !Array.isArray(indexes) ||
    indexes.length !== r.subroutineCount ||
    !indexes.every(
      (index) => Number.isSafeInteger(index) && Number(index) >= 0,
    ) ||
    new Set(indexes).size !== indexes.length
  )
    return invalid();
  for (const source of r.sources) {
    if (
      !source ||
      typeof source !== "object" ||
      Array.isArray(source) ||
      Object.keys(source).some(
        (key) => !["sourceDefinitionId", "scope", "credits"].includes(key),
      ) ||
      !isCardDefinitionId(source.sourceDefinitionId) ||
      !["perSubroutine", "perActivation", "selected"].includes(source.scope) ||
      !Number.isSafeInteger(source.credits) ||
      source.credits <= 0 ||
      (source.scope === "perSubroutine" &&
        source.credits % r.subroutineCount !== 0)
    )
      return invalid();
  }
  const surcharge = r.sources.reduce((sum, source) => sum + source.credits, 0);
  const sumFor = (scope: PublicBreakCostReceipt["sources"][number]["scope"]) =>
    r.sources
      .filter((source) => source.scope === scope)
      .reduce((sum, source) => sum + source.credits, 0);
  const idsFor = (scope: PublicBreakCostReceipt["sources"][number]["scope"]) =>
    r.sources
      .filter((source) => source.scope === scope)
      .map((source) => source.sourceDefinitionId)
      .join(",");
  const payment = readBreakerPayment(event);
  // Scalar projections are not payment evidence; if present they may only agree with the receipt.
  for (const [actual, expected] of [
    [p.breakSubroutineBaseCost, r.baseCredits],
    [p.breakSubroutineAdditionalCost, surcharge],
    [p.breakSubroutineTotalCost, r.baseCredits + surcharge],
    [p.breakSubroutineCreditCost, r.baseCredits + surcharge],
    [
      p.breakSubroutineCostPerSubroutine,
      sumFor("perSubroutine") / r.subroutineCount,
    ],
    [p.breakSubroutineCostSourceDefinitionIds, idsFor("perSubroutine")],
    [p.breakAbilityUseAdditionalCost, sumFor("perActivation")],
    [p.breakAbilityUseCostSourceDefinitionIds, idsFor("perActivation")],
    [p.breakSubroutineSelectedAdditionalCost, sumFor("selected")],
    [p.breakSubroutineSelectedCostSourceDefinitionIds, idsFor("selected")],
  ])
    if (actual !== undefined && actual !== expected) return invalid();
  if (
    !payment ||
    !Number.isSafeInteger(surcharge) ||
    payment.total !== r.baseCredits + surcharge
  )
    return invalid();
  return {
    runId: r.runId,
    serverId: r.serverId,
    iceDefinitionId: r.iceDefinitionId,
    subroutineCount: r.subroutineCount,
    baseCredits: r.baseCredits,
    sources: r.sources.map(({ sourceDefinitionId, scope, credits }) => ({
      sourceDefinitionId,
      scope,
      credits,
    })),
  };
}

/** Scope-specific safe boundary for a damaged paid-break receipt. Other event owners retain their existing handling. */
export function breakCostReceiptProblem(
  event: PublicGameEvent,
  presentation?: {
    cardPresentationsById: PublicCardPresentationsById | undefined;
  },
): boolean {
  try {
    const receipt = breakCostReceipt(event);
    return !!(
      receipt &&
      presentation &&
      [
        receipt.iceDefinitionId,
        ...receipt.sources.map((source) => source.sourceDefinitionId),
      ].some((id) => !publicCardTitle(id, presentation.cardPresentationsById))
    );
  } catch {
    return true;
  }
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
  if (
    p.resolvedEffects !== undefined &&
    (!Array.isArray(p.resolvedEffects) ||
      p.resolvedEffects.some((effect) => !effect || typeof effect !== "object"))
  )
    throw Error("chronicle_breaker_payment_sources_invalid");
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

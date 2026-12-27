import {
  isCardDefinitionId,
  isRemoteServerId,
  isRunId,
  isRunnerPaymentWindowId,
  isPublicResolvedGameEffectId,
  publicEventIdentity,
  type CardDefinitionId,
  type PublicGameEvent,
  type PublicRunCreditPayment,
} from "@netgrid/shared";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import {
  runnerReservePaymentText,
  type RunnerReservePayment,
} from "./credit-payment";
import type { ChronicleTranslate } from "./types";

export function runStartFunding(action: unknown, p: Record<string, unknown>) {
  return (
    p.runnerCostPenaltySupportWindowOpened === true &&
    (action === "start_run" ||
      (action === "activated_card_ability" &&
        typeof p.runStartTaxCredits === "number" &&
        p.runStartTaxCredits > 0))
  );
}

export function hasRunPaymentContext(event: PublicGameEvent) {
  const p = event.publicPayload;
  return (
    p.runCreditPayments !== undefined ||
    p.jackOutAvoidedProgramTrashDefinitionIds !== undefined ||
    ((p.actionType ?? event.type) === "jack_out" &&
      (p.jackOutAdditionalCost !== undefined ||
        p.runnerCostPenaltySupportWindowOpened === true)) ||
    p.runStartTaxPaid !== undefined ||
    p.runStartTaxCredits !== undefined ||
    p.runStartTaxSourceDefinitionIds !== undefined ||
    runStartFunding(p.actionType ?? event.type, p)
  );
}

function amount(value: unknown, min = 0) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min)
    throw Error("chronicle_run_payment_amount_invalid");
  return value;
}

type RunPayment = RunnerReservePayment &
  (
    | { purpose: "startTax"; causeDefinitionIds: CardDefinitionId[] }
    | Pick<
        Extract<PublicRunCreditPayment, { runId: unknown }>,
        "purpose" | "runId"
      >
  );

function readPayment(
  event: PublicGameEvent,
  receipt: PublicRunCreditPayment,
): RunPayment {
  if (
    !receipt ||
    (receipt.purpose !== "startTax" &&
      receipt.purpose !== "jackOut" &&
      receipt.purpose !== "encounterTax") ||
    !Array.isArray(receipt.reserves)
  )
    throw Error("chronicle_run_payment_invalid");
  const total = amount(receipt.amount, 1);
  const poolCredits = amount(receipt.poolCredits);
  const hiddenHostedCredits = amount(receipt.hiddenHostedCredits);
  const reserves = receipt.reserves.map((row) => {
    if (
      !row ||
      !isCardDefinitionId(row.sourceDefinitionId) ||
      (row.counterType !== "bit" && row.counterType !== "recurring_credit")
    )
      throw Error("chronicle_run_payment_source_invalid");
    return {
      definitionId: row.sourceDefinitionId,
      amount: amount(row.amount, 1),
      counter: row.counterType,
      remaining: amount(row.remaining),
    };
  });
  const hostedCredits = reserves.reduce(
    (sum, row) => sum + row.amount,
    hiddenHostedCredits,
  );
  const beforeRun = receipt.purpose === "startTax";
  const temporaryCredits = beforeRun ? 0 : amount(receipt.temporaryCredits);
  const badPublicityCredits = beforeRun
    ? 0
    : amount(receipt.badPublicityCredits);
  if (
    total !==
    poolCredits + hostedCredits + temporaryCredits + badPublicityCredits
  )
    throw Error("chronicle_run_payment_sum_invalid");
  const debit: RunnerReservePayment = {
    origin: publicEventIdentity(event),
    payer: "runner",
    total,
    poolCredits,
    hiddenHostedCredits,
    hostedCredits,
    reserves,
    temporaryCredits,
    badPublicityCredits,
  };
  if (receipt.purpose === "startTax") {
    if (
      !Array.isArray(receipt.causeDefinitionIds) ||
      !receipt.causeDefinitionIds.every(isCardDefinitionId) ||
      "temporaryCredits" in receipt ||
      "badPublicityCredits" in receipt ||
      "runId" in receipt
    )
      throw Error("chronicle_run_payment_invalid");
    return {
      ...debit,
      purpose: receipt.purpose,
      causeDefinitionIds: receipt.causeDefinitionIds,
    };
  }
  const { runId } = receipt;
  if (!isRunId(runId) || "causeDefinitionIds" in receipt)
    throw Error("chronicle_run_payment_invalid");
  return { ...debit, purpose: receipt.purpose, runId };
}

export function runCreditPayments(event: PublicGameEvent): RunPayment[] {
  if (!hasRunPaymentContext(event)) return [];
  const p = event.publicPayload;
  const action = p.actionType ?? event.type;
  const raw = p.runCreditPayments;
  if (raw !== undefined && (!Array.isArray(raw) || !raw.length))
    throw Error("chronicle_run_payment_invalid");
  const payments = raw?.map((r) => readPayment(event, r)) ?? [];
  const entries = payments.filter((r) => r.purpose === "encounterTax");
  if (
    entries.length &&
    (entries.length !== 1 ||
      entries[0]!.total !== p.encounterTaxForFutureIce ||
      entries[0]!.total !== p.encounterTaxPaid ||
      p.runnerCostPenaltySupportWindowOpened === true)
  )
    throw Error("chronicle_encounter_tax_payment_unbound");
  const exits = payments.filter((r) => r.purpose === "jackOut");
  if (action === "jack_out") {
    const due =
      p.jackOutAdditionalCost === undefined
        ? 0
        : amount(p.jackOutAdditionalCost);
    const opening = p.runnerCostPenaltySupportWindowOpened === true;
    if (
      p.actor !== "runner" ||
      !p.serverId ||
      (opening && !due) ||
      exits.length !== (opening || !due ? 0 : 1) ||
      (exits.length && exits[0]!.total !== due)
    )
      throw Error("chronicle_jack_out_payment_unbound");
  } else if (exits.length) throw Error("chronicle_jack_out_payment_unbound");
  const tax = payments.filter((r) => r.purpose === "startTax");
  const price =
    p.runStartTaxCredits === undefined
      ? undefined
      : amount(p.runStartTaxCredits);
  const paid =
    p.runStartTaxPaid === undefined ? undefined : amount(p.runStartTaxPaid);
  const pending = runStartFunding(action, p);
  if (
    p.prepaidRunPaymentPending === true &&
    (!pending ||
      action !== "activated_card_ability" ||
      p.prepaidRunActivationPaid !== true)
  )
    throw Error("chronicle_run_payment_status_invalid");
  if (pending && (tax.length || paid))
    throw Error("chronicle_run_payment_status_invalid");
  if (
    !pending &&
    !tax.length &&
    (price || paid || p.runStartTaxSourceDefinitionIds)
  )
    throw Error("chronicle_run_payment_missing");
  if (tax.length) {
    const debit = tax[0]!;
    // Each active run_start_tax source currently charges one credit.
    if (
      tax.length !== 1 ||
      p.actor !== "runner" ||
      (action !== "start_run" && action !== "activated_card_ability") ||
      debit.total !== price ||
      (paid !== undefined && paid !== debit.total) ||
      debit.causeDefinitionIds.length !== debit.total ||
      (p.runStartTaxSourceDefinitionIds !== undefined &&
        cardDefinitionIdsFromCsv(p.runStartTaxSourceDefinitionIds).join(",") !==
          debit.causeDefinitionIds.join(","))
    )
      throw Error("chronicle_run_payment_binding_invalid");
  }
  return payments;
}

export function encounterTax(event: PublicGameEvent) {
  const p = event.publicPayload;
  if (
    p.encounterTaxForFutureIce === undefined &&
    p.encounterTaxPaid === undefined &&
    p.encounterTaxSource === undefined &&
    p.encounterTaxServerId === undefined &&
    !p.runCreditPayments?.some((r) => r.purpose === "encounterTax")
  )
    return;
  const payment = runCreditPayments(event).find(
    (r) => r.purpose === "encounterTax",
  );
  const due = amount(p.encounterTaxForFutureIce, 1);
  const source = p.encounterTaxSource,
    ice = p.targetIceDefinitionId;
  const server = p.encounterTaxServerId;
  if (
    !isCardDefinitionId(source) ||
    !isCardDefinitionId(ice) ||
    (server !== "hq" &&
      server !== "rd" &&
      server !== "archives" &&
      !isRemoteServerId(server))
  )
    throw Error("chronicle_encounter_tax_context_invalid");
  const context = { source, ice, server, due };
  if (p.runnerCostPenaltySupportWindowOpened === true) {
    if (
      p.encounterTaxPaid !== undefined ||
      !isRunnerPaymentWindowId(p.runnerCostPenaltySupportWindowId) ||
      p.result !== "continued"
    )
      throw Error("chronicle_encounter_tax_opening_invalid");
    return { ...context, status: "pending" as const };
  }
  if (payment) return { ...context, status: "paid" as const, payment };
  if (p.encounterTaxPaid !== 0 || p.result !== "ended")
    throw Error("chronicle_encounter_tax_payment_unbound");
  return { ...context, status: "unpaid" as const };
}

export function runCauses(
  ids: readonly CardDefinitionId[],
  name: (id: CardDefinitionId) => string | undefined,
) {
  const counts = new Map<CardDefinitionId, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  const sources = Array.from(counts, ([id, count]) => {
    const title = name(id);
    if (!title) throw Error("chronicle_run_payment_cause_missing");
    return count === 1 ? title : count + " × " + title;
  });

  return sources.join(", ");
}

// The engine applies one combined loss per start, even with multiple active
// sources. This is separate from the optional debit and any other loss.
export function runStartLoss(event: PublicGameEvent) {
  const p = event.publicPayload;
  const hasAdvance = p.runStartAdvanceGrantedCredits !== undefined;
  if (
    hasAdvance !== (p.runStartAdvanceSourceDefinitionIds !== undefined) ||
    (hasAdvance && p.runStartLossApplied !== undefined
      ? typeof p.runStartLossAfterAdvance !== "boolean"
      : p.runStartLossAfterAdvance !== undefined)
  )
    throw Error("chronicle_run_loss_order_invalid");
  if (
    p.runStartLossCredits === undefined &&
    p.runStartLossApplied === undefined &&
    !p.resolvedEffects?.some((effect) => effect.reason === "start_of_run")
  )
    return;
  const effects = p.resolvedEffects ?? [];
  const losses = effects.filter(
    (e) => e.kind === "lose_credits" && e.reason === "start_of_run",
  );
  const due = p.runStartLossCredits;
  const lost = p.runStartLossApplied;
  const pending = runStartFunding(p.actionType ?? event.type, p);
  if (
    !losses.length &&
    lost === undefined &&
    (pending || due === undefined || due === 0)
  )
    return;
  const loss = losses[0];
  const sources = cardDefinitionIdsFromCsv(p.runStartLossSourceDefinitionIds);
  if (
    pending ||
    ((p.actionType ?? event.type) !== "start_run" &&
      (p.actionType ?? event.type) !== "activated_card_ability") ||
    p.actor !== "runner" ||
    !loss ||
    losses.length !== 1 ||
    loss.visibility !== "public" ||
    loss.side !== "runner" ||
    !isPublicResolvedGameEffectId(loss.effectId) ||
    effects.filter((e) => e.effectId === loss.effectId).length !== 1 ||
    !sources.length ||
    typeof due !== "number" ||
    !Number.isSafeInteger(due) ||
    due <= 0 ||
    typeof lost !== "number" ||
    !Number.isSafeInteger(lost) ||
    lost < 0 ||
    lost > due ||
    lost !== loss.amount
  )
    throw Error("chronicle_run_loss_invalid");
  return {
    effectId: loss.effectId,
    sources,
    amount: lost,
    afterAdvance: p.runStartLossAfterAdvance === true,
    afterRepayment: p.runStartLossAfterAdvance === true &&
      p.runCreditRepayment?.runId === event.stateVersionAfter,
  };
}

export function runStartLossText(
  loss: NonNullable<ReturnType<typeof runStartLoss>>,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  return t("event.runStartLoss", {
    source: runCauses(loss.sources, name),
    amount: loss.amount,
  });
}

export function jackOutProgramOutcome(
  event: PublicGameEvent,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  const p = event.publicPayload;
  const ids = p.jackOutAvoidedProgramTrashDefinitionIds;
  if (ids === undefined) return;
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    !ids.every(isCardDefinitionId) ||
    p.runnerCostPenaltySupportWindowOpened === true
  )
    throw Error("chronicle_jack_out_source_invalid");
  const source = runCauses(ids, name);
  return {
    outcome: t("details.jackOutProgramKept", { source }),
    card:
      ids.length === 1 ? { cardDefinitionId: ids[0]!, cardTitle: source } : {},
  };
}

export function runCreditPaymentText(
  event: PublicGameEvent,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  // Encounter entry has its own Runner item, even on a Corp rez event.
  return runCreditPayments(event)
    .filter((p) => p.purpose !== "encounterTax")
    .map((payment) => {
      if (payment.purpose !== "startTax")
        return runnerReservePaymentText(payment, name, t);
      return t("event.runStartTax", {
        sources: runCauses(payment.causeDefinitionIds, name),
        payment: runnerReservePaymentText(payment, name, t),
      });
    });
}

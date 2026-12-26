import {
  isCardDefinitionId,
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
  Pick<PublicRunCreditPayment, "purpose" | "causeDefinitionIds">;

function readPayment(
  event: PublicGameEvent,
  receipt: PublicRunCreditPayment,
): RunPayment {
  if (
    !receipt ||
    receipt.purpose !== "startTax" ||
    !Array.isArray(receipt.causeDefinitionIds) ||
    !receipt.causeDefinitionIds.every(isCardDefinitionId) ||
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
  if (total !== poolCredits + hostedCredits)
    throw Error("chronicle_run_payment_sum_invalid");
  return {
    origin: publicEventIdentity(event),
    payer: "runner",
    purpose: receipt.purpose,
    causeDefinitionIds: receipt.causeDefinitionIds,
    total,
    poolCredits,
    hiddenHostedCredits,
    hostedCredits,
    reserves,
    temporaryCredits: 0,
    badPublicityCredits: 0,
  };
}

export function runCreditPayments(event: PublicGameEvent): RunPayment[] {
  if (!hasRunPaymentContext(event)) return [];
  const p = event.publicPayload;
  const action = p.actionType ?? event.type;
  const raw = p.runCreditPayments;
  if (raw !== undefined && (!Array.isArray(raw) || !raw.length))
    throw Error("chronicle_run_payment_invalid");
  const payments = raw?.map((r) => readPayment(event, r)) ?? [];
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

export function runCreditPaymentText(
  event: PublicGameEvent,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  return runCreditPayments(event).map((payment) => {
    const counts = new Map<CardDefinitionId, number>();
    for (const id of payment.causeDefinitionIds)
      counts.set(id, (counts.get(id) ?? 0) + 1);
    const sources = Array.from(counts, ([id, count]) => {
      const title = name(id);
      if (!title) throw Error("chronicle_run_payment_cause_missing");
      return count === 1 ? title : count + " × " + title;
    });
    return t("event.runStartTax", {
      sources: sources.join(", "),
      payment: runnerReservePaymentText(payment, name, t),
    });
  });
}

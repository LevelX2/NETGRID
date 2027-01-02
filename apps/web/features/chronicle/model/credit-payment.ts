import {
  publicEventIdentity,
  type CardDefinitionId,
  type PublicEventIdentity,
  type PublicGameEvent,
  type PublicResolvedGameEffect,
} from "@netgrid/shared";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import type { ChronicleTranslate } from "./types";

export type RunnerPayment = {
  origin: PublicEventIdentity;
  payer: "runner";
  total: number;
  poolCredits: number;
  hostedCredits: number;
  temporaryCredits: number;
};

export type RunnerReservePayment = RunnerPayment & {
  hiddenHostedCredits: number;
  badPublicityCredits: number;
  reserves: Array<{
    definitionId: CardDefinitionId;
    amount: number;
    counter: "bit" | "recurring_credit";
    remaining: number;
  }>;
};

export function runnerReservePaymentText(
  payment: RunnerReservePayment,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  const { total, poolCredits } = payment;
  if (total === 0) return t("event.breakerPaymentFree");
  if (total === poolCredits)
    return t("event.breakerPaymentPoolOnly", { amount: total });
  return t("event.breakerPayment", {
    amount: total,
    sources: runnerReservePaymentSources(payment, name, t).join(", "),
  });
}

/** The contribution list is reusable where the decision already states the price. */
export function runnerReservePaymentSources(
  payment: RunnerReservePayment,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  const sources = payment.reserves.map((r) => {
    const source = name(r.definitionId);
    if (!source) throw Error("chronicle_runner_payment_source_missing");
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
    [payment.poolCredits, "event.breakerPaymentPool"],
    [payment.temporaryCredits, "event.breakerPaymentTemporary"],
    [payment.badPublicityCredits, "event.breakerPaymentBadPublicity"],
  ] as const)
    if (amount > 0) sources.push(t(key, { amount }));
  return sources;
}

/** The installation debit is one receipt. Only poolCredits moves the pool.
 * runnerInstallPaymentPublicPayload reports a set of definitions for the
 * entire hosted share, without an amount per definition or physical copy. */
export type InstallPayment = RunnerPayment & {
  kind: "runnerInstall";
  recurringWithinHosted: number;
  sourceDefinitionIds: readonly CardDefinitionId[];
};

function paymentAmount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw Error("chronicle_install_payment_amount_invalid");
  return value;
}

export function runnerInstallPayment(
  event: PublicGameEvent,
): InstallPayment | undefined {
  const p = event.publicPayload;
  if (
    p.runnerInstallNormalCreditsPaid === undefined &&
    p.runnerInstallHostedCreditsPaid === undefined &&
    p.runnerInstallRecurringCreditsPaid === undefined &&
    p.runnerInstallTemporaryCreditsPaid === undefined
  )
    return;
  const total = paymentAmount(p.installCostPaid);
  const poolCredits = paymentAmount(p.runnerInstallNormalCreditsPaid);
  const hostedCredits = paymentAmount(p.runnerInstallHostedCreditsPaid);
  const recurringWithinHosted = paymentAmount(
    p.runnerInstallRecurringCreditsPaid,
  );
  const temporaryCredits = paymentAmount(p.runnerInstallTemporaryCreditsPaid);
  if (
    total !== poolCredits + hostedCredits + temporaryCredits ||
    recurringWithinHosted > hostedCredits ||
    (p.drawInstallStatus === "installed" && total !== p.drawInstallCredits)
  )
    throw Error("chronicle_install_payment_split_invalid");
  const sourceDefinitionIds = cardDefinitionIdsFromCsv(
    p.runnerInstallPaymentSourceDefinitionIds,
  );
  if (
    hostedCredits > 0 &&
    (!sourceDefinitionIds.length ||
      sourceDefinitionIds.length > hostedCredits ||
      new Set(sourceDefinitionIds).size !== sourceDefinitionIds.length)
  )
    throw Error("chronicle_install_payment_sources_invalid");
  return {
    origin: publicEventIdentity(event),
    kind: "runnerInstall",
    payer: "runner",
    total,
    poolCredits,
    hostedCredits,
    recurringWithinHosted,
    temporaryCredits,
    sourceDefinitionIds,
  };
}

/** The ordinary Runner installation receipt owns this actual additional cost.
 * Reserve-trade and draw continuations reuse that receipt; unrelated AP
 * payments (Rez, prevention, delayed installations) keep their own owners. */
export function paidRunnerInstallAgendaPoints(event: PublicGameEvent): number | undefined {
  const p = event.publicPayload;
  const action = p.actionType ?? event.type;
  if (p.actor !== "runner" ||
    !(action === "install_card" || p.drawInstallStatus === "installed" ||
      p.programReserveChanges?.some(change => change.status === "installed")))
    return;
  const amount = p.agendaPointCostPaid;
  if (amount === undefined || amount === 0) return;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0)
    throw Error("chronicle_install_agenda_point_payment_invalid");
  // The actual public install debit must be present even when it is zero.
  paymentAmount(p.installCostPaid);
  return amount;
}

export function installPaymentText(
  payment: InstallPayment,
  reportedCost: number | undefined,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  const result: string[] = [];
  if (reportedCost !== undefined && reportedCost !== payment.total)
    throw Error("chronicle_install_payment_price_conflict");
  if (reportedCost === undefined)
    result.push(t("details.installCost", { total: payment.total }));
  if (payment.poolCredits && payment.poolCredits !== payment.total)
    result.push(t("details.paymentPool", { amount: payment.poolCredits }));
  if (payment.hostedCredits) {
    const sources = payment.sourceDefinitionIds.map((id) => {
      const title = name(id);
      if (!title) throw Error("chronicle_install_payment_source_missing");
      return title;
    });
    result.push(
      t("details.paymentHosted", {
        amount: payment.hostedCredits,
        sources: sources.join(", "),
      }),
    );
  }
  if (payment.recurringWithinHosted)
    result.push(
      t("details.paymentRecurringShare", {
        amount: payment.recurringWithinHosted,
      }),
    );
  if (payment.temporaryCredits)
    result.push(
      t("details.paymentTemporary", { amount: payment.temporaryCredits }),
    );
  return result;
}

export function hostedCreditActionTitle(
  effect: PublicResolvedGameEffect,
  subject: string,
  source: string,
  t: ChronicleTranslate,
  compact = false,
): string {
  const { amount, paidCredits: fee } = effect;
  if (amount === undefined)
    throw Error("chronicle_hosted_action_amount_missing");
  const values = { subject, source, amount };
  const describe = (outcome: string) =>
    compact ? outcome : t("effect.hostedAction", { subject, source, outcome });
  if (effect.kind === "add_hosted_credits")
    return fee === undefined
      ? t("effect.hostedCreditsAdded", values)
      : describe(t("effect.hostedDeposit", { amount, fee }));
  if (amount === 0) return describe(t("effect.hostedWithdrawalDeclined"));
  return t(
    effect.remainingCounters === 0
      ? "effect.allHostedCreditsTaken"
      : "effect.hostedCreditsTaken",
    values,
  );
}

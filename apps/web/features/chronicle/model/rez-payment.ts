import {
  isCardDefinitionId,
  publicEventIdentity,
  type CardDefinitionId,
  type PublicEventIdentity,
  type PublicGameEvent,
} from "@netgrid/shared";
import type { ChronicleTranslate } from "./types";

type RezContribution = { sourceDefinitionId: CardDefinitionId; amount: number };
export type RezPayment = {
  origin: PublicEventIdentity;
  kind: "rez";
  payer: "corp";
  total: number;
  poolCredits: number;
  hostedCredits: number;
  contributions: readonly RezContribution[];
};

function credits(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw Error("chronicle_ice_rez_payment_invalid");
  return value;
}

function readContributions(raw: unknown): RezContribution[] {
  if (typeof raw !== "string") throw Error("chronicle_ice_rez_payment_invalid");
  let records: unknown;
  try {
    records = JSON.parse(raw);
  } catch {
    throw Error("chronicle_ice_rez_payment_invalid");
  }
  if (!Array.isArray(records) || !records.length)
    throw Error("chronicle_ice_rez_payment_invalid");
  return records.map((entry) => {
    if (
      !isCardDefinitionId(entry?.sourceDefinitionId) ||
      !Number.isSafeInteger(entry.amount) ||
      entry.amount <= 0
    )
      throw Error("chronicle_ice_rez_source_invalid");
    return {
      sourceDefinitionId: entry.sourceDefinitionId,
      amount: entry.amount,
    };
  });
}

// Immediate pool-only rez has no split. A completed reserve choice
// publishes both totals even when every optional source was declined.
// The JSON array exists only when credits actually came from cards.
export function rezPayment(event: PublicGameEvent): RezPayment | undefined {
  const p = event.publicPayload;
  const action = p.actionType ?? event.type;
  const split =
    p.corpIceRezContributionsJson !== undefined ||
    p.corpIceRezRegularCreditsPaid !== undefined ||
    p.corpIceRezHostedCreditsPaid !== undefined;
  if (
    !split &&
    (p.rezCostPaid === undefined ||
      (action !== "rez_card" &&
        action !== "rez_ice" &&
        !p.canceledBreaker &&
        p.corpDecision !== "rez_ice"))
  )
    return;
  const total = credits(p.rezCostPaid);
  const contributions =
    p.corpIceRezContributionsJson === undefined
      ? []
      : readContributions(p.corpIceRezContributionsJson);
  const hostedCredits = contributions.reduce((sum, c) => sum + c.amount, 0);
  const poolCredits = split ? credits(p.corpIceRezRegularCreditsPaid) : total;
  if (
    split &&
    (hostedCredits !== p.corpIceRezHostedCreditsPaid ||
      hostedCredits + poolCredits !== total)
  )
    throw Error("chronicle_ice_rez_total_invalid");
  return {
    origin: publicEventIdentity(event),
    kind: "rez",
    payer: "corp",
    total,
    poolCredits,
    hostedCredits,
    contributions,
  };
}

export function rezPaymentText(
  payment: RezPayment,
  reported: boolean,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
): string[] {
  const { contributions, poolCredits, total } = payment;
  if (!contributions.length)
    return reported ? [] : [t("details.rezPaid", { amount: total })];
  const sources = contributions.map(({ sourceDefinitionId, amount }) => {
    const source = name(sourceDefinitionId);
    if (!source) throw Error("chronicle_ice_rez_source_missing");
    return { source, amount };
  });
  if (!reported && sources.length === 1 && !poolCredits)
    return [t("details.rezFromCard", sources[0]!)];
  const parts = sources.map((s) => t("event.breakerPaymentSource", s));
  if (poolCredits)
    parts.push(t("event.breakerPaymentPool", { amount: poolCredits }));
  const labels = parts.join(", ");
  return [
    reported
      ? t("details.rezFunding", { sources: labels })
      : t("event.breakerPayment", { amount: total, sources: labels }),
  ];
}

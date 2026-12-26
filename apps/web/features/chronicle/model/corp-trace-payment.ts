import {
  isRemoteServerId,
  publicEventIdentity,
  type PublicGameEvent,
} from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import { HACKER_TRACKER_CENTRAL_ID } from "./card-ids";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleTranslate } from "./types";

function amount(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw Error("chronicle_corp_trace_amount_invalid");
  return value;
}

function spent(value: unknown) {
  if (value === undefined) return 0;
  const debit = amount(value);
  if (debit === 0) throw Error("chronicle_corp_trace_source_empty");
  return debit;
}

function reserve(value: unknown, definitionId: unknown, remaining: unknown) {
  if (
    value === undefined &&
    definitionId === undefined &&
    remaining === undefined
  )
    return;
  const source = cardDefinitionIdValue(definitionId);
  const debit = spent(value);
  if (!source || !debit)
    throw Error("chronicle_corp_trace_payment_source_missing");
  return { source, amount: debit, remaining: amount(remaining) };
}

// corpBid also occurs on the pending choice and in later trace comparisons.
// Only corpTracePaymentPublicPayload reports the actual debit, even for zero.
export function corpTracePayment(event: PublicGameEvent) {
  const p = event.publicPayload;
  const grant = reserve(
    p.traceGrantCreditsSpent,
    p.traceGrantPaymentSourceDefinitionId,
    p.traceGrantCreditsRemaining,
  );
  const temporary = reserve(
    p.temporaryTraceCreditsSpent,
    p.encounterPaymentSourceDefinitionId,
    p.temporaryTraceCreditsRemaining,
  );
  const fortCredits = spent(p.fortTraceBitPoolSpent);
  const recurringCredits = spent(p.recurringTraceCreditPoolSpent);
  const trackerCredits = spent(p.hackerTrackerCountersSpent);
  if (
    p.corpCreditBid === undefined &&
    !temporary &&
    !grant &&
    !fortCredits &&
    !recurringCredits &&
    !trackerCredits &&
    p.traceLimitAndValueBoost === undefined &&
    p.fortTraceBitPoolRemaining === undefined
  )
    return;
  if (
    p.traceBidsRevealed !== true ||
    p.corpTracePaymentChoiceOpened === true ||
    (p.traceStep !== "corp_bid" && p.traceStep !== "runner_bid")
  )
    throw Error("chronicle_corp_trace_payment_unsettled");
  const total = amount(p.corpBid);
  const poolCredits = amount(p.corpCreditBid);
  const poolDebit = poolCredits + (grant?.amount ?? 0);
  if (
    total !==
      poolDebit +
        (temporary?.amount ?? 0) +
        fortCredits +
        recurringCredits +
        trackerCredits ||
    ((trackerCredits || p.traceLimitAndValueBoost !== undefined) &&
      trackerCredits !== amount(p.traceLimitAndValueBoost))
  )
    throw Error("chronicle_corp_trace_payment_conflict");
  const server = p.fortTraceBitPoolServerId;
  if (
    fortCredits > 0 !== (p.fortTraceBitPoolRemaining !== undefined) ||
    (fortCredits &&
      server !== "hq" &&
      server !== "rd" &&
      server !== "archives" &&
      !(typeof server === "string" && isRemoteServerId(server)))
  )
    throw Error("chronicle_corp_trace_payment_source_missing");
  return {
    origin: publicEventIdentity(event),
    payer: "corp" as const,
    total,
    poolCredits,
    recurringCredits,
    trackerCredits,
    poolDebit,
    grant,
    temporary,
    fort:
      fortCredits && typeof server === "string"
        ? {
            server,
            amount: fortCredits,
            remaining: amount(p.fortTraceBitPoolRemaining),
          }
        : undefined,
  };
}

export function corpTracePaymentChronicle(
  event: PublicGameEvent,
  presentations: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
) {
  const payment = corpTracePayment(event);
  if (!payment) return;
  const {
    total,
    poolCredits,
    grant,
    temporary,
    fort,
    recurringCredits,
    trackerCredits,
  } = payment;
  if (!total) return t("trace.corpZeroBid");
  const sources: string[] = [];
  for (const entry of [grant, temporary]) {
    if (!entry) continue;
    const source = publicCardTitle(entry.source, presentations);
    if (!source) throw Error("chronicle_corp_trace_payment_title_missing");
    sources.push(
      t("trace.corpTemporary", {
        source,
        amount: entry.amount,
        left: t("event.breakerReserveLeft", { remaining: entry.remaining }),
      }),
    );
  }
  if (fort)
    sources.push(
      t("trace.corpFort", {
        fort: chronicleServerLabel(fort.server, t),
        amount: fort.amount,
        left: t("event.breakerReserveLeft", { remaining: fort.remaining }),
      }),
    );
  if (recurringCredits)
    sources.push(t("trace.corpRecurring", { amount: recurringCredits }));
  if (trackerCredits) {
    const source = publicCardTitle(HACKER_TRACKER_CENTRAL_ID, presentations);
    if (!source) throw Error("chronicle_corp_trace_payment_title_missing");
    sources.push(
      t("event.breakerPaymentSource", { amount: trackerCredits, source }),
    );
  }
  if (poolCredits)
    sources.push(t("event.breakerPaymentPool", { amount: poolCredits }));
  const price = t(
    total === poolCredits ? "trace.linkPool" : "trace.linkSplit",
    { amount: total, sources: sources.join(", ") },
  );
  return t("trace.corpPaid", { price });
}

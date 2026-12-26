import { publicEventIdentity, type PublicGameEvent } from "@netgrid/shared";
import type { RunnerPayment } from "./credit-payment";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

/** Receipt values come from the completed payment, never from a pending choice. */
export function traceLinkPaymentSources(payload: Record<string, unknown>) {
  if (payload.traceLinkCreditPayments === undefined) return [];
  if (payload.traceBidsRevealed !== true)
    throw Error("chronicle_trace_link_payment_unrevealed");
  const sources = payload.traceLinkCreditPayments;
  if (!Array.isArray(sources) || sources.length === 0)
    throw Error("chronicle_trace_link_payment_sources_missing");
  const seen = new Set<string>();
  return sources.map((source: unknown) => {
    if (!source || typeof source !== "object")
      throw Error("chronicle_trace_link_payment_source_invalid");
    const s = source as Record<string, unknown>;
    const id = cardDefinitionIdValue(s.sourceDefinitionId);
    if (
      id === undefined ||
      typeof s.sourceCardInstanceId !== "string" ||
      !s.sourceCardInstanceId ||
      seen.has(s.sourceCardInstanceId) ||
      typeof s.amount !== "number" ||
      !Number.isSafeInteger(s.amount) ||
      s.amount < 0 ||
      typeof s.remaining !== "number" ||
      !Number.isSafeInteger(s.remaining) ||
      s.remaining < 0
    )
      throw Error("chronicle_trace_link_payment_result_invalid");
    seen.add(s.sourceCardInstanceId);
    return {
      sourceDefinitionId: id,
      sourceCardInstanceId: s.sourceCardInstanceId,
      amount: s.amount,
      remaining: s.remaining,
    };
  });
}

function amount(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw Error("chronicle_trace_link_amount_missing");
  return value;
}

type LinkPayment = RunnerPayment & {
  kind: "runnerBid" | "postBidLink";
  sources: ReturnType<typeof traceLinkPaymentSources>;
};

// The revealed bid can recur in the final trace result. Only the debit
// issued by runnerTracePaymentPublicPayload marks a payment.
export function runnerLinkPayment(
  event: PublicGameEvent,
): LinkPayment | undefined {
  const p = event.publicPayload;
  if (
    (p.runnerCreditsSpent === undefined ||
      (p.traceStep !== "runner_bid" && p.traceStep !== "post_bid_link")) &&
    p.traceLinkCreditPayments === undefined &&
    p.traceLinkCreditsSpent === undefined &&
    p.bonusTraceLinkCreditsSpent === undefined
  )
    return;
  const post = p.traceStep === "post_bid_link";
  if (
    (!post && p.traceStep !== "runner_bid") ||
    p.traceBidsRevealed !== true ||
    p.traceLinkPaymentChoiceOpened === true
  )
    throw Error("chronicle_trace_link_payment_unsettled");
  const sources = traceLinkPaymentSources(p);
  const total = amount(post ? p.postBidTraceLinkCostPaid : p.runnerBid);
  const poolCredits = amount(p.runnerCreditsSpent);
  const hostedCredits = sources.reduce((sum, s) => sum + s.amount, 0);
  const definitions = [
    ...new Set(
      sources.filter((s) => s.amount > 0).map((s) => s.sourceDefinitionId),
    ),
  ].sort((a, b) => a - b);
  if (
    total !== poolCredits + hostedCredits ||
    ((sources.length > 0 || p.traceLinkCreditsSpent !== undefined) &&
      amount(p.traceLinkCreditsSpent) !== hostedCredits) ||
    ((sources.length > 0 ||
      p.traceLinkCreditSourceDefinitionIds !== undefined) &&
      p.traceLinkCreditSourceDefinitionIds !== definitions.join(",")) ||
    (p.bonusTraceLinkCreditsSpent !== undefined &&
      amount(p.bonusTraceLinkCreditsSpent) > hostedCredits)
  )
    throw Error("chronicle_trace_link_payment_conflict");
  return {
    kind: post ? "postBidLink" : "runnerBid",
    origin: publicEventIdentity(event),
    payer: "runner",
    total,
    poolCredits,
    hostedCredits,
    temporaryCredits: 0,
    sources,
  };
}

export function traceLinkPaymentChronicle(
  event: PublicGameEvent,
  presentations: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): { text: string; reportsSourceTrash: boolean } | undefined {
  const payment = runnerLinkPayment(event);
  if (!payment) return;
  const { sources, total, poolCredits, hostedCredits } = payment;
  const contributions: string[] = [];
  const unused: string[] = [];
  const copies = new Map<number, number>();
  const totals = new Map<number, number>();
  for (const { sourceDefinitionId: id } of sources)
    totals.set(id, (totals.get(id) ?? 0) + 1);
  for (const s of sources) {
    const title = publicCardTitle(s.sourceDefinitionId, presentations);
    if (!title)
      throw Error("chronicle_trace_link_payment_source_title_missing");
    // Copies follow public receipt order, including unspent sources.
    const copy = (copies.get(s.sourceDefinitionId) ?? 0) + 1;
    copies.set(s.sourceDefinitionId, copy);
    const source =
      totals.get(s.sourceDefinitionId) === 1 ? title : `${title} #${copy}`;
    const left = t("event.breakerReserveLeft", { remaining: s.remaining });
    if (!s.amount) unused.push(t("trace.linkUnused", { source, left }));
    else
      contributions.push(
        `${t("event.breakerPaymentSource", { amount: s.amount, source })} (${left})`,
      );
  }
  if (poolCredits > 0)
    contributions.push(t("event.breakerPaymentPool", { amount: poolCredits }));
  const price = t(
    hostedCredits > 0
      ? "trace.linkSplit"
      : total === 0
        ? "trace.linkZero"
        : "trace.linkPool",
    { amount: total, sources: contributions.join(", ") },
  );
  const p = event.publicPayload;
  if (payment.kind === "runnerBid")
    return {
      text: [
        t(total === 0 ? "trace.linkZeroBid" : "trace.linkSourcePaid", {
          price,
        }),
        ...unused,
      ].join(" "),
      reportsSourceTrash: false,
    };
  const id = cardDefinitionIdValue(p.postBidTraceLinkSourceDefinitionId);
  const source = publicCardTitle(id, presentations);
  if (!id || !source)
    throw Error("chronicle_trace_post_bid_link_source_missing");
  const delta = amount(p.postBidTraceLinkDelta);
  const reportsSourceTrash = total === 0 && p.sourceTrashed === true;
  // The trace may also trash a different resource. Its target belongs to
  // the success effect. The Link cost is bound to the activated source.
  const text = reportsSourceTrash
    ? t("details.tracePostBidLinkTrashed", { source, amount: delta })
    : t("details.tracePostBidLinkPaid", { source, amount: delta, price });
  return { text: [text, ...unused].join(" "), reportsSourceTrash };
}

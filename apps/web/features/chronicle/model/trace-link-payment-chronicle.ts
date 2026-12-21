import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

/** Receipt values come from the completed payment, never from a pending choice. */
export function traceLinkPaymentSources(payload: Record<string, unknown>) {
  if (payload.traceLinkCreditPayments === undefined) return [];
  if (typeof payload.traceLinkCreditPayments !== "string")
    throw Error("chronicle_trace_link_payment_receipt_invalid");
  const sources: unknown = JSON.parse(payload.traceLinkCreditPayments);
  if (!Array.isArray(sources) || sources.length === 0)
    throw Error("chronicle_trace_link_payment_sources_missing");
  return sources.map((source: unknown) => {
    if (!source || typeof source !== "object")
      throw Error("chronicle_trace_link_payment_source_invalid");
    const s = source as Record<string, unknown>;
    const id = cardDefinitionIdValue(s.sourceDefinitionId);
    if (
      id === undefined ||
      typeof s.sourceCardInstanceId !== "string" ||
      typeof s.amount !== "number" ||
      !Number.isSafeInteger(s.amount) ||
      s.amount < 0 ||
      typeof s.remaining !== "number" ||
      !Number.isSafeInteger(s.remaining) ||
      s.remaining < 0
    )
      throw Error("chronicle_trace_link_payment_result_invalid");
    return {
      sourceDefinitionId: id,
      sourceCardInstanceId: s.sourceCardInstanceId,
      amount: s.amount,
      remaining: s.remaining,
    };
  });
}

export function traceLinkPaymentChronicle(
  payload: Record<string, unknown>,
  presentations: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): string | undefined {
  const sources = traceLinkPaymentSources(payload);
  if (sources.length === 0) return undefined;
  return sources
    .map((source) => {
      const title = publicCardTitle(source.sourceDefinitionId, presentations);
      if (!title)
        throw Error("chronicle_trace_link_payment_source_title_missing");
      return t("trace.linkSourcePaid", {
        source: title,
        amount: source.amount,
        remaining: source.remaining,
      });
    })
    .join(" ");
}

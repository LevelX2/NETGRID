import type { PublicEventPayload } from "@netgrid/shared";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

export function maintenancePaymentChronicle(
  payload: PublicEventPayload,
  cards: PublicCardPresentationsById | undefined,
  translate?: ChronicleTranslate,
): string | undefined {
  const payment = payload.normalMaintenancePayment;
  if (!payment) return;
  if (
    !Number.isSafeInteger(payment.poolCredits) ||
    payment.poolCredits < 0 ||
    !Array.isArray(payment.sources)
  )
    throw Error("chronicle_maintenance_payment_invalid");
  const parts = [
    translate?.("event.maintenancePaymentPool", {
      amount: payment.poolCredits,
    }) ?? `${payment.poolCredits} freie Credits bezahlt.`,
  ];
  for (const source of payment.sources) {
    if (
      !Number.isSafeInteger(source.amount) ||
      source.amount < 0 ||
      !Number.isSafeInteger(source.remaining) ||
      source.remaining < 0 ||
      typeof source.trashed !== "boolean"
    )
      throw Error("chronicle_maintenance_payment_source_invalid");
    if (!source.amount) continue;
    const card = publicCardTitle(source.definitionId, cards);
    if (!card) throw Error("chronicle_maintenance_payment_title_missing");
    const copies = payment.sources.filter(
      (other) => other.definitionId === source.definitionId,
    );
    const copy =
      copies.findIndex((other) => other.sourceCardId === source.sourceCardId) +
      1;
    const values = {
      card,
      copy,
      amount: source.amount,
      remaining: source.remaining,
    };
    parts.push(
      translate?.("event.maintenancePaymentSource", values) ??
        `${card} #${copy}: ${source.amount} Credits bezahlt; ${source.remaining} verbleiben.`,
    );
    if (source.trashed)
      parts.push(
        translate?.("event.maintenancePaymentEmpty", { card, copy }) ??
          `${card} #${copy} ist leer und wurde getrasht.`,
      );
  }
  return parts.join(" ");
}

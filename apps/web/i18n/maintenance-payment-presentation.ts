import { runnerMaintenancePayment } from "@netgrid/shared";
import type { LegalAction } from "../lib/presented-player-view";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../app/public-card-presentation";
import { actionPresentationText } from "./action-presentation";
import type { AppLocale } from "./locale";

export function maintenancePaymentLabel(
  action: LegalAction,
  cards: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string {
  const payment = runnerMaintenancePayment(action);
  if (!payment) return "";
  const parts = [
    actionPresentationText(locale, "maintenancePaymentPool", {
      amount: payment.poolCredits,
    }),
  ];
  for (const source of payment.sources) {
    if (!source.amount) continue;
    const title = publicCardTitle(source.definitionId, cards);
    if (!title) throw Error("maintenance_payment_source_presentation_missing");
    const copies = payment.sources.filter(
      (other) => other.definitionId === source.definitionId,
    );
    const card =
      copies.length > 1
        ? `${title} #${copies.findIndex((other) => other.sourceCardId === source.sourceCardId) + 1}`
        : title;
    parts.push(
      actionPresentationText(locale, "maintenancePaymentSource", {
        card,
        amount: source.amount,
      }),
    );
  }
  return parts.join("; ");
}

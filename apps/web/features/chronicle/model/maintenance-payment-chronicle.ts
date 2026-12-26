import { installedCounterLocation } from "./counter-detail";
import {
  isCardDefinitionId,
  isPublicResolvedGameEffectId,
  type PublicEventPayload,
} from "@netgrid/shared";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

export function maintenancePaymentParts(payload: PublicEventPayload) {
  const payment = payload.normalMaintenancePayment;
  const discounts = payload.maintenanceCompletionChanges?.filter(
    (change) => change.status === "reserve",
  );
  const discount = discounts?.[0];
  if (discount) {
    const { credits, sourceDefinitionId, reserveEffectId } = discount;
    // A recipient can see a subsequence of the original effect list.
    const matches = isPublicResolvedGameEffectId(reserveEffectId)
      ? payload.resolvedEffects?.filter((e) => e.effectId === reserveEffectId)
      : undefined;
    const effect = matches?.length === 1 ? matches[0] : undefined;
    const debit = effect?.counterMutation;
    if (
      payment ||
      discounts?.length !== 1 ||
      payload.actionType !== "repair_card" ||
      payload.actor !== "corp" ||
      credits === undefined ||
      !Number.isSafeInteger(credits) ||
      credits < 0 ||
      !effect ||
      effect.kind !== "counter_change" ||
      effect.visibility !== "public" ||
      effect.side !== "corp" ||
      effect.sourceDefinitionId !== sourceDefinitionId ||
      debit?.counterType !== "advancement" ||
      debit.operation !== "remove" ||
      debit.amount !== 1 ||
      !Number.isSafeInteger(debit.after) ||
      debit.after < 0 ||
      debit.before !== debit.after + 1 ||
      debit.scope.kind !== "installed_corp_card" ||
      debit.scope.area !== "root"
    )
      throw Error("chronicle_maintenance_reserve_invalid");
    return {
      poolCredits: credits,
      hostedCredits: 0,
      total: credits,
      sources: [],
      reserve: {
        sourceDefinitionId,
        effectId: effect.effectId,
        scope: debit.scope,
        remaining: debit.after,
      },
    };
  }
  if (payment === undefined) return;
  if (
    !Number.isSafeInteger(payment.poolCredits) ||
    payment.poolCredits < 0 ||
    !Array.isArray(payment.sources)
  )
    throw Error("chronicle_maintenance_payment_invalid");
  let hostedCredits = 0;
  const seen = new Set<string>();
  for (const source of payment.sources) {
    if (
      !source ||
      !isCardDefinitionId(source.definitionId) ||
      typeof source.sourceCardId !== "string" ||
      !source.sourceCardId ||
      seen.has(source.sourceCardId) ||
      !Number.isSafeInteger(source.amount) ||
      source.amount < 0 ||
      !Number.isSafeInteger(source.remaining) ||
      source.remaining < 0 ||
      typeof source.trashed !== "boolean"
    )
      throw Error("chronicle_maintenance_payment_source_invalid");
    seen.add(source.sourceCardId);
    hostedCredits += source.amount;
  }
  const total = payment.poolCredits + hostedCredits;
  if (!Number.isSafeInteger(total))
    throw Error("chronicle_maintenance_payment_invalid");
  return { ...payment, hostedCredits, total, reserve: undefined };
}

export function maintenancePaymentChronicle(
  payload: PublicEventPayload,
  cards: PublicCardPresentationsById | undefined,
  translate?: ChronicleTranslate,
): string | undefined {
  const payment = maintenancePaymentParts(payload);
  if (!payment) return;
  const { poolCredits, hostedCredits, total } = payment;
  const credits = total === 1 ? "Credit" : "Credits";
  if (!hostedCredits) {
    const pool =
      translate?.("event.maintenancePaymentPool", { amount: poolCredits }) ??
      `${poolCredits} ${credits} aus dem Creditpool bezahlt.`;
    if (!payment.reserve) return pool;
    const { sourceDefinitionId, scope, remaining } = payment.reserve;
    const source = publicCardTitle(sourceDefinitionId, cards);
    if (!source) throw Error("chronicle_maintenance_payment_title_missing");
    const location = installedCounterLocation(scope, translate);
    const spent =
      translate?.("details.completion_reserve", {
        source,
        location,
        remaining,
      }) ??
      `${source} (${location}) setzt 1 Entwicklungsmarker ein (${remaining} übrig).`;
    return `${spent} ${pool}`;
  }
  const parts: string[] = [];
  const consequences: string[] = [];
  const copies = new Map<number, number>();
  for (const source of payment.sources) {
    // The offer includes unused copies. Keep its numbering when only #2 paid.
    const copy = (copies.get(source.definitionId) ?? 0) + 1;
    copies.set(source.definitionId, copy);
    if (!source.amount) continue;
    const card = publicCardTitle(source.definitionId, cards);
    if (!card) throw Error("chronicle_maintenance_payment_title_missing");
    const { amount, remaining } = source;
    parts.push(
      translate?.("event.maintenancePaymentSource", {
        card,
        copy,
        amount,
        remaining,
      }) ?? `${amount} von ${card} #${copy} (${remaining} übrig)`,
    );
    if (source.trashed)
      consequences.push(
        translate?.("event.maintenancePaymentEmpty", { card, copy }) ??
          `${card} #${copy} ist leer und wurde getrasht.`,
      );
  }
  if (poolCredits)
    parts.push(
      translate?.("event.breakerPaymentPool", { amount: poolCredits }) ??
        `${poolCredits} aus dem Creditpool`,
    );
  const sources = parts.join(", ");
  const paid =
    translate?.("event.breakerPayment", { amount: total, sources }) ??
    `${total} ${credits} bezahlt: ${sources}.`;
  return [paid, ...consequences].join(" ");
}

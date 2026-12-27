import { isCardDefinitionId, isChoiceSourceOf, type PublicEventPayload, type Side } from "@netgrid/shared";
import type { VisibleChoiceRequest } from "../../../lib/presented-player-view";
import { boolean, firstNumber, quantity } from "./detail-payload";

// A credit quote alone cannot tell an ordinary payment from a marker cost.
export function accessPaymentDecision(p: PublicEventPayload) {
  const count = p.accessAdvancementCost;
  if (count === undefined) {
    if (boolean(p, "ambushPaymentDeclined") === true) return { kind: "declined" } as const;
    const amount = firstNumber(p, ["ambushPaidCost"]);
    return amount === undefined ? undefined : { kind: "paid", amount } as const;
  }
  const source = p.ambushDefinitionId;
  if (!quantity(count) || count === 0 || !isCardDefinitionId(source) ||
      p.ambushPaymentAmount !== 0 ||
      (p.accessEffectSourceDefinitionId !== undefined && p.accessEffectSourceDefinitionId !== source))
    throw Error("chronicle_access_advancement_cost_unbound");
  if (p.actionType === "access_card" && p.ambushPaymentChoiceOpened === true)
    return { kind: "accessAdvancementOffered", count, source } as const;
  if (p.actionType !== "resolve_choice" || p.ambushPaidCost !== 0)
    throw Error("chronicle_access_advancement_decision_unbound");
  if (p.ambushPaymentDeclined === true)
    return { kind: "accessAdvancementDeclined", count, source } as const;
  const effects = p.resolvedEffects ?? [];
  const index = effects.findIndex(e => e.kind === "counter_change" &&
    e.visibility === "public" && e.side === "corp" && e.reason === "access_effect" &&
    e.sourceDefinitionId === source && e.counterType === "advancement" &&
    e.removedCounterAmount === count && e.remainingCounters === 0);
  const removal = effects[index], loss = effects[index + 1];
  if (!removal || loss?.kind !== "lose_credits" || loss.visibility !== "public" ||
      loss.side !== "runner" || loss.reason !== "access_effect" ||
      loss.sourceDefinitionId !== source || !quantity(loss.amount))
    throw Error("chronicle_access_advancement_result_unbound");
  return { kind: "accessAdvancementPaid", count, source, loss: loss.amount, removalId: removal.effectId, lossId: loss.effectId } as const;
}

export function pendingAccessPayment(
  viewer: Side,
  choice: VisibleChoiceRequest | null | undefined,
  opening?: PublicEventPayload,
) {
  const payment = isChoiceSourceOf(choice?.source, "p3_35.access_payment") ? choice : undefined;
  if (!payment && !opening?.ambushPaymentChoiceOpened) return;
  const own = payment?.side === viewer;
  const quote = payment?.options.find(o => o.metadata?.creditCost !== undefined)?.metadata;
  const markers = opening ? accessPaymentDecision(opening) : undefined;
  const count = markers?.kind === "accessAdvancementOffered" ? markers.count : quote?.accessAdvancementCost;
  if (count !== undefined) return { kind: "accessAdvancementOffered", count, own } as const;
  const amount = (opening && firstNumber(opening, ["ambushPaymentAmount"])) ?? quote?.creditCost ?? null;
  return { kind: "pending", amount, own } as const;
}

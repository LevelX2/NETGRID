import type { PublicGameEvent } from "@netgrid/shared";
import { requirePublicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import { germanChronicleTranslate } from "./german-chronicle";
import type { ChronicleContext, ChronicleItem, ChronicleTranslate } from "./types";
import { runStartLoss, runStartLossText } from "./run-credit-payment";

// Even a run that ends immediately can award credits or score before repayment.
export function repaymentItems(
  event: PublicGameEvent,
  cards: ChronicleContext["cardPresentationsById"],
  t: ChronicleTranslate = germanChronicleTranslate,
  groupServerId?: string | null,
) {
  const receipt = event.publicPayload.runCreditRepayment;
  if (!receipt) return [];
  const { entries, serverId } = receipt;
  return entries.map(({ incident, sourceDefinitionId, due, paid, meatDamage }) => {
    const cardTitle = requirePublicCardTitle(sourceDefinitionId, cards);
    const source = serverId === groupServerId ? cardTitle
      : t("details.sourceAtRunEnd", { source: cardTitle, fort: chronicleServerLabel(serverId, t) });
    const text = [t("details.runCreditRepayment", { source, due, paid })];
    if (due > paid) text.push(t("details.runCreditRepaymentShort", { amount: due - paid }));
    if (meatDamage) text.push(t("details.runCreditRepaymentDamage", { amount: meatDamage.amount }));
    if (meatDamage?.flatline) text.push(t("effect.flatline"));
    return {
      id: `${event.eventId}:run-repayment:${incident}`,
      category: "run", importance: "normal", visibility: "public",
      title: text.join(" "), cardTitle, cardDefinitionId: sourceDefinitionId,
      chips: [], cardDetailLines: [], groupLabel: t("category.run"),
    } satisfies ChronicleItem;
  });
}

// On a synchronous return from startRun, an outstanding start loss
// is collected only after the run has already settled its advances.
export function lossAfterRepayment(
  event: PublicGameEvent,
  cards: ChronicleContext["cardPresentationsById"],
  t: ChronicleTranslate = germanChronicleTranslate,
  groupServerId?: string | null,
) {
  const receipt = event.publicPayload.runCreditRepayment;
  if (!receipt || !event.publicPayload.runStartLossAfterAdvance) return;
  const loss = runStartLoss(event);
  if (!loss?.afterRepayment) return;
  const name = (id: number) => requirePublicCardTitle(id, cards);
  const title = runStartLossText(loss, id => {
    const source = name(id);
    return receipt.serverId === groupServerId ? source
      : t("details.sourceAtRunEnd", { source, fort: chronicleServerLabel(receipt.serverId, t) });
  }, t);
  const source = loss.sources[0]!;
  return {
    id: `${event.eventId}:effect:${loss.effectId}`, title,
    category: "run", importance: "normal", visibility: "public",
    ...(loss.sources.every(id => id === source) ? { cardDefinitionId: source, cardTitle: name(source) } : {}),
    chips: [], cardDetailLines: [], groupLabel: t("category.run"),
  } satisfies ChronicleItem;
}

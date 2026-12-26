import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { CorpIceRezPaymentSource, VisibleCard } from "@netgrid/shared";

export type CorpIceRezPool = {
  card: VisibleCard;
  available: number;
  availability: CorpIceRezPaymentSource["availability"];
  onEmpty: CorpIceRezPaymentSource["onEmpty"];
  automatic: boolean;
};

export const isKnownCorpCard = (card: VisibleCard) =>
  card.known === true &&
  card.owner === "corp" &&
  card.controller === "corp" &&
  card.definitionId !== undefined;

/** Visible hosted ICE credits by source. An unknown binding is not an empty pool. */
export function readCorpIceRezPools(
  scored: readonly VisibleCard[],
  root: readonly VisibleCard[],
): ReadonlyMap<string, CorpIceRezPool> | undefined {
  const result = new Map<string, CorpIceRezPool>();
  for (const card of [...scored, ...root]) {
    if (!isKnownCorpCard(card) || card.maintenance) continue;
    const profile = planningCardByDefinitionId(card.definitionId!)?.engine
      .restrictedHostedCreditSource;
    if (
      !profile ||
      !profile.usableFor.includes("rez_ice") ||
      (profile.availability !== "corp_scored" &&
        profile.availability !== "corp_rezzed_root")
    )
      continue;
    if (
      profile.availability === "corp_scored"
        ? !scored.includes(card)
        : !root.includes(card) || card.rezzed !== true
    )
      continue;
    if (
      profile.counterType !== "bit" ||
      profile.usableFor.length !== 1 ||
      profile.usableFor[0] !== "rez_ice"
    )
      return undefined;
    const amount = card.counters?.bit;
    if (amount === undefined || amount === 0) continue;
    if (
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      result.has(card.instanceId)
    )
      return undefined;
    result.set(card.instanceId, {
      card,
      available: amount,
      availability: profile.availability,
      onEmpty: profile.onEmpty,
      automatic:
        "spendPolicy" in profile &&
        profile.spendPolicy === "automatic_scoring_order",
    });
  }
  return result;
}

import type { VisibleCard } from "@netgrid/shared";

/** Material replacement heuristic, not a quote of future coverage or access.
 * Both owners compare the same public investment and remaining counters.
 * Unknown identities/costs never acquire an invented material value. */
export function installedCardMaterialValue(
  card: VisibleCard,
): number | undefined {
  if (!card.known || typeof card.installCost !== "number") return undefined;
  const counters = Object.values(card.counters ?? {}).reduce(
    (sum, value) => sum + Math.max(0, typeof value === "number" ? value : 0),
    0,
  );
  return Math.max(0, card.installCost) + counters + 1;
}

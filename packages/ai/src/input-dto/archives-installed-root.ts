import type { VisibleCard } from "@netgrid/shared";
import { sanitizeVisibleCardWithOptions } from "./visible-card";

/** Preserve only the public position markers of an unknown installed card.
 * Known cards still pass through the existing quote-aware DTO whitelist. */
export function sanitizeArchivesInstalledRootCard(
  card: VisibleCard,
  options?: Parameters<typeof sanitizeVisibleCardWithOptions>[1],
): VisibleCard {
  if (card.known) return sanitizeVisibleCardWithOptions(card, options);
  return sanitizeVisibleCardWithOptions({
    instanceId: card.instanceId,
    known: false,
    ...(card.maintenance === true ? { maintenance: true as const } : {}),
    ...(card.rezzed !== undefined ? { rezzed: card.rezzed } : {}),
    ...(card.advancementCounters !== undefined
      ? { advancementCounters: card.advancementCounters }
      : {}),
    ...(card.counterDisplays !== undefined
      ? { counterDisplays: card.counterDisplays }
      : {}),
  });
}

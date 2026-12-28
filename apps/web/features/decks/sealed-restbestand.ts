import type { CardDefinitionId } from "@netgrid/shared";
import type { DeckCardEntry } from "./deck-table-model";

export type SealedPoolQuantities = Readonly<
  Record<number, { quantity: number }>
>;

/** The current deck composition is authoritative; table updates aggregate every pile into it. */
export function sealedDeckQuantities(cards: readonly DeckCardEntry[]) {
  const counts = new Map<CardDefinitionId, number>();
  for (const { cardId, quantity } of cards) {
    if (!Number.isSafeInteger(quantity) || quantity <= 0) continue;
    counts.set(cardId, (counts.get(cardId) ?? 0) + quantity);
  }
  return counts;
}

export function sealedRemainingCopies(total: number, used: number): number {
  return Math.max(0, total - used);
}

export function sealedAvailableCopies(
  origins: SealedPoolQuantities,
  used: ReadonlyMap<CardDefinitionId, number>,
  id: CardDefinitionId,
): number {
  return sealedRemainingCopies(origins[id]?.quantity ?? 0, used.get(id) ?? 0);
}

/** Turning the filter off exposes exhausted own titles, never foreign pool cards. */
export function sealedLibraryCardVisible(
  origins: SealedPoolQuantities,
  used: ReadonlyMap<CardDefinitionId, number>,
  id: CardDefinitionId,
  onlyAvailable: boolean,
): boolean {
  return (
    (origins[id]?.quantity ?? 0) > 0 &&
    (!onlyAvailable || sealedAvailableCopies(origins, used, id) > 0)
  );
}

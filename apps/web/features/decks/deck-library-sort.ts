/** Sorting the library does not affect the deck itself or any pile's sort mode. */
export const DECK_LIBRARY_SORT_MODES = [
  "group-title",
  "cost-asc",
  "cost-desc",
] as const;
export type DeckLibrarySortMode = (typeof DECK_LIBRARY_SORT_MODES)[number];

export function isDeckLibrarySortMode(
  value: string,
): value is DeckLibrarySortMode {
  return (DECK_LIBRARY_SORT_MODES as readonly string[]).includes(value);
}

type LibraryCostCard = {
  type: string;
  numeric: Readonly<Record<string, number | null | undefined>>;
};

/** Catalog numeric fields match the printed metric (not a runtime quote or a secondary statistic). */
export function deckLibraryBaseCost(card: LibraryCostCard): number | null {
  const key =
    card.type === "agenda"
      ? "advancementRequirement"
      : card.type === "ice" || card.type === "asset" || card.type === "upgrade"
        ? "rezCost"
        : card.type === "program" ||
            card.type === "resource" ||
            card.type === "hardware" ||
            card.type.startsWith("hardware-")
          ? "installCost"
          : card.type === "event" || card.type === "operation"
            ? "cost"
            : undefined;
  const value = key ? card.numeric[key] : undefined;
  // Variable X arrives as null in the catalog, and zero is a genuine fixed cost.
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

export function deckLibraryComparator<Card extends LibraryCostCard>(
  mode: DeckLibrarySortMode,
  groupName: (card: Card) => string,
  displayedTitle: (card: Card) => string,
  locale: string,
): (left: Card, right: Card) => number {
  return (left, right) => {
    // Preserve the established group/title comparator exactly in default mode.
    if (mode === "group-title")
      return (
        groupName(left).localeCompare(groupName(right)) ||
        displayedTitle(left).localeCompare(displayedTitle(right))
      );
    const a = deckLibraryBaseCost(left),
      b = deckLibraryBaseCost(right);
    // Unknown/variable costs always follow numeric costs, regardless of direction.
    if (a === null && b !== null) return 1;
    if (a !== null && b === null) return -1;
    if (a !== null && b !== null && a !== b)
      return mode === "cost-asc" ? a - b : b - a;
    // Stable native Array.sort retains input order when localized titles compare equal.
    return displayedTitle(left).localeCompare(displayedTitle(right), locale);
  };
}

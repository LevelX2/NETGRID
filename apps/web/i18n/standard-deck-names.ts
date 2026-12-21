import type { PlayerView } from "@netgrid/shared";
import type { AppLocale } from "./locale";
import names from "./standard-deck-names.json";

const catalog: Readonly<Record<string, Record<AppLocale, string>>> = names;

export function standardDeckName(id: string, locale: AppLocale): string {
  const name = catalog[id]?.[locale];
  if (!name?.trim())
    throw new Error("standard_deck_name_missing:" + id + ":" + locale);
  return name;
}

// Personal decks and historical records have no curated binding.
export function displayDeckName(
  name: string,
  standardDeckId: string | undefined,
  locale: AppLocale,
): string {
  return standardDeckId === undefined
    ? name
    : standardDeckName(standardDeckId, locale);
}

export function matchDeckName(
  view: Pick<
    PlayerView,
    "deckMetadata" | "ownDeckGuideRef" | "aiOpponentStandardDeckId"
  >,
  side: "own" | "opponent",
  locale: AppLocale,
): string | undefined {
  const id =
    side === "own"
      ? view.ownDeckGuideRef?.standardDeckId
      : view.aiOpponentStandardDeckId;
  return id === undefined
    ? view.deckMetadata?.[side].deckName
    : standardDeckName(id, locale);
}

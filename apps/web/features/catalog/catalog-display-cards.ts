import type { CardDefinitionId, Side } from "@netgrid/shared";

import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../app/public-card-presentation";
import {
  matchesCardTextSearch,
  resolveCardDisplayText,
} from "../cards/card-display-text";
import type { CardLanguage } from "../settings/settings-model";
import { isCatalogVisibleCard } from "./catalog-model";
import type { CatalogBrowseCard } from "./catalog-types";

export function catalogBrowseCardTitle(
  card: CatalogBrowseCard,
  language: CardLanguage,
  presentations?: PublicCardPresentationsById,
): string {
  return (
    publicCardTitle(
      card.catalogCardId,
      presentations,
      language,
      card.localizedTitles?.[language],
    ) ?? card.title
  );
}

/** Preserve full-text API matches and include locally translated display text. */
export function catalogCardsForDisplay({
  cards,
  searchResultIds,
  search,
  side,
  language,
  presentations,
}: {
  cards: readonly CatalogBrowseCard[];
  searchResultIds: ReadonlySet<CardDefinitionId>;
  search: string;
  side: Side | "all";
  language: CardLanguage;
  presentations: PublicCardPresentationsById;
}): CatalogBrowseCard[] {
  const hasSearch = Boolean(search.trim());
  const collator = new Intl.Collator(language);

  return cards
    .filter(
      (card) =>
        isCatalogVisibleCard(card) && (side === "all" || card.side === side),
    )
    .map((card) => ({
      card,
      title: catalogBrowseCardTitle(card, language, presentations),
    }))
    .filter(({ card, title }) => {
      if (!hasSearch || searchResultIds.has(card.catalogCardId)) return true;
      const { rulesText } = resolveCardDisplayText(
        card.catalogCardId,
        card.title,
        "",
        language,
        presentations,
      );
      return matchesCardTextSearch(search, title, rulesText);
    })
    .sort(
      (left, right) =>
        left.card.side.localeCompare(right.card.side) ||
        left.card.type.localeCompare(right.card.type) ||
        collator.compare(left.title, right.title) ||
        left.card.catalogCardId - right.card.catalogCardId,
    )
    .map(({ card }) => card);
}

import type { CardDefinitionId, Side } from "@netgrid/shared";

import type { PublicCardPresentationsById } from "../../app/public-card-presentation";
import {
  matchesCardTextSearch,
  resolveCardDisplayText,
} from "../cards/card-display-text";
import type { CardLanguage } from "../settings/settings-model";
import { isCatalogVisibleCard } from "./catalog-model";
import type { CatalogCardSummary } from "./catalog-types";

/** Preserve full-text API matches and include locally translated display text. */
export function catalogCardsForDisplay({
  cards,
  searchResultIds,
  search,
  side,
  language,
  presentations,
}: {
  cards: readonly CatalogCardSummary[];
  searchResultIds: ReadonlySet<CardDefinitionId>;
  search: string;
  side: Side | "all";
  language: CardLanguage;
  presentations: PublicCardPresentationsById;
}): CatalogCardSummary[] {
  const displayText = (card: CatalogCardSummary) =>
    resolveCardDisplayText(
      card.catalogCardId,
      card.title,
      "",
      language,
      presentations,
    );
  return cards
    .filter((card) => {
      if (!isCatalogVisibleCard(card) || (side !== "all" && card.side !== side))
        return false;
      if (!search.trim() || searchResultIds.has(card.catalogCardId))
        return true;
      const localized = displayText(card);
      return matchesCardTextSearch(
        search,
        localized.title,
        localized.rulesText,
      );
    })
    .sort(
      (left, right) =>
        left.side.localeCompare(right.side) ||
        left.type.localeCompare(right.type) ||
        displayText(left).title.localeCompare(
          displayText(right).title,
          language,
        ) ||
        left.catalogCardId - right.catalogCardId,
    );
}

import { CARD_SETS, SELECTABLE_CARD_SETS } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";
import { CardSetStrip } from "../cards/CardSetCover";
import type { CatalogDeckCard } from "../catalog/catalog-types";
import type { DeckCardEntry } from "./deck-table-model";

const setsById = new Map(CARD_SETS.map((set) => [set.setId, set]));

export function DeckSetSummary({
  cards,
  cardDetailsById,
}: {
  cards: readonly DeckCardEntry[];
  cardDetailsById: Readonly<Record<string, Pick<CatalogDeckCard, "setId">>>;
}) {
  const t = useTranslations("CardSets");
  const used = new Set<string>();
  for (const { cardId, quantity } of cards) {
    if (quantity <= 0) continue;
    const card = cardDetailsById[cardId];
    const set = card && setsById.get(card.setId);
    if (!set) {
      return (
        <p className="meta" role="status" data-error="deck_card_set_unresolved">
          {t("deckSetsUnavailable")}
        </p>
      );
    }
    if (set.cardPoolRole !== "internal") used.add(set.setId);
  }
  if (!used.size) return null;
  return (
    <div className="deckSetSummary">
      <span>{t("title")}</span>
      <CardSetStrip
        sets={SELECTABLE_CARD_SETS.filter((set) => used.has(set.setId))}
      />
    </div>
  );
}

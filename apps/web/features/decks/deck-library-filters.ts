import {
  allCatalogProductSets,
  type CatalogProductSetSelection,
  type CatalogRarityFilterKey,
  type CatalogTypeFilterState,
} from "../catalog/catalog-model";
import type { Side } from "@netgrid/shared";

const ALL_CARD_TYPES: CatalogTypeFilterState = {
  event: true,
  hardware: true,
  resource: true,
  program: true,
  icebreaker: true,
  ice: true,
  agenda: true,
  asset: true,
  upgrade: true,
  operation: true,
};

export type DeckSideFilter = Side | "all";

/** Owned by the page, because the editor unmounts when another tab opens. */
export type DeckLibraryFilters = {
  search: string;
  types: CatalogTypeFilterState;
  sets: CatalogProductSetSelection;
  rarity: CatalogRarityFilterKey;
  onlyInDeck: boolean;
  panelOpen: boolean;
  deckSide: DeckSideFilter;
};

/** The filters that can hide cards matching the search text. */
export function unrestrictedCardFilters(): Pick<
  DeckLibraryFilters,
  "types" | "sets" | "rarity" | "onlyInDeck"
> {
  return {
    types: { ...ALL_CARD_TYPES },
    sets: allCatalogProductSets(),
    rarity: "all",
    onlyInDeck: false,
  };
}

export function initialDeckLibraryFilters(): DeckLibraryFilters {
  return {
    ...unrestrictedCardFilters(),
    search: "",
    panelOpen: false,
    deckSide: "all",
  };
}

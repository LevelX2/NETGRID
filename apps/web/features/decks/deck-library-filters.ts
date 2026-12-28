import {
  allCatalogProductSets,
  type CatalogProductSetSelection,
  type CatalogRarityFilterKey,
  type CatalogTypeFilterState,
} from "../catalog/catalog-model";
import type { Side } from "@netgrid/shared";
import type { DeckLibrarySortMode } from "./deck-library-sort";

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
  /** Sealed only; absent means the default available-only view. */
  onlyAvailable?: boolean;
  /** Sealed-only visual preference; must not change the personal library setting. */
  sealedLibraryOverlapPercent?: number;
  openPanel: "filters" | "view" | null;
  deckSide: DeckSideFilter;
  /** Independent of search/filter resets and of deck pile ordering. */
  librarySort?: DeckLibrarySortMode;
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
    openPanel: null,
    deckSide: "all",
  };
}

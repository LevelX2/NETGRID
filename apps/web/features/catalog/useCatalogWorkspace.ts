import type { CardDefinitionId, Side } from "@netgrid/shared";
import { useEffect, useMemo, useState } from "react";
import type { PlayerView } from "../../lib/presented-player-view";

import { publicChronicleCardDefinitionIds } from "../chronicle/chronicle-public-card-ids";
import { visibleKnownCardIds } from "../cards/card-view-model";
import {
  allCatalogProductSets,
  filterCatalogCardsByRarity,
  filterCatalogCardsByProductSets,
  filterCatalogCardsByType,
  nextCatalogSelection,
  summarizeCatalogRarityFilters,
  summarizeCatalogProductSets,
  summarizeCatalogTypeFilters,
  type CatalogRarityFilterKey,
  type CatalogProductSetSelection,
  type CatalogTypeFilterState,
} from "./catalog-model";
import type {
  CatalogBrowseCard,
  CatalogBrowseList,
  CatalogBrowseSearch,
  CatalogCardList,
  CatalogDeckCard,
  CatalogLoadStatus,
  CatalogPresentationCard,
} from "./catalog-types";
import type { PublicCardPresentationsById } from "../../app/public-card-presentation";
import { catalogCardPresentationsFor } from "./catalog-card-presentations";
import {
  useCatalogListResource,
  useCatalogPresentationIndex,
} from "./useCatalogListResource";
import { useCatalogDetails } from "./useCatalogDetails";
import { catalogCardsForDisplay } from "./catalog-display-cards";
import type { CardLanguage } from "../settings/settings-model";

const ALL_CATALOG_TYPE_FILTERS: CatalogTypeFilterState = {
  ice: true,
  agenda: true,
  icebreaker: true,
  asset: true,
  upgrade: true,
  operation: true,
  event: true,
  hardware: true,
  resource: true,
  program: true,
};

const NO_CATALOG_TYPE_FILTERS: CatalogTypeFilterState = {
  ice: false,
  agenda: false,
  icebreaker: false,
  asset: false,
  upgrade: false,
  operation: false,
  event: false,
  hardware: false,
  resource: false,
  program: false,
};

const EMPTY_CARDS: CatalogBrowseCard[] = [];
const EMPTY_PRESENTATIONS: PublicCardPresentationsById = {};
const EMPTY_PRESENTATION_CARDS: CatalogPresentationCard[] = [];
const EMPTY_DECK_CARDS: CatalogDeckCard[] = [];

function hasCatalogFilters(data: CatalogBrowseList): boolean {
  return Boolean(data.filters);
}

export function useCatalogWorkspace({
  playerView,
  catalogOpen,
  decksOpen,
  runOutcomeCardId,
  cardLanguage,
}: {
  playerView: PlayerView | undefined;
  catalogOpen: boolean;
  decksOpen: boolean;
  runOutcomeCardId: CardDefinitionId | undefined;
  cardLanguage: CardLanguage;
}) {
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogSide, setCatalogSide] = useState<Side | "all">("all");
  const [catalogTypeFilters, setCatalogTypeFilters] =
    useState<CatalogTypeFilterState>({ ...ALL_CATALOG_TYPE_FILTERS });
  const [catalogSetAddons, setCatalogSetAddons] =
    useState<CatalogProductSetSelection>(allCatalogProductSets);
  const [catalogFiltersOpen, setCatalogFiltersOpen] = useState(false);
  const [catalogRarityFilter, setCatalogRarityFilter] =
    useState<CatalogRarityFilterKey>("all");
  const [selectedCatalogId, setSelectedCatalogId] =
    useState<CardDefinitionId | null>(null);

  const query = catalogSearch.trim();
  const presentationIndex = useCatalogPresentationIndex();
  const deckCatalog = useCatalogListResource<CatalogCardList<CatalogDeckCard>>(
    "/api/cards/catalog/decks",
    decksOpen,
  );
  const baseCatalog = useCatalogListResource<CatalogBrowseList>(
    "/api/cards/catalog/presentation?view=browse",
    catalogOpen,
    hasCatalogFilters,
  );
  const searchedCatalog = useCatalogListResource<CatalogBrowseSearch>(
    `/api/cards/catalog/presentation?view=browse&q=${encodeURIComponent(query)}`,
    catalogOpen && Boolean(query),
  );
  const searchStatus = query
    ? searchedCatalog?.status === "error" ||
      presentationIndex?.status === "error"
      ? "error"
      : searchedCatalog?.status === "ready" &&
          presentationIndex?.status === "ready"
        ? "ready"
        : "loading"
    : "ready";
  const resultStatus: CatalogLoadStatus =
    baseCatalog?.status === "error" || searchStatus === "error"
      ? "error"
      : baseCatalog?.status === "ready" && searchStatus === "ready"
        ? "ready"
        : "loading";
  const deckCatalogStatus: CatalogLoadStatus = deckCatalog?.status ?? "loading";
  const presentationIndexStatus: CatalogLoadStatus =
    presentationIndex?.status ?? "loading";
  const presentationCards =
    presentationIndex?.status === "ready"
      ? presentationIndex.data.cards
      : EMPTY_PRESENTATION_CARDS;
  const catalogCardPresentationsById = useMemo<PublicCardPresentationsById>(
    () => catalogCardPresentationsFor(presentationCards),
    [presentationCards],
  );
  const searchPresentations = query
    ? catalogCardPresentationsById
    : EMPTY_PRESENTATIONS;
  const catalogCards = useMemo(
    () =>
      resultStatus === "ready" && baseCatalog?.status === "ready"
        ? catalogCardsForDisplay({
            cards: baseCatalog.data.cards,
            searchResultIds: new Set(
              searchedCatalog?.status === "ready"
                ? searchedCatalog.data.cards.map((card) => card.catalogCardId)
                : [],
            ),
            search: query,
            side: catalogSide,
            language: cardLanguage,
            presentations: searchPresentations,
          })
        : EMPTY_CARDS,
    [
      baseCatalog,
      cardLanguage,
      catalogSide,
      query,
      resultStatus,
      searchedCatalog,
      searchPresentations,
    ],
  );

  const catalogSetCounts = useMemo(
    () => summarizeCatalogProductSets(catalogCards),
    [catalogCards],
  );
  const setFilteredCatalogCards = useMemo(
    () => filterCatalogCardsByProductSets(catalogCards, catalogSetAddons),
    [catalogCards, catalogSetAddons],
  );
  const rarityFilteredCatalogCards = useMemo(
    () =>
      filterCatalogCardsByRarity(setFilteredCatalogCards, catalogRarityFilter),
    [setFilteredCatalogCards, catalogRarityFilter],
  );
  const filteredCatalogCards = useMemo(
    () =>
      filterCatalogCardsByType(rarityFilteredCatalogCards, catalogTypeFilters),
    [catalogTypeFilters, rarityFilteredCatalogCards],
  );
  const catalogRarityCounts = useMemo(
    () => summarizeCatalogRarityFilters(setFilteredCatalogCards),
    [setFilteredCatalogCards],
  );
  const catalogTypeCounts = useMemo(
    () => summarizeCatalogTypeFilters(rarityFilteredCatalogCards),
    [rarityFilteredCatalogCards],
  );

  const selectedDetailId =
    resultStatus === "ready" && catalogOpen
      ? nextCatalogSelection(selectedCatalogId, filteredCatalogCards)
      : null;
  useEffect(() => {
    if (catalogOpen && resultStatus === "ready")
      setSelectedCatalogId(selectedDetailId);
  }, [catalogOpen, resultStatus, selectedDetailId]);

  const detailCardIds = useMemo(
    () => [
      ...(selectedDetailId !== null ? [selectedDetailId] : []),
      ...(runOutcomeCardId !== undefined ? [runOutcomeCardId] : []),
      ...visibleKnownCardIds(playerView),
      ...(playerView?.publicEvents ?? []).flatMap(
        publicChronicleCardDefinitionIds,
      ),
    ],
    [playerView, runOutcomeCardId, selectedDetailId],
  );
  const {
    cardDetailsById: catalogDetailsById,
    failedDetailIds,
    requestCardDetail,
  } = useCatalogDetails(detailCardIds);
  const catalogDetailRequests = useMemo(
    () => ({ failedDetailIds, requestCardDetail }),
    [failedDetailIds, requestCardDetail],
  );

  return {
    presentationCards,
    presentationIndexStatus,
    retryPresentationIndex: presentationIndex.retry,
    catalogCardPresentationsById,
    catalogDetailsById,
    catalogDetailRequests,
    deckCatalogCards:
      deckCatalog?.status === "ready"
        ? deckCatalog.data.cards
        : EMPTY_DECK_CARDS,
    deckCatalogStatus,
    retryDeckCatalog: deckCatalog.retry,
    catalogPanelProps: {
      cards: filteredCatalogCards,
      detail:
        selectedDetailId !== null
          ? (catalogDetailsById[selectedDetailId] ?? null)
          : null,
      detailError:
        selectedDetailId !== null && failedDetailIds.has(selectedDetailId),
      filters:
        baseCatalog?.status === "ready" ? baseCatalog.data.filters : null,
      resultStatus,
      onRetry: () => {
        if (baseCatalog.status === "error") baseCatalog.retry();
        if (searchedCatalog.status === "error") searchedCatalog.retry();
        if (presentationIndex.status === "error") presentationIndex.retry();
      },
      search: catalogSearch,
      side: catalogSide,
      setAddons: catalogSetAddons,
      setCounts: catalogSetCounts,
      selectedId: selectedDetailId,
      filtersOpen: catalogFiltersOpen,
      rarityCounts: catalogRarityCounts,
      rarityFilter: catalogRarityFilter,
      typeCounts: catalogTypeCounts,
      typeFilters: catalogTypeFilters,
      onSearch: setCatalogSearch,
      onSide: setCatalogSide,
      onSetSelectionChange: setCatalogSetAddons,
      onSelect: setSelectedCatalogId,
      onFiltersOpen: setCatalogFiltersOpen,
      onRarity: setCatalogRarityFilter,
      onTypeFilter: (key: keyof CatalogTypeFilterState, selected: boolean) =>
        setCatalogTypeFilters((current) => ({ ...current, [key]: selected })),
      onSelectAllTypes: () =>
        setCatalogTypeFilters({ ...ALL_CATALOG_TYPE_FILTERS }),
      onClearTypeFilters: () =>
        setCatalogTypeFilters({ ...NO_CATALOG_TYPE_FILTERS }),
    },
  };
}

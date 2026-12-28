"use client";
import { deckIconFor } from "@netgrid/shared";
import { DeckIcon, DeckIconPicker } from "./DeckIcon";

import {
  isRulesFormatId,
  RULES_FORMAT_PRESENTATION,
  type CardDefinitionId,
} from "@netgrid/shared";
import {
  classicDeckPreference,
  classicFormatProfile,
  deckCopyLimit,
} from "@netgrid/decks";
import { useDeckFormatReports } from "./use-deck-format-reports";
import { DeckFormatBadges } from "./DeckFormatBadges";
import { DeckFormatReview } from "./DeckFormatReview";
import {
  DECK_LIBRARY_SORT_MODES,
  deckLibraryComparator,
  isDeckLibrarySortMode,
} from "./deck-library-sort";
import {
  BookOpen,
  Cable,
  Check,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  Download,
  ListFilter,
  Move,
  Play,
  Plus,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { standardDeckName } from "../../i18n/standard-deck-names";
import { useLocale, useTranslations } from "use-intl/react";
import type {
  CSSProperties,
  Dispatch,
  DragEvent as ReactDragEvent,
  MouseEvent as ReactMouseEvent,
  SetStateAction,
} from "react";
import type { DeckPublicMetadata, Side } from "@netgrid/shared";

import { deckAgendaStatusForEditor } from "./deck-editor-model";
import {
  CATALOG_RARITY_FILTERS,
  CATALOG_TYPE_FILTER_GROUPS,
  filterCatalogCardsByProductSets,
  filterCatalogCardsByRarity,
  catalogCardMatchesTypeFilters,
  catalogRarityLabel,
  summarizeCatalogRarityFilters,
  summarizeCatalogProductSets,
  summarizeCatalogTypeFilters,
} from "../catalog/catalog-model";
import type {
  CatalogDeckCard,
  CatalogLoadStatus,
} from "../catalog/catalog-types";
import { DECK_TABLE_VIEW_SETTINGS_STORAGE_KEY } from "../../lib/storage-keys";
import { readLocalStorage } from "../../lib/local-storage";
import { formatCardTypeLine } from "../cards/card-text-lines";
import { CardSetPicker } from "../cards/CardSetPicker";
import { DeckSetSummary } from "./DeckSetSummary";
import { CardSetBadgeScopeContext, useCardDisplayTextResolver } from "../cards/card-display-settings";
import { matchesCardTextSearch } from "../cards/card-display-text";
import { DeckAgendaStatusBadge } from "./DeckAgendaStatusBadge";
import type { StandardDeck } from "../account/account-deck-client";
import {
  DeckBuilderPreview,
  DeckLibraryCard,
  DeckListCard,
  DeckTableLibraryCard,
} from "./DeckBuilderCards";
import { DeckCardThumb } from "./DeckCardThumb";
import { handleCardListKeyDown } from "../cards/card-list-keyboard";
import { DeckCardTooltipTrigger } from "./DeckCardTooltipTrigger";
import { StandardDeckGuideDialog } from "./StandardDeckGuideDialog";
import { DeckPurposeInline } from "./DeckPurposeInline";
import { standardDeckPurpose } from "./standard-deck-purpose";
import { DeckPerformanceButton } from "./DeckPerformance";
import { standardDeckGuideControlState } from "./standard-deck-guide-ui";
import { editableStandardDeckPreview } from "./standard-deck-table-preview";
import { DeckStrategyProfilePanel } from "./DeckStrategyProfilePanel";
import { DeckTableBoard } from "./DeckTableBoard";
import {
  unrestrictedCardFilters,
  type DeckLibraryFilters,
  type DeckSideFilter,
} from "./deck-library-filters";
import {
  sealedAvailableCopies,
  sealedDeckQuantities,
  sealedLibraryCardVisible,
} from "./sealed-restbestand";
import { DeckValidationSummary } from "./DeckValidationSummary";
import {
  DECK_TABLE_CARD_WIDTH_DEFAULT,
  DECK_TABLE_CARD_WIDTH_MAX,
  DECK_TABLE_CARD_WIDTH_MIN,
  DECK_TABLE_CARD_WIDTH_STEP,
  DECK_TABLE_LIBRARY_CARD_WIDTH_DEFAULT,
  DECK_TABLE_LIBRARY_CARD_WIDTH_MAX,
  DECK_TABLE_LIBRARY_CARD_WIDTH_MIN,
  DECK_TABLE_LIBRARY_CARD_WIDTH_STEP,
  DECK_TABLE_LIBRARY_OVERLAP_DEFAULT,
  DECK_TABLE_LIBRARY_OVERLAP_MAX,
  DECK_TABLE_LIBRARY_OVERLAP_MIN,
  DECK_TABLE_LIBRARY_OVERLAP_STEP,
  DECK_TABLE_LIBRARY_WIDTH_DEFAULT,
  DECK_TABLE_LIBRARY_WIDTH_MAX,
  DECK_TABLE_LIBRARY_WIDTH_MIN,
  DECK_TABLE_LIBRARY_WIDTH_STEP,
  DECK_TABLE_OVERLAP_DEFAULT,
  DECK_TABLE_OVERLAP_MAX,
  DECK_TABLE_OVERLAP_MIN,
  DECK_TABLE_OVERLAP_STEP,
  MAX_DECK_TABLE_PILE_COUNT,
  MIN_DECK_TABLE_PILE_COUNT,
  applyDeckTablePileSort,
  deckCardsFromTableLayout,
  deckFingerprint,
  deckTableCardTotal,
  deckTableSelectionKey,
  defaultDeckTablePileName,
  distributeDeckTableByInstallCost,
  distributeDeckTableByType,
  insertDeckTableEntries,
  insertDeckTableEntry,
  normalizeDeckTableLayout,
  normalizeDeckTableViewSettings,
  normalizeSteppedNumber,
  parseDeckTableViewSettings,
  reorderDeckTableEntries,
  type DeckCardEntry,
  type DeckEditorMode,
  type DeckTableArrangeMode,
  type DeckTableLayout,
  type DeckTableLayoutEntry,
  type DeckTablePile,
  type DeckTablePileSortMode,
  type DeckTableSelectionEntry,
  type DeckTableViewSettings,
  type EditableDeck,
} from "./deck-table-model";

import type { DeckValidationResult } from "@netgrid/decks";

type DeckSnapshot = {
  deckSnapshotId: string;
  sourceDeckId: string;
  deckVersion: string;
  name: string;
  side: Side;
  identityCardId: CardDefinitionId;
  cardPoolSnapshotId: string;
  cardPoolVersion?: string;
  formatProfileId: string;
  formatProfileVersion?: string;
  rulesBaselineId: string;
  immutable: boolean;
  cards: DeckCardEntry[];
  validation: DeckValidationResult;
  publicMetadata: DeckPublicMetadata;
  deckHash: string;
};

function snapshotAllowedForMatchCardPool(
  snapshot: DeckSnapshot,
  matchCardPool: { kind: "latest" | "snapshot"; snapshotId?: string },
): boolean {
  if (matchCardPool.kind !== "snapshot") return true;
  return snapshot.cardPoolSnapshotId === matchCardPool.snapshotId;
}
export function DeckEditorPanel({
  mode: deckEditorMode,
  onModeChange: setDeckEditorMode,
  filters,
  onFiltersChange,
  localDecks,
  selectedDeck: personalSelectedDeck,
  selectedDeckDirty: personalSelectedDeckDirty,
  storagePath,
  validation,
  validatedSnapshot,
  playableCards,
  cardDetailsById,
  catalogStatus,
  onRetryCatalog,
  importText,
  exportText,
  onCreateEmpty,
  onSelectDeck,
  onUpdateDeck: onUpdatePersonalDeck,
  onSave,
  onUpdateQuantity: onUpdatePersonalQuantity,
  onDuplicate,
  onDelete,
  onValidate,
  onUseForMatch,
  useForMatchLabel,
  onExport,
  onImportText,
  onImport,
  sealedContext,
  standardDecks = [],
  standardDeckCatalogPhase = "ready",
  standardDeckCatalogRefreshing = false,
  standardCopyBusy = false,
  saveBusy = false,
  libraryReady = true,
  standardDeckPreview = null,
  openLocalDeckOnTableId = null,
  onLocalDeckTableOpened,
  onCopyStandard,
  onCloseStandardDeckPreview,
  onStandardDeckPreviewCopied,
  onReloadStandardDecks,
}: {
  mode: DeckEditorMode;
  onModeChange(mode: DeckEditorMode): void;
  filters: DeckLibraryFilters;
  onFiltersChange: Dispatch<SetStateAction<DeckLibraryFilters>>;
  localDecks: EditableDeck[];
  selectedDeck: EditableDeck | null;
  selectedDeckDirty: boolean;
  storagePath: string;
  validation: DeckValidationResult | null;
  validatedSnapshot: DeckSnapshot | null;
  playableCards: CatalogDeckCard[];
  cardDetailsById: Record<string, CatalogDeckCard>;
  catalogStatus: CatalogLoadStatus;
  onRetryCatalog(): void;
  importText: string;
  exportText: string;
  onCreateEmpty(side: Side): void;
  onSelectDeck(deckId: string): void;
  onUpdateDeck(deck: EditableDeck): void;
  onSave(): void;
  onUpdateQuantity(cardId: CardDefinitionId, quantity: number): void;
  onDuplicate(): void;
  onDelete(): void;
  onValidate(): void;
  onUseForMatch(): void;
  useForMatchLabel?: string;
  onExport(): void;
  onImportText(value: string): void;
  onImport(): void;
  sealedContext?: {
    requiredSides: readonly Side[];
    origins: Readonly<
      Record<number, { quantity: number; booster: number; vital: number }>
    >;
    registerDisabled: boolean;
    deleteDisabled?: boolean;
    readOnly?: boolean;
  };
  standardDecks?: StandardDeck[];
  standardDeckCatalogPhase?: "loading" | "ready" | "error";
  standardDeckCatalogRefreshing?: boolean;
  standardCopyBusy?: boolean;
  saveBusy?: boolean;
  libraryReady?: boolean;
  standardDeckPreview?: StandardDeck | null;
  openLocalDeckOnTableId?: string | null;
  onLocalDeckTableOpened?(): void;
  onCopyStandard?(
    deck: StandardDeck,
    name: string,
    draft?: EditableDeck,
  ): Promise<boolean>;
  onCloseStandardDeckPreview?(): void;
  onStandardDeckPreviewCopied?(): void;
  onReloadStandardDecks?(): void;
}) {
  const t = useTranslations("Decks.editor");
  const sealedT = useTranslations("Sealed");
  const purposeT = useTranslations("Decks.purpose");
  const classification = useTranslations("Cards.classification");
  const locale = useLocale();
  const tableT = useTranslations("Decks.table");
  const catalogT = useTranslations("Catalog");
  const displayText = useCardDisplayTextResolver();
  const {
    search: builderSearch,
    librarySort = "group-title",
    types: builderTypeFilters,
    sets: builderSetAddons,
    rarity: builderRarityFilter,
    onlyInDeck: builderOnlyInDeck,
    openPanel,
    deckSide: deckSideFilter,
  } = filters;
  // With Sealed the central rest badge must stay uncovered even at the smallest library image.
  const libraryOverlapMax = sealedContext ? 34 : DECK_TABLE_LIBRARY_OVERLAP_MAX;
  const builderOnlyAvailable =
    sealedContext !== undefined && filters.onlyAvailable !== false;
  const changeFilters = useCallback(
    (changes: Partial<DeckLibraryFilters>) =>
      onFiltersChange((current) => ({ ...current, ...changes })),
    [onFiltersChange],
  );
  const [deckDetailsOpen, setDeckDetailsOpen] = useState(true);
  const [deckPickerOpen, setDeckPickerOpen] = useState(true);
  const [tableCardMenuKey, setTableCardMenuKey] = useState<string | null>(null);
  const [tableCardWidth, setTableCardWidth] = useState(
    DECK_TABLE_CARD_WIDTH_DEFAULT,
  );
  const [tableOverlapPercent, setTableOverlapPercent] = useState(
    DECK_TABLE_OVERLAP_DEFAULT,
  );
  const [tableLibraryWidth, setTableLibraryWidth] = useState(
    DECK_TABLE_LIBRARY_WIDTH_DEFAULT,
  );
  const [tableLibraryCardWidth, setTableLibraryCardWidth] = useState(
    DECK_TABLE_LIBRARY_CARD_WIDTH_DEFAULT,
  );
  const [tableLibraryOverlapPercent, setTableLibraryOverlapPercent] = useState(
    DECK_TABLE_LIBRARY_OVERLAP_DEFAULT,
  );
  const [tableViewSettingsLoaded, setTableViewSettingsLoaded] = useState(false);
  const [tableControlsOpen, setTableControlsOpen] = useState(false);

  const [tableSelectionMode, setTableSelectionMode] = useState(false);
  const [selectedTableCardKeys, setSelectedTableCardKeys] = useState<string[]>(
    [],
  );
  const [tableSelectionAnchor, setTableSelectionAnchor] = useState<{
    pileId: string;
    order: number;
  } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [standardCopyOpen, setStandardCopyOpen] = useState(false);
  const [standardCopyGuideOpen, setStandardCopyGuideOpen] = useState(false);
  const [standardPreviewDraft, setStandardPreviewDraft] =
    useState<EditableDeck | null>(() =>
      standardDeckPreview
        ? editableStandardDeckPreview(standardDeckPreview)
        : null,
    );
  const [standardCopySide, setStandardCopySide] = useState<Side>("runner");
  const [standardCopyDeckId, setStandardCopyDeckId] = useState("");
  const [editedCopyName, setEditedCopyName] = useState<string>();
  const [previewCardId, setPreviewCardId] = useState<CardDefinitionId | null>(
    null,
  );
  const standardPreviewActive = Boolean(
    standardDeckPreview &&
    standardPreviewDraft?.deckId ===
      `standard-preview:${standardDeckPreview.standardDeckId}`,
  );
  const selectedDeck = standardPreviewActive
    ? standardPreviewDraft
    : personalSelectedDeck;
  const previewName =
    standardPreviewActive && standardDeckPreview
      ? standardDeckName(standardDeckPreview.standardDeckId, locale)
      : undefined;
  const formatComparison = useDeckFormatReports(
    sealedContext
      ? []
      : [...localDecks, ...(selectedDeck ? [selectedDeck] : [])],
  );
  const selectedFormatReports = selectedDeck
    ? formatComparison.reportsFor(selectedDeck)
    : undefined;
  const copyFillTarget =
    !sealedContext &&
    selectedDeck &&
    isRulesFormatId(selectedDeck.formatProfileId)
      ? deckCopyLimit(
          classicFormatProfile(selectedDeck.formatProfileId),
          selectedDeck.cards.reduce((sum, entry) => sum + entry.quantity, 0),
        )
      : null;
  const selectedDeckDirty = standardPreviewActive
    ? false
    : personalSelectedDeckDirty;
  const onUpdateDeck = (deck: EditableDeck) => {
    if (sealedContext?.readOnly) return;
    if (standardPreviewActive) {
      setStandardPreviewDraft(deck);
      return;
    }
    onUpdatePersonalDeck(deck);
  };
  const onUpdateQuantity = (cardId: CardDefinitionId, quantity: number) => {
    if (
      standardPreviewActive ||
      sealedContext?.readOnly ||
      (sealedContext &&
        quantity > (sealedContext.origins[cardId]?.quantity ?? 0))
    )
      return;
    onUpdatePersonalQuantity(cardId, quantity);
  };
  const totalCards =
    selectedDeck?.cards.reduce((sum, entry) => sum + entry.quantity, 0) ?? 0;
  const deckQuantities = useMemo(
    () =>
      sealedContext
        ? sealedDeckQuantities(selectedDeck?.cards ?? [])
        : new Map(
            selectedDeck?.cards.map((entry) => [
              entry.cardId,
              entry.quantity,
            ]) ?? [],
          ),
    [selectedDeck?.cards, sealedContext],
  );
  const ownLibraryCards = useMemo(
    () =>
      sealedContext
        ? playableCards.filter(
            (card) =>
              (sealedContext.origins[card.catalogCardId]?.quantity ?? 0) > 0,
          )
        : playableCards,
    [playableCards, sealedContext],
  );
  const cardLookup = useMemo(
    () => new Map(ownLibraryCards.map((card) => [card.catalogCardId, card])),
    [ownLibraryCards],
  );
  const cardSortLookup = useMemo(
    () =>
      new Map(
        ownLibraryCards.map((card) => [
          card.catalogCardId,
          { ...card, title: displayText(card.catalogCardId, card.title).title },
        ]),
      ),
    [displayText, ownLibraryCards],
  );
  const agendaStatus = useMemo(
    () => deckAgendaStatusForEditor(selectedDeck, cardDetailsById, cardLookup),
    [cardDetailsById, cardLookup, selectedDeck],
  );
  const tableLayout = useMemo(
    () =>
      selectedDeck
        ? normalizeDeckTableLayout(
            selectedDeck,
            cardSortLookup,
            cardDetailsById,
          )
        : null,
    [cardDetailsById, cardSortLookup, selectedDeck],
  );
  const sourceFilteredPlayableCards = useMemo(
    () => filterCatalogCardsByProductSets(ownLibraryCards, builderSetAddons),
    [builderSetAddons, ownLibraryCards],
  );
  const rarityFilteredPlayableCards = useMemo(
    () =>
      filterCatalogCardsByRarity(
        sourceFilteredPlayableCards,
        builderRarityFilter,
      ),
    [builderRarityFilter, sourceFilteredPlayableCards],
  );
  const builderSetCounts = useMemo(
    () => summarizeCatalogProductSets(ownLibraryCards),
    [ownLibraryCards],
  );
  const builderRarityCounts = useMemo(
    () => summarizeCatalogRarityFilters(sourceFilteredPlayableCards),
    [sourceFilteredPlayableCards],
  );
  const builderTypeCounts = useMemo(
    () => summarizeCatalogTypeFilters(rarityFilteredPlayableCards),
    [rarityFilteredPlayableCards],
  );
  const runnerDeckCount = localDecks.filter(
    (deck) => deck.side === "runner",
  ).length;
  const corpDeckCount = localDecks.filter(
    (deck) => deck.side === "corp",
  ).length;
  const filteredLocalDecks = useMemo(
    () =>
      deckSideFilter === "all"
        ? localDecks
        : localDecks.filter((deck) => deck.side === deckSideFilter),
    [deckSideFilter, localDecks],
  );
  const selectedDeckSelectValue =
    selectedDeck &&
    filteredLocalDecks.some((deck) => deck.deckId === selectedDeck.deckId)
      ? selectedDeck.deckId
      : "";
  const visibleTypeFilterGroups = selectedDeck
    ? CATALOG_TYPE_FILTER_GROUPS.filter(
        (group) => group.side === selectedDeck.side,
      )
    : CATALOG_TYPE_FILTER_GROUPS;
  const standardCopyCandidates = useMemo(
    () => standardDecks.filter((deck) => deck.side === standardCopySide),
    [standardCopySide, standardDecks],
  );
  const selectedStandardCopy =
    standardCopyCandidates.find(
      (deck) => deck.standardDeckId === standardCopyDeckId,
    ) ?? standardCopyCandidates[0];
  const selectedPurpose = standardDeckPurpose(
    selectedStandardCopy?.standardDeckId,
    selectedStandardCopy?.version,
  );
  const selectedPurposeLabel = selectedPurpose
    ? selectedPurpose.status === "inferred"
      ? purposeT("proposal", {
          name: purposeT(`shortClasses.${selectedPurpose.primaryClass}`),
        })
      : purposeT(`shortClasses.${selectedPurpose.primaryClass}`)
    : undefined;
  const copySuggestion = (deck: StandardDeck) =>
    t("copySuggestion", {
      name: standardDeckName(deck.standardDeckId, locale),
    });
  const standardCopyName =
    editedCopyName ??
    (selectedStandardCopy ? copySuggestion(selectedStandardCopy) : "");
  const standardCopyGuideControl = selectedStandardCopy
    ? standardDeckGuideControlState({
        source: "snapshot",
        snapshot: {
          deckSnapshotId: selectedStandardCopy.standardDeckId,
          sourceDeckId: selectedStandardCopy.standardDeckId,
          name: selectedStandardCopy.name,
          guideStatus: selectedStandardCopy.guideStatus,
          ...(selectedStandardCopy.guide
            ? { guide: selectedStandardCopy.guide }
            : {}),
        },
      })
    : null;
  const standardDeckCatalogLoading =
    standardDecks.length === 0 &&
    (standardDeckCatalogPhase === "loading" || standardDeckCatalogRefreshing);
  const standardDeckCatalogUnavailable =
    standardDecks.length === 0 && standardDeckCatalogPhase === "error";
  const standardCopyToggleTitle = standardDeckCatalogLoading
    ? t("standardLoading")
    : standardDeckCatalogUnavailable
      ? t("standardError")
      : standardDecks.length === 0
        ? t("noStandardDecks")
        : t("copyStandardHelp");
  const deckBuilderCardGroup = useCallback(
    (card: CatalogDeckCard | null) =>
      card
        ? formatCardTypeLine(card, classification, locale)
        : classification("unknown"),
    [classification, locale],
  );
  const matchesBuilderSearch = useCallback(
    (card: CatalogDeckCard) => {
      if (!builderSearch.trim()) return true;
      const localized = displayText(card.catalogCardId, card.title, card.text);
      // The type line carries the displayed terms, the raw fields the English ones.
      return matchesCardTextSearch(
        builderSearch,
        localized.title,
        localized.rulesText,
        deckBuilderCardGroup(card),
        card.title,
        card.type,
        card.faction,
        ...card.subtypes,
        card.text,
      );
    },
    [builderSearch, deckBuilderCardGroup, displayText],
  );
  const libraryCards = useMemo(() => {
    return rarityFilteredPlayableCards
      .filter((card) => {
        if (
          sealedContext &&
          !sealedLibraryCardVisible(
            sealedContext.origins,
            deckQuantities,
            card.catalogCardId,
            builderOnlyAvailable,
          )
        )
          return false;
        if (builderOnlyInDeck && !deckQuantities.has(card.catalogCardId))
          return false;
        if (!catalogCardMatchesTypeFilters(card, builderTypeFilters))
          return false;
        return matchesBuilderSearch(card);
      })
      .sort(
        deckLibraryComparator<CatalogDeckCard>(
          librarySort,
          deckBuilderCardGroup,
          (card) => displayText(card.catalogCardId, card.title).title,
          locale,
        ),
      );
  }, [
    builderOnlyInDeck,
    builderOnlyAvailable,
    sealedContext,
    builderTypeFilters,
    deckBuilderCardGroup,
    deckQuantities,
    displayText,
    matchesBuilderSearch,
    rarityFilteredPlayableCards,
    librarySort,
    locale,
  ]);
  const searchMatchesHiddenByFilters = useMemo(
    () =>
      builderSearch.trim()
        ? ownLibraryCards.filter(matchesBuilderSearch).length -
          libraryCards.length
        : 0,
    [builderSearch, libraryCards.length, matchesBuilderSearch, ownLibraryCards],
  );
  const deckRows = useMemo(
    () =>
      (selectedDeck?.cards ?? [])
        .map((entry) => ({ entry, card: cardLookup.get(entry.cardId) ?? null }))
        .sort(
          (left, right) =>
            deckBuilderCardGroup(left.card).localeCompare(
              deckBuilderCardGroup(right.card),
            ) ||
            displayText(
              left.entry.cardId,
              left.card?.title ?? String(left.entry.cardId),
            ).title.localeCompare(
              displayText(
                right.entry.cardId,
                right.card?.title ?? String(right.entry.cardId),
              ).title,
            ),
        ),
    [cardLookup, deckBuilderCardGroup, displayText, selectedDeck?.cards],
  );
  const deckTableNumericDetailsReady = useMemo(
    () =>
      (selectedDeck?.cards ?? []).every((entry) =>
        Boolean(cardDetailsById[entry.cardId]),
      ),
    [cardDetailsById, selectedDeck?.cards],
  );
  const tableLibraryColumnCount = Math.max(
    1,
    Math.floor(
      (tableLibraryWidth - 18) / Math.max(70, tableLibraryCardWidth + 12),
    ),
  );
  const selectedTableCardKeySet = useMemo(
    () => new Set(selectedTableCardKeys),
    [selectedTableCardKeys],
  );
  const selectedTableCardIndexes = useMemo(() => {
    const indexes = new Map<string, number>();
    selectedTableCardKeys.forEach((key, index) => indexes.set(key, index + 1));
    return indexes;
  }, [selectedTableCardKeys]);
  const selectedTableCards = useMemo<DeckTableSelectionEntry[]>(() => {
    if (!tableLayout) return [];
    const selectedKeys = new Set(selectedTableCardKeys);
    return [...tableLayout.piles]
      .sort((left, right) => left.order - right.order)
      .flatMap((pile) =>
        [...pile.entries]
          .sort((left, right) => left.order - right.order)
          .filter((entry) =>
            selectedKeys.has(
              deckTableSelectionKey(pile.id, entry.cardId, entry.order),
            ),
          )
          .map((entry) => ({
            pileId: pile.id,
            cardId: entry.cardId,
            order: entry.order,
          })),
      );
  }, [selectedTableCardKeys, tableLayout]);
  const effectiveLibraryOverlapPercent = Math.min(
    sealedContext
      ? (filters.sealedLibraryOverlapPercent ?? tableLibraryOverlapPercent)
      : tableLibraryOverlapPercent,
    libraryOverlapMax,
  );
  const deckTableStyle = useMemo(
    () =>
      ({
        "--deck-table-card-width": `${tableCardWidth}px`,
        "--deck-table-library-width": `${tableLibraryWidth}px`,
        "--deck-table-overlap-offset": `-${Math.round(tableCardWidth * 1.4 * (tableOverlapPercent / 100))}px`,
        "--deck-table-library-card-width": `${tableLibraryCardWidth}px`,
        "--deck-table-library-columns": tableLibraryColumnCount,
        "--deck-table-library-overlap-offset": `${6 - Math.round(tableLibraryCardWidth * 1.4 * (effectiveLibraryOverlapPercent / 100))}px`,
      }) as CSSProperties,
    [
      tableCardWidth,
      tableLibraryCardWidth,
      tableLibraryColumnCount,
      effectiveLibraryOverlapPercent,
      tableLibraryWidth,
      tableOverlapPercent,
    ],
  );
  const tableWidthControlValue =
    DECK_TABLE_LIBRARY_WIDTH_MIN +
    DECK_TABLE_LIBRARY_WIDTH_MAX -
    tableLibraryWidth;
  const currentTableViewSettings = (): DeckTableViewSettings => ({
    cardWidth: tableCardWidth,
    overlapPercent: tableOverlapPercent,
    libraryWidth: tableLibraryWidth,
    libraryCardWidth: tableLibraryCardWidth,
    libraryOverlapPercent: tableLibraryOverlapPercent,
  });
  const rememberTableViewSettings = (nextSettings: DeckTableViewSettings) => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      DECK_TABLE_VIEW_SETTINGS_STORAGE_KEY,
      JSON.stringify(nextSettings),
    );
  };
  const updateTableCardWidthSetting = (value: number) => {
    const next = {
      ...currentTableViewSettings(),
      cardWidth: normalizeSteppedNumber(
        value,
        DECK_TABLE_CARD_WIDTH_DEFAULT,
        DECK_TABLE_CARD_WIDTH_MIN,
        DECK_TABLE_CARD_WIDTH_MAX,
        DECK_TABLE_CARD_WIDTH_STEP,
      ),
    };
    setTableCardWidth(next.cardWidth);
    rememberTableViewSettings(next);
  };
  const updateTableOverlapSetting = (value: number) => {
    const next = {
      ...currentTableViewSettings(),
      overlapPercent: normalizeSteppedNumber(
        value,
        DECK_TABLE_OVERLAP_DEFAULT,
        DECK_TABLE_OVERLAP_MIN,
        DECK_TABLE_OVERLAP_MAX,
        DECK_TABLE_OVERLAP_STEP,
      ),
    };
    setTableOverlapPercent(next.overlapPercent);
    rememberTableViewSettings(next);
  };
  const updateTableLibraryWidthSetting = (value: number) => {
    const next = {
      ...currentTableViewSettings(),
      libraryWidth: normalizeSteppedNumber(
        value,
        DECK_TABLE_LIBRARY_WIDTH_DEFAULT,
        DECK_TABLE_LIBRARY_WIDTH_MIN,
        DECK_TABLE_LIBRARY_WIDTH_MAX,
        DECK_TABLE_LIBRARY_WIDTH_STEP,
      ),
    };
    setTableLibraryWidth(next.libraryWidth);
    rememberTableViewSettings(next);
  };
  const updateTableWidthSetting = (value: number) => {
    updateTableLibraryWidthSetting(
      DECK_TABLE_LIBRARY_WIDTH_MIN + DECK_TABLE_LIBRARY_WIDTH_MAX - value,
    );
  };
  const updateTableLibraryCardWidthSetting = (value: number) => {
    const next = {
      ...currentTableViewSettings(),
      libraryCardWidth: normalizeSteppedNumber(
        value,
        DECK_TABLE_LIBRARY_CARD_WIDTH_DEFAULT,
        DECK_TABLE_LIBRARY_CARD_WIDTH_MIN,
        DECK_TABLE_LIBRARY_CARD_WIDTH_MAX,
        DECK_TABLE_LIBRARY_CARD_WIDTH_STEP,
      ),
    };
    setTableLibraryCardWidth(next.libraryCardWidth);
    rememberTableViewSettings(next);
  };
  const updateTableLibraryOverlapSetting = (value: number) => {
    if (sealedContext) {
      changeFilters({
        sealedLibraryOverlapPercent: normalizeSteppedNumber(
          value,
          DECK_TABLE_LIBRARY_OVERLAP_DEFAULT,
          DECK_TABLE_LIBRARY_OVERLAP_MIN,
          libraryOverlapMax,
          DECK_TABLE_LIBRARY_OVERLAP_STEP,
        ),
      });
      return;
    }
    const next = {
      ...currentTableViewSettings(),
      libraryOverlapPercent: normalizeSteppedNumber(
        value,
        DECK_TABLE_LIBRARY_OVERLAP_DEFAULT,
        DECK_TABLE_LIBRARY_OVERLAP_MIN,
        DECK_TABLE_LIBRARY_OVERLAP_MAX,
        DECK_TABLE_LIBRARY_OVERLAP_STEP,
      ),
    };
    setTableLibraryOverlapPercent(next.libraryOverlapPercent);
    rememberTableViewSettings(next);
  };
  const previewCard =
    (previewCardId ? cardLookup.get(previewCardId) : null) ??
    libraryCards[0] ??
    deckRows[0]?.card ??
    null;
  const previewQuantity = previewCard
    ? (deckQuantities.get(previewCard.catalogCardId) ?? 0)
    : 0;
  useEffect(() => {
    if (!standardDeckPreview) {
      setStandardPreviewDraft(null);
      return;
    }
    setStandardPreviewDraft(editableStandardDeckPreview(standardDeckPreview));
    setDeckEditorMode("table");
    setTableCardMenuKey(null);
    setTableSelectionMode(false);
    setSelectedTableCardKeys([]);
    setTableSelectionAnchor(null);
  }, [standardDeckPreview]);
  useEffect(() => {
    if (
      !openLocalDeckOnTableId ||
      standardDeckPreview ||
      personalSelectedDeck?.deckId !== openLocalDeckOnTableId
    )
      return;
    setDeckEditorMode("table");
    setTableCardMenuKey(null);
    setTableSelectionMode(false);
    setSelectedTableCardKeys([]);
    setTableSelectionAnchor(null);
    onLocalDeckTableOpened?.();
  }, [
    openLocalDeckOnTableId,
    onLocalDeckTableOpened,
    personalSelectedDeck?.deckId,
    standardDeckPreview,
  ]);
  useEffect(() => {
    if (
      !selectedDeck ||
      deckSideFilter === "all" ||
      selectedDeck.side === deckSideFilter
    )
      return;
    changeFilters({ deckSide: selectedDeck.side });
  }, [changeFilters, deckSideFilter, selectedDeck?.side]);
  useEffect(() => {
    if (
      builderRarityFilter === "all" ||
      builderRarityCounts[builderRarityFilter] > 0
    )
      return;
    changeFilters({ rarity: "all" });
  }, [builderRarityCounts, builderRarityFilter, changeFilters]);
  useEffect(() => {
    setTableSelectionMode(false);
    setSelectedTableCardKeys([]);
    setTableSelectionAnchor(null);
  }, [deckEditorMode, selectedDeck?.deckId]);
  useEffect(() => {
    const settings = parseDeckTableViewSettings(
      readLocalStorage(DECK_TABLE_VIEW_SETTINGS_STORAGE_KEY),
    );
    setTableCardWidth(settings.cardWidth);
    setTableOverlapPercent(settings.overlapPercent);
    setTableLibraryWidth(settings.libraryWidth);
    setTableLibraryCardWidth(settings.libraryCardWidth);
    setTableLibraryOverlapPercent(settings.libraryOverlapPercent);
    setTableViewSettingsLoaded(true);
  }, []);
  useEffect(() => {
    if (!tableViewSettingsLoaded) return;
    window.localStorage.setItem(
      DECK_TABLE_VIEW_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        cardWidth: tableCardWidth,
        overlapPercent: tableOverlapPercent,
        libraryWidth: tableLibraryWidth,
        libraryCardWidth: tableLibraryCardWidth,
        libraryOverlapPercent: tableLibraryOverlapPercent,
      }),
    );
  }, [
    tableViewSettingsLoaded,
    tableCardWidth,
    tableOverlapPercent,
    tableLibraryWidth,
    tableLibraryCardWidth,
    tableLibraryOverlapPercent,
  ]);
  const handleDeckSideFilter = (nextFilter: DeckSideFilter) => {
    changeFilters({ deckSide: nextFilter });
    const candidates =
      nextFilter === "all"
        ? localDecks
        : localDecks.filter((deck) => deck.side === nextFilter);
    if (
      selectedDeck &&
      candidates.some((deck) => deck.deckId === selectedDeck.deckId)
    )
      return;
    onSelectDeck(candidates[0]?.deckId ?? "");
  };
  const createBlankDeck = (side: Side) => {
    if (sealedContext && !sealedContext.requiredSides.includes(side)) return;
    changeFilters({ deckSide: side });
    onCreateEmpty(side);
  };
  const toggleStandardCopy = () => {
    if (standardCopyOpen) {
      setStandardCopyOpen(false);
      setStandardCopyGuideOpen(false);
      return;
    }
    const first =
      standardDecks.find((deck) => deck.side === "runner") ?? standardDecks[0];
    if (!first) return;
    setStandardCopySide(first.side);
    setStandardCopyDeckId(first.standardDeckId);
    setEditedCopyName(undefined);
    setStandardCopyOpen(true);
  };
  const selectStandardCopySide = (side: Side) => {
    const first = standardDecks.find((deck) => deck.side === side);
    setStandardCopySide(side);
    setStandardCopyDeckId(first?.standardDeckId ?? "");
    setEditedCopyName(undefined);
    setStandardCopyGuideOpen(false);
  };
  const selectStandardCopyDeck = (deckId: string) => {
    setStandardCopyDeckId(deckId);
    setEditedCopyName(undefined);
    setStandardCopyGuideOpen(false);
  };
  const submitStandardCopy = () => {
    if (!selectedStandardCopy || !onCopyStandard || !standardCopyName.trim())
      return;
    void onCopyStandard(selectedStandardCopy, standardCopyName.trim()).then(
      (copied) => {
        if (copied) {
          setStandardCopyOpen(false);
          setStandardCopyGuideOpen(false);
        }
      },
    );
  };
  const copyStandardPreviewAsOwnDeck = () => {
    if (!standardDeckPreview || !standardPreviewDraft || !onCopyStandard)
      return;
    void onCopyStandard(
      standardDeckPreview,
      copySuggestion(standardDeckPreview),
      standardPreviewDraft,
    ).then((copied) => {
      if (copied) onStandardDeckPreviewCopied?.();
    });
  };
  const setVisibleBuilderTypes = (selected: boolean) => {
    const next = { ...builderTypeFilters };
    for (const group of visibleTypeFilterGroups) {
      for (const type of group.filters) next[type] = selected;
    }
    changeFilters({ types: next });
  };
  const clearTableSelection = () => {
    setSelectedTableCardKeys([]);
    setTableSelectionAnchor(null);
  };
  const toggleTableSelectionMode = () => {
    if (tableSelectionMode) clearTableSelection();
    setTableSelectionMode((current) => !current);
  };
  const toggleTableCardSelection = (
    pileId: string,
    entry: DeckTableLayoutEntry,
  ) => {
    const key = deckTableSelectionKey(pileId, entry.cardId, entry.order);
    setSelectedTableCardKeys((current) =>
      current.includes(key)
        ? current.filter((candidate) => candidate !== key)
        : [...current, key],
    );
    setTableSelectionAnchor({ pileId, order: entry.order });
  };
  const selectTableCardRange = (pileId: string, order: number) => {
    if (!tableLayout) return;
    const pile = tableLayout.piles.find((candidate) => candidate.id === pileId);
    if (!pile) return;
    const anchorOrder =
      tableSelectionAnchor?.pileId === pileId
        ? tableSelectionAnchor.order
        : order;
    const lower = Math.min(anchorOrder, order);
    const upper = Math.max(anchorOrder, order);
    const rangeKeys = pile.entries
      .filter((entry) => entry.order >= lower && entry.order <= upper)
      .map((entry) =>
        deckTableSelectionKey(pile.id, entry.cardId, entry.order),
      );
    setSelectedTableCardKeys((current) => [
      ...new Set([...current, ...rangeKeys]),
    ]);
    setTableSelectionAnchor({ pileId, order });
  };
  const toggleTablePileSelection = (pileId: string) => {
    if (!tableLayout) return;
    const pile = tableLayout.piles.find((candidate) => candidate.id === pileId);
    if (!pile) return;
    const pileKeys = pile.entries.map((entry) =>
      deckTableSelectionKey(pile.id, entry.cardId, entry.order),
    );
    const selectedKeys = new Set(selectedTableCardKeys);
    const allSelected =
      pileKeys.length > 0 && pileKeys.every((key) => selectedKeys.has(key));
    setTableSelectionMode(true);
    setSelectedTableCardKeys((current) =>
      allSelected
        ? current.filter((key) => !pileKeys.includes(key))
        : [...new Set([...current, ...pileKeys])],
    );
    setTableSelectionAnchor(
      pile.entries[0] ? { pileId, order: pile.entries[0].order } : null,
    );
  };
  const handleTableCardClick = (
    event: ReactMouseEvent<HTMLElement>,
    pileId: string,
    entry: DeckTableLayoutEntry,
  ) => {
    event.stopPropagation();
    const shouldSelect =
      tableSelectionMode || event.ctrlKey || event.metaKey || event.shiftKey;
    if (!shouldSelect) {
      setPreviewCardId(entry.cardId);
      return;
    }
    event.preventDefault();
    setTableCardMenuKey(null);
    setTableSelectionMode(true);
    if (event.shiftKey) selectTableCardRange(pileId, entry.order);
    else toggleTableCardSelection(pileId, entry);
  };
  const updateTableLayout = (nextLayout: DeckTableLayout) => {
    if (!selectedDeck) return;
    onUpdateDeck({
      ...selectedDeck,
      tableLayout: nextLayout,
      cards: deckCardsFromTableLayout(nextLayout),
    });
  };
  const addTableCardToPile = (
    cardId: CardDefinitionId,
    pileId: string,
    targetOrder?: number,
  ) => {
    if (
      !tableLayout ||
      (sealedContext &&
        sealedAvailableCopies(sealedContext.origins, deckQuantities, cardId) <
          1)
    )
      return;
    clearTableSelection();
    const nextLayout: DeckTableLayout = {
      ...tableLayout,
      piles: tableLayout.piles.map((pile) => {
        if (pile.id !== pileId) return pile;
        return applyDeckTablePileSort(
          {
            ...pile,
            entries: insertDeckTableEntry(
              pile.entries,
              { cardId, quantity: 1, order: pile.entries.length },
              targetOrder,
            ),
          },
          cardSortLookup,
          cardDetailsById,
        );
      }),
    };
    updateTableLayout(nextLayout);
  };
  const moveTableCardsToPile = (
    cards: DeckTableSelectionEntry[],
    targetPileId: string,
    targetOrder?: number,
  ) => {
    if (!tableLayout) return;
    const existingEntries = new Map<string, DeckTableLayoutEntry>();
    for (const pile of tableLayout.piles) {
      for (const entry of pile.entries)
        existingEntries.set(
          deckTableSelectionKey(pile.id, entry.cardId, entry.order),
          entry,
        );
    }
    const seenKeys = new Set<string>();
    const movingEntries = cards
      .map((card) => {
        const key = deckTableSelectionKey(card.pileId, card.cardId, card.order);
        if (seenKeys.has(key)) return null;
        seenKeys.add(key);
        const entry = existingEntries.get(key);
        return entry ? { ...entry, order: card.order } : null;
      })
      .filter((entry): entry is DeckTableLayoutEntry => entry !== null);
    if (movingEntries.length === 0) return;
    const nextLayout: DeckTableLayout = {
      ...tableLayout,
      piles: tableLayout.piles.map((pile) => {
        const entriesWithoutMoved = pile.entries.filter(
          (entry) =>
            !seenKeys.has(
              deckTableSelectionKey(pile.id, entry.cardId, entry.order),
            ),
        );
        if (pile.id !== targetPileId)
          return applyDeckTablePileSort(
            { ...pile, entries: reorderDeckTableEntries(entriesWithoutMoved) },
            cardSortLookup,
            cardDetailsById,
          );
        return applyDeckTablePileSort(
          {
            ...pile,
            entries: insertDeckTableEntries(
              entriesWithoutMoved,
              movingEntries,
              targetOrder,
            ),
          },
          cardSortLookup,
          cardDetailsById,
        );
      }),
    };
    clearTableSelection();
    updateTableLayout(nextLayout);
  };
  const moveTableCardToPile = (
    cardId: CardDefinitionId,
    sourcePileId: string,
    targetPileId: string,
    quantity = 1,
    sourceOrder?: number,
    targetOrder?: number,
  ) => {
    if (!tableLayout) return;
    const sourcePile = tableLayout.piles.find(
      (pile) => pile.id === sourcePileId,
    );
    const sourceEntryIndex =
      sourcePile?.entries.findIndex(
        (entry) =>
          entry.cardId === cardId &&
          (sourceOrder === undefined || entry.order === sourceOrder),
      ) ?? -1;
    const sourceEntry =
      sourceEntryIndex >= 0 ? sourcePile?.entries[sourceEntryIndex] : undefined;
    if (!sourceEntry) return;
    const moveQuantity = Math.min(
      sourceEntry.quantity,
      Math.max(1, Math.floor(quantity)),
    );
    if (sourcePileId === targetPileId && sourceEntry.order === targetOrder)
      return;
    const nextLayout: DeckTableLayout = {
      ...tableLayout,
      piles: tableLayout.piles.map((pile) => {
        if (pile.id === sourcePileId) {
          const entriesWithoutMoved = pile.entries
            .map((entry, index) =>
              index === sourceEntryIndex
                ? { ...entry, quantity: entry.quantity - moveQuantity }
                : entry,
            )
            .filter((entry) => entry.quantity > 0);
          if (sourcePileId === targetPileId) {
            return applyDeckTablePileSort(
              {
                ...pile,
                entries: insertDeckTableEntry(
                  entriesWithoutMoved,
                  { ...sourceEntry, quantity: moveQuantity },
                  targetOrder,
                ),
              },
              cardSortLookup,
              cardDetailsById,
            );
          }
          return applyDeckTablePileSort(
            {
              ...pile,
              entries: reorderDeckTableEntries(entriesWithoutMoved),
            },
            cardSortLookup,
            cardDetailsById,
          );
        }
        if (pile.id === targetPileId) {
          return applyDeckTablePileSort(
            {
              ...pile,
              entries: insertDeckTableEntry(
                pile.entries,
                { ...sourceEntry, quantity: moveQuantity },
                targetOrder,
              ),
            },
            cardSortLookup,
            cardDetailsById,
          );
        }
        return pile;
      }),
    };
    clearTableSelection();
    updateTableLayout(nextLayout);
  };
  const duplicateTableCard = (
    pileId: string,
    cardId: CardDefinitionId,
    sourceOrder: number,
    copiesToAdd: number,
  ) => {
    if (!tableLayout) return;
    const nextCopies = Math.max(0, Math.floor(copiesToAdd));
    if (
      nextCopies <= 0 ||
      (sealedContext &&
        sealedAvailableCopies(sealedContext.origins, deckQuantities, cardId) <
          nextCopies)
    ) {
      setTableCardMenuKey(null);
      return;
    }
    const nextLayout: DeckTableLayout = {
      ...tableLayout,
      piles: tableLayout.piles.map((pile) => {
        if (pile.id !== pileId) return pile;
        let entries = pile.entries;
        const sourceEntry = pile.entries.find(
          (entry) => entry.cardId === cardId && entry.order === sourceOrder,
        );
        if (!sourceEntry) return pile;
        for (let copy = 0; copy < nextCopies; copy += 1) {
          entries = insertDeckTableEntry(
            entries,
            { ...sourceEntry, quantity: 1 },
            sourceOrder + copy + 1,
          );
        }
        return applyDeckTablePileSort(
          { ...pile, entries },
          cardSortLookup,
          cardDetailsById,
        );
      }),
    };
    setTableCardMenuKey(null);
    clearTableSelection();
    updateTableLayout(nextLayout);
  };
  const removeTableCardFromPile = (
    pileId: string,
    cardId: CardDefinitionId,
    sourceOrder: number,
  ) => {
    if (!tableLayout) return;
    setTableCardMenuKey(null);
    clearTableSelection();
    updateTableLayout({
      ...tableLayout,
      piles: tableLayout.piles.map((pile) =>
        pile.id === pileId
          ? applyDeckTablePileSort(
              {
                ...pile,
                entries: reorderDeckTableEntries(
                  pile.entries.filter(
                    (entry) =>
                      !(entry.cardId === cardId && entry.order === sourceOrder),
                  ),
                ),
              },
              cardSortLookup,
              cardDetailsById,
            )
          : pile,
      ),
    });
  };
  const renameTablePile = (pileId: string, name: string) => {
    if (!tableLayout) return;
    updateTableLayout({
      ...tableLayout,
      piles: tableLayout.piles.map((pile) =>
        pile.id === pileId ? { ...pile, name: name.slice(0, 40) } : pile,
      ),
    });
  };
  const setTablePileNamesVisible = (visible: boolean) => {
    if (!tableLayout) return;
    updateTableLayout({ ...tableLayout, showPileNames: visible });
  };
  const setTablePileCount = (pileCount: number) => {
    if (!tableLayout || !selectedDeck) return;
    const nextCount = Math.min(
      MAX_DECK_TABLE_PILE_COUNT,
      Math.max(MIN_DECK_TABLE_PILE_COUNT, Math.floor(pileCount)),
    );
    if (nextCount === tableLayout.piles.length) return;
    clearTableSelection();
    const orderedPiles = [...tableLayout.piles].sort(
      (left, right) => left.order - right.order,
    );
    let nextPiles: DeckTablePile[];
    if (nextCount > orderedPiles.length) {
      nextPiles = [
        ...orderedPiles,
        ...Array.from(
          { length: nextCount - orderedPiles.length },
          (_, offset) => {
            const index = orderedPiles.length + offset;
            return {
              id: `pile-${index + 1}`,
              name: defaultDeckTablePileName(selectedDeck.side, index),
              order: index,
              sortMode: "free" as DeckTablePileSortMode,
              entries: [],
            };
          },
        ),
      ];
    } else {
      nextPiles = orderedPiles.slice(0, nextCount);
      const removedEntries = orderedPiles
        .slice(nextCount)
        .flatMap((pile) => pile.entries);
      if (removedEntries.length > 0) {
        const targetPile = nextPiles[nextPiles.length - 1]!;
        nextPiles[nextPiles.length - 1] = {
          ...targetPile,
          entries: reorderDeckTableEntries([
            ...targetPile.entries,
            ...removedEntries,
          ]),
        };
      }
    }
    updateTableLayout({
      ...tableLayout,
      piles: nextPiles.map((pile, order) =>
        applyDeckTablePileSort(
          { ...pile, order, entries: reorderDeckTableEntries(pile.entries) },
          cardSortLookup,
          cardDetailsById,
        ),
      ),
    });
  };
  const setTablePileSortMode = (
    pileId: string,
    sortMode: DeckTablePileSortMode,
  ) => {
    if (!tableLayout) return;
    clearTableSelection();
    updateTableLayout({
      ...tableLayout,
      piles: tableLayout.piles.map((pile) =>
        pile.id === pileId
          ? applyDeckTablePileSort(
              { ...pile, sortMode },
              cardSortLookup,
              cardDetailsById,
            )
          : pile,
      ),
    });
  };
  const moveTablePile = (sourcePileId: string, targetPileId: string) => {
    if (!tableLayout || sourcePileId === targetPileId) return;
    const orderedPiles = [...tableLayout.piles].sort(
      (left, right) => left.order - right.order,
    );
    const sourceIndex = orderedPiles.findIndex(
      (pile) => pile.id === sourcePileId,
    );
    const targetIndex = orderedPiles.findIndex(
      (pile) => pile.id === targetPileId,
    );
    if (sourceIndex < 0 || targetIndex < 0) return;
    const [movedPile] = orderedPiles.splice(sourceIndex, 1);
    if (!movedPile) return;
    orderedPiles.splice(targetIndex, 0, movedPile);
    updateTableLayout({
      ...tableLayout,
      piles: orderedPiles.map((pile, order) => ({ ...pile, order })),
    });
  };
  const insertTablePileAt = (targetPileId: string) => {
    if (
      !tableLayout ||
      !selectedDeck ||
      tableLayout.piles.length >= MAX_DECK_TABLE_PILE_COUNT
    )
      return;
    const orderedPiles = [...tableLayout.piles].sort(
      (left, right) => left.order - right.order,
    );
    const targetIndex = orderedPiles.findIndex(
      (pile) => pile.id === targetPileId,
    );
    if (targetIndex < 0) return;
    const existingPileIds = new Set(orderedPiles.map((pile) => pile.id));
    let nextPileNumber = orderedPiles.length + 1;
    while (existingPileIds.has(`pile-${nextPileNumber}`)) nextPileNumber += 1;
    orderedPiles.splice(targetIndex, 0, {
      id: `pile-${nextPileNumber}`,
      name: t("freePile"),
      order: targetIndex,
      sortMode: "free",
      entries: [],
    });
    clearTableSelection();
    updateTableLayout({
      ...tableLayout,
      piles: orderedPiles.map((pile, order) => ({
        ...pile,
        order,
        entries: reorderDeckTableEntries(pile.entries),
      })),
    });
  };
  const arrangeTableDeck = (mode: DeckTableArrangeMode) => {
    if (!tableLayout || !selectedDeck) return;
    clearTableSelection();
    if (mode === "type") {
      updateTableLayout(
        distributeDeckTableByType(
          tableLayout,
          selectedDeck.side,
          cardSortLookup,
          cardDetailsById,
        ),
      );
      return;
    }
    if (mode === "install-piles") {
      if (!deckTableNumericDetailsReady) return;
      updateTableLayout(
        distributeDeckTableByInstallCost(
          tableLayout,
          selectedDeck.side,
          cardSortLookup,
          cardDetailsById,
        ),
      );
      return;
    }
    updateTableLayout({
      ...tableLayout,
      piles: tableLayout.piles.map((pile) =>
        applyDeckTablePileSort(
          { ...pile, sortMode: mode },
          cardSortLookup,
          cardDetailsById,
        ),
      ),
    });
  };
  const handleTableDrop = (
    event: ReactDragEvent<HTMLElement>,
    pileId: string,
    targetOrder?: number,
  ) => {
    event.preventDefault();
    const pilePayloadText = event.dataTransfer.getData(
      "application/x-netgrid-pile",
    );
    if (pilePayloadText) {
      try {
        const payload = JSON.parse(pilePayloadText) as { pileId?: string };
        if (payload.pileId) moveTablePile(payload.pileId, pileId);
      } catch {
        return;
      }
      return;
    }
    const payloadText = event.dataTransfer.getData(
      "application/x-netgrid-card",
    );
    if (!payloadText) return;
    try {
      const payload = JSON.parse(payloadText) as {
        cards?: DeckTableSelectionEntry[];
        cardId?: CardDefinitionId;
        sourcePileId?: string;
        quantity?: number;
        sourceOrder?: number;
      };
      if (payload.cards?.length)
        moveTableCardsToPile(payload.cards, pileId, targetOrder);
      else if (payload.cardId && payload.sourcePileId)
        moveTableCardToPile(
          payload.cardId,
          payload.sourcePileId,
          pileId,
          payload.quantity,
          payload.sourceOrder,
          targetOrder,
        );
      else if (payload.cardId)
        addTableCardToPile(payload.cardId, pileId, targetOrder);
    } catch {
      return;
    }
  };
  const deckSets =
    selectedDeck && catalogStatus === "ready" ? (
      <DeckSetSummary
        cards={selectedDeck.cards}
        cardDetailsById={cardDetailsById}
      />
    ) : null;
  const deckIconPicker =
    selectedDeck && !standardPreviewActive && !sealedContext?.readOnly ? (
      <DeckIconPicker
        key={selectedDeck.deckId}
        id={deckIconFor(selectedDeck.deckId, selectedDeck.iconId)}
        name={selectedDeck.name}
        onChange={(iconId) => onUpdateDeck({ ...selectedDeck, iconId })}
      />
    ) : null;
  const deckManagementPanel = (
    <section className={`deckPickerPanel ${deckPickerOpen ? "" : "collapsed"}`}>
      <div className="deckPickerHeader">
        <div>
          <h3>{sealedContext ? sealedT("statusDrafts") : t("myDecks")}</h3>
          <p className="meta">
            {t("deckSummary", {
              count: localDecks.length,
              runner: runnerDeckCount,
              corp: corpDeckCount,
            })}
          </p>
        </div>
        <button
          className="button iconOnly"
          type="button"
          aria-expanded={deckPickerOpen}
          aria-label={
            deckPickerOpen ? t("collapseDeckArea") : t("expandDeckArea")
          }
          title={deckPickerOpen ? t("collapseDeckArea") : t("expandDeckArea")}
          onClick={() => setDeckPickerOpen((current) => !current)}
        >
          {deckPickerOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>
      {deckPickerOpen ? (
        <>
          <p
            className="meta deckStorageMeta"
            title={storagePath || t("deckStorage")}
          >
            {t("deckStorageStatus", {
              status: storagePath ? t("active") : t("loading"),
            })}
          </p>
          <div className="deckCreateActions">
            <button
              className="button deckRunner"
              onClick={() => createBlankDeck("runner")}
              disabled={
                !libraryReady ||
                (sealedContext !== undefined &&
                  !sealedContext.requiredSides.includes("runner"))
              }
            >
              <Plus size={15} />
              {t("newRunnerDeck")}
            </button>
            <button
              className="button deckCorp"
              onClick={() => createBlankDeck("corp")}
              disabled={
                !libraryReady ||
                (sealedContext !== undefined &&
                  !sealedContext.requiredSides.includes("corp"))
              }
            >
              <Plus size={15} />
              {t("newCorpDeck")}
            </button>
            <button
              className={`button ${importOpen ? "primary" : ""}`}
              onClick={() => setImportOpen((current) => !current)}
              type="button"
              aria-expanded={importOpen}
            >
              <Upload size={15} />
              Import
            </button>
            {onCopyStandard ? (
              <button
                className={`button deckStandardCopyToggle ${standardCopyOpen ? "primary" : ""}`}
                onClick={toggleStandardCopy}
                type="button"
                aria-expanded={standardCopyOpen}
                disabled={standardDecks.length === 0}
                title={standardCopyToggleTitle}
              >
                <CopyPlus size={15} />
                {standardDeckCatalogLoading
                  ? t("standardLoading")
                  : t("copyStandard")}
              </button>
            ) : null}
          </div>
          {onCopyStandard && standardDeckCatalogUnavailable ? (
            <div className="deckStandardCopyStatus" role="status">
              <span>{t("standardErrorSentence")}</span>
              {onReloadStandardDecks ? (
                <button
                  className="button"
                  type="button"
                  onClick={onReloadStandardDecks}
                  disabled={standardDeckCatalogRefreshing}
                >
                  {t("retry")}
                </button>
              ) : null}
            </div>
          ) : null}
          {importOpen ? (
            <div className="deckImportBox deckImportInline">
              <h3>{t("importDeck")}</h3>
              <textarea
                className="deckTextArea"
                value={importText}
                onChange={(event) => onImportText(event.target.value)}
                placeholder='{"schemaVersion":"editable-deck-v0.6","deck":...}'
              />
              <button
                className="button wide"
                onClick={onImport}
                disabled={!libraryReady || !importText.trim()}
              >
                <Upload size={15} />
                {t("import")}
              </button>
            </div>
          ) : null}
          {standardCopyOpen ? (
            <div className="deckImportBox deckImportInline deckStandardCopyInline">
              <h3>{t("copyStandard")}</h3>
              <p className="meta">{t("copyStandardDescription")}</p>
              <div className="deckFormGrid">
                <label>
                  {t("side")}
                  <select
                    value={standardCopySide}
                    onChange={(event) =>
                      selectStandardCopySide(event.target.value as Side)
                    }
                  >
                    <option value="runner">Runner</option>
                    <option value="corp">{t("corp")}</option>
                  </select>
                </label>
                <label>
                  {selectedStandardCopy && (
                    <DeckIcon
                      id={deckIconFor(selectedStandardCopy.standardDeckId)}
                    />
                  )}{" "}
                  <DeckPurposeInline
                    text={t("standardDeck")}
                    purpose={selectedPurposeLabel}
                  />
                  <select
                    aria-description={selectedPurposeLabel}
                    value={selectedStandardCopy?.standardDeckId ?? ""}
                    onChange={(event) =>
                      selectStandardCopyDeck(event.target.value)
                    }
                  >
                    {standardCopyCandidates.map((deck) => (
                      <option
                        key={deck.standardDeckId}
                        value={deck.standardDeckId}
                      >
                        {standardDeckName(deck.standardDeckId, locale)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("copyName")}
                  <input
                    value={standardCopyName}
                    onChange={(event) => setEditedCopyName(event.target.value)}
                  />
                </label>
              </div>
              <div className="deckActions">
                {selectedStandardCopy ? (
                  <DeckPerformanceButton
                    standard
                    id={selectedStandardCopy.standardDeckId}
                    key={selectedStandardCopy.standardDeckId}
                  />
                ) : null}
                {standardCopyGuideControl ? (
                  <button
                    className={`button deckGuideButton status-${standardCopyGuideControl.status}`}
                    type="button"
                    disabled={standardCopyGuideControl.disabled}
                    title={t(`guide.${standardCopyGuideControl.status}`)}
                    onClick={() => setStandardCopyGuideOpen(true)}
                  >
                    <BookOpen size={15} />
                    {t(`guide.${standardCopyGuideControl.status}`)}
                  </button>
                ) : null}
                <button
                  className="button primary"
                  onClick={submitStandardCopy}
                  disabled={
                    !libraryReady ||
                    !selectedStandardCopy ||
                    !standardCopyName.trim() ||
                    standardCopyBusy
                  }
                  type="button"
                >
                  <CopyPlus size={15} />
                  {t("copy")}
                </button>
                <button
                  className="button"
                  onClick={() => {
                    setStandardCopyOpen(false);
                    setStandardCopyGuideOpen(false);
                  }}
                  disabled={standardCopyBusy}
                  type="button"
                >
                  {t("cancel")}
                </button>
              </div>
              {standardCopyGuideOpen &&
              standardCopyGuideControl?.guide &&
              selectedStandardCopy ? (
                <StandardDeckGuideDialog
                  side={selectedStandardCopy.side}
                  guide={standardCopyGuideControl.guide}
                  onDismiss={() => setStandardCopyGuideOpen(false)}
                />
              ) : null}
            </div>
          ) : null}
          <div className="deckDisplayRow">
            <div>
              <span className="settingsTitle">{t("display")}</span>
              <span className="meta">
                {t("decksInSelection", { count: filteredLocalDecks.length })}
              </span>
            </div>
            <div
              className="segmented deckSideFilter"
              role="group"
              aria-label={t("showDeckSide")}
            >
              <button
                className={deckSideFilter === "all" ? "active" : ""}
                onClick={() => handleDeckSideFilter("all")}
                type="button"
                aria-pressed={deckSideFilter === "all"}
              >
                {t("all")}
              </button>
              <button
                className={
                  deckSideFilter === "runner" ? "active runner" : "runner"
                }
                onClick={() => handleDeckSideFilter("runner")}
                type="button"
                aria-pressed={deckSideFilter === "runner"}
              >
                Runner
              </button>
              <button
                className={deckSideFilter === "corp" ? "active corp" : "corp"}
                onClick={() => handleDeckSideFilter("corp")}
                type="button"
                aria-pressed={deckSideFilter === "corp"}
              >
                {t("corp")}
              </button>
            </div>
          </div>
          <div className="deckSelectGrid">
            <label>
              {selectedDeckSelectValue && selectedDeck && (
                <DeckIcon
                  id={deckIconFor(selectedDeck.deckId, selectedDeck.iconId)}
                />
              )}{" "}
              {t("showDeck")}
              <select
                value={selectedDeckSelectValue}
                onChange={(event) => onSelectDeck(event.target.value)}
                disabled={filteredLocalDecks.length === 0}
              >
                <option value="">{t("noDeckSelected")}</option>
                {filteredLocalDecks.map((deck) => (
                  <option value={deck.deckId} key={deck.deckId}>
                    {t(`sideValue.${deck.side}`)} · {deck.name}{" "}
                    {formatComparison
                      .reportsFor(deck)
                      ?.filter((report) => report.formatLegal)
                      .map(
                        (report) =>
                          RULES_FORMAT_PRESENTATION[report.rulesFormatId]
                            .symbol,
                      )
                      .join(" ")}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      ) : null}
    </section>
  );
  const libraryViewOpen = Boolean(selectedDeck) && openPanel === "view";
  const builderFiltersOpen = Boolean(selectedDeck) && openPanel === "filters";
  const libraryActions = (
    <div className="deckLibraryHeaderActions">
      <button
        className={`deckLibraryFilterButton ${libraryViewOpen ? "active" : ""}`}
        type="button"
        disabled={!selectedDeck}
        data-testid="deck-library-view-toggle"
        onClick={() =>
          changeFilters({
            openPanel: libraryViewOpen ? null : "view",
          })
        }
        aria-expanded={libraryViewOpen}
      >
        <SlidersHorizontal size={14} />
        {t("view")}
      </button>
      <button
        className={`deckLibraryFilterButton ${builderFiltersOpen ? "active" : ""}`}
        type="button"
        disabled={!selectedDeck}
        data-testid="deck-library-filter-toggle"
        onClick={() =>
          changeFilters({
            openPanel: builderFiltersOpen ? null : "filters",
          })
        }
        aria-expanded={builderFiltersOpen}
      >
        <ListFilter size={14} />
        {t("filter")}
      </button>
    </div>
  );
  const workspace = (
    <section
      className={`deckPanel panel ${sealedContext ? "sealedDeckPanel" : ""}`}
    >
      <div className="deckWorkspace">
        <div className="deckEditor">
          {selectedDeck ? (
            <>
              {standardPreviewActive && standardDeckPreview ? (
                <div className="deckStandardPreviewNotice" role="status">
                  <div>
                    <strong>
                      <DeckIcon
                        id={deckIconFor(standardDeckPreview.standardDeckId)}
                      />{" "}
                      {t("standardPreviewTitle")}
                    </strong>
                    <span>
                      {onCopyStandard
                        ? t("standardPreviewDescription")
                        : t("standardPreviewAccountRequired")}
                    </span>
                  </div>
                  <div className="deckStandardPreviewActions">
                    <DeckPerformanceButton
                      standard
                      id={standardDeckPreview.standardDeckId}
                      key={standardDeckPreview.standardDeckId}
                    />
                    {onCopyStandard ? (
                      <button
                        className="button primary"
                        type="button"
                        disabled={!libraryReady || standardCopyBusy}
                        onClick={copyStandardPreviewAsOwnDeck}
                      >
                        <CopyPlus size={15} />
                        {tableT("copyAsOwn")}
                      </button>
                    ) : null}
                    <button
                      className="button"
                      type="button"
                      onClick={() => onCloseStandardDeckPreview?.()}
                    >
                      {tableT("backToMatchStart")}
                    </button>
                  </div>
                </div>
              ) : null}
              <div
                className={`deckBuilderGrid ${deckEditorMode === "table" ? "deckBuilderGridTableMode" : ""} ${standardPreviewActive ? "deckBuilderGridStandardPreview" : ""}`}
                style={deckEditorMode === "table" ? deckTableStyle : undefined}
              >
                {deckEditorMode === "table" ? null : (
                  <aside className="deckPreviewColumn">
                    {deckManagementPanel}
                    {previewCard ? (
                      <DeckBuilderPreview
                        card={previewCard}
                        detail={previewCard}
                        quantity={previewQuantity}
                        readOnly={Boolean(sealedContext?.readOnly)}
                        poolOrigin={
                          sealedContext?.origins[previewCard.catalogCardId]
                        }
                        onAdd={() =>
                          onUpdateQuantity(
                            previewCard.catalogCardId,
                            previewQuantity + 1,
                          )
                        }
                        onRemove={() =>
                          onUpdateQuantity(
                            previewCard.catalogCardId,
                            previewQuantity - 1,
                          )
                        }
                      />
                    ) : (
                      <p className="meta deckEmpty">{t("selectPreviewCard")}</p>
                    )}
                  </aside>
                )}
                <section
                  className={`deckLibraryPanel ${deckEditorMode === "table" ? "deckTableLibraryPanel" : ""}`}
                >
                  <div className="deckBuilderPanelHeader">
                    <div>
                      <h3>{t("cardLibrary")}</h3>
                      <p className="meta">
                        {t("librarySummary", {
                          visible: libraryCards.length,
                          total: rarityFilteredPlayableCards.length,
                          side: t(`sideValue.${selectedDeck.side}`),
                        })}
                      </p>
                    </div>
                    {libraryActions}
                  </div>
                  <div
                    className="deckLibraryOptions"
                    role="group"
                    aria-label={t("libraryView")}
                    hidden={!libraryViewOpen}
                  >
                    <label className="deckLibrarySort">
                      {t("librarySortLabel")}
                      <select
                        data-testid="deck-library-sort"
                        value={librarySort}
                        onChange={(event) => {
                          const value = event.currentTarget.value;
                          if (isDeckLibrarySortMode(value))
                            changeFilters({ librarySort: value });
                        }}
                      >
                        {DECK_LIBRARY_SORT_MODES.map((sort) => (
                          <option value={sort} key={sort}>
                            {t(`librarySort.${sort}`)}
                          </option>
                        ))}
                      </select>
                      {librarySort !== "group-title" ? (
                        <small className="meta">
                          {t("libraryCostSortHelp")}
                        </small>
                      ) : null}
                    </label>
                    {deckEditorMode === "table" ? (
                      <div className="deckTableLibraryControls">
                        <label>
                          <span>{t("cardSize")}</span>
                          <input
                            min={DECK_TABLE_LIBRARY_CARD_WIDTH_MIN}
                            max={DECK_TABLE_LIBRARY_CARD_WIDTH_MAX}
                            step={DECK_TABLE_LIBRARY_CARD_WIDTH_STEP}
                            type="range"
                            value={tableLibraryCardWidth}
                            onChange={(event) =>
                              updateTableLibraryCardWidthSetting(
                                Number(event.target.value),
                              )
                            }
                          />
                        </label>
                        <label>
                          <span>{t("overlap")}</span>
                          <input
                            min={DECK_TABLE_LIBRARY_OVERLAP_MIN}
                            max={libraryOverlapMax}
                            step={DECK_TABLE_LIBRARY_OVERLAP_STEP}
                            type="range"
                            value={effectiveLibraryOverlapPercent}
                            onChange={(event) =>
                              updateTableLibraryOverlapSetting(
                                Number(event.target.value),
                              )
                            }
                          />
                        </label>
                      </div>
                    ) : null}
                  </div>
                  <div
                    className="deckLibraryOptions"
                    role="group"
                    aria-label={t("filter")}
                    hidden={!builderFiltersOpen}
                  >
                    <label className="deckBuilderSearch">
                      {t("search")}
                      <span className="deckSearchInputWrap">
                        <input
                          value={builderSearch}
                          onChange={(event) =>
                            changeFilters({ search: event.target.value })
                          }
                          placeholder={t("searchPlaceholder")}
                        />
                        {builderSearch ? (
                          <button
                            aria-label={t("clearSearch")}
                            className="deckSearchClearButton"
                            onClick={() => changeFilters({ search: "" })}
                            type="button"
                          >
                            <X size={14} />
                          </button>
                        ) : null}
                      </span>
                    </label>
                    {searchMatchesHiddenByFilters > 0 ? (
                      <div className="deckHiddenMatches" role="status">
                        <span>
                          {t("hiddenByFilters", {
                            count: searchMatchesHiddenByFilters,
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            changeFilters({
                              ...unrestrictedCardFilters(),
                              ...(sealedContext
                                ? { onlyAvailable: false }
                                : {}),
                            })
                          }
                        >
                          {t("resetFilters")}
                        </button>
                      </div>
                    ) : null}
                    {sealedContext ? (
                      <div className="sealedAvailabilityControls">
                        <label
                          className={`deckBuilderToggle ${builderOnlyAvailable ? "checked" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={builderOnlyAvailable}
                            onChange={(event) =>
                              changeFilters({
                                onlyAvailable: event.target.checked,
                              })
                            }
                            data-testid="sealed-only-available"
                          />
                          {sealedT("onlyAvailableCards")}
                        </label>
                        <small className="sealedRemainingLegend">
                          {sealedT("availableQuantityLegend")}
                        </small>
                      </div>
                    ) : null}
                    {builderFiltersOpen ? (
                      <div className="deckBuilderTypes">
                        <CardSetPicker
                          selection={builderSetAddons}
                          counts={builderSetCounts}
                          testIdPrefix="deck-editor-card-pool"
                          onSelectionChange={(sets) => changeFilters({ sets })}
                        />
                        <div
                          className="deckSourceFilter deckRarityFilter"
                          role="group"
                          aria-label={t("showRarity")}
                        >
                          {CATALOG_RARITY_FILTERS.map((filter) => (
                            <button
                              className={
                                builderRarityFilter === filter.key
                                  ? "active"
                                  : ""
                              }
                              disabled={builderRarityCounts[filter.key] === 0}
                              key={filter.key}
                              onClick={() =>
                                changeFilters({ rarity: filter.key })
                              }
                              type="button"
                              aria-pressed={builderRarityFilter === filter.key}
                            >
                              <span>{t(`rarityFilter.${filter.key}`)}</span>
                              <small>{builderRarityCounts[filter.key]}</small>
                            </button>
                          ))}
                        </div>
                        <label
                          className={`deckBuilderToggle ${builderOnlyInDeck ? "checked" : ""}`}
                        >
                          <input
                            checked={builderOnlyInDeck}
                            onChange={(event) =>
                              changeFilters({
                                onlyInDeck: event.target.checked,
                              })
                            }
                            type="checkbox"
                          />
                          {t("onlyInDeck")}
                        </label>
                        <div className="deckBuilderTypeActions">
                          <button
                            type="button"
                            onClick={() => setVisibleBuilderTypes(true)}
                          >
                            {t("allTypes")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setVisibleBuilderTypes(false)}
                          >
                            {t("noTypes")}
                          </button>
                        </div>
                        {visibleTypeFilterGroups.map((group) => (
                          <div
                            className={`typeFilterGroup ${group.side}`}
                            key={group.side}
                          >
                            <div className="typeFilterGrid">
                              {group.filters.map((type) => (
                                <label
                                  className={`typeToggle ${group.side} ${builderTypeFilters[type] ? "checked" : ""}`}
                                  key={type}
                                >
                                  <input
                                    checked={builderTypeFilters[type]}
                                    onChange={(event) =>
                                      changeFilters({
                                        types: {
                                          ...builderTypeFilters,
                                          [type]: event.target.checked,
                                        },
                                      })
                                    }
                                    type="checkbox"
                                  />
                                  <span>{classification(`type.${type}`)}</span>
                                  <small>{builderTypeCounts[type] ?? 0}</small>
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div
                    className="deckLibraryList"
                    aria-busy={catalogStatus === "loading"}
                    onKeyDown={(event) =>
                      handleCardListKeyDown(
                        event,
                        ":scope > .deckLibraryCard, :scope > .deckTableLibraryCard",
                      )
                    }
                  >
                    {libraryCards.map((card, index) =>
                      deckEditorMode === "table" ? (
                        <DeckTableLibraryCard
                          card={card}
                          detail={card}
                          key={card.catalogCardId}
                          overlapped={index >= tableLibraryColumnCount}
                          quantity={deckQuantities.get(card.catalogCardId) ?? 0}
                          poolOrigin={
                            sealedContext?.origins[card.catalogCardId]
                          }
                          selected={
                            previewCard?.catalogCardId === card.catalogCardId
                          }
                          readOnly={
                            standardPreviewActive ||
                            Boolean(sealedContext?.readOnly)
                          }
                          stackIndex={index + 1}
                          onSelect={() => setPreviewCardId(card.catalogCardId)}
                        />
                      ) : (
                        <DeckLibraryCard
                          readOnly={Boolean(sealedContext?.readOnly)}
                          card={card}
                          detail={card}
                          key={card.catalogCardId}
                          quantity={deckQuantities.get(card.catalogCardId) ?? 0}
                          poolOrigin={
                            sealedContext?.origins[card.catalogCardId]
                          }
                          selected={
                            previewCard?.catalogCardId === card.catalogCardId
                          }
                          onAdd={() =>
                            onUpdateQuantity(
                              card.catalogCardId,
                              (deckQuantities.get(card.catalogCardId) ?? 0) + 1,
                            )
                          }
                          onRemove={() =>
                            onUpdateQuantity(
                              card.catalogCardId,
                              (deckQuantities.get(card.catalogCardId) ?? 0) - 1,
                            )
                          }
                          onSelect={() => setPreviewCardId(card.catalogCardId)}
                        />
                      ),
                    )}
                    {catalogStatus === "loading" ? (
                      <p className="meta deckEmpty" role="status">
                        {catalogT("loadingResults")}
                      </p>
                    ) : catalogStatus === "error" ? (
                      <div className="meta deckEmpty" role="alert">
                        <p>{catalogT("loadFailed")}</p>
                        <button
                          type="button"
                          className="button"
                          onClick={onRetryCatalog}
                        >
                          {catalogT("retry")}
                        </button>
                      </div>
                    ) : libraryCards.length === 0 ? (
                      <p className="meta deckEmpty">{t("noMatchingCard")}</p>
                    ) : null}
                  </div>
                </section>
                <div className="deckListColumn">
                  {deckEditorMode === "table" ? null : (
                    <section
                      className={`deckDetailsPanel ${deckDetailsOpen ? "" : "collapsed"}`}
                    >
                      <div className="deckDetailsHeader">
                        {deckIconPicker}
                        <div>
                          <h3>{t("deckDetails")}</h3>
                        </div>
                        <button
                          className="button iconOnly"
                          type="button"
                          aria-expanded={deckDetailsOpen}
                          aria-label={
                            deckDetailsOpen
                              ? t("collapseDeckDetails")
                              : t("expandDeckDetails")
                          }
                          title={
                            deckDetailsOpen
                              ? t("collapseDeckDetails")
                              : t("expandDeckDetails")
                          }
                          onClick={() =>
                            setDeckDetailsOpen((current) => !current)
                          }
                        >
                          {deckDetailsOpen ? (
                            <ChevronUp size={16} />
                          ) : (
                            <ChevronDown size={16} />
                          )}
                        </button>
                      </div>
                      {deckDetailsOpen ? (
                        <>
                          {deckSets}
                          <div className="deckSelectGrid">
                            <label>
                              {t("changeDeckName")}
                              <input
                                value={previewName ?? selectedDeck.name}
                                readOnly={
                                  standardPreviewActive ||
                                  Boolean(sealedContext?.readOnly)
                                }
                                onChange={(event) =>
                                  onUpdateDeck({
                                    ...selectedDeck,
                                    name: event.target.value,
                                  })
                                }
                              />
                            </label>
                          </div>
                          <div className="deckFormGrid">
                            <label>
                              {t("note")}
                              <input
                                value={selectedDeck.notes ?? ""}
                                readOnly={Boolean(sealedContext?.readOnly)}
                                onChange={(event) =>
                                  onUpdateDeck({
                                    ...selectedDeck,
                                    notes: event.target.value,
                                  })
                                }
                              />
                            </label>
                          </div>
                        </>
                      ) : null}
                    </section>
                  )}
                  {!sealedContext ? (
                    <DeckFormatReview
                      {...(selectedFormatReports
                        ? { reports: selectedFormatReports }
                        : {})}
                      preferred={selectedDeck.formatProfileId}
                      {...(formatComparison.error
                        ? { error: formatComparison.error }
                        : {})}
                      {...(!standardPreviewActive
                        ? {
                            onPreferred: (
                              id: import("@netgrid/shared").RulesFormatId,
                            ) =>
                              onUpdateDeck({
                                ...selectedDeck,
                                ...classicDeckPreference(id),
                              }),
                          }
                        : {})}
                    />
                  ) : null}
                  {!standardPreviewActive && !sealedContext ? (
                    <DeckPerformanceButton
                      id={selectedDeck.deckId}
                      key={selectedDeck.deckId}
                    />
                  ) : null}
                  {!sealedContext ? (
                    <DeckStrategyProfilePanel
                      deck={selectedDeck}
                      cardCount={totalCards}
                    />
                  ) : null}
                  {deckEditorMode === "table" && tableLayout ? (
                    <DeckTableBoard
                      readOnly={Boolean(sealedContext?.readOnly)}
                      sealed={Boolean(sealedContext)}
                      poolOrigins={sealedContext?.origins}
                      copyFillTarget={copyFillTarget}
                      layout={tableLayout}
                      deckIconPicker={deckIconPicker}
                      deckSets={deckSets}
                      deckName={previewName ?? selectedDeck.name}
                      deckSide={selectedDeck.side}
                      cardLookup={cardLookup}
                      cardDetailsById={cardDetailsById}
                      activeMenuKey={tableCardMenuKey}
                      cardWidth={tableCardWidth}
                      controlsOpen={tableControlsOpen}
                      numericDetailsReady={deckTableNumericDetailsReady}
                      overlapPercent={tableOverlapPercent}
                      tableWidth={tableWidthControlValue}
                      dirty={selectedDeckDirty}
                      saveBusy={saveBusy}
                      libraryReady={libraryReady}
                      selectedCardIndexes={selectedTableCardIndexes}
                      selectedCardKeys={selectedTableCardKeySet}
                      selectedCards={selectedTableCards}
                      selectionMode={tableSelectionMode}
                      agendaStatus={agendaStatus}
                      onBack={() => {
                        if (standardPreviewActive) {
                          onCloseStandardDeckPreview?.();
                          return;
                        }
                        setDeckEditorMode("list");
                      }}
                      onCardClick={handleTableCardClick}
                      onClearSelection={clearTableSelection}
                      onDuplicateCard={duplicateTableCard}
                      onMenu={setTableCardMenuKey}
                      onDropCard={handleTableDrop}
                      onRenamePile={renameTablePile}
                      onRemoveCard={removeTableCardFromPile}
                      onArrangeDeck={arrangeTableDeck}
                      onInsertPileAt={insertTablePileAt}
                      onSave={onSave}
                      onSelectPile={toggleTablePileSelection}
                      onSetTableWidth={updateTableWidthSetting}
                      onSetCardWidth={updateTableCardWidthSetting}
                      onToggleControls={() =>
                        setTableControlsOpen((current) => !current)
                      }
                      onSetOverlapPercent={updateTableOverlapSetting}
                      onSetPileCount={setTablePileCount}
                      onShowPileNames={setTablePileNamesVisible}
                      onSetPileSortMode={setTablePileSortMode}
                      onToggleSelectionMode={toggleTableSelectionMode}
                    />
                  ) : (
                    <section className="deckListPanel">
                      <div className="deckBuilderPanelHeader">
                        <div>
                          <h3>{t("deckList")}</h3>
                          <p className="meta">
                            {t("draftCards", { count: totalCards })}
                          </p>
                          <DeckAgendaStatusBadge status={agendaStatus} />
                        </div>
                        <button
                          className="button deckTableEnterButton"
                          onClick={() => setDeckEditorMode("table")}
                          type="button"
                        >
                          <Move size={15} />
                          {t("editOnTable")}
                        </button>
                      </div>
                      <div
                        className="deckCardList"
                        onKeyDown={(event) =>
                          handleCardListKeyDown(event, ":scope > .deckListCard")
                        }
                      >
                        {deckRows.map((row, index) => {
                          const group = deckBuilderCardGroup(row.card);
                          const previousGroup =
                            index > 0
                              ? deckBuilderCardGroup(
                                  deckRows[index - 1]?.card ?? null,
                                )
                              : "";
                          return (
                            <Fragment key={row.entry.cardId}>
                              {group !== previousGroup ? (
                                <div className="deckCardGroup">{group}</div>
                              ) : null}
                              <DeckListCard
                                card={row.card}
                                cardId={row.entry.cardId}
                                detail={
                                  row.card
                                    ? cardDetailsById[row.card.catalogCardId]
                                    : undefined
                                }
                                quantity={row.entry.quantity}
                                readOnly={Boolean(sealedContext?.readOnly)}
                                poolOrigin={
                                  sealedContext?.origins[row.entry.cardId]
                                }
                                selected={
                                  previewCard?.catalogCardId ===
                                  row.entry.cardId
                                }
                                onIncrement={() =>
                                  onUpdateQuantity(
                                    row.entry.cardId,
                                    row.entry.quantity + 1,
                                  )
                                }
                                onDecrement={() =>
                                  onUpdateQuantity(
                                    row.entry.cardId,
                                    row.entry.quantity - 1,
                                  )
                                }
                                onRemove={() =>
                                  onUpdateQuantity(row.entry.cardId, 0)
                                }
                                onSelect={() =>
                                  setPreviewCardId(row.entry.cardId)
                                }
                              />
                            </Fragment>
                          );
                        })}
                        {deckRows.length === 0 ? (
                          <p className="meta deckEmpty">{t("deckEmpty")}</p>
                        ) : null}
                      </div>
                    </section>
                  )}
                  {deckEditorMode === "table" ? null : (
                    <section className="deckControlsPanel">
                      <div className="deckActions">
                        <button
                          className="button primary"
                          onClick={onSave}
                          disabled={
                            !libraryReady ||
                            !selectedDeckDirty ||
                            saveBusy ||
                            sealedContext?.readOnly
                          }
                          aria-busy={saveBusy}
                        >
                          <Save size={15} />
                          {sealedContext
                            ? sealedT("statusSaveDraft")
                            : t("save")}
                        </button>
                        {!sealedContext ? (
                          <button
                            className="button primary"
                            onClick={onValidate}
                          >
                            <Check size={15} />
                            {t("validate")}
                          </button>
                        ) : null}
                        {!sealedContext ? (
                          <button
                            className="button"
                            onClick={onUseForMatch}
                            disabled={
                              !selectedFormatReports?.some(
                                (report) =>
                                  report.rulesFormatId ===
                                    selectedDeck.formatProfileId &&
                                  report.playable,
                              )
                            }
                          >
                            <Play size={15} />
                            {useForMatchLabel ?? t("useForMatch")}
                          </button>
                        ) : null}
                        <button className="button" onClick={onExport}>
                          <Download size={15} />
                          Export
                        </button>
                        <button
                          className="button"
                          onClick={onDuplicate}
                          disabled={!libraryReady}
                        >
                          <CopyPlus size={15} />
                          {t("duplicate")}
                        </button>
                        <button
                          className="button"
                          onClick={onDelete}
                          disabled={
                            !libraryReady ||
                            sealedContext?.deleteDisabled ||
                            sealedContext?.readOnly
                          }
                        >
                          <Trash2 size={15} />
                          {t("delete")}
                        </button>
                      </div>
                      <p
                        className={`deckSaveStatus ${selectedDeckDirty ? "dirty" : validation?.ok ? "ok" : validation && !validation.ok ? "bad" : "ok"}`}
                      >
                        {selectedDeckDirty
                          ? t("unsavedChanges")
                          : validation?.ok
                            ? t("savedValid")
                            : validation && !validation.ok
                              ? t("savedInvalid")
                              : t("saved")}
                      </p>
                      <DeckValidationSummary
                        validation={validation}
                        snapshot={validatedSnapshot}
                      />
                      {exportText ? (
                        <textarea
                          className="deckTextArea"
                          value={exportText}
                          readOnly
                        />
                      ) : null}
                    </section>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div
              className={`deckBuilderGrid deckBuilderGridEmpty ${deckEditorMode === "table" ? "deckBuilderGridTableMode" : ""}`}
              style={deckEditorMode === "table" ? deckTableStyle : undefined}
            >
              <aside
                className={
                  deckEditorMode === "table"
                    ? "deckListColumn"
                    : "deckPreviewColumn"
                }
              >
                {deckManagementPanel}
                {deckEditorMode === "table" ? (
                  <section className="deckListPanel deckPlaceholderPanel">
                    <div className="deckBuilderPanelHeader">
                      <h3>{t("deckList")}</h3>
                    </div>
                    <p className="meta">{t("noDeckSelected")}</p>
                    <p className="meta">{t("selectDeckToEdit")}</p>
                    <div className="deckPlaceholderTable" aria-hidden="true">
                      <div />
                      <div />
                      <div />
                    </div>
                  </section>
                ) : (
                  <div
                    className="deckBuilderPreview deckPlaceholderPreview"
                    aria-hidden="true"
                  >
                    <div className="deckPlaceholderCard" />
                  </div>
                )}
              </aside>
              {deckEditorMode === "table" ? null : (
                <div className="deckListColumn">
                  <section
                    className={`deckDetailsPanel ${deckDetailsOpen ? "" : "collapsed"}`}
                  >
                    <div className="deckDetailsHeader">
                      <h3>{t("deckDetails")}</h3>
                      <button
                        className="button iconOnly"
                        type="button"
                        aria-expanded={deckDetailsOpen}
                        aria-label={
                          deckDetailsOpen
                            ? t("collapseDeckDetails")
                            : t("expandDeckDetails")
                        }
                        onClick={() =>
                          setDeckDetailsOpen((current) => !current)
                        }
                      >
                        {deckDetailsOpen ? (
                          <ChevronUp size={16} />
                        ) : (
                          <ChevronDown size={16} />
                        )}
                      </button>
                    </div>
                    {deckDetailsOpen ? (
                      <>
                        <p className="meta">{t("noDeckSelected")}</p>
                        <div className="deckSelectGrid">
                          <label>
                            {t("changeDeckName")}
                            <input value="" disabled readOnly />
                          </label>
                        </div>
                        <div className="deckFormGrid">
                          <label>
                            {t("note")}
                            <input value="" disabled readOnly />
                          </label>
                        </div>
                      </>
                    ) : null}
                  </section>
                  <section className="deckListPanel deckPlaceholderPanel">
                    <div className="deckBuilderPanelHeader">
                      <h3>{t("deckList")}</h3>
                      <button
                        className="button deckTableEnterButton"
                        type="button"
                        disabled
                      >
                        <Move size={15} />
                        {t("editOnTable")}
                      </button>
                    </div>
                    <p className="meta" role="status">
                      {t("selectDeckToEdit")}
                    </p>
                    <div className="deckPlaceholderRows" aria-hidden="true">
                      <div />
                      <div />
                      <div />
                    </div>
                  </section>
                </div>
              )}
              <section
                className={`deckLibraryPanel deckPlaceholderPanel ${deckEditorMode === "table" ? "deckTableLibraryPanel" : ""}`}
              >
                <div className="deckBuilderPanelHeader">
                  <h3>{t("cardLibrary")}</h3>
                  {libraryActions}
                </div>
                <p className="meta">{t("selectDeckForLibrary")}</p>
                <div className="deckPlaceholderRows" aria-hidden="true">
                  <div />
                  <div />
                  <div />
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </section>
  );
  return (
    <CardSetBadgeScopeContext.Provider value={sealedContext !== undefined}>
      {workspace}
    </CardSetBadgeScopeContext.Provider>
  );
}

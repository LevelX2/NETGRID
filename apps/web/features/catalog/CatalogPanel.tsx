"use client";

import { SELECTABLE_CARD_SETS, type CardDefinitionId } from "@netgrid/shared";
import type { AppLocale } from "../../i18n/locale";
import {
  ChevronDown,
  ChevronUp,
  Layers3,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type { Side } from "@netgrid/shared";

import { CardImage } from "../cards/card-image-service";
import { handleCardListKeyDown } from "../cards/card-list-keyboard";
import { cardMetricLine, formatCardTypeLine } from "../cards/card-text-lines";
import { CardSetPicker } from "../cards/CardSetPicker";
import { CardTextPreview } from "../cards/CardTextPreview";
import {
  CATALOG_RARITY_FILTERS,
  allCatalogProductSets,
  catalogRarityLabel,
  type CatalogProductSetKey,
  type CatalogRarityFilterKey,
  type CatalogProductSetSelection,
  type CatalogTypeFilterKey,
  type CatalogTypeFilterState,
} from "./catalog-model";
import { type CatalogAiInspector } from "../../app/ai-hint-inspector-ui";
import {
  HardwareImageOverlay,
  OperationImageOverlay,
  SubroutineIcon,
  hasGeneratedCardArt,
  isHardwareCardType,
  isOperationCardType,
  isSubroutineRuleLine,
  renderRuleTextSegments,
  rulesTextLines,
  shouldAddFallbackSubroutineMarker,
} from "../cards/CardTextRendering";
import {
  useCardDisplayText,
  useCardDisplayTextResolver,
  useCardImagePreference,
  usePreferredCardImageSource,
} from "../cards/card-display-settings";
import { CatalogAiHintPanel } from "./CatalogSupportPanels";
import { CatalogCardDecksDialog } from "./CatalogCardDecksDialog";
import {
  catalogDecksWithCard,
  type CatalogUsageDeck,
} from "./catalog-card-decks";
import type { CatalogLoadStatus } from "./catalog-types";

type CatalogAiHints = {
  roles: string[];
  planRoles: string[];
  requiredMechanics: string[];
  valueHints: Record<string, number>;
  riskTags: string[];
  aiSupportStatus: "none" | "hinted_only" | "scenario_ready" | "ai_supported";
  scenarioRefs: string[];
};

type CatalogCardSummary = {
  catalogCardId: CardDefinitionId;
  title: string;
  side: Side;
  type: string;
  subtypes: string[];
  faction: string;
  setId: string;
  rarity?: {
    code: string;
    labelDe: string;
    labelEn?: string;
    sourceValue?: string;
    sourceId?: string;
  };
  blockReasons: string[];
  aiInspectorSummary?: unknown;
};

type CatalogCardDetail = CatalogCardSummary & {
  setName: string;
  collectorNumber: string;
  text: string;
  numeric: Record<string, number | null>;
  engineCardId: CardDefinitionId | null;
  aiHints?: CatalogAiHints | null;
  aiInspector?: CatalogAiInspector | null;
};

type CatalogFilters = {
  sides: Side[];
  types: string[];
};

const RUNNER_CATALOG_TYPE_FILTERS: Array<{
  key: CatalogTypeFilterKey;
  label: string;
}> = [
  { key: "event", label: "Prep" },
  { key: "hardware", label: "Hardware" },
  { key: "resource", label: "Ressource" },
  { key: "program", label: "Programm" },
  { key: "icebreaker", label: "Icebrecher" },
];

const CORP_CATALOG_TYPE_FILTERS: Array<{
  key: CatalogTypeFilterKey;
  label: string;
}> = [
  { key: "ice", label: "ICE" },
  { key: "agenda", label: "Agenda" },
  { key: "asset", label: "Asset" },
  { key: "upgrade", label: "Upgrade" },
  { key: "operation", label: "Operation" },
];

const CATALOG_TYPE_FILTER_GROUPS: Array<{
  title: string;
  side: Side;
  filters: Array<{ key: CatalogTypeFilterKey; label: string }>;
}> = [
  { title: "Runner", side: "runner", filters: RUNNER_CATALOG_TYPE_FILTERS },
  { title: "Korp", side: "corp", filters: CORP_CATALOG_TYPE_FILTERS },
];

export function CatalogPanel({
  cards,
  deckUsageDecks,
  deckUsageStatus,
  detail,
  detailError,
  filters,
  resultStatus,
  search,
  side,
  setAddons,
  setCounts,
  selectedId,
  filtersOpen,
  rarityCounts,
  rarityFilter,
  typeCounts,
  typeFilters,
  onSearch,
  onSide,
  onSetSelectionChange,
  onSelect,
  onFiltersOpen,
  onRarity,
  onTypeFilter,
  onSelectAllTypes,
  onClearTypeFilters,
}: {
  cards: CatalogCardSummary[];
  deckUsageDecks: readonly CatalogUsageDeck[];
  deckUsageStatus: CatalogLoadStatus;
  detail: CatalogCardDetail | null;
  detailError: boolean;
  filters: CatalogFilters | null;
  resultStatus: "loading" | "ready" | "error";
  search: string;
  side: Side | "all";
  setAddons: CatalogProductSetSelection;
  setCounts: Record<CatalogProductSetKey, number>;
  selectedId: CardDefinitionId | null;
  filtersOpen: boolean;
  rarityCounts: Record<CatalogRarityFilterKey, number>;
  rarityFilter: CatalogRarityFilterKey;
  typeCounts: Partial<Record<CatalogTypeFilterKey, number>>;
  typeFilters: CatalogTypeFilterState;
  onSearch(value: string): void;
  onSide(value: Side | "all"): void;
  onSetSelectionChange(selection: CatalogProductSetSelection): void;
  onSelect(value: CardDefinitionId): void;
  onFiltersOpen(value: boolean): void;
  onRarity(value: CatalogRarityFilterKey): void;
  onTypeFilter(key: CatalogTypeFilterKey, selected: boolean): void;
  onSelectAllTypes(): void;
  onClearTypeFilters(): void;
}) {
  const t = useTranslations("Catalog");
  const locale = useLocale();
  const catalogImageSource = usePreferredCardImageSource(detail?.catalogCardId);
  const { cardLanguage } = useCardImagePreference();
  const displayText = useCardDisplayTextResolver();
  const { title: displayTitle, rulesText } = useCardDisplayText(
    detail?.catalogCardId,
    detail?.title ?? "",
    detail?.text ?? "",
    cardLanguage,
  );
  const [catalogImageUnavailable, setCatalogImageUnavailable] = useState(false);
  const [deckUsageOpen, setDeckUsageOpen] = useState(false);
  useEffect(() => {
    setCatalogImageUnavailable(false);
    setDeckUsageOpen(false);
  }, [detail?.catalogCardId, catalogImageSource.src]);

  const catalogImageUrl = catalogImageUnavailable
    ? undefined
    : catalogImageSource.src;
  const catalogImageTooltip = cardMetricLine(detail) || undefined;
  const showCatalogHardwareOverlay =
    Boolean(catalogImageUrl) &&
    Boolean(detail) &&
    isHardwareCardType(detail?.type) &&
    hasGeneratedCardArt(detail?.catalogCardId);
  const showCatalogOperationOverlay =
    Boolean(catalogImageUrl) &&
    Boolean(detail) &&
    isOperationCardType(detail?.type) &&
    hasGeneratedCardArt(detail?.catalogCardId);
  const catalogImagePreviewMode = showCatalogHardwareOverlay
    ? "hardware"
    : showCatalogOperationOverlay
      ? "operation"
      : "";
  const detailRarityLabel = detail
    ? ((locale === "en"
        ? detail.rarity?.labelEn || detail.rarity?.labelDe
        : detail.rarity?.labelDe) ?? catalogRarityLabel(detail))
    : null;
  const selectedRarityLabel = t(`rarityFilter.${rarityFilter}`);
  const hasTypeFilter = Object.values(typeFilters).some(
    (selected) => !selected,
  );
  const activeSpecialFilterLabels = [
    ...SELECTABLE_CARD_SETS.filter((set) => !setAddons[set.setId]).map((set) =>
      t("setPicker.withoutSet", { set: set.displayNames[locale as AppLocale] }),
    ),
    side !== "all" ? side : null,
    rarityFilter !== "all" ? selectedRarityLabel : null,
    hasTypeFilter ? t("cardTypes") : null,
  ].filter((label): label is string => Boolean(label));
  const resetSpecialFilters = () => {
    onSetSelectionChange(allCatalogProductSets());
    onSide("all");
    onRarity("all");
    onSelectAllTypes();
  };

  return (
    <section className="catalogPanel panel">
      <div className="catalogHeader">
        <div>
          <h2>{t("title")}</h2>
          <p className="meta">{t("summary", { cards: cards.length })}</p>
        </div>
        <div className="catalogQuickTools">
          <div className="searchBox catalogQuickSearch">
            <Search className="searchIcon" size={16} aria-hidden="true" />
            <input
              id="catalogSearch"
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("search")}
            />
            {search ? (
              <button
                className="searchClearButton"
                onClick={() => onSearch("")}
                type="button"
                aria-label={t("clearSearch")}
                title={t("clearSearch")}
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
          <button
            className={`catalogFilterToggle${filtersOpen ? " open" : ""}${activeSpecialFilterLabels.length > 0 ? " filtered" : ""}`}
            onClick={() => onFiltersOpen(!filtersOpen)}
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="catalogAdvancedFilters"
            title={
              activeSpecialFilterLabels.length > 0
                ? t("activeSpecialFilters", {
                    count: activeSpecialFilterLabels.length,
                  })
                : t("filter")
            }
          >
            <SlidersHorizontal size={16} />
            <span>{t("filter")}</span>
            {activeSpecialFilterLabels.length > 0 ? (
              <strong className="catalogFilterBadge">
                {activeSpecialFilterLabels.length}
              </strong>
            ) : null}
            {filtersOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>
      {filtersOpen ? (
        <div className="catalogControls" id="catalogAdvancedFilters">
          <div className="catalogAdvancedHeader">
            <span>
              {activeSpecialFilterLabels.length > 0
                ? activeSpecialFilterLabels.join(" · ")
                : t("noSpecialFilters")}
            </span>
            <button
              className="button"
              type="button"
              onClick={resetSpecialFilters}
              disabled={activeSpecialFilterLabels.length === 0}
            >
              {t("resetSpecialFilters")}
            </button>
          </div>
          <CardSetPicker
            selection={setAddons}
            counts={setCounts}
            testIdPrefix="catalog-card-pool"
            className="catalogSetPicker"
            onSelectionChange={onSetSelectionChange}
          />
          <label>
            {t("side")}
            <select
              value={side}
              onChange={(event) => onSide(event.target.value as Side | "all")}
            >
              <option value="all">{t("all")}</option>
              {(filters?.sides ?? ["runner", "corp"]).map((value) => (
                <option value={value} key={value}>
                  {t(`sideValue.${value}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("rarity")}
            <select
              value={rarityFilter}
              onChange={(event) =>
                onRarity(event.target.value as CatalogRarityFilterKey)
              }
            >
              {CATALOG_RARITY_FILTERS.map((filter) => (
                <option value={filter.key} key={filter.key}>
                  {t(`rarityFilter.${filter.key}`)} ({rarityCounts[filter.key]})
                </option>
              ))}
            </select>
          </label>
          <fieldset className="catalogTypeFilters">
            <legend>{t("cardTypes")}</legend>
            <div className="typeFilterActions">
              <button type="button" onClick={onSelectAllTypes}>
                {t("all")}
              </button>
              <button type="button" onClick={onClearTypeFilters}>
                {t("none")}
              </button>
            </div>
            <div className="typeFilterGroups">
              {CATALOG_TYPE_FILTER_GROUPS.map((group) => (
                <div
                  className={`typeFilterGroup ${group.side}`}
                  key={group.title}
                >
                  <div className="typeFilterGroupTitle">
                    {t(`sideValue.${group.side}`)}
                  </div>
                  <div className="typeFilterGrid">
                    {group.filters.map((filter) => (
                      <label
                        className={`typeToggle ${group.side} ${typeFilters[filter.key] ? "checked" : ""}`}
                        key={filter.key}
                      >
                        <input
                          checked={typeFilters[filter.key]}
                          onChange={(event) =>
                            onTypeFilter(filter.key, event.target.checked)
                          }
                          type="checkbox"
                        />
                        <span>{t(`type.${filter.key}`)}</span>
                        <small>{typeCounts[filter.key] ?? 0}</small>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>
        </div>
      ) : null}
      <div className="catalogLayout">
        <div
          className="catalogList"
          onKeyDown={(event) =>
            handleCardListKeyDown(event, ":scope > .catalogItem")
          }
        >
          {cards.map((card) => (
            <button
              className={`catalogItem ${selectedId === card.catalogCardId ? "active" : ""}`}
              key={card.catalogCardId}
              onClick={() => onSelect(card.catalogCardId)}
            >
              <strong>
                {displayText(card.catalogCardId, card.title).title}
              </strong>
              <span>
                {t(`sideValue.${card.side}`)} · {formatCardTypeLine(card)}
              </span>
            </button>
          ))}
          {resultStatus === "loading" ? (
            <p className="meta catalogEmpty" role="status">
              {t("loadingResults")}
            </p>
          ) : resultStatus === "error" ? (
            <p className="meta catalogEmpty" role="alert">
              {t("loadFailed")}
            </p>
          ) : cards.length === 0 ? (
            <p className="meta catalogEmpty">{t("noResults")}</p>
          ) : null}
        </div>
        <article className="catalogDetail">
          {detail ? (
            <div className="catalogDetailBody">
              <div className="catalogDetailHead">
                <div>
                  <h3>
                    {displayTitle}
                    {cardLanguage !== "en" && displayTitle !== detail.title ? (
                      <span lang="en"> ({detail.title})</span>
                    ) : null}
                  </h3>
                  <p className="meta">
                    {t(`sideValue.${detail.side}`)} ·{" "}
                    {formatCardTypeLine(detail)} · {detail.setName} #
                    {detail.collectorNumber}
                  </p>
                </div>
                <span className={`sideBadge ${detail.side}`}>
                  {t(`sideValue.${detail.side}`)}
                </span>
              </div>
              <div
                className={`catalogImagePreview ${catalogImagePreviewMode} ${catalogImageUrl ? "hasImage" : "textFallback"}`}
                {...(catalogImageTooltip ? { title: catalogImageTooltip } : {})}
              >
                {catalogImageUrl ? (
                  <>
                    <CardImage
                      src={catalogImageUrl}
                      variant="preview"
                      decorative
                      priority
                      onUnavailable={() => setCatalogImageUnavailable(true)}
                      {...(catalogImageTooltip
                        ? { title: catalogImageTooltip }
                        : {})}
                    />
                    {showCatalogHardwareOverlay ? (
                      <HardwareImageOverlay
                        title={displayTitle}
                        rulesText={rulesText}
                        className="catalogHardwareOverlay"
                        {...(detail.numeric.installCost !== null
                          ? { installCost: detail.numeric.installCost }
                          : {})}
                      />
                    ) : showCatalogOperationOverlay ? (
                      <OperationImageOverlay
                        title={displayTitle}
                        rulesText={rulesText}
                        className="catalogHardwareOverlay"
                        {...(detail.numeric.cost !== null
                          ? { cost: detail.numeric.cost }
                          : {})}
                      />
                    ) : null}
                  </>
                ) : (
                  <CardTextPreview
                    title={displayTitle}
                    cardType={detail.type}
                    typeLine={formatCardTypeLine(detail)}
                    metricLine={cardMetricLine(detail)}
                    rulesText={rulesText}
                    density="preview"
                  />
                )}
              </div>
              <div className="catalogDetailInfo">
                <button
                  type="button"
                  className="button catalogDeckUsageButton"
                  onClick={() => setDeckUsageOpen(true)}
                >
                  <Layers3 size={16} aria-hidden="true" />
                  {t("deckUsage.button")}
                </button>
                <p className="catalogText">
                  {rulesTextLines(rulesText).map((line, index) => (
                    <span
                      key={`${detail.catalogCardId}-rules-${index}`}
                      className={
                        isSubroutineRuleLine(detail.type, rulesText, line)
                          ? "subroutineLine"
                          : undefined
                      }
                    >
                      {shouldAddFallbackSubroutineMarker(
                        detail.type,
                        rulesText,
                        line,
                      ) ? (
                        <SubroutineIcon />
                      ) : null}
                      {renderRuleTextSegments(
                        line,
                        `${detail.catalogCardId}-rules-${index}`,
                      )}
                    </span>
                  ))}
                </p>
                <div className="catalogMetaGrid">
                  {Object.entries(detail.numeric)
                    .filter(([, value]) => value !== null)
                    .map(([key, value]) => (
                      <span key={key}>
                        <strong>{value}</strong>
                        {key}
                      </span>
                    ))}
                  {detailRarityLabel ? (
                    <span>
                      <strong>{detailRarityLabel}</strong>
                      {t("rarity")}
                    </span>
                  ) : null}
                </div>
                {detail.aiInspector || detail.aiHints ? (
                  <CatalogAiHintPanel
                    hints={detail.aiHints ?? null}
                    inspector={detail.aiInspector ?? null}
                    aiSupportedLabel={t("status.ai_supported")}
                  />
                ) : null}
                {detail.blockReasons.length > 0 ? (
                  <p className="notice catalogNotice">
                    {detail.blockReasons.join(" ")}
                  </p>
                ) : null}
              </div>
            </div>
          ) : detailError ? (
            <p className="meta" role="alert">
              {t("loadFailed")}
            </p>
          ) : (
            <p className="meta">{t("noCardSelected")}</p>
          )}
        </article>
      </div>
      {deckUsageOpen && detail ? (
        <CatalogCardDecksDialog
          cardTitle={displayTitle}
          decks={catalogDecksWithCard(
            detail.catalogCardId,
            deckUsageDecks,
            locale,
          )}
          status={deckUsageStatus}
          onDismiss={() => setDeckUsageOpen(false)}
        />
      ) : null}
    </section>
  );
}

"use client";

import {
  SELECTABLE_CARD_SETS,
  type CardDefinitionId,
  type CardDefinitionNumericFields,
  type CardType,
} from "@netgrid/shared";
import type { AppLocale } from "../../i18n/locale";
import {
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Layers3,
  ListFilter,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { CatalogSheet } from "./CatalogSheet";
import { usePhonePortrait } from "../usePhonePortrait";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type { Side } from "@netgrid/shared";

import { CatalogCardPreview } from "./CatalogCardPreview";
import { enrichVisibleCard } from "../cards/card-view-model";
import { handleCardListKeyDown } from "../cards/card-list-keyboard";
import { formatCardTypeLine } from "../cards/card-text-lines";
import { CardSetCover } from "../cards/CardSetCover";
import { CardSetPicker } from "../cards/CardSetPicker";
import {
  CATALOG_RARITY_FILTERS,
  CATALOG_TYPE_FILTER_GROUPS,
  allCatalogProductSets,
  isCatalogRarityCode,
  type CatalogProductSetKey,
  type CatalogRarityFilterKey,
  type CatalogProductSetSelection,
  type CatalogTypeFilterKey,
  type CatalogTypeFilterState,
} from "./catalog-model";
import { type CatalogAiInspector } from "../../app/ai-hint-inspector-ui";
import {
  SubroutineIcon,
  isSubroutineRuleLine,
  renderRuleTextSegments,
  rulesTextLines,
  shouldAddFallbackSubroutineMarker,
} from "../cards/CardTextRendering";
import {
  useCardDisplayText,
  useCardImagePreference,
} from "../cards/card-display-settings";
import { CatalogAiHintPanel } from "./CatalogSupportPanels";
import { CatalogCardDecksDialog } from "./CatalogCardDecksDialog";
import {
  catalogDecksWithCard,
  type CatalogUsageDeck,
} from "./catalog-card-decks";
import type { CatalogBrowseCard, CatalogLoadStatus } from "./catalog-types";
import { catalogBrowseCardTitle } from "./catalog-display-cards";
import { useCatalogCardPresentations } from "./catalog-card-presentations";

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
  unique?: boolean;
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
  numeric: Partial<CardDefinitionNumericFields>;
  engineCardId: CardDefinitionId | null;
  aiHints?: CatalogAiHints | null;
  aiInspector?: CatalogAiInspector | null;
};

type CatalogFilters = {
  sides: Side[];
  types: string[];
};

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
  onRetry,
}: {
  cards: CatalogBrowseCard[];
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
  onRetry(): void;
}) {
  const t = useTranslations("Catalog");
  const classification = useTranslations("Cards.classification");
  const locale = useLocale();
  const { cardLanguage } = useCardImagePreference();
  const presentations = useCatalogCardPresentations();
  const selectedCard =
    detail ?? cards.find((card) => card.catalogCardId === selectedId);
  const { title: displayTitle, rulesText } = useCardDisplayText(
    detail?.catalogCardId,
    detail?.title ?? "",
    detail?.text ?? "",
    cardLanguage,
  );
  const [showSetCover, setShowSetCover] = useState(true);
  const selectedSet = SELECTABLE_CARD_SETS.find(
    (set) => set.setId === selectedCard?.setId,
  );
  const setName = selectedSet?.displayNames[locale as AppLocale];
  const setToggleLabel = setName
    ? t(showSetCover ? "showSetName" : "showSetCover", { set: setName })
    : undefined;
  const setCaption = selectedSet
    ? showSetCover
      ? null
      : setName
    : detail?.setName;
  const [deckUsageOpen, setDeckUsageOpen] = useState(false);
  useEffect(() => {
    setDeckUsageOpen(false);
  }, [selectedId]);

  const phone = usePhonePortrait();
  const [sheet, setSheet] = useState<"closed" | "peek" | "full">("closed");
  const list = useRef<HTMLDivElement>(null);
  const index = cards.findIndex((card) => card.catalogCardId === selectedId);
  const open = phone && sheet !== "closed" && index >= 0;
  useEffect(() => {
    if (!phone || index < 0) setSheet("closed");
  }, [phone, index]);
  useLayoutEffect(() => {
    if (!open || sheet === "full") return;
    const active = list.current?.querySelector(".catalogItem.active");
    const panel = list.current?.nextElementSibling;
    if (!active || !panel) return;
    const rect = active.getBoundingClientRect();
    const bottom = panel.getBoundingClientRect().top - 8;
    if (rect.bottom > bottom) window.scrollBy(0, rect.bottom - bottom);
    else if (rect.top < bottom / 3) window.scrollBy(0, rect.top - bottom / 3);
  }, [open, sheet, selectedId]);

  const previewCard = selectedCard
    ? {
        ...enrichVisibleCard(
          {
            instanceId: `catalog-${selectedCard.catalogCardId}`,
            definitionId: selectedCard.catalogCardId,
            known: true,
            side: selectedCard.side,
            title: catalogBrowseCardTitle(
              selectedCard,
              cardLanguage,
              presentations,
            ),
            type: selectedCard.type as CardType,
            subtypes: selectedCard.subtypes,
          },
          detail ? { [detail.catalogCardId]: detail } : {},
        ),
        setId: selectedCard.setId,
        ...(selectedCard.rarity ? { rarityCode: selectedCard.rarity.code } : {}),
      }
    : null;
  const rarityCode = detail?.rarity?.code;
  const detailRarityLabel = isCatalogRarityCode(rarityCode)
    ? t(`rarityFilter.${rarityCode}`)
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

  const content =
    selectedCard && previewCard ? (
      <div className="catalogDetailBody">
        <div className="catalogDetailHead">
          {selectedSet && (
            <button
              type="button"
              className="catalogSetToggle"
              title={showSetCover ? undefined : setToggleLabel}
              aria-label={setToggleLabel}
              onClick={() => setShowSetCover((visible) => !visible)}
            >
              {showSetCover ? (
                <CardSetCover set={selectedSet} />
              ) : (
                <ImageIcon size={20} aria-hidden="true" />
              )}
            </button>
          )}
          <div>
            <h3>
              {detail ? displayTitle : previewCard.title}
              {detail &&
              cardLanguage !== "en" &&
              displayTitle !== detail.title ? (
                <span lang="en"> ({detail.title})</span>
              ) : null}
            </h3>
            <p className="meta">
              {t(`sideValue.${selectedCard.side}`)} ·{" "}
              {formatCardTypeLine(selectedCard, classification, locale)}
              {setCaption && ` · ${setCaption}`}
              {detail &&
                `${setCaption ? " " : " · "}#${detail.collectorNumber}`}
            </p>
          </div>
          <span className={`sideBadge ${selectedCard.side}`}>
            {t(`sideValue.${selectedCard.side}`)}
          </span>
        </div>
        <CatalogCardPreview
          card={previewCard}
          expand={open && sheet === "peek" ? () => setSheet("full") : undefined}
        />
        {detail ? (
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
              {(
                Object.keys(
                  detail.numeric,
                ) as (keyof CardDefinitionNumericFields)[]
              ).map((key) => {
                const value = detail.numeric[key];
                if (value == null) return null;
                return (
                  <span key={key}>
                    <strong>{value}</strong>
                    {t(`numeric.${key}`)}
                  </span>
                );
              })}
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
        ) : (
          <p
            className="meta catalogDetailInfo"
            role={detailError ? "alert" : "status"}
          >
            {t(detailError ? "loadFailed" : "loadingDetail")}
          </p>
        )}
      </div>
    ) : (
      <p className="meta">{t("noCardSelected")}</p>
    );
  return (
    <section className="catalogPanel panel">
      <div className="catalogHeader" onFocus={() => setSheet("closed")}>
        <div className="entryTitle">
          <ListFilter aria-hidden="true" size={22} />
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
        <div
          className="catalogControls"
          id="catalogAdvancedFilters"
          onFocus={() => setSheet("closed")}
        >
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
                  key={group.side}
                >
                  <div className="typeFilterGroupTitle">
                    {t(`sideValue.${group.side}`)}
                  </div>
                  <div className="typeFilterGrid">
                    {group.filters.map((type) => (
                      <label
                        className={`typeToggle ${group.side} ${typeFilters[type] ? "checked" : ""}`}
                        key={type}
                      >
                        <input
                          checked={typeFilters[type]}
                          onChange={(event) =>
                            onTypeFilter(type, event.target.checked)
                          }
                          type="checkbox"
                        />
                        <span>{classification(`type.${type}`)}</span>
                        <small>{typeCounts[type] ?? 0}</small>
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
          ref={list}
          className="catalogList"
          onKeyDown={(event) =>
            handleCardListKeyDown(event, ":scope > .catalogItem")
          }
        >
          {cards.map((card) => (
            <button
              className={`catalogItem ${selectedId === card.catalogCardId ? "active" : ""}`}
              key={card.catalogCardId}
              onClick={() => {
                onSelect(card.catalogCardId);
                if (phone) setSheet("peek");
              }}
            >
              <strong>
                {catalogBrowseCardTitle(card, cardLanguage, presentations)}
              </strong>
              <span>
                {t(`sideValue.${card.side}`)} ·{" "}
                {formatCardTypeLine(card, classification, locale)}
              </span>
            </button>
          ))}
          {resultStatus === "loading" ? (
            <p className="meta catalogEmpty" role="status">
              {t("loadingResults")}
            </p>
          ) : resultStatus === "error" ? (
            <div className="meta catalogEmpty" role="alert">
              <p>{t("loadFailed")}</p>
              <button type="button" className="button" onClick={onRetry}>
                {t("retry")}
              </button>
            </div>
          ) : cards.length === 0 ? (
            <p className="meta catalogEmpty">{t("noResults")}</p>
          ) : null}
        </div>
        {!phone ? (
          <article className="catalogDetail">{content}</article>
        ) : open ? (
          <CatalogSheet
            full={sheet === "full"}
            setFull={(full) => setSheet(full ? "full" : "peek")}
            close={() => setSheet("closed")}
            index={index}
            count={cards.length}
            select={(next) => onSelect(cards[next]!.catalogCardId)}
          >
            {content}
          </CatalogSheet>
        ) : null}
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

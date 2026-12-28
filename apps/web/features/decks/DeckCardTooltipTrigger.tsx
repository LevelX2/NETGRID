"use client";

import { type CardDefinitionId } from "@netgrid/shared";
import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "use-intl/react";

import { catalogSetDetailLabel } from "../catalog/catalog-model";
import { CatalogSetSymbol, useCardSetRarityLabel } from "../cards/CardSetSymbol";
import { CardImage } from "../cards/card-image-service";
import {
  HardwareImageOverlay,
  OperationImageOverlay,
  SubroutineIcon,
  hasGeneratedCardArt,
  isSubroutineRuleLine,
  renderRuleTextSegments,
  rulesTextLines,
  shouldAddFallbackSubroutineMarker,
} from "../cards/CardTextRendering";
import {
  useCardScaleSettings,
  useCardDisplayText,
  useCardTooltipSettings,
  usePreferredCardImageSource,
} from "../cards/card-display-settings";
import { useCardTooltipHover } from "../cards/useCardTooltipHover";
import { cardMetricLine, formatCardTypeLine } from "../cards/card-text-lines";
import { CARD_TOOLTIP_PIN_EVENT } from "../settings/settings-model";

type DeckTooltipCard = {
  setId?: string;
  rarity?: { code: string };
  catalogCardId: CardDefinitionId;
  title: string;
  type: string;
  subtypes: string[];
  unique?: boolean;
};

type DeckTooltipDetail = DeckTooltipCard & {
  side: string;
  setId: string;
  setName: string;
  collectorNumber: string;
  text: string;
  numeric: Record<string, number | null | undefined>;
  definitionId?: CardDefinitionId;
};

export function DeckCardTooltipTrigger({
  card,
  detail,
  cardId,
  poolOrigin,
  className,
  style,
  onSelect,
  children,
}: {
  card: DeckTooltipCard | null;
  detail: DeckTooltipDetail | undefined;
  cardId: CardDefinitionId;
  poolOrigin?: { booster: number; vital: number } | undefined;
  className: string;
  style?: CSSProperties;
  onSelect(): void;
  children: ReactNode;
}) {
  const t = useTranslations("Decks.tooltip");
  const {
    hoverOpenDelayMs,
    mode: tooltipMode,
    language,
  } = useCardTooltipSettings();
  const { tooltipPercent } = useCardScaleSettings();
  const triggerRef = useRef<HTMLElement | null>(null);
  const tooltipRef = useRef<HTMLSpanElement | null>(null);
  const tooltipViewId = useId();
  const lastTouchTapRef = useRef(0);
  const lastTouchTooltipPinRef = useRef(0);
  const pinnedRef = useRef(false);
  const hover = useCardTooltipHover(triggerRef, tooltipRef, hoverOpenDelayMs);
  const [tooltipPositionStyle, setTooltipPositionStyle] =
    useState<CSSProperties>({});
  const [tooltipPlacement, setTooltipPlacement] = useState<"above" | "below">(
    "below",
  );
  const [tooltipFocusVisible, setTooltipFocusVisible] = useState(false);
  const [tooltipPinnedVisible, setTooltipPinnedVisible] = useState(false);
  const [tooltipImageUnavailable, setTooltipImageUnavailable] = useState(false);

  const classification = useTranslations("Cards.classification");
  const locale = useLocale();
  const typeLine = card
    ? formatCardTypeLine(detail ?? card, classification, locale)
    : "";
  const detailLines =
    card && detail ? catalogDetailLines(detail, typeLine) : [];
  const { title: tooltipTitle, rulesText } = useCardDisplayText(
    card?.catalogCardId,
    card?.title ?? "",
    card && detail ? detail.text : "",
    language,
  );
  const hasRulesLines = rulesText.length > 0;
  const rarityLabel = useCardSetRarityLabel(card?.catalogCardId, card?.setId ?? detail?.setId, card?.rarity?.code);
  const tooltipText = card
    ? deckBuilderCardTooltip(card, detail, typeLine)
    : String(cardId);
  const tooltipImageId =
    detail?.definitionId ??
    detail?.catalogCardId ??
    card?.catalogCardId ??
    cardId;
  const overlayImageId = detail?.definitionId;
  const tooltipImageSource = usePreferredCardImageSource(
    tooltipImageId,
    language,
  );
  useEffect(() => {
    setTooltipImageUnavailable(false);
  }, [tooltipImageId, tooltipImageSource.src]);

  const tooltipImageUrl = tooltipImageUnavailable
    ? undefined
    : tooltipImageSource.src;
  const showImageTooltip = tooltipMode === "image" && Boolean(tooltipImageUrl);
  const effectiveTooltipMode = showImageTooltip
    ? "image"
    : tooltipMode === "image"
      ? "enhanced"
      : tooltipMode;
  const hasTooltipTextContent = Boolean(
    card && (card.title || detailLines.length > 0 || hasRulesLines),
  );
  const tooltipEnabled =
    Boolean(card) && (showImageTooltip || hasTooltipTextContent);
  const tooltipId =
    tooltipEnabled && card
      ? `deck-card-tooltip-${card.catalogCardId}-${tooltipViewId}`
      : undefined;
  const nativeTitle = tooltipEnabled ? undefined : tooltipText;
  const tooltipStats = detail
    ? [
        detail.numeric.cost !== null && detail.numeric.cost !== undefined
          ? { icon: "¢", label: t("cost"), value: String(detail.numeric.cost) }
          : null,
        detail.numeric.installCost !== null &&
        detail.numeric.installCost !== undefined
          ? {
              icon: "↓",
              label: t("install"),
              value: String(detail.numeric.installCost),
            }
          : null,
        detail.numeric.rezCost !== null && detail.numeric.rezCost !== undefined
          ? {
              icon: "R",
              label: t("rez"),
              value: String(detail.numeric.rezCost),
            }
          : null,
        detail.numeric.trashCost !== null &&
        detail.numeric.trashCost !== undefined
          ? {
              icon: "🗑",
              label: t("trash"),
              value: String(detail.numeric.trashCost),
            }
          : null,
        detail.numeric.strength !== null &&
        detail.numeric.strength !== undefined
          ? {
              icon: "⚔",
              label: t("strength"),
              value: String(detail.numeric.strength),
            }
          : null,
        detail.numeric.memoryCost !== null &&
        detail.numeric.memoryCost !== undefined
          ? {
              icon: "MU",
              label: t("memory"),
              value: String(detail.numeric.memoryCost),
            }
          : null,
        detail.numeric.advancementRequirement !== null &&
        detail.numeric.advancementRequirement !== undefined
          ? {
              icon: "⟐",
              label: t("required"),
              value: String(detail.numeric.advancementRequirement),
            }
          : null,
      ].filter(
        (entry): entry is { icon: string; label: string; value: string } =>
          entry !== null,
      )
    : [];
  const showHardwareOverlay =
    Boolean(tooltipImageUrl) &&
    card?.type === "hardware" &&
    Boolean(overlayImageId) &&
    hasGeneratedCardArt(overlayImageId);
  const showOperationOverlay =
    Boolean(tooltipImageUrl) &&
    card?.type === "operation" &&
    Boolean(overlayImageId) &&
    hasGeneratedCardArt(overlayImageId);
  const hasSubroutineMarkers = rulesTextLines(rulesText).some((line) =>
    isSubroutineRuleLine(card?.type ?? "", rulesText, line),
  );
  const tooltipScale = Math.max(0.5, tooltipPercent / 100);
  const showTooltip =
    tooltipEnabled &&
    (hover.visible || tooltipFocusVisible || tooltipPinnedVisible);

  const estimatedTooltipHeight = (): number => {
    if (showImageTooltip) return 320;
    const ruleLineCount = rulesTextLines(rulesText).length;
    const base = effectiveTooltipMode === "enhanced" ? 132 : 78;
    return Math.min(
      320,
      Math.round((base + ruleLineCount * 20) * tooltipScale),
    );
  };

  const computedTooltipMaxWidth = (): number => {
    const viewportLimit = Math.max(160, window.innerWidth - 32);
    const unscaled = showImageTooltip ? 220 : 300;
    return Math.min(Math.round(unscaled * tooltipScale), viewportLimit);
  };

  const updateTooltipPlacement = () => {
    const element = triggerRef.current;
    if (!element) return;
    const cardRect = element.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - cardRect.bottom;
    const spaceAbove = cardRect.top;
    const tooltipHeight = estimatedTooltipHeight();
    const nextTooltipPlacement =
      spaceBelow < tooltipHeight && spaceAbove > spaceBelow ? "above" : "below";
    if (tooltipEnabled) {
      const tooltipMaxWidth = computedTooltipMaxWidth();
      const margin = 16;
      const left = Math.max(
        margin,
        Math.min(
          cardRect.left + 6,
          window.innerWidth - tooltipMaxWidth - margin,
        ),
      );
      const tooltipSizeStyle = showImageTooltip
        ? { width: `${tooltipMaxWidth}px`, maxWidth: `${tooltipMaxWidth}px` }
        : { width: "max-content", maxWidth: `${tooltipMaxWidth}px` };
      setTooltipPositionStyle(
        nextTooltipPlacement === "below"
          ? {
              left: `${left}px`,
              top: `${cardRect.bottom + 8}px`,
              ...tooltipSizeStyle,
            }
          : {
              left: `${left}px`,
              top: `${cardRect.top - 8}px`,
              ...tooltipSizeStyle,
            },
      );
    }
    if (tooltipEnabled) setTooltipPlacement(nextTooltipPlacement);
  };

  const closeTooltip = () => {
    hover.close();
    setTooltipFocusVisible(false);
    pinnedRef.current = false;
    setTooltipPinnedVisible(false);
  };

  const togglePinnedTooltip = () => {
    if (!tooltipEnabled) return;
    hover.close();
    setTooltipFocusVisible(false);
    pinnedRef.current = !pinnedRef.current;
    setTooltipPinnedVisible(pinnedRef.current);
    if (pinnedRef.current) {
      window.dispatchEvent(
        new CustomEvent(CARD_TOOLTIP_PIN_EVENT, {
          detail: { ownerId: tooltipId },
        }),
      );
    }
    updateTooltipPlacement();
  };

  useEffect(() => {
    if (tooltipEnabled) return;
    closeTooltip();
    setTooltipPositionStyle({});
  }, [tooltipEnabled]);

  useEffect(() => {
    const closeWhenOtherTooltipPins = (event: Event) => {
      const ownerId =
        event instanceof CustomEvent
          ? (event.detail as { ownerId?: unknown } | null)?.ownerId
          : undefined;
      if (ownerId !== tooltipId) closeTooltip();
    };
    window.addEventListener(CARD_TOOLTIP_PIN_EVENT, closeWhenOtherTooltipPins);
    return () =>
      window.removeEventListener(
        CARD_TOOLTIP_PIN_EVENT,
        closeWhenOtherTooltipPins,
      );
  }, [tooltipId]);

  useEffect(() => {
    if (!tooltipPinnedVisible) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !triggerRef.current?.contains(target) &&
        !tooltipRef.current?.contains(target)
      )
        closeTooltip();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeTooltip();
    };
    window.addEventListener("click", closeOnOutsideClick, true);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("click", closeOnOutsideClick, true);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [tooltipPinnedVisible]);

  useEffect(() => {
    if (!showTooltip) return;
    updateTooltipPlacement();
  }, [showTooltip, effectiveTooltipMode]);

  return (
    <article
      className={className}
      style={style}
      onClick={onSelect}
      ref={triggerRef}
      title={nativeTitle}
      aria-label={rarityLabel ? `${tooltipTitle}, ${rarityLabel}` : undefined}
      aria-describedby={tooltipId}
      tabIndex={0}
      onDoubleClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest("button, input, select, textarea, a")
        )
          return;
        if (Date.now() - lastTouchTooltipPinRef.current < 700) return;
        event.preventDefault();
        event.stopPropagation();
        togglePinnedTooltip();
      }}
      onPointerUp={(event) => {
        if (event.pointerType !== "touch") return;
        if (
          event.target instanceof Element &&
          event.target.closest("button, input, select, textarea, a")
        )
          return;
        const now = Date.now();
        const elapsed = now - lastTouchTapRef.current;
        lastTouchTapRef.current = now;
        if (elapsed > 60 && elapsed < 420) {
          event.preventDefault();
          lastTouchTooltipPinRef.current = now;
          togglePinnedTooltip();
        }
      }}
      onKeyDown={(event) => {
        if (
          event.target === event.currentTarget &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault();
          togglePinnedTooltip();
        }
      }}
      onFocus={(event) => {
        updateTooltipPlacement();
        if (tooltipEnabled && event.currentTarget.matches(":focus-visible"))
          setTooltipFocusVisible(true);
      }}
      onBlur={() => setTooltipFocusVisible(false)}
      onPointerEnter={(event) => {
        if (tooltipEnabled) hover.open(event);
      }}
      onPointerMove={(event) => {
        if (tooltipEnabled) hover.open(event);
      }}
      onPointerLeave={hover.leave}
    >
      {children}
      {showTooltip && tooltipId && card && typeof document !== "undefined"
        ? createPortal(
            <span
              ref={tooltipRef}
              className={`cardTooltip cardTooltipType-${card.type} ${tooltipPlacement} mode-${effectiveTooltipMode}${showImageTooltip ? " imageOnly" : ""}${tooltipPinnedVisible ? " pinned" : ""} visible`}
              id={tooltipId}
              role="tooltip"
              style={tooltipPositionStyle}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                closeTooltip();
              }}
              onPointerEnter={(event) => hover.open(event, true)}
            >
              {showImageTooltip ? (
                <>
                  {showHardwareOverlay ? (
                    <HardwareImageOverlay
                      title={tooltipTitle}
                      rulesText={rulesText}
                      installCost={detail?.numeric.installCost}
                    />
                  ) : null}
                  {showOperationOverlay ? (
                    <OperationImageOverlay
                      title={tooltipTitle}
                      rulesText={rulesText}
                      cost={detail?.numeric.cost}
                    />
                  ) : null}
                  <span className="cardTooltipFace">
                    <CardImage
                      className="cardTooltipImage"
                      src={tooltipImageUrl}
                      variant="preview"
                      priority
                      decorative
                      onUnavailable={() => setTooltipImageUnavailable(true)}
                    />
                    <CatalogSetSymbol
                      cardId={card.catalogCardId}
                      setId={card.setId ?? detail?.setId}
                      rarity={card.rarity?.code}
                      type={card.type}
                      subtypes={card.subtypes}
                    />
                  </span>
                </>
              ) : (
                <>
                  <strong>{tooltipTitle}</strong>
                  {effectiveTooltipMode === "enhanced" ? (
                    <span className="cardTooltipStats">
                      {tooltipStats.map((stat) => (
                        <span
                          key={`${card.catalogCardId}-tooltip-stat-${stat.label}`}
                          className="cardTooltipStat"
                          title={stat.label}
                        >
                          <span className="icon">{stat.icon}</span>
                          <span>{stat.value}</span>
                        </span>
                      ))}
                    </span>
                  ) : null}
                  {effectiveTooltipMode === "enhanced"
                    ? detailLines.map((line) => (
                        <span
                          key={`${card.catalogCardId}-tooltip-detail-${line}`}
                        >
                          {line}
                        </span>
                      ))
                    : null}
                  <span className="cardTooltipText">
                    {rulesTextLines(rulesText).map((line, index) => (
                      <span
                        key={`${card.catalogCardId}-tooltip-rules-${index}`}
                        className={
                          hasSubroutineMarkers ? "subroutineLine" : undefined
                        }
                      >
                        {shouldAddFallbackSubroutineMarker(
                          card.type,
                          rulesText,
                          line,
                        ) ? (
                          <SubroutineIcon />
                        ) : null}
                        {renderRuleTextSegments(
                          line,
                          `${card.catalogCardId}-tooltip-rules-${index}`,
                        )}
                      </span>
                    ))}
                  </span>
                </>
              )}
              {rarityLabel ? <span>{rarityLabel}</span> : null}
              {poolOrigin ? <SealedOriginDetails origin={poolOrigin} /> : null}
            </span>,
            document.body,
          )
        : null}
    </article>
  );
}

function SealedOriginDetails({
  origin,
}: {
  origin: { booster: number; vital: number };
}) {
  const t = useTranslations("Sealed");
  return (
    <span className="sealedOriginDetails">
      {t("ownOrigin", { booster: origin.booster, vital: origin.vital })}
    </span>
  );
}

function catalogDetailLines(
  card: DeckTooltipDetail,
  classification: string,
): string[] {
  const typeLine = [card.side, classification].filter(Boolean).join(" · ");
  const setLine = catalogSetDetailLabel(card);
  const numberLine = cardMetricLine(card);
  return [typeLine, setLine, numberLine].filter((line): line is string =>
    Boolean(line),
  );
}

function deckBuilderCardTooltip(
  card: DeckTooltipCard,
  detail: DeckTooltipDetail | undefined,
  typeLine: string,
): string {
  return [
    card.title,
    typeLine,
    detail ? catalogSetDetailLabel(detail) : "",
    cardMetricLine(detail),
    detail?.text ?? "",
  ]
    .filter(Boolean)
    .join("\n");
}

"use client";

import { type CardDefinitionId } from "@netgrid/shared";
import { useContext, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "use-intl/react";

import { shouldActivateChronicleCardTouchDoubleTap } from "./chronicle-interaction";
import { CatalogSetSymbol } from "../cards/CardSetSymbol";
import { CardImage } from "../cards/card-image-service";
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
  CARD_TOOLTIP_PIN_EVENT,
  type CardDisplayMode,
} from "../settings/settings-model";
import {
  useCardScaleSettings,
  useCardDisplayText,
  useCardTooltipSettings,
  usePreferredCardImageSource,
} from "../cards/card-display-settings";
import { useCardTooltipHover } from "../cards/useCardTooltipHover";
import { chronicleCardTooltipContentMode } from "./chronicle-card-tooltip-model";
import { ChronicleCardDetailContext } from "./chronicle-card-detail-context";

type ChronicleTriggerCard = {
  setId?: string;
  subtypes?: string[];
  catalogCardId: CardDefinitionId;
  title: string;
  type: string;
  text: string;
  numeric: Record<
    | "cost"
    | "installCost"
    | "rezCost"
    | "trashCost"
    | "strength"
    | "memoryCost",
    number | null | undefined
  >;
};

type ChronicleTriggerItem = {
  id: string;
  cardDetailLines: string[];
};

export function ChronicleCardTrigger({
  className,
  card,
  cardDefinitionId,
  item,
  displayMode,
  disabled,
  title,
  ariaLabel,
  portalTooltip = false,
  onClick,
  children,
}: {
  className: string;
  card: ChronicleTriggerCard | null;
  cardDefinitionId?: CardDefinitionId;
  item: ChronicleTriggerItem;
  displayMode: CardDisplayMode;
  disabled: boolean;
  title: string;
  ariaLabel?: string;
  portalTooltip?: boolean;
  onClick(): void;
  children: ReactNode;
}) {
  const t = useTranslations("Chronicle.entry");
  const cardDetailRequests = useContext(ChronicleCardDetailContext);
  const catalogCardId = card?.catalogCardId ?? cardDefinitionId;
  const detailsPending = Boolean(!card && catalogCardId && cardDetailRequests);
  const detailFailed =
    catalogCardId !== undefined &&
    cardDetailRequests?.failedDetailIds.has(catalogCardId);
  const {
    hoverOpenDelayMs,
    mode: tooltipMode,
    language,
  } = useCardTooltipSettings();
  const { tooltipPercent } = useCardScaleSettings();
  const tooltipViewId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const tooltipRef = useRef<HTMLSpanElement | null>(null);
  const lastTouchTapRef = useRef(0);
  const hover = useCardTooltipHover(triggerRef, tooltipRef, hoverOpenDelayMs);
  const [tooltipFocusVisible, setTooltipFocusVisible] = useState(false);
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const [tooltipPlacement, setTooltipPlacement] = useState<"above" | "below">(
    "below",
  );
  const [tooltipPositionStyle, setTooltipPositionStyle] =
    useState<CSSProperties>({});

  const imageSource = usePreferredCardImageSource(
    card?.catalogCardId,
    language,
  );
  const imageUrl = imageUnavailable ? undefined : imageSource.src;
  useEffect(() => setImageUnavailable(false), [imageSource.src]);
  const { title: tooltipTitle, rulesText } = useCardDisplayText(
    card?.catalogCardId,
    card?.title ?? "",
    card?.text ?? "",
    language,
  );
  const rulesLines = card ? rulesTextLines(rulesText) : [];
  const hasTooltipTextContent = Boolean(
    card &&
    (card.title || item.cardDetailLines.length > 0 || rulesLines.length > 0),
  );
  const tooltipContentMode = chronicleCardTooltipContentMode(
    tooltipMode,
    Boolean(imageUrl),
    hasTooltipTextContent,
  );
  const showImageTooltip = tooltipContentMode === "image";
  const tooltipEnabled =
    !disabled &&
    ((Boolean(card) && tooltipContentMode !== null) || detailsPending);
  const nativeTitle = tooltipEnabled ? undefined : title;
  const showTooltip = tooltipEnabled && (hover.visible || tooltipFocusVisible);
  const cardType = card?.type ?? "";
  const tooltipId =
    tooltipEnabled && catalogCardId
      ? `chronicle-card-tooltip-${`${catalogCardId}-${item.id}`.replace(/[^A-Za-z0-9_-]/g, "-")}`
      : undefined;
  const tooltipOwnerId = `chronicle-card-tooltip-${tooltipViewId}`;
  const hasGeneratedImage = hasGeneratedCardArt(card?.catalogCardId);
  const showHardwareOverlay =
    Boolean(imageUrl) &&
    displayMode === "placeholder" &&
    isHardwareCardType(cardType) &&
    hasGeneratedImage;
  const showOperationOverlay =
    Boolean(imageUrl) &&
    displayMode === "placeholder" &&
    isOperationCardType(cardType) &&
    hasGeneratedImage;
  const cardTypeClassName = chronicleCardTypeClassName(card?.type);
  const tooltipStats = card
    ? [
        card.numeric.cost !== null
          ? {
              icon: "¢",
              label: t("stat.cost"),
              value: String(card.numeric.cost),
            }
          : null,
        card.numeric.installCost !== null
          ? {
              icon: "↓",
              label: t("stat.installCost"),
              value: String(card.numeric.installCost),
            }
          : null,
        card.numeric.rezCost !== null
          ? {
              icon: "R",
              label: t("stat.rezCost"),
              value: String(card.numeric.rezCost),
            }
          : null,
        card.numeric.trashCost !== null
          ? {
              icon: "🗑",
              label: t("stat.trashCost"),
              value: String(card.numeric.trashCost),
            }
          : null,
        card.numeric.strength !== null
          ? {
              icon: "⚔",
              label: t("stat.strength"),
              value: String(card.numeric.strength),
            }
          : null,
        card.numeric.memoryCost !== null
          ? {
              icon: "MU",
              label: t("stat.memoryCost"),
              value: String(card.numeric.memoryCost),
            }
          : null,
      ].filter(
        (entry): entry is { icon: string; label: string; value: string } =>
          entry !== null,
      )
    : [];
  const tooltipScale = Math.max(0.5, tooltipPercent / 100);

  const estimatedTooltipHeight = (): number => {
    if (showImageTooltip) return 320;
    const base = tooltipMode === "enhanced" ? 132 : 78;
    return Math.min(
      320,
      Math.round((base + rulesLines.length * 20) * tooltipScale),
    );
  };

  const computedTooltipMaxWidth = (view: Window): number => {
    const viewportLimit = Math.max(160, view.innerWidth - 32);
    const unscaled = showImageTooltip ? 220 : 300;
    return Math.min(Math.round(unscaled * tooltipScale), viewportLimit);
  };

  const updateTooltipPlacement = () => {
    const element = triggerRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const view = element.ownerDocument.defaultView!;
    const spaceBelow = view.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const tooltipHeight = estimatedTooltipHeight();
    const nextPlacement =
      spaceBelow < tooltipHeight && spaceAbove > spaceBelow ? "above" : "below";
    if (tooltipEnabled) {
      const tooltipMaxWidth = computedTooltipMaxWidth(view);
      const margin = 16;
      const left = Math.max(
        margin,
        Math.min(rect.left + 6, view.innerWidth - tooltipMaxWidth - margin),
      );
      const tooltipSizeStyle = showImageTooltip
        ? { width: `${tooltipMaxWidth}px`, maxWidth: `${tooltipMaxWidth}px` }
        : { width: "max-content", maxWidth: `${tooltipMaxWidth}px` };
      setTooltipPositionStyle(
        nextPlacement === "below"
          ? {
              left: `${left}px`,
              top: `${rect.bottom + 8}px`,
              ...tooltipSizeStyle,
            }
          : {
              left: `${left}px`,
              top: `${rect.top - 8}px`,
              ...tooltipSizeStyle,
            },
      );
      setTooltipPlacement(nextPlacement);
    }
  };

  const closeTooltip = () => {
    hover.close();
    setTooltipFocusVisible(false);
  };

  const openTouchTooltip = () => {
    hover.close();
    setTooltipFocusVisible(true);
    triggerRef.current?.ownerDocument.defaultView?.dispatchEvent(
      new CustomEvent(CARD_TOOLTIP_PIN_EVENT, {
        detail: { ownerId: tooltipOwnerId },
      }),
    );
  };

  const requestMissingDetail = () => {
    if (!card && catalogCardId !== undefined)
      cardDetailRequests?.requestCardDetail(catalogCardId);
  };

  const activateCardPreview = () => {
    if (disabled) return;
    if (!card) {
      requestMissingDetail();
      return;
    }
    onClick();
  };

  useEffect(() => {
    if (tooltipEnabled) return;
    closeTooltip();
    setTooltipPositionStyle({});
  }, [tooltipEnabled]);

  useEffect(() => {
    if (!showTooltip) return;
    const view = triggerRef.current?.ownerDocument.defaultView;
    updateTooltipPlacement();
    view?.addEventListener("resize", updateTooltipPlacement);
    view?.addEventListener("scroll", updateTooltipPlacement, true);
    return () => {
      view?.removeEventListener("resize", updateTooltipPlacement);
      view?.removeEventListener("scroll", updateTooltipPlacement, true);
    };
  }, [showTooltip, tooltipMode, tooltipContentMode]);

  useEffect(() => {
    const closeWhenOtherTooltipOpens = (event: Event) => {
      const ownerId =
        event instanceof CustomEvent
          ? (event.detail as { ownerId?: unknown } | null)?.ownerId
          : undefined;
      if (ownerId === tooltipOwnerId) return;
      closeTooltip();
    };
    const view = triggerRef.current?.ownerDocument.defaultView;
    view?.addEventListener(CARD_TOOLTIP_PIN_EVENT, closeWhenOtherTooltipOpens);
    return () =>
      view?.removeEventListener(
        CARD_TOOLTIP_PIN_EVENT,
        closeWhenOtherTooltipOpens,
      );
  }, [tooltipOwnerId]);

  useEffect(() => {
    if (!tooltipFocusVisible) return;
    const view = triggerRef.current?.ownerDocument.defaultView;
    if (!view) return;
    const closeFocusedTooltipOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof view.Node)) return;
      const triggerElement = triggerRef.current;
      if (
        triggerElement?.contains(target) ||
        tooltipRef.current?.contains(target)
      )
        return;
      closeTooltip();
    };
    view.addEventListener(
      "pointerdown",
      closeFocusedTooltipOnOutsidePointer,
      true,
    );
    return () =>
      view.removeEventListener(
        "pointerdown",
        closeFocusedTooltipOnOutsidePointer,
        true,
      );
  }, [tooltipFocusVisible]);

  const tooltip =
    showTooltip && tooltipId ? (
      <span
        ref={tooltipRef}
        className={`chronicleCardTooltip ${tooltipPlacement} mode-${tooltipMode}${showImageTooltip ? " imageOnly" : ""}${showTooltip ? " visible" : ""}`}
        id={tooltipId}
        role="tooltip"
        style={tooltipPositionStyle}
        onPointerEnter={(event) => hover.open(event, true)}
      >
        {!card ? (
          <>
            <strong>{title}</strong>
            <span role={detailFailed ? "alert" : "status"}>
              {t(detailFailed ? "detailsLoadFailed" : "detailsLoading")}
            </span>
          </>
        ) : showImageTooltip ? (
          <span
            className={`chronicleCardImageFrame ${showHardwareOverlay || showOperationOverlay ? "withOverlay" : ""}`}
          >
            <CardImage
              className="chronicleCardImage"
              src={imageUrl}
              variant="preview"
              priority
              alt={t("imageAlt", { title: tooltipTitle })}
              onUnavailable={() => setImageUnavailable(true)}
            />
            <CatalogSetSymbol
              cardId={card.catalogCardId}
              setId={card.setId}
              type={card.type}
              subtypes={card.subtypes}
            />
            {showHardwareOverlay ? (
              <HardwareImageOverlay
                title={tooltipTitle}
                rulesText={rulesText}
                className="chronicleHardwareOverlay"
                maxLines={2}
                {...(typeof card.numeric.installCost === "number"
                  ? { installCost: card.numeric.installCost }
                  : {})}
              />
            ) : showOperationOverlay ? (
              <OperationImageOverlay
                title={tooltipTitle}
                rulesText={rulesText}
                className="chronicleHardwareOverlay"
                maxLines={2}
                {...(typeof card.numeric.cost === "number"
                  ? { cost: card.numeric.cost }
                  : {})}
              />
            ) : null}
          </span>
        ) : (
          <>
            <strong>{tooltipTitle}</strong>
            {tooltipMode === "enhanced" ? (
              <span className="cardTooltipStats">
                {tooltipStats.map((stat) => (
                  <span
                    key={`${card.catalogCardId}-chronicle-tooltip-stat-${stat.label}`}
                    className="cardTooltipStat"
                    title={stat.label}
                  >
                    <span className="icon">{stat.icon}</span>
                    <span>{stat.value}</span>
                  </span>
                ))}
              </span>
            ) : null}
            {tooltipMode === "enhanced"
              ? item.cardDetailLines.map((line) => (
                  <span key={line}>{line}</span>
                ))
              : null}
            <span className="cardTooltipText">
              {rulesLines.map((line, index) => (
                <span
                  key={`${card.catalogCardId}-chronicle-tooltip-rules-${index}`}
                  className={
                    isSubroutineRuleLine(card.type, rulesText, line)
                      ? "subroutineLine"
                      : undefined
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
                    `${card.catalogCardId}-chronicle-tooltip-rules-${index}`,
                  )}
                </span>
              ))}
            </span>
          </>
        )}
      </span>
    ) : null;

  return (
    <button
      ref={triggerRef}
      className={`${className}${cardTypeClassName ? ` ${cardTypeClassName}` : ""}`}
      type="button"
      disabled={disabled}
      onClick={activateCardPreview}
      title={nativeTitle}
      aria-label={ariaLabel}
      aria-describedby={tooltipId}
      onFocus={(event) => {
        updateTooltipPlacement();
        if (tooltipEnabled && event.currentTarget.matches(":focus-visible")) {
          requestMissingDetail();
          setTooltipFocusVisible(true);
        }
      }}
      onBlur={() => setTooltipFocusVisible(false)}
      onDoubleClick={(event) => {
        if (disabled) return;
        event.preventDefault();
        activateCardPreview();
      }}
      onPointerEnter={(event) => {
        if (tooltipEnabled) {
          requestMissingDetail();
          hover.open(event);
        }
      }}
      onPointerMove={(event) => {
        if (tooltipEnabled) hover.open(event);
      }}
      onPointerUp={(event) => {
        if (event.pointerType !== "touch" || disabled) return;
        requestMissingDetail();
        updateTooltipPlacement();
        if (tooltipEnabled) openTouchTooltip();
        const now = Date.now();
        const previousTapMs = lastTouchTapRef.current;
        lastTouchTapRef.current = now;
        if (shouldActivateChronicleCardTouchDoubleTap(previousTapMs, now)) {
          event.preventDefault();
          activateCardPreview();
        }
      }}
      onPointerLeave={hover.leave}
    >
      {children}
      {portalTooltip && tooltip
        ? createPortal(tooltip, triggerRef.current!.ownerDocument.body)
        : tooltip}
    </button>
  );
}

function chronicleCardTypeClassName(type: string | null | undefined): string {
  const normalized = type
    ?.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized ? `chronicleCardType-${normalized}` : "";
}

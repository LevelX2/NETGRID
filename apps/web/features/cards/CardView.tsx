import { InstallGlow } from "../game-board/InstallHighlights";
import { CardSetSymbol, useCardSetSymbolInfo, useCardSetRarityLabel } from "./CardSetSymbol";
import {
  Check,
  Clipboard,
  Cog,
  Crosshair,
  Eye,
  Play,
  Plus,
  Trash2,
  Wrench,
} from "lucide-react";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ZoneIdentityIcon } from "../game-board/ZoneFrame";
import type { CSSProperties } from "react";
import { maintenanceWindowGermanCardTerms, type Side } from "@netgrid/shared";
import type { LegalAction } from "../../lib/presented-player-view";
import { useLocale, useTranslations } from "use-intl/react";

import {
  CARD_TOOLTIP_OUTSIDE_CARD_CLICK_CLOSE_DELAY_MS,
  CARD_TOOLTIP_PIN_EVENT,
  type CardDisplayMode,
} from "../settings/settings-model";
import {
  advancementCounterDisplay,
  contextualCardActionLabel,
  corpInstalledCardState,
  counterDisplayTooltipText,
  counterDisplaysForRendering,
  inactiveCardZoneClassName,
  isConcealedRunnerResourceCard,
  localizedCardCounterDisplay,
  selectedTargetDisplayLabel,
  variableIceSubtypeBadgeForCard,
  type IceModifierBadgeView,
  type CardMenuLabel,
  type InactiveCardZone,
} from "../../app/action-board-ui";
import { CardImage } from "./card-image-service";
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
} from "./CardTextRendering";
import {
  ActionCardPreviewContext,
  useCardImagePreference,
  useCardDisplayText,
  useCardScaleSettings,
  useCardTooltipSettings,
  usePreferredCardImageSource,
} from "./card-display-settings";
import {
  cardDetailLines,
  cardWithoutDevelopmentCounters,
  type CardDetailTranslate,
} from "./card-detail-lines";
import {
  aiBoonRunStrengthBadgeValue,
  iceStrengthBadgeValue,
  signedStrengthModifier,
  strengthModifierBadgeValue,
  strengthModifierTooltipText,
  type DisplayVisibleCard,
} from "./card-view-model";
import { actionPresentationText } from "../../i18n/action-presentation";
import { publicCardPresentation } from "../../app/public-card-presentation";
import { formatCardTypeLine } from "./card-text-lines";
import { CardActionsPopover } from "./CardActionsPopover";
import {
  AdditionalIceEndRunBadges,
  additionalIceEndRunBadgesForCard,
} from "./AdditionalIceEndRunBadges";
import { useCardTurnStartOrderSettings } from "../actions/TurnStartOrderPreferences";
import { useCardTooltipHover } from "./useCardTooltipHover";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import {
  AdvancementGems,
  AgendaDifficultyBadge,
  CardBadgeLayout,
  CounterDisplayBadge,
  EncounterStrengthBadge,
  IceModifierBadges,
  IcePositionBadge,
  IceStrengthBadge,
  RunStrengthBadge,
  SelectedSubtypeBadge,
  StrengthModifierBadge,
} from "./CardBadges";
import {
  ScoreCardStateBadges,
  scoreCardStateBadges,
  type ScoredAgendaStateLine,
} from "./ScoredAgendaState";

export type CardChoiceShortcut = {
  selected: boolean;
  disabled: boolean;
  onToggle(): void;
  label: string;
  selectedLabel: string;
  icon?: "add" | "eye" | "rd" | "trash";
  selectionOrder?: number;
};

export type PaymentSupportShortcut = {
  identityKey: string | number;
  selected: boolean;
  disabled: boolean;
  label: string;
  selectedLabel: string;
  gainCredits: number;
  onToggle(): void;
};

export function CardView({
  card,
  compact = false,
  preview = false,
  imagePriority = !preview,
  displayMode,
  hiddenSide,
  installedCorpCard = false,
  selected = false,
  actions = [],
  actionDisabled = false,
  highlightPlayableHandCard = false,
  actionMenuAboveMarker = false,
  actionLabelForAction,
  slotClassName,
  slotLabel,
  instanceMarker,
  handCopy,
  positionBadge,
  modifierBadges = [],
  runPositionActive = false,
  runPositionLabel,
  viewMarkerActive = false,
  showAdvancementCounters = true,
  countAdvancementGems = false,
  showScoreStateBadges = false,
  scoreStateBadges: explicitScoreStateBadges = [],
  archiveFacedown = false,
  inactiveZone,
  forceCardBack,
  choiceSelected = false,
  allowTooltipPinOnSelect = false,
  choiceShortcut,
  discardShortcut,
  trashAction,
  paymentSupportShortcuts = [],
  onCardPointerDown,
  onOpenPile,
  onFocus,
  onSelect,
  onActionContextSelect,
  onAction,
}: {
  card: DisplayVisibleCard;
  compact?: boolean;
  preview?: boolean;
  imagePriority?: boolean;
  displayMode: CardDisplayMode;
  hiddenSide?: Side;
  installedCorpCard?: boolean;
  selected?: boolean;
  actions?: LegalAction[];
  actionDisabled?: boolean;
  highlightPlayableHandCard?: boolean;
  actionMenuAboveMarker?: boolean;
  actionLabelForAction?: (action: LegalAction, part?: CardMenuLabel) => string;
  slotClassName?: string;
  /** Name plate drawn by the Rig once its cards become too small to read. */
  slotLabel?: string;
  instanceMarker?: string | null;
  handCopy?: number;
  positionBadge?: string;
  modifierBadges?: IceModifierBadgeView[];
  runPositionActive?: boolean;
  runPositionLabel?: string | undefined;
  viewMarkerActive?: boolean;
  showAdvancementCounters?: boolean;
  countAdvancementGems?: boolean;
  showScoreStateBadges?: boolean;
  scoreStateBadges?: ScoredAgendaStateLine[];
  archiveFacedown?: boolean;
  inactiveZone?: InactiveCardZone;
  forceCardBack?: Side;
  choiceSelected?: boolean;
  allowTooltipPinOnSelect?: boolean;
  choiceShortcut?: CardChoiceShortcut;
  discardShortcut?: { selected: boolean; disabled: boolean; onToggle(): void };
  trashAction?: LegalAction;
  paymentSupportShortcuts?: PaymentSupportShortcut[];
  onCardPointerDown?: React.PointerEventHandler<HTMLButtonElement>;
  onOpenPile?(): void;
  onFocus?(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onSelect?(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onActionContextSelect?(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onAction?(action: LegalAction): void;
}) {
  const t = useTranslations("Cards");
  const translateClassification = useTranslations("Cards.classification");
  const cardPresentationsById = useCatalogCardPresentations();
  const locale = useLocale();
  const resolvedActionLabelForAction =
    actionLabelForAction ??
    ((action: LegalAction) =>
      contextualCardActionLabel(action, cardPresentationsById, locale, card));
  const {
    hoverOpenDelayMs,
    mode: tooltipMode,
    language: tooltipLanguage,
  } = useCardTooltipSettings();
  const followingAction = useContext(ActionCardPreviewContext);
  const { cardLanguage } = useCardImagePreference();
  const { tooltipPercent } = useCardScaleSettings();
  const tooltipViewId = useId();
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const actionMarkerRef = useRef<HTMLButtonElement | null>(null);
  const tooltipOutsideCloseTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const lastTouchTapRef = useRef(0);
  const lastTouchTooltipPinRef = useRef(0);
  const tooltipPinnedVisibleRef = useRef(false);
  const tooltipRef = useRef<HTMLSpanElement | null>(null);
  const hover = useCardTooltipHover(cardRef, tooltipRef, hoverOpenDelayMs);
  const [tooltipPositionStyle, setTooltipPositionStyle] =
    useState<CSSProperties>({});
  const [tooltipPlacement, setTooltipPlacement] = useState<"above" | "below">(
    "below",
  );
  const [suppressCardTooltip, setSuppressCardTooltip] = useState(false);
  const [tooltipFocusVisible, setTooltipFocusVisible] = useState(false);
  const [tooltipPinnedVisible, setTooltipPinnedVisible] = useState(false);
  const [cardImageUnavailable, setCardImageUnavailable] = useState(false);
  const [tooltipImageUnavailable, setTooltipImageUnavailable] = useState(false);
  const turnStartOrderSettings = useCardTurnStartOrderSettings(card);
  const hasPreferenceMenu = Boolean(
    turnStartOrderSettings && !preview && !forceCardBack && !inactiveZone,
  );
  const hasCardActions = actions.length > 0 || hasPreferenceMenu;
  const playableHandHighlight =
    highlightPlayableHandCard &&
    card.known &&
    !preview &&
    !forceCardBack &&
    !inactiveZone &&
    !actionDisabled &&
    actions.some(
      (action) =>
        action.source === card.instanceId &&
        (action.type === "install_card" ||
          action.type === "play_event" ||
          action.type === "play_operation"),
    );
  const showCardActions =
    selected && hasCardActions && (Boolean(onAction) || hasPreferenceMenu);
  const typeClass = card.known && card.type ? ` ${card.type}` : "";
  const tooltipTypeClass =
    card.known && card.type ? ` cardTooltipType-${card.type}` : "";
  const hiddenBackClass = forceCardBack
    ? ` hiddenBack ${forceCardBack}HiddenBack forcedCardBack`
    : !card.known && hiddenSide
      ? ` hiddenBack ${hiddenSide}HiddenBack`
      : "";
  const cardBackSide = forceCardBack ?? (!card.known ? hiddenSide : undefined);
  const concealedRunnerResource = isConcealedRunnerResourceCard(card);
  const knownConcealedRunnerResource =
    card.known && concealedRunnerResource && !forceCardBack;
  const concealedRunnerResourceClass = knownConcealedRunnerResource
    ? " concealedRunnerResource"
    : "";
  const archiveFacedownClass = archiveFacedown ? " archiveFacedown" : "";
  const inactiveZoneClass = inactiveZone
    ? ` inactiveZoneCard ${inactiveCardZoneClassName(inactiveZone)}`
    : "";
  const inactiveZoneBadge = inactiveZone
    ? t(inactiveZone === "heap" ? "heap" : "archive")
    : null;
  const inactiveZoneAriaSuffix = inactiveZone
    ? `, ${t(inactiveZone === "heap" ? "inHeap" : "inArchive")}`
    : "";
  const isCompact = compact || displayMode === "compact";
  const previewCard = preview ? cardWithoutDevelopmentCounters(card) : card;
  const detailCardWithCounters = previewCard.counterDisplays
    ? {
        ...previewCard,
        counterDisplays:
          forceCardBack || preview
            ? []
            : previewCard.counterDisplays
                // Bug markers are public on the installed ICE position;
                // other counters never come through an unknown card back.
                .filter(
                  (display) => card.known || display.counterType === "bug",
                )
                .map((display) => localizedCardCounterDisplay(display, locale)),
      }
    : previewCard;
  // A deliberately displayed card back must not disclose edition metadata.
  const detailCard = cardBackSide
    ? (({ setDetailLabel: _editionLabel, ...rest }) => rest)(detailCardWithCounters)
    : detailCardWithCounters;
  const lifecycleMarkers =
    preview || forceCardBack ? [] : (card.lifecycleMarkers ?? []);
  const sparePartLabel =
    card.known &&
    !forceCardBack &&
    !preview &&
    (card.programReserve || card.iceReserve)
      ? t("sparePart")
      : undefined;
  const maintenance =
    card.known &&
    card.maintenance === true &&
    !preview &&
    !forceCardBack &&
    !inactiveZone;
  const visibleDefinitionId = card.known ? card.definitionId : undefined;
  const setId =
    card.setId ??
    publicCardPresentation(visibleDefinitionId, cardPresentationsById)?.setId;
  const symbolCardId = card.known && !cardBackSide ? visibleDefinitionId : undefined;
  const setBadge = useCardSetSymbolInfo(symbolCardId, setId, card.rarityCode);
  const rarityAriaLabel = useCardSetRarityLabel(symbolCardId, setId, card.rarityCode);
  const germanMaintenanceCard =
    card.known &&
    !forceCardBack &&
    locale === "de" &&
    setId === "maintenance-window";
  const selectedSubtypeLabel =
    (card.selectedSubtype === "black_ops" ||
    card.selectedSubtype === "gray_ops" ||
    card.selectedSubtype === "research"
      ? translateClassification(`subtype.${card.selectedSubtype}`)
      : undefined) ??
    (germanMaintenanceCard && card.selectedSubtype
      ? maintenanceWindowGermanCardTerms.subtype[card.selectedSubtype]
      : undefined) ??
    card.selectedSubtypeLabel;
  const typeLine =
    germanMaintenanceCard && detailCard.type
      ? formatCardTypeLine(
          { type: detailCard.type, subtypes: detailCard.subtypes ?? [], setId },
          translateClassification,
          locale,
        )
      : undefined;
  const detailLines = card.known
    ? cardDetailLines(
        selectedSubtypeLabel === undefined
          ? detailCard
          : { ...detailCard, selectedSubtypeLabel },
        t as unknown as CardDetailTranslate,
        typeLine,
      )
    : [];
  const { title: displayTitle, rulesText } = useCardDisplayText(
    visibleDefinitionId,
    card.known ? (card.title ?? "") : "",
    card.known ? (card.rulesText ?? "") : "",
    cardLanguage,
  );
  const { title: tooltipTitle, rulesText: tooltipRulesText } =
    useCardDisplayText(
      visibleDefinitionId,
      card.known ? (card.title ?? "") : "",
      card.known ? (card.rulesText ?? "") : "",
      tooltipLanguage,
    );
  const hasRulesText = rulesText.length > 0;
  const hasRulesLines = rulesTextLines(tooltipRulesText).length > 0;
  const hasSubroutineMarkers = rulesTextLines(rulesText).some((line) =>
    isSubroutineRuleLine(card.type ?? "", rulesText, line),
  );
  const tooltipHasSubroutineMarkers = rulesTextLines(tooltipRulesText).some(
    (line) => isSubroutineRuleLine(card.type ?? "", tooltipRulesText, line),
  );
  const tooltipText = card.known
    ? [
        tooltipTitle,
        sparePartLabel,
        maintenance ? t("maintenance") : undefined,
        ...detailLines,
        tooltipRulesText,
        ...lifecycleMarkers.map(
          (marker) => `${marker.label}: ${marker.detail}`,
        ),
      ]
        .filter(Boolean)
        .join("\n")
    : undefined;
  const preferredImageSource = usePreferredCardImageSource(visibleDefinitionId);
  const tooltipImageSource = usePreferredCardImageSource(
    visibleDefinitionId,
    tooltipLanguage,
  );
  const preferredImageUrl = preferredImageSource.src;
  useEffect(() => {
    setCardImageUnavailable(false);
  }, [preferredImageUrl]);
  useEffect(() => {
    setTooltipImageUnavailable(false);
  }, [tooltipImageSource.src]);

  const candidateCardImageUrl =
    card.known && displayMode === "placeholder" && !forceCardBack
      ? preferredImageUrl
      : undefined;
  const cardImageUrl = cardImageUnavailable ? undefined : candidateCardImageUrl;
  const usesTextCardLayout =
    displayMode === "text-card" ||
    (displayMode === "placeholder" && !cardImageUrl);
  const modeClass = usesTextCardLayout
    ? " textCard"
    : displayMode === "compact"
      ? " compactCard"
      : " placeholderCard";
  const tooltipImageUrl =
    card.known && !cardBackSide && !tooltipImageUnavailable
      ? tooltipImageSource.src
      : undefined;
  const showImageTooltip = tooltipMode === "image" && Boolean(tooltipImageUrl);
  const effectiveTooltipMode = showImageTooltip
    ? "image"
    : tooltipMode === "image"
      ? "enhanced"
      : tooltipMode;
  const hasTooltipTextContent =
    Boolean(displayTitle) || detailLines.length > 0 || hasRulesLines;
  const tooltipAvailable =
    card.known &&
    !showCardActions &&
    (showImageTooltip || hasTooltipTextContent);
  const canPinTooltip =
    tooltipAvailable && !onOpenPile && (!onSelect || allowTooltipPinOnSelect);
  const tooltipEnabled =
    tooltipAvailable && (!suppressCardTooltip || tooltipPinnedVisible);
  const showTooltip =
    tooltipEnabled &&
    (hover.visible || tooltipFocusVisible || tooltipPinnedVisible);
  const tooltipDomId = `${card.instanceId}-${tooltipViewId}`.replace(
    /[^A-Za-z0-9_-]/g,
    "-",
  );
  const tooltipId = tooltipEnabled ? `card-tooltip-${tooltipDomId}` : undefined;
  const tooltipOwnerId = `card-tooltip-owner-${tooltipDomId}`;
  const nativeTitle =
    tooltipEnabled || showCardActions || suppressCardTooltip
      ? undefined
      : tooltipText;
  const tooltipStats = card.known
    ? [
        card.cost !== undefined
          ? { icon: "¢", label: t("tooltip.cost"), value: String(card.cost) }
          : null,
        card.installCost !== undefined
          ? {
              icon: "↓",
              label: t("tooltip.install"),
              value: String(card.installCost),
            }
          : null,
        card.rezCost !== undefined
          ? { icon: "R", label: t("tooltip.rez"), value: String(card.rezCost) }
          : null,
        card.trashCost !== undefined
          ? {
              icon: "🗑",
              label: t("tooltip.trash"),
              value: String(card.trashCost),
            }
          : null,
        card.strength !== undefined
          ? {
              icon: "⚔",
              label: t("tooltip.strength"),
              value: String(card.strength),
            }
          : null,
        card.memoryCost !== undefined
          ? {
              icon: "MU",
              label: t("tooltip.memory"),
              value: String(card.memoryCost),
            }
          : null,
      ].filter(
        (entry): entry is { icon: string; label: string; value: string } =>
          entry !== null,
      )
    : [];
  const visualImageUrl = cardImageUrl;
  const isHardwareImageCard =
    Boolean(visualImageUrl) &&
    card.known &&
    isHardwareCardType(card.type) &&
    hasGeneratedCardArt(card.definitionId);
  const isOperationImageCard =
    Boolean(visualImageUrl) &&
    card.known &&
    isOperationCardType(card.type) &&
    hasGeneratedCardArt(card.definitionId);
  const showArtBlock =
    !visualImageUrl && displayMode === "placeholder" && !usesTextCardLayout;
  const metaText = card.known ? detailLines.join(" · ") : t("hidden");
  const showMetaLine =
    !visualImageUrl &&
    Boolean(metaText) &&
    (!card.known || !compact || displayMode === "compact" || preview);
  const showRulesPreview =
    !cardBackSide &&
    !visualImageUrl &&
    card.known &&
    hasRulesText &&
    (!isCompact || displayMode === "compact");
  const [textCardScale, setTextCardScale] = useState(1);

  useEffect(() => {
    if (!usesTextCardLayout) {
      setTextCardScale(1);
      return;
    }

    let cancelled = false;
    let animationFrame: number | null = null;
    const fitText = () => {
      const element = cardRef.current;
      if (cancelled || !element || element.clientHeight === 0) return;
      const requiredHeight = element.scrollHeight;
      const availableHeight = element.clientHeight;
      const nextScale = Math.max(
        0.36,
        Math.min(1, (availableHeight / requiredHeight) * 0.98),
      );
      setTextCardScale((currentScale) =>
        Math.abs(currentScale - nextScale) < 0.01 ? currentScale : nextScale,
      );
    };
    const scheduleFit = () => {
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(fitText);
    };
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(scheduleFit);

    observer?.observe(cardRef.current!);
    scheduleFit();
    return () => {
      cancelled = true;
      observer?.disconnect();
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    };
  }, [
    usesTextCardLayout,
    displayTitle,
    metaText,
    rulesText,
    setId,
    setBadge.setId,
  ]);

  const cardStyle = usesTextCardLayout
    ? ({ "--text-card-scale": String(textCardScale) } as CSSProperties)
    : undefined;
  const tooltipScale = Math.max(0.5, tooltipPercent / 100);
  const installedState = installedCorpCard
    ? corpInstalledCardState(card)
    : null;
  const advancementDisplay =
    showAdvancementCounters && !preview
      ? advancementCounterDisplay(card)
      : null;
  const advancementCount = advancementDisplay?.amount ?? 0;
  const advancementLabel = advancementDisplay
    ? t(card.known ? "advancement" : "publicAdvancement", {
        count: advancementDisplay.amount,
      })
    : null;
  const { advancementRequirement, agendaDifficultyModifier } = card;
  let agendaDifficultyBadge: { value: string; tooltip: string } | undefined;
  if (
    card.known &&
    card.type === "agenda" &&
    !preview &&
    !forceCardBack &&
    advancementRequirement !== undefined &&
    agendaDifficultyModifier !== undefined &&
    agendaDifficultyModifier !== 0
  ) {
    const sign = agendaDifficultyModifier < 0 ? "−" : "+";
    const value = `${sign}${Math.abs(agendaDifficultyModifier)}`;
    agendaDifficultyBadge = {
      value,
      tooltip: t("agendaDifficultyModifier", {
        value,
        printed: advancementRequirement - agendaDifficultyModifier,
        current: advancementRequirement,
      }),
    };
  }
  const strengthModifier = strengthModifierBadgeValue(card, {
    preview,
    forceCardBack: Boolean(forceCardBack),
  });
  const encounterStrengthModifier =
    card.known && !preview && !forceCardBack
      ? card.encounterStrengthModifier
      : undefined;
  const iceStrength = iceStrengthBadgeValue(card, {
    preview,
    forceCardBack: Boolean(forceCardBack),
  });
  const aiBoonRunStrength = aiBoonRunStrengthBadgeValue(card, {
    preview,
    forceCardBack: Boolean(forceCardBack),
  });
  const variableSubtypeBadge = preview
    ? null
    : variableIceSubtypeBadgeForCard(card, locale);
  const effectiveModifierBadges = variableSubtypeBadge
    ? [...modifierBadges, variableSubtypeBadge]
    : modifierBadges;
  const additionalSubroutineBadges =
    preview || forceCardBack || inactiveZone
      ? []
      : additionalIceEndRunBadgesForCard(
          card,
          locale,
          cardPresentationsById,
          effectiveModifierBadges,
        );
  const tapped =
    card.known && card.tapped === true && !preview && !forceCardBack;
  const scoreStateBadges =
    explicitScoreStateBadges.length > 0
      ? explicitScoreStateBadges
      : showScoreStateBadges
        ? scoreCardStateBadges(card)
        : [];
  const renderedCounterDisplays = counterDisplaysForRendering(detailCard);
  const selectedTarget =
    preview || forceCardBack ? null : selectedTargetDisplayLabel(card);
  const selectedSubtype =
    card.known && !preview && !forceCardBack ? selectedSubtypeLabel : undefined;
  const effectiveSubroutineCount = card.effectiveRunQuote?.subroutines.length;
  const counterAriaSuffix = renderedCounterDisplays
    .map((display) =>
      display.id === "ice_mark_modifier" || display.counterType === "strain"
        ? counterDisplayTooltipText(display, locale, effectiveSubroutineCount)
        : display.ariaLabel,
    )
    .filter(Boolean)
    .join(", ");
  const scoreStateAriaSuffix = scoreStateBadges
    .map((badge) => `${badge.value}: ${badge.label}`)
    .join(", ");
  const tappedAriaSuffix = tapped ? t("tapped") : "";
  const visibleStrengthAriaSuffix =
    aiBoonRunStrength !== null
      ? t("strength", { value: aiBoonRunStrength })
      : iceStrength !== null
        ? t("strength", { value: iceStrength })
        : "";
  const strengthModifierAriaSuffix =
    encounterStrengthModifier !== undefined
      ? actionPresentationText(locale, "tooltipEncounterStrength", {
          amount: signedStrengthModifier(encounterStrengthModifier),
        })
      : strengthModifier !== null
        ? strengthModifierTooltipText(card, strengthModifier, locale)
        : "";
  const concealedRunnerResourceAriaSuffix = knownConcealedRunnerResource
    ? t("concealedRunnerResource")
    : "";
  const cardStateAriaText = [
    playableHandHighlight ? t("playableNow") : "",
    tappedAriaSuffix,
    sparePartLabel,
    maintenance ? t("maintenance") : "",
    concealedRunnerResourceAriaSuffix,
    visibleStrengthAriaSuffix,
    strengthModifierAriaSuffix,
    agendaDifficultyBadge?.tooltip,
    ...additionalSubroutineBadges.map((badge) => badge.ariaLabel),
    counterAriaSuffix,
    scoreStateAriaSuffix,
  ]
    .filter(Boolean)
    .join(", ");
  const cardStateAria = cardStateAriaText ? `, ${cardStateAriaText}` : "";
  const modifierBadgeAria = effectiveModifierBadges
    .map((badge) => badge.ariaLabel)
    .join(", ");
  const modifierBadgeAriaSuffix = modifierBadgeAria
    ? `, ${modifierBadgeAria}`
    : "";
  const setSymbol = setBadge.setId ? (
    <CardSetSymbol
      setId={setBadge.setId}
      cardId={symbolCardId}
      type={card.type}
      subtypes={card.printedSubtypes ?? card.subtypes}
      rarity={setBadge.rarity}
    />
  ) : null;
  const setBadgeTitle = setBadge.setId ? card.setDetailLabel : undefined;
  const setBadgeAriaSuffix = [setBadgeTitle ? t("set", { set: setBadgeTitle }) : undefined, rarityAriaLabel]
    .filter(Boolean).map((label) => `, ${label}`).join("");
  const copyMarker = handCopy ? `#${handCopy}` : instanceMarker;
  const instanceMarkerAriaSuffix = copyMarker
    ? `, ${t("instance", { instance: copyMarker })}`
    : "";
  const lifecycleMarkerAriaSuffix =
    lifecycleMarkers.length > 0
      ? `, ${lifecycleMarkers.map((marker) => `${marker.label}: ${marker.detail}`).join(", ")}`
      : "";
  const cardAriaLabel =
    showAdvancementCounters && advancementLabel
      ? card.known
        ? `${t("card")} ${displayTitle}, ${advancementLabel}${instanceMarkerAriaSuffix}${lifecycleMarkerAriaSuffix}${setBadgeAriaSuffix}${archiveFacedown ? `, ${t("archiveFacedown")}` : ""}${inactiveZoneAriaSuffix}${forceCardBack ? `, ${t("backShown")}` : ""}${viewMarkerActive ? `, ${t("beingViewed")}` : ""}${cardStateAria}${modifierBadgeAriaSuffix}`
        : `${t("hiddenCard")}, ${advancementLabel}`
      : card.known
        ? `${t("card")} ${displayTitle}${instanceMarkerAriaSuffix}${lifecycleMarkerAriaSuffix}${setBadgeAriaSuffix}${archiveFacedown ? `, ${t("archiveFacedown")}` : ""}${inactiveZoneAriaSuffix}${forceCardBack ? `, ${t("backShown")}` : ""}${viewMarkerActive ? `, ${t("beingViewed")}` : ""}${cardStateAria}${modifierBadgeAriaSuffix}`
        : `${t("hiddenCard")}${inactiveZoneAriaSuffix}${modifierBadgeAriaSuffix}`;

  const computedTooltipMaxWidth = (view: Window): number => {
    const viewportLimit = Math.max(160, view.innerWidth - 32);
    const unscaled = showImageTooltip ? 220 : 300;
    return Math.min(Math.round(unscaled * tooltipScale), viewportLimit);
  };

  const clearTooltipOutsideCloseTimer = () => {
    if (tooltipOutsideCloseTimerRef.current !== null) {
      clearTimeout(tooltipOutsideCloseTimerRef.current);
      tooltipOutsideCloseTimerRef.current = null;
    }
  };

  const setPinnedTooltipVisible = (visible: boolean) => {
    tooltipPinnedVisibleRef.current = visible;
    setTooltipPinnedVisible(visible);
  };

  const updateTooltipPlacement = () => {
    const element = cardRef.current;
    const tooltip = tooltipRef.current;
    if (!element || !tooltipEnabled || !tooltip) return;
    const cardRect = element.getBoundingClientRect();
    const view = element.ownerDocument.defaultView!;
    const visualViewport = view.visualViewport;
    const viewportHeight = visualViewport?.height ?? view.innerHeight;
    const viewportTop = visualViewport?.offsetTop ?? 0;
    const viewportBottom = viewportTop + viewportHeight;
    const margin = 16;
    const maxHeight = Math.max(1, viewportHeight - margin * 2);
    const tooltipHeight = Math.min(
      tooltip.getBoundingClientRect().height,
      maxHeight,
    );
    const spaceBelow = viewportBottom - cardRect.bottom;
    const spaceAbove = cardRect.top - viewportTop;
    const nextTooltipPlacement =
      spaceBelow < tooltipHeight && spaceAbove > spaceBelow ? "above" : "below";
    const tooltipMaxWidth = computedTooltipMaxWidth(view);
    const left = Math.max(
      margin,
      Math.min(cardRect.left + 6, view.innerWidth - tooltipMaxWidth - margin),
    );
    const tooltipSizeStyle = showImageTooltip
      ? { width: `${tooltipMaxWidth}px`, maxWidth: `${tooltipMaxWidth}px` }
      : { width: "max-content", maxWidth: `${tooltipMaxWidth}px` };
    const preferredTop =
      nextTooltipPlacement === "below"
        ? cardRect.bottom + 8
        : cardRect.top - 8 - tooltipHeight;
    const top = Math.max(
      viewportTop + margin,
      Math.min(preferredTop, viewportBottom - margin - tooltipHeight),
    );
    setTooltipPositionStyle({
      left: `${left}px`,
      top: `${top}px`,
      maxHeight: `${maxHeight}px`,
      overflowY: "auto",
      transform: "none",
      ...tooltipSizeStyle,
    });
    setTooltipPlacement(nextTooltipPlacement);
  };

  const setCounterHelpTooltipActive = (active: boolean) => {
    setSuppressCardTooltip(active);
    if (active) {
      hover.close();
      setTooltipFocusVisible(false);
    }
  };

  useEffect(() => {
    tooltipPinnedVisibleRef.current = tooltipPinnedVisible;
  }, [tooltipPinnedVisible]);

  useEffect(() => {
    if (tooltipAvailable) return;
    hover.close();
    clearTooltipOutsideCloseTimer();
    setTooltipFocusVisible(false);
    setPinnedTooltipVisible(false);
    setTooltipPositionStyle({});
  }, [tooltipAvailable]);

  const togglePinnedTooltip = () => {
    if (!canPinTooltip) return;
    hover.close();
    clearTooltipOutsideCloseTimer();
    setSuppressCardTooltip(false);
    setTooltipFocusVisible(false);
    const nextVisible = !tooltipPinnedVisibleRef.current;
    setPinnedTooltipVisible(nextVisible);
    if (nextVisible) {
      cardRef.current?.ownerDocument.defaultView?.dispatchEvent(
        new CustomEvent(CARD_TOOLTIP_PIN_EVENT, {
          detail: { ownerId: tooltipOwnerId },
        }),
      );
    }
    updateTooltipPlacement();
  };

  const closePinnedTooltip = () => {
    hover.close();
    clearTooltipOutsideCloseTimer();
    setTooltipFocusVisible(false);
    setPinnedTooltipVisible(false);
  };

  useEffect(() => {
    if (!showTooltip || !tooltipRef.current) return;
    const view = tooltipRef.current.ownerDocument.defaultView!;
    updateTooltipPlacement();
    const observer = new ResizeObserver(updateTooltipPlacement);
    observer.observe(tooltipRef.current);
    view.addEventListener("resize", updateTooltipPlacement);
    view.addEventListener("scroll", updateTooltipPlacement, true);
    view.visualViewport?.addEventListener("resize", updateTooltipPlacement);
    return () => {
      observer.disconnect();
      view.removeEventListener("resize", updateTooltipPlacement);
      view.removeEventListener("scroll", updateTooltipPlacement, true);
      view.visualViewport?.removeEventListener(
        "resize",
        updateTooltipPlacement,
      );
    };
  }, [showTooltip, tooltipMode, tooltipScale]);

  useEffect(() => {
    const closeWhenOtherTooltipPins = (event: Event) => {
      const ownerId =
        event instanceof CustomEvent
          ? (event.detail as { ownerId?: unknown } | null)?.ownerId
          : undefined;
      if (ownerId === tooltipOwnerId) return;
      hover.close();
      clearTooltipOutsideCloseTimer();
      setPinnedTooltipVisible(false);
      setTooltipFocusVisible(false);
    };
    const view = cardRef.current?.ownerDocument.defaultView;
    view?.addEventListener(CARD_TOOLTIP_PIN_EVENT, closeWhenOtherTooltipPins);
    return () =>
      view?.removeEventListener(
        CARD_TOOLTIP_PIN_EVENT,
        closeWhenOtherTooltipPins,
      );
  }, [tooltipOwnerId]);

  useEffect(() => {
    if (!tooltipPinnedVisible) return;
    const view = cardRef.current?.ownerDocument.defaultView;
    if (!view) return;
    const closePinnedTooltipOnOutsideClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof view.Node)) return;
      const cardElement = cardRef.current;
      const tooltipElement = tooltipRef.current;
      if (cardElement?.contains(target) || tooltipElement?.contains(target))
        return;
      clearTooltipOutsideCloseTimer();
      const targetElement =
        target instanceof view.Element ? target : target.parentElement;
      const clickedCard = targetElement?.closest(
        'button[data-testid="known-card"], button[data-testid="hidden-card"], button[data-testid="card-choice-card"]',
      );
      if (clickedCard) {
        if (event.detail > 1) return;
        tooltipOutsideCloseTimerRef.current = setTimeout(() => {
          tooltipOutsideCloseTimerRef.current = null;
          if (tooltipPinnedVisibleRef.current) closePinnedTooltip();
        }, CARD_TOOLTIP_OUTSIDE_CARD_CLICK_CLOSE_DELAY_MS);
        return;
      }
      closePinnedTooltip();
    };
    view.addEventListener("click", closePinnedTooltipOnOutsideClick, true);
    return () => {
      view.removeEventListener("click", closePinnedTooltipOnOutsideClick, true);
      clearTooltipOutsideCloseTimer();
    };
  }, [tooltipPinnedVisible]);

  useEffect(
    () => () => {
      clearTooltipOutsideCloseTimer();
    },
    [],
  );

  const tooltipElement =
    showTooltip && tooltipId ? (
      <span
        ref={tooltipRef}
        className={`cardTooltip${tooltipTypeClass} ${tooltipPlacement} mode-${effectiveTooltipMode}${showImageTooltip ? " imageOnly" : ""}${tooltipPinnedVisible ? " pinned" : ""}${showTooltip ? " visible" : ""}`}
        id={tooltipId}
        role="tooltip"
        style={tooltipPositionStyle}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          closePinnedTooltip();
        }}
        onPointerDown={(event) => {
          if (tooltipPinnedVisible) event.stopPropagation();
        }}
        onPointerEnter={(event) => hover.open(event, true)}
      >
        {showImageTooltip ? (
          <span className="cardTooltipFace">
            <CardImage
              className="cardTooltipImage"
              src={tooltipImageUrl}
              variant="preview"
              priority
              decorative
              onUnavailable={() => setTooltipImageUnavailable(true)}
            />
            {setSymbol}
          </span>
        ) : (
          <>
            <strong>{tooltipTitle}</strong>
            {sparePartLabel && <span>{sparePartLabel}</span>}
            {effectiveTooltipMode === "enhanced" ? (
              <span className="cardTooltipStats">
                {tooltipStats.map((stat) => (
                  <span
                    key={`${card.instanceId}-tooltip-stat-${stat.label}`}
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
              ? detailLines.map((line) => <span key={line}>{line}</span>)
              : null}
            <span className="cardTooltipText">
              {rulesTextLines(tooltipRulesText).map((line, index) => (
                <span
                  key={`${card.instanceId}-tooltip-rules-${index}`}
                  className={
                    tooltipHasSubroutineMarkers ? "subroutineLine" : undefined
                  }
                >
                  {shouldAddFallbackSubroutineMarker(
                    card.type ?? "",
                    tooltipRulesText,
                    line,
                  ) ? (
                    <SubroutineIcon />
                  ) : null}
                  {renderRuleTextSegments(
                    line,
                    `${card.instanceId}-tooltip-rules-${index}`,
                  )}
                </span>
              ))}
            </span>
          </>
        )}
      </span>
    ) : null;

  return (
    <div
      className={`cardSlot${slotClassName ? ` ${slotClassName}` : ""}${showCardActions ? " actionMenuOpen" : ""}${viewMarkerActive ? " viewMarkerActiveSlot" : ""}`}
      data-card-name={slotLabel}
    >
      {handCopy ? (
        <span className="cardPositionBadge" aria-hidden="true">{copyMarker}</span>
      ) : null}
      {instanceMarker ? (
        <span
          className="cardInstanceMarker"
          tabIndex={0}
          aria-label={t("instanceLabel", {
            card: displayTitle ?? t("card"),
            instance: instanceMarker,
          })}
          data-tooltip={t("instanceTooltip", {
            card: displayTitle ?? t("card"),
            instance: instanceMarker,
          })}
          title={`${displayTitle ?? t("card")} ${instanceMarker}`}
        >
          {instanceMarker}
        </span>
      ) : null}
      {lifecycleMarkers.length > 0 ? (
        <span className="cardLifecycleMarkers">
          {lifecycleMarkers.map((marker) => (
            <span
              className="cardLifecycleMarker"
              key={`${marker.kind}-${marker.label}`}
              tabIndex={0}
              aria-label={`${marker.label}: ${marker.detail}`}
              data-tooltip={`${marker.label}: ${marker.detail}`}
              title={`${marker.label}: ${marker.detail}`}
            >
              {marker.label}
            </span>
          ))}
        </span>
      ) : null}
      {positionBadge ? <IcePositionBadge position={positionBadge} /> : null}
      {runPositionActive ? (
        <span
          className="runPositionMarker"
          tabIndex={0}
          aria-label={runPositionLabel ?? t("currentIce")}
          data-tooltip={runPositionLabel ?? t("currentIce")}
          title={runPositionLabel ?? t("currentIce")}
        >
          <Crosshair size={14} strokeWidth={2.4} aria-hidden="true" />
        </span>
      ) : null}
      {viewMarkerActive ? (
        <span
          className="cardViewMarker"
          tabIndex={0}
          aria-label={t("beingViewed")}
          data-tooltip={t("beingViewed")}
          title={t("beingViewed")}
        >
          <Eye size={14} strokeWidth={2.4} aria-hidden="true" />
        </span>
      ) : null}
      <button
        ref={cardRef}
        tabIndex={onOpenPile ? -1 : undefined}
        type="button"
        className={`card${card.known ? typeClass : " hidden"}${hiddenBackClass}${concealedRunnerResourceClass}${archiveFacedownClass}${inactiveZoneClass}${modeClass}${visualImageUrl ? " withImage" : ""}${preview ? " preview" : ""}${tapped ? " tappedCard" : ""}${installedState === "unrezzed" ? " unrezzedInstalled" : ""}${installedState === "rezzed" ? " rezzedInstalled" : ""}${effectiveModifierBadges.length > 0 ? " hasModifierBadges" : ""}${hasCardActions ? " hasActions" : ""}${playableHandHighlight ? " playableHandCard" : ""}${selected ? " selectedActionSource" : ""}${choiceSelected ? " choiceSelected" : ""}${discardShortcut?.selected ? " discardSelected" : ""}${viewMarkerActive ? " viewMarkerActive" : ""}`}
        aria-current={runPositionActive ? "step" : undefined}
        data-card-sortable={onCardPointerDown ? "" : undefined}
        onPointerDown={onCardPointerDown}
        onDragStart={onCardPointerDown ? (event) => event.preventDefault() : undefined}
        style={cardStyle}
        onClick={() => {
          if (onOpenPile) {
            hover.close();
            setTooltipFocusVisible(false);
            onOpenPile();
            return;
          }
          if (showCardActions) setSuppressCardTooltip(true);
          updateTooltipPlacement();
          if (onSelect) onSelect(card, hiddenSide);
          onFocus?.(card, hiddenSide);
        }}
        onFocus={(event) => {
          updateTooltipPlacement();
          if (tooltipEnabled && event.currentTarget.matches(":focus-visible"))
            setTooltipFocusVisible(true);
          onFocus?.(card, hiddenSide);
        }}
        onBlur={() => setTooltipFocusVisible(false)}
        onDoubleClick={(event) => {
          if (!canPinTooltip) return;
          if (Date.now() - lastTouchTooltipPinRef.current < 700) return;
          event.preventDefault();
          togglePinnedTooltip();
        }}
        onPointerEnter={(event) => {
          // A board update can move a different card under a stationary pointer.
          if (!followingAction && event.pointerType !== "touch")
            onFocus?.(card, hiddenSide);
          updateTooltipPlacement();
          if (tooltipEnabled) hover.open(event);
        }}
        onPointerMove={(event) => {
          if (event.pointerType === "touch") return;
          if (followingAction) onFocus?.(card, hiddenSide);
          const target = event.target;
          if (
            target instanceof Element &&
            target.closest(".counterHelpTooltipTrigger")
          )
            return;
          if (suppressCardTooltip) setSuppressCardTooltip(false);
          if (tooltipAvailable) hover.open(event);
        }}
        onPointerUp={(event) => {
          if (event.pointerType !== "touch" || !canPinTooltip) return;
          const now = Date.now();
          const elapsed = now - lastTouchTapRef.current;
          lastTouchTapRef.current = now;
          if (elapsed > 60 && elapsed < 420) {
            event.preventDefault();
            lastTouchTooltipPinRef.current = now;
            togglePinnedTooltip();
          }
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "touch") return;
          setSuppressCardTooltip(false);
          hover.leave(event);
        }}
        aria-label={cardAriaLabel}
        aria-pressed={onSelect ? choiceSelected : undefined}
        aria-describedby={tooltipId}
        title={nativeTitle}
        data-testid={
          onSelect
            ? "card-choice-card"
            : card.known
              ? "known-card"
              : "hidden-card"
        }
        data-known={card.known ? "true" : "false"}
        data-concealed-runner-resource={
          concealedRunnerResource ? "true" : undefined
        }
        data-archive-facedown={archiveFacedown ? "true" : undefined}
        data-inactive-zone={inactiveZone}
        data-reserve-card={sparePartLabel ? true : undefined}
      >
        <InstallGlow id={card.instanceId} />
        {cardBackSide ? (
          <span
            className={`cardBackImage ${cardBackSide}CardBackImage`}
            aria-hidden="true"
          />
        ) : null}
        {visualImageUrl ? (
          <span className="cardImageFace">
            <CardImage
              className="cardImage"
              src={visualImageUrl}
              variant={preview ? "preview" : "thumb"}
              priority={imagePriority}
              loadingTitle={displayTitle}
              decorative
              onUnavailable={() => setCardImageUnavailable(true)}
            />
            {setSymbol}
          </span>
        ) : null}
        {isHardwareImageCard ? (
          <HardwareImageOverlay
            title={displayTitle}
            rulesText={rulesText}
            {...(card.installCost !== undefined
              ? { installCost: card.installCost }
              : {})}
          />
        ) : isOperationImageCard ? (
          <OperationImageOverlay
            title={displayTitle}
            rulesText={rulesText}
            {...(card.cost !== undefined ? { cost: card.cost } : {})}
          />
        ) : null}
        {showArtBlock ? <span className="cardArt" aria-hidden="true" /> : null}
        {visualImageUrl ? null : (
          <span className="cardTitle">
            {card.known ? displayTitle : t("hiddenCard")}
          </span>
        )}
        {!visualImageUrl && setSymbol}
        <CardBadgeLayout overImage={Boolean(visualImageUrl)}>
          {sparePartLabel && (
            <span className="sparePartBadge" aria-hidden="true">
              <Cog strokeWidth={2.5} />
            </span>
          )}
          {inactiveZoneBadge ? (
            <span className="cardInactiveZoneBadge" aria-hidden="true">
              {inactiveZone === "heap" ? (
                <Trash2 size={10} strokeWidth={2.4} />
              ) : (
                <Clipboard size={10} strokeWidth={2.4} />
              )}
              <span>{inactiveZoneBadge}</span>
            </span>
          ) : null}
          {tapped ? (
            <span className="cardTappedBadge" aria-hidden="true">
              <span>{t("tapped")}</span>
            </span>
          ) : null}
          {maintenance ? (
            <span className="cardTappedBadge maintenance" aria-hidden="true">
              <span
                className="cardMaintenanceState"
                data-testid="card-maintenance-badge"
              >
                <Wrench size={10} />
                <span>{t("maintenance")}</span>
              </span>
            </span>
          ) : null}
          {selectedSubtype ? (
            <SelectedSubtypeBadge
              label={selectedSubtype}
              onHelpTooltipVisibilityChange={setCounterHelpTooltipActive}
            />
          ) : null}
          {selectedTarget ? (
            <span
              className="cardSelectedTargetBadge"
              tabIndex={0}
              aria-label={t("targetIce", { target: selectedTarget })}
              data-tooltip={t("targetIce", { target: selectedTarget })}
              title={t("targetIce", { target: selectedTarget })}
            >
              {selectedTarget}
            </span>
          ) : null}
          {effectiveModifierBadges.length > 0 ? (
            <IceModifierBadges badges={effectiveModifierBadges} />
          ) : null}
          {additionalSubroutineBadges.length > 0 ? (
            <AdditionalIceEndRunBadges
              badges={additionalSubroutineBadges}
              onHelpTooltipVisibilityChange={setCounterHelpTooltipActive}
            />
          ) : null}
          {agendaDifficultyBadge ? (
            <AgendaDifficultyBadge
              {...agendaDifficultyBadge}
              onHelpTooltipVisibilityChange={setCounterHelpTooltipActive}
            />
          ) : null}
          {iceStrength !== null ? (
            <IceStrengthBadge strength={iceStrength} />
          ) : null}
          {aiBoonRunStrength !== null ? (
            <RunStrengthBadge strength={aiBoonRunStrength} />
          ) : null}
          {encounterStrengthModifier !== undefined ? (
            <EncounterStrengthBadge
              amount={encounterStrengthModifier}
              onHelpTooltipVisibilityChange={setCounterHelpTooltipActive}
            />
          ) : null}
          {strengthModifier !== null &&
          encounterStrengthModifier === undefined ? (
            <StrengthModifierBadge
              amount={strengthModifier}
              tooltip={strengthModifierTooltipText(
                card,
                strengthModifier,
                locale,
              )}
              onHelpTooltipVisibilityChange={setCounterHelpTooltipActive}
            />
          ) : null}
          {renderedCounterDisplays.map((display) => (
            <CounterDisplayBadge
              key={`${card.instanceId}-counter-display-${display.id}`}
              display={display}
              effectiveSubroutineCount={effectiveSubroutineCount}
              scoreState={showScoreStateBadges}
              onHelpTooltipVisibilityChange={setCounterHelpTooltipActive}
            />
          ))}
          {scoreStateBadges.length > 0 ? (
            <ScoreCardStateBadges badges={scoreStateBadges} />
          ) : null}
        </CardBadgeLayout>
        {showMetaLine ? <span className="cardMeta">{metaText}</span> : null}
        {showRulesPreview ? (
          <span className="cardRulesPreview">
            {rulesTextLines(rulesText).map((line, index) => (
              <span
                key={`${card.instanceId}-rules-${index}`}
                className={hasSubroutineMarkers ? "subroutineLine" : undefined}
              >
                {shouldAddFallbackSubroutineMarker(
                  card.type ?? "",
                  rulesText,
                  line,
                ) ? (
                  <SubroutineIcon />
                ) : null}
                {renderRuleTextSegments(
                  line,
                  `${card.instanceId}-rules-${index}`,
                )}
              </span>
            ))}
          </span>
        ) : null}
        {advancementDisplay ? (
          <AdvancementGems
            card={card}
            display={advancementDisplay}
            counted={countAdvancementGems}
          />
        ) : null}
      </button>
      {trashAction && onAction ? (
        <button
          className="cardDiscardShortcut"
          type="button"
          data-card-action-surface="true"
          data-testid="play-cost-trash-shortcut"
          aria-label={resolvedActionLabelForAction(trashAction)}
          title={resolvedActionLabelForAction(trashAction)}
          disabled={actionDisabled}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setSuppressCardTooltip(true);
            onAction(trashAction);
          }}
        >
          <Trash2 size={11} strokeWidth={2.35} />
        </button>
      ) : null}
      {discardShortcut ? (
        <button
          className={`cardDiscardShortcut${discardShortcut.selected ? " active" : ""}`}
          type="button"
          aria-label={t(discardShortcut.selected ? "keep" : "discard")}
          aria-pressed={discardShortcut.selected}
          title={t(discardShortcut.selected ? "discardUndo" : "discardSelect")}
          data-testid="hand-discard-shortcut"
          disabled={discardShortcut.disabled}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setSuppressCardTooltip(true);
            discardShortcut.onToggle();
          }}
        >
          {discardShortcut.selected ? (
            <Check size={11} strokeWidth={2.5} />
          ) : (
            <Trash2 size={11} strokeWidth={2.35} />
          )}
        </button>
      ) : null}
      {choiceShortcut ? (
        <button
          className={`${choiceShortcut.icon === "trash" ? "cardDiscardShortcut" : "cardChoiceShortcut"}${choiceShortcut.selected ? " active" : ""}`}
          type="button"
          aria-label={
            choiceShortcut.selected
              ? choiceShortcut.selectedLabel
              : choiceShortcut.label
          }
          aria-pressed={choiceShortcut.selected}
          title={
            choiceShortcut.selected
              ? choiceShortcut.selectedLabel
              : choiceShortcut.label
          }
          data-testid="field-card-choice-shortcut"
          disabled={choiceShortcut.disabled}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setSuppressCardTooltip(true);
            choiceShortcut.onToggle();
          }}
        >
          {choiceShortcut.selected &&
          choiceShortcut.selectionOrder !== undefined ? (
            <span aria-hidden="true">{choiceShortcut.selectionOrder}</span>
          ) : choiceShortcut.selected ? (
            <Check size={11} strokeWidth={2.5} />
          ) : choiceShortcut.icon === "rd" ? (
            <ZoneIdentityIcon
              side="corp"
              kind="rd"
              label={actionPresentationText(locale, "serverRd")}
            />
          ) : choiceShortcut.icon === "trash" ? (
            <Trash2 size={11} strokeWidth={2.35} />
          ) : choiceShortcut.icon === "eye" ? (
            <Eye size={11} strokeWidth={2.35} />
          ) : (
            <Plus size={11} strokeWidth={2.35} />
          )}
        </button>
      ) : null}
      {paymentSupportShortcuts.length > 0 ? (
        <span
          className="cardPaymentSupportShortcuts"
          aria-label={t("paymentSupport")}
        >
          {paymentSupportShortcuts.map((shortcut) => (
            <button
              key={shortcut.identityKey}
              className={`cardPaymentSupportShortcut${shortcut.selected ? " active" : ""}`}
              type="button"
              aria-label={
                shortcut.selected ? shortcut.selectedLabel : shortcut.label
              }
              aria-pressed={shortcut.selected}
              title={
                shortcut.selected ? shortcut.selectedLabel : shortcut.label
              }
              data-testid={`payment-support-shortcut-${shortcut.identityKey}`}
              disabled={shortcut.disabled}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setSuppressCardTooltip(true);
                shortcut.onToggle();
              }}
            >
              {shortcut.selected ? (
                <Check size={10} strokeWidth={2.6} />
              ) : (
                <span aria-hidden="true">+{shortcut.gainCredits}</span>
              )}
            </button>
          ))}
        </span>
      ) : null}
      {tooltipElement && typeof document !== "undefined"
        ? createPortal(
            tooltipElement,
            cardRef.current?.closest("dialog") ??
              cardRef.current!.ownerDocument.body,
          )
        : null}
      {hasCardActions ? (
        <button
          ref={actionMarkerRef}
          className={`cardActionMarker${showCardActions ? " active" : ""}`}
          type="button"
          data-card-action-surface="true"
          aria-label={t(showCardActions ? "hideActions" : "showActions")}
          aria-expanded={showCardActions}
          aria-haspopup="menu"
          data-testid="card-action-marker"
          onPointerDown={(event) => {
            if (event.pointerType === "touch") setSuppressCardTooltip(true);
          }}
          onClick={() => {
            if (showCardActions) setSuppressCardTooltip(true);
            onFocus?.(card, hiddenSide);
            if (card.known) onActionContextSelect?.(card, hiddenSide);
          }}
          onDoubleClick={() => {
            if (actions.length === 1 && onAction && !actionDisabled)
              onAction(actions[0]!);
          }}
          onPointerLeave={() => setSuppressCardTooltip(false)}
        >
          <Play size={10} strokeWidth={2.35} />
        </button>
      ) : null}
      {showCardActions ? (
        <CardActionsPopover
          card={card}
          actions={actions}
          anchorRef={actionMenuAboveMarker ? actionMarkerRef : cardRef}
          preferAbove={actionMenuAboveMarker}
          disabled={actionDisabled}
          actionLabelForAction={resolvedActionLabelForAction}
          onAction={onAction!}
        />
      ) : null}
    </div>
  );
}

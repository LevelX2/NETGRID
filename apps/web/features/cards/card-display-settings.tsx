import { type CardDefinitionId } from "@netgrid/shared";
import { createContext, useContext } from "react";

import { localCardImageUrl } from "./card-image-service";
import { localizedCardTitle } from "../../app/card-image-manifest";
import { cardRulesText } from "../../i18n/card-rule-translations";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import {
  CARD_SCALE_DEFAULT_PERCENT,
  CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
  normalizeCardTooltipMode,
  CARD_TOOLTIP_HOVER_OPEN_DELAY_MS,
  type CardScaleSettings,
  type CardTooltipSettings,
  type CardLanguage,
} from "../settings/settings-model";

export type CardImagePreferenceSettings = {
  cardLanguage: CardLanguage;
  showSetBadges: boolean;
};

export const CardTooltipSettingsContext = createContext<CardTooltipSettings>({
  hoverOpenDelayMs: CARD_TOOLTIP_HOVER_OPEN_DELAY_MS,
  mode: normalizeCardTooltipMode(undefined),
  language: "en",
});

export const CardScaleSettingsContext = createContext<CardScaleSettings>({
  tooltipPercent: CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
  handPercent: CARD_SCALE_DEFAULT_PERCENT,
  archivePercent: CARD_SCALE_DEFAULT_PERCENT,
  zonePercent: CARD_SCALE_DEFAULT_PERCENT,
  boardPercent: CARD_SCALE_DEFAULT_PERCENT,
  rigPercent: CARD_SCALE_DEFAULT_PERCENT,
  specialZonePercent: CARD_SCALE_DEFAULT_PERCENT,
});

export const CardImagePreferenceContext =
  createContext<CardImagePreferenceSettings>({
    cardLanguage: "en",
    showSetBadges: true,
  });

export function useCardTooltipSettings(): CardTooltipSettings {
  return useContext(CardTooltipSettingsContext);
}

export function useCardScaleSettings(): CardScaleSettings {
  return useContext(CardScaleSettingsContext);
}

export function useCardImagePreference(): CardImagePreferenceSettings {
  return useContext(CardImagePreferenceContext);
}

export function usePreferredCardImageSource(
  cardId: CardDefinitionId | undefined | null,
  language?: CardLanguage,
): { src: string | undefined; fallbackSrc: string | undefined } {
  const { cardLanguage } = useCardImagePreference();
  const selectedLanguage = language ?? cardLanguage;
  const src = localCardImageUrl(cardId, {
    language: selectedLanguage,
  });
  const originalSrc =
    selectedLanguage !== "en" ? localCardImageUrl(cardId) : undefined;
  return {
    src,
    fallbackSrc: originalSrc && originalSrc !== src ? originalSrc : undefined,
  };
}

/** Only call with an identity already visible to this player. */
export function useCardDisplayText(
  cardId: CardDefinitionId | undefined | null,
  englishTitle: string,
  englishRulesText: string,
  language: CardLanguage,
): { title: string; rulesText: string } {
  const presentations = useCatalogCardPresentations();
  const localizations = cardId
    ? presentations[cardId]?.localizations
    : undefined;
  return {
    title:
      localizations?.[language]?.title ??
      localizedCardTitle(cardId, language) ??
      englishTitle,
    rulesText: cardRulesText({
      definitionId: cardId,
      englishRulesText,
      locale: language,
      ...(localizations ? { localizations } : {}),
    }),
  };
}

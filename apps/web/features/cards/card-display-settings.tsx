import { type CardDefinitionId } from "@netgrid/shared";
import { createContext, useCallback, useContext, useMemo } from "react";

import { publicCardTitle } from "../../app/public-card-presentation";
import { localCardImageUrl } from "./card-image-service";
import { resolveCardDisplayText } from "./card-display-text";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import { DEFAULT_SCALE_SETTINGS } from "../../lib/player-defaults";
import {
  normalizeCardTooltipMode,
  resolveCardSetBadgeMode,
  CARD_TOOLTIP_HOVER_OPEN_DELAY_MS,
  type CardScaleSettings,
  type CardTooltipSettings,
  type CardLanguage,
  type CardImageSourcePreference,
  type CardSetBadgeMode,
} from "../settings/settings-model";

export type CardImagePreferenceSettings = {
  cardLanguage: CardLanguage;
  cardImageSourcePreference: CardImageSourcePreference;
  showSetBadges: boolean;
  setBadgeMode?: CardSetBadgeMode | undefined;
};

export const ActionCardPreviewContext = createContext(false);

export const CardTooltipSettingsContext = createContext<CardTooltipSettings>({
  hoverOpenDelayMs: CARD_TOOLTIP_HOVER_OPEN_DELAY_MS,
  mode: normalizeCardTooltipMode(undefined),
  language: "en",
});

export const CardScaleSettingsContext = createContext<CardScaleSettings>(
  DEFAULT_SCALE_SETTINGS,
);

export const CardImagePreferenceContext =
  createContext<CardImagePreferenceSettings>({
    cardLanguage: "en",
    cardImageSourcePreference: "netgrid",
    showSetBadges: true,
  });

/** True only within an explicitly bound Sealed deck workspace. */
export const CardSetBadgeScopeContext = createContext(false);

export function useCardSetBadgeMode(): CardSetBadgeMode {
  const { showSetBadges, setBadgeMode } = useCardImagePreference();
  return resolveCardSetBadgeMode(
    showSetBadges,
    setBadgeMode,
    useContext(CardSetBadgeScopeContext),
  );
}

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
): { src: string | undefined } {
  const { cardLanguage, cardImageSourcePreference } = useCardImagePreference();
  const selectedLanguage = language ?? cardLanguage;
  const src = localCardImageUrl(cardId, {
    language: selectedLanguage,
    sourcePreference: cardImageSourcePreference,
  });
  return { src };
}

/** Only call with an identity already visible to this player. */
export function useCardDisplayText(
  cardId: CardDefinitionId | undefined | null,
  englishTitle: string,
  englishRulesText: string,
  language?: CardLanguage,
): { title: string; rulesText: string } {
  return useCardDisplayTextResolver(language)(
    cardId,
    englishTitle,
    englishRulesText,
  );
}

/** Shared text resolution for lists, searches and individual visible cards. */
export function useCardDisplayTextResolver(language?: CardLanguage) {
  const presentations = useCatalogCardPresentations();
  const { cardLanguage } = useCardImagePreference();
  const selectedLanguage = language ?? cardLanguage;
  return useCallback(
    (
      cardId: CardDefinitionId | undefined | null,
      englishTitle = "",
      englishRulesText = "",
    ) =>
      resolveCardDisplayText(
        cardId,
        englishTitle,
        englishRulesText,
        selectedLanguage,
        presentations,
      ),
    [presentations, selectedLanguage],
  );
}

/** Bind the selected card title before formatting the surrounding UI text. */
export function useCardDisplayPresentations() {
  const presentations = useCatalogCardPresentations();
  const { cardLanguage } = useCardImagePreference();
  return useMemo(
    () =>
      Object.fromEntries(
        Object.entries(presentations).map(([id, card]) => [
          id,
          {
            ...card,
            displayTitle:
              publicCardTitle(Number(id), presentations, cardLanguage) ??
              card.title,
          },
        ]),
      ),
    [cardLanguage, presentations],
  );
}

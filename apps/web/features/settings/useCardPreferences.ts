"use client";

import {
  ACTION_CARD_PREVIEW_STORAGE_KEY,
  CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
  CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
  CHRONICLE_DETAIL_MODE_STORAGE_KEY,
} from "../../lib/storage-keys";
import {
  CARD_TOOLTIP_HOVER_OPEN_DELAY_MS,
  normalizeCardTooltipHoverDelayMs,
  normalizeCardTooltipMode,
  normalizeCardLanguage,
  normalizeCardImageSourcePreference,
  normalizeCardSetBadgeMode,
  normalizeChronicleDetailMode,
  type CardLanguage,
  type CardImageSourcePreference,
  type CardSetBadgeMode,
  type CardTooltipHoverDelayMs,
  type CardTooltipMode,
  type ChronicleDetailMode,
} from "./settings-model";
import { parsePreferenceObject } from "./preference-storage";
import {
  usePersistentPreference,
  usePreferenceFieldSetters,
} from "./usePersistentPreference";

export function parseCardImages(raw: string) {
  const parsed = parsePreferenceObject(raw);
  return {
    cardLanguage: normalizeCardLanguage(parsed.cardLanguage),
    cardImageSourcePreference: normalizeCardImageSourcePreference(
      parsed.cardImageSourcePreference,
    ),
    showSetBadges:
      typeof parsed.showSetBadges === "boolean" ? parsed.showSetBadges : true,
    setBadgeMode: normalizeCardSetBadgeMode(parsed.setBadgeMode),
  };
}

export function cardImagesWithBadgeMode(
  current: ReturnType<typeof parseCardImages>,
  setBadgeMode: CardSetBadgeMode | undefined,
): ReturnType<typeof parseCardImages> {
  return { ...current, showSetBadges: setBadgeMode !== "hidden", setBadgeMode };
}

function parseCardTooltips(raw: string) {
  const parsed = parsePreferenceObject(raw);
  return {
    hoverOpenDelayMs: normalizeCardTooltipHoverDelayMs(parsed.hoverOpenDelayMs),
    mode: normalizeCardTooltipMode(parsed.mode),
    language: normalizeCardLanguage(parsed.language),
  };
}

export function useCardPreferences() {
  const actionPreview = usePersistentPreference({
    key: ACTION_CARD_PREVIEW_STORAGE_KEY,
    defaultValue: false,
    parse(raw) {
      if (raw !== "true" && raw !== "false")
        throw new TypeError("invalid_action_card_preview");
      return raw === "true";
    },
    serialize: String,
  });
  const images = usePersistentPreference({
    key: CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
    defaultValue: {
      cardLanguage: "en" as CardLanguage,
      cardImageSourcePreference: "netgrid" as CardImageSourcePreference,
      showSetBadges: true,
      setBadgeMode: undefined as CardSetBadgeMode | undefined,
    },
    parse: parseCardImages,
    serialize: JSON.stringify,
  });
  const imageSetters = usePreferenceFieldSetters(images.value, images.setValue);
  const tooltips = usePersistentPreference({
    key: CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
    defaultValue: {
      hoverOpenDelayMs:
        CARD_TOOLTIP_HOVER_OPEN_DELAY_MS as CardTooltipHoverDelayMs,
      mode: normalizeCardTooltipMode(undefined) as CardTooltipMode,
      language: "en" as CardLanguage,
    },
    parse: parseCardTooltips,
    serialize: JSON.stringify,
  });
  const tooltipSetters = usePreferenceFieldSetters(
    tooltips.value,
    tooltips.setValue,
  );
  const chronicle = usePersistentPreference<ChronicleDetailMode>({
    key: CHRONICLE_DETAIL_MODE_STORAGE_KEY,
    defaultValue: normalizeChronicleDetailMode(undefined),
    parse: normalizeChronicleDetailMode,
    serialize: (mode) => mode,
  });
  return {
    ...images.value,
    followActionCard: actionPreview.value,
    setFollowActionCard: actionPreview.setValue,
    cardTooltipHoverDelayMs: tooltips.value.hoverOpenDelayMs,
    cardTooltipMode: tooltips.value.mode,
    cardTooltipLanguage: tooltips.value.language,
    chronicleDetailMode: chronicle.value,
    setCardTooltipHoverDelayMs: tooltipSetters.hoverOpenDelayMs,
    setCardTooltipMode: tooltipSetters.mode,
    setCardTooltipLanguage: tooltipSetters.language,
    setCardLanguage: imageSetters.cardLanguage,
    setCardImageSourcePreference: imageSetters.cardImageSourcePreference,
    setSetBadgeMode: (setBadgeMode: CardSetBadgeMode | undefined) =>
      images.setValue((current) => cardImagesWithBadgeMode(current, setBadgeMode)),
    setChronicleDetailMode: chronicle.setValue,
    storageIssues: [
      ...actionPreview.storageIssues,
      ...images.storageIssues,
      ...tooltips.storageIssues,
      ...chronicle.storageIssues,
    ],
  };
}

"use client";
import { useEffect, useState } from "react";
import {
  CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
  CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
  CHRONICLE_DETAIL_MODE_STORAGE_KEY,
} from "../../lib/storage-keys";
import {
  readLocalStorage,
  removeLocalStorageKey,
} from "../../lib/local-storage";
import {
  CARD_TOOLTIP_HOVER_OPEN_DELAY_MS,
  normalizeCardTooltipHoverDelayMs,
  normalizeCardTooltipMode,
  normalizeCardLanguage,
  normalizeCardImageSourcePreference,
  normalizeChronicleDetailMode,
  type CardLanguage,
  type CardImageSourcePreference,
  type CardTooltipHoverDelayMs,
  type CardTooltipMode,
  type ChronicleDetailMode,
} from "./settings-model";

export function useCardPreferences() {
  const [cardLanguage, setCardLanguage] = useState<CardLanguage>("en");
  const [cardImageSourcePreference, setCardImageSourcePreference] =
    useState<CardImageSourcePreference>("netgrid");
  const [showSetBadges, setShowSetBadges] = useState(true);
  const [cardImageSkinSettingsLoaded, setCardImageSkinSettingsLoaded] =
    useState(false);
  const [chronicleDetailMode, setChronicleDetailMode] =
    useState<ChronicleDetailMode>(() =>
      normalizeChronicleDetailMode(undefined),
    );
  const [chronicleDetailModeLoaded, setChronicleDetailModeLoaded] =
    useState(false);
  const [cardTooltipHoverDelayMs, setCardTooltipHoverDelayMs] =
    useState<CardTooltipHoverDelayMs>(CARD_TOOLTIP_HOVER_OPEN_DELAY_MS);
  const [cardTooltipMode, setCardTooltipMode] = useState<CardTooltipMode>(() =>
    normalizeCardTooltipMode(undefined),
  );
  const [cardTooltipLanguage, setCardTooltipLanguage] =
    useState<CardLanguage>("en");
  const [cardTooltipSettingsLoaded, setCardTooltipSettingsLoaded] =
    useState(false);
  useEffect(() => {
    const stored = readLocalStorage(CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          cardLanguage?: unknown;
          cardImageSourcePreference?: unknown;
          showSetBadges?: unknown;
        };
        setCardLanguage(normalizeCardLanguage(parsed.cardLanguage));
        setCardImageSourcePreference(
          normalizeCardImageSourcePreference(parsed.cardImageSourcePreference),
        );
        if (typeof parsed.showSetBadges === "boolean")
          setShowSetBadges(parsed.showSetBadges);
      } catch {
        removeLocalStorageKey(CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY);
      }
    }
    setCardImageSkinSettingsLoaded(true);
  }, []);
  useEffect(() => {
    if (!cardImageSkinSettingsLoaded) return;
    window.localStorage.setItem(
      CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        cardLanguage,
        cardImageSourcePreference,
        showSetBadges,
      }),
    );
  }, [
    cardImageSkinSettingsLoaded,
    cardLanguage,
    cardImageSourcePreference,
    showSetBadges,
  ]);
  useEffect(() => {
    setChronicleDetailMode(
      normalizeChronicleDetailMode(
        readLocalStorage(CHRONICLE_DETAIL_MODE_STORAGE_KEY),
      ),
    );
    setChronicleDetailModeLoaded(true);
  }, []);
  useEffect(() => {
    if (!chronicleDetailModeLoaded) return;
    window.localStorage.setItem(
      CHRONICLE_DETAIL_MODE_STORAGE_KEY,
      chronicleDetailMode,
    );
  }, [chronicleDetailModeLoaded, chronicleDetailMode]);
  useEffect(() => {
    const stored = readLocalStorage(CARD_TOOLTIP_SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          hoverOpenDelayMs?: unknown;
          mode?: unknown;
          language?: unknown;
        };
        setCardTooltipHoverDelayMs(
          normalizeCardTooltipHoverDelayMs(parsed.hoverOpenDelayMs),
        );
        setCardTooltipMode(normalizeCardTooltipMode(parsed.mode));
        setCardTooltipLanguage(normalizeCardLanguage(parsed.language));
      } catch {
        removeLocalStorageKey(CARD_TOOLTIP_SETTINGS_STORAGE_KEY);
      }
    }
    setCardTooltipSettingsLoaded(true);
  }, []);
  useEffect(() => {
    if (!cardTooltipSettingsLoaded) return;
    window.localStorage.setItem(
      CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        hoverOpenDelayMs: cardTooltipHoverDelayMs,
        mode: cardTooltipMode,
        language: cardTooltipLanguage,
      }),
    );
  }, [
    cardTooltipSettingsLoaded,
    cardTooltipHoverDelayMs,
    cardTooltipMode,
    cardTooltipLanguage,
  ]);
  return {
    cardLanguage,
    cardImageSourcePreference,
    showSetBadges,
    cardTooltipHoverDelayMs,
    cardTooltipMode,
    cardTooltipLanguage,
    chronicleDetailMode,
    setCardTooltipHoverDelayMs,
    setCardTooltipMode,
    setCardTooltipLanguage,
    setCardLanguage,
    setCardImageSourcePreference,
    setShowSetBadges,
    setChronicleDetailMode,
  };
}

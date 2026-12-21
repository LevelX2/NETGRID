"use client";

import { useEffect } from "react";
import {
  AI_PACING_MODE_STORAGE_KEY,
  CARD_DISPLAY_MODE_STORAGE_KEY,
  MATCH_RAIL_LAYOUT_KEY,
  COLOR_SCHEME_STORAGE_KEY,
  DISPLAY_NAME_STORAGE_KEY,
} from "../../lib/storage-keys";
import type {
  AiPacingMode,
  CardDisplayMode,
  ColorScheme,
} from "./settings-model";
import { usePersistentPreference } from "./usePersistentPreference";

import { defaultLayout, parseLayout } from "../match-rail/layout";

export function useShellPreferences() {
  const theme = usePersistentPreference<ColorScheme>({
    key: COLOR_SCHEME_STORAGE_KEY,
    defaultValue: "black",
    parse(raw) {
      if (raw !== "black" && raw !== "white")
        throw new TypeError("color_scheme_invalid");
      return raw;
    },
    serialize: String,
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme.value;
  }, [theme.value]);
  const cards = usePersistentPreference<CardDisplayMode>({
    key: CARD_DISPLAY_MODE_STORAGE_KEY,
    defaultValue: "placeholder",
    parse(raw) {
      if (raw !== "placeholder" && raw !== "compact" && raw !== "text-card")
        throw new TypeError("card_display_mode_invalid");
      return raw;
    },
    serialize: String,
  });
  const pacing = usePersistentPreference<AiPacingMode>({
    key: AI_PACING_MODE_STORAGE_KEY,
    defaultValue: "paced",
    parse(raw) {
      if (raw !== "manual" && raw !== "paced" && raw !== "fast")
        throw new TypeError("ai_pacing_mode_invalid");
      return raw;
    },
    serialize: String,
  });
  const rail = usePersistentPreference({
    key: MATCH_RAIL_LAYOUT_KEY,
    defaultValue: defaultLayout,
    parse: parseLayout,
    serialize: JSON.stringify,
  });
  const displayName = usePersistentPreference<string>({
    key: DISPLAY_NAME_STORAGE_KEY,
    defaultValue: "",
    parse: (raw) => raw,
    serialize: String,
  });
  return {
    colorScheme: theme.value,
    colorSchemeLoaded: theme.loaded && theme.issue === null,
    setColorScheme: theme.setValue,
    cardDisplayMode: cards.value,
    setCardDisplayMode: cards.setValue,
    localAiPacingMode: pacing.value,
    setLocalAiPacingMode: pacing.setValue,
    aiPacingSettingsReady: pacing.loaded && pacing.storageIssues.length === 0,
    railLayout: rail.value,
    saveRailLayout: rail.setValue,
    rememberDisplayName: displayName.setValue,
    displayNameStorageLoaded: displayName.loaded,
    storageIssues: [
      ...theme.storageIssues,
      ...cards.storageIssues,
      ...pacing.storageIssues,
      ...rail.storageIssues,
      ...displayName.storageIssues,
    ],
  };
}

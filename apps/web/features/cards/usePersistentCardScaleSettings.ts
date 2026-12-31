"use client";

import { CARD_SIZE_SETTINGS_STORAGE_KEY } from "../../lib/storage-keys";
import { DEFAULT_SCALE_SETTINGS } from "../../lib/player-defaults";
import {
  BOARD_SCALE_PERCENT_MIN,
  HAND_SCALE_PERCENT_MIN,
  TOOLTIP_SCALE_PERCENT_MIN,
  normalizeCardScalePercent,
  type CardScaleSettings,
} from "../settings/settings-model";
import { parsePreferenceObject } from "../settings/preference-storage";
import {
  usePersistentPreference,
  usePreferenceFieldSetters,
} from "../settings/usePersistentPreference";

// Older profiles hold a range for each zone. The maximum of the forts now
// applies to the whole board; the other zones and all minimums are dropped.
export function parseScaleSettings(raw: string): CardScaleSettings {
  const parsed = parsePreferenceObject(raw);
  const size = (key: keyof CardScaleSettings, min: number) =>
    normalizeCardScalePercent(parsed[key] ?? DEFAULT_SCALE_SETTINGS[key], min);
  return {
    tooltipPercent: size("tooltipPercent", TOOLTIP_SCALE_PERCENT_MIN),
    handPercent: size("handPercent", HAND_SCALE_PERCENT_MIN),
    boardPercent: size("boardPercent", BOARD_SCALE_PERCENT_MIN),
  };
}

export function usePersistentCardScaleSettings() {
  const preferences = usePersistentPreference<CardScaleSettings>({
    key: CARD_SIZE_SETTINGS_STORAGE_KEY,
    defaultValue: DEFAULT_SCALE_SETTINGS,
    parse: parseScaleSettings,
    serialize: JSON.stringify,
  });
  const setters = usePreferenceFieldSetters(
    preferences.value,
    preferences.setValue,
  );
  return {
    cardScale: preferences.value,
    setCardTooltipScalePercent: setters.tooltipPercent,
    setCardHandScalePercent: setters.handPercent,
    setCardBoardScalePercent: setters.boardPercent,
    storageIssues: preferences.storageIssues,
  };
}

"use client";

import { CARD_SIZE_SETTINGS_STORAGE_KEY } from "../../lib/storage-keys";
import {
  CARD_SCALE_DEFAULT_PERCENT,
  CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
  normalizeCardScalePercent,
  scalableZones,
  type ScalableZone,
  type ScaleMinimums,
} from "../settings/settings-model";
import { parsePreferenceObject } from "../settings/preference-storage";
import {
  usePersistentPreference,
  usePreferenceFieldSetters,
} from "../settings/usePersistentPreference";

const DEFAULT_SCALE_SETTINGS = {
  minimums: {} as ScaleMinimums,
  tooltipPercent: CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
  handPercent: CARD_SCALE_DEFAULT_PERCENT,
  archivePercent: CARD_SCALE_DEFAULT_PERCENT,
  zonePercent: CARD_SCALE_DEFAULT_PERCENT,
  boardPercent: CARD_SCALE_DEFAULT_PERCENT,
  rigPercent: CARD_SCALE_DEFAULT_PERCENT,
  specialZonePercent: CARD_SCALE_DEFAULT_PERCENT,
};

function parseScaleSettings(raw: string) {
  const parsed = parsePreferenceObject(raw);
  const minimums: ScaleMinimums = {};
  for (const zone of scalableZones) {
    const low = (parsed.minimums as ScaleMinimums | undefined)?.[zone];
    if (typeof low === "number" && Number.isFinite(low))
      minimums[zone] = Math.min(
        normalizeCardScalePercent(low),
        normalizeCardScalePercent(parsed[zone]),
      );
  }
  return {
    minimums,
    tooltipPercent: normalizeCardScalePercent(
      parsed.tooltipPercent ?? CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
    ),
    handPercent: normalizeCardScalePercent(parsed.handPercent),
    archivePercent: normalizeCardScalePercent(
      parsed.archivePercent ?? parsed.zonePercent,
    ),
    zonePercent: normalizeCardScalePercent(parsed.zonePercent),
    boardPercent: normalizeCardScalePercent(parsed.boardPercent),
    rigPercent: normalizeCardScalePercent(
      parsed.rigPercent ?? parsed.opponentPercent,
    ),
    specialZonePercent: normalizeCardScalePercent(parsed.specialZonePercent),
  };
}

export function usePersistentCardScaleSettings() {
  const preferences = usePersistentPreference({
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
    minimums: preferences.value.minimums,
    setMinimum: (zone: ScalableZone, value: number) =>
      setters.minimums((current) => ({ ...current, [zone]: value })),
    cardTooltipScalePercent: preferences.value.tooltipPercent,
    cardHandScalePercent: preferences.value.handPercent,
    cardArchiveScalePercent: preferences.value.archivePercent,
    cardZoneScalePercent: preferences.value.zonePercent,
    cardBoardScalePercent: preferences.value.boardPercent,
    cardRigScalePercent: preferences.value.rigPercent,
    cardSpecialZoneScalePercent: preferences.value.specialZonePercent,
    setCardTooltipScalePercent: setters.tooltipPercent,
    setCardHandScalePercent: setters.handPercent,
    setCardArchiveScalePercent: setters.archivePercent,
    setCardZoneScalePercent: setters.zonePercent,
    setCardBoardScalePercent: setters.boardPercent,
    setCardRigScalePercent: setters.rigPercent,
    setCardSpecialZoneScalePercent: setters.specialZonePercent,
    storageIssues: preferences.storageIssues,
  };
}

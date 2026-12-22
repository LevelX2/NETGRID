"use client";

import { CARD_SIZE_SETTINGS_STORAGE_KEY } from "../../lib/storage-keys";
import { DEFAULT_SCALE_SETTINGS } from "../../lib/player-defaults";
import {
  HAND_SCALE_PERCENT_MIN,
  TOOLTIP_SCALE_PERCENT_MIN,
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

export function parseScaleSettings(raw: string) {
  const parsed = parsePreferenceObject(raw);
  const minimums: ScaleMinimums = {};
  parsed.archivePercent ??= parsed.zonePercent;
  parsed.rigPercent ??= parsed.opponentPercent;
  const sizes = {
    ...DEFAULT_SCALE_SETTINGS,
    minimums,
    tooltipPercent: normalizeCardScalePercent(
      parsed.tooltipPercent ?? DEFAULT_SCALE_SETTINGS.tooltipPercent,
      TOOLTIP_SCALE_PERCENT_MIN,
    ),
  };
  for (const zone of scalableZones) {
    if (parsed[zone] === undefined) {
      minimums[zone] = DEFAULT_SCALE_SETTINGS.minimums[zone];
      continue;
    }
    // A saved single value without a minimum represents a fixed size.
    const min = zone === "handPercent" ? HAND_SCALE_PERCENT_MIN : undefined;
    sizes[zone] = normalizeCardScalePercent(parsed[zone], min);
    const low = (parsed.minimums as ScaleMinimums | undefined)?.[zone];
    if (typeof low === "number" && Number.isFinite(low))
      minimums[zone] = Math.min(
        normalizeCardScalePercent(low, min),
        sizes[zone],
      );
  }
  return sizes;
}

export function usePersistentCardScaleSettings() {
  const preferences = usePersistentPreference<
    ReturnType<typeof parseScaleSettings>
  >({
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

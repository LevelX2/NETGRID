"use client";

import { CARD_SIZE_SETTINGS_STORAGE_KEY } from "../../lib/storage-keys";
import {
  DEFAULT_SCALE_SETTINGS,
  DEFAULT_ADAPTIVE_MINIMUM,
  CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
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
  const rig = parsed.rigPercent ?? parsed.opponentPercent;
  const sizes = {
    handPercent: normalizeCardScalePercent(
      parsed.handPercent,
      HAND_SCALE_PERCENT_MIN,
    ),
    archivePercent: normalizeCardScalePercent(
      parsed.archivePercent ?? parsed.zonePercent,
    ),
    zonePercent: normalizeCardScalePercent(parsed.zonePercent),
    boardPercent: normalizeCardScalePercent(
      parsed.boardPercent ?? DEFAULT_SCALE_SETTINGS.boardPercent,
    ),
    rigPercent: normalizeCardScalePercent(
      rig ?? DEFAULT_SCALE_SETTINGS.rigPercent,
    ),
    specialZonePercent: normalizeCardScalePercent(parsed.specialZonePercent),
  };
  for (const zone of scalableZones) {
    if (
      (zone === "boardPercent" && parsed.boardPercent === undefined) ||
      (zone === "rigPercent" && rig === undefined)
    ) {
      minimums[zone] = DEFAULT_ADAPTIVE_MINIMUM;
      continue;
    }
    const low = (parsed.minimums as ScaleMinimums | undefined)?.[zone];
    if (typeof low === "number" && Number.isFinite(low))
      minimums[zone] = Math.min(
        normalizeCardScalePercent(
          low,
          zone === "handPercent" ? HAND_SCALE_PERCENT_MIN : undefined,
        ),
        sizes[zone],
      );
  }
  return {
    minimums,
    tooltipPercent: normalizeCardScalePercent(
      parsed.tooltipPercent ?? CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
      TOOLTIP_SCALE_PERCENT_MIN,
    ),
    ...sizes,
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

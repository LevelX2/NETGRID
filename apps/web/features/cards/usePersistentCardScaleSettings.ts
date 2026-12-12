"use client";

import { useEffect, useState } from "react";

import { CARD_SIZE_SETTINGS_STORAGE_KEY } from "../../lib/storage-keys";
import {
  readLocalStorage,
  removeLocalStorageKey,
} from "../../lib/local-storage";
import {
  CARD_SCALE_DEFAULT_PERCENT,
  CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
  normalizeCardScalePercent,
  scalableZones,
  type ScalableZone,
  type ScaleMinimums,
} from "../settings/settings-model";

export function usePersistentCardScaleSettings() {
  const [minimums, setMinimums] = useState<ScaleMinimums>({});
  const [cardTooltipScalePercent, setCardTooltipScalePercent] = useState(
    CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
  );
  const [cardHandScalePercent, setCardHandScalePercent] = useState(
    CARD_SCALE_DEFAULT_PERCENT,
  );
  const [cardArchiveScalePercent, setCardArchiveScalePercent] = useState(
    CARD_SCALE_DEFAULT_PERCENT,
  );
  const [cardZoneScalePercent, setCardZoneScalePercent] = useState(
    CARD_SCALE_DEFAULT_PERCENT,
  );
  const [cardBoardScalePercent, setCardBoardScalePercent] = useState(
    CARD_SCALE_DEFAULT_PERCENT,
  );
  const [cardRigScalePercent, setCardRigScalePercent] = useState(
    CARD_SCALE_DEFAULT_PERCENT,
  );
  const [cardSpecialZoneScalePercent, setCardSpecialZoneScalePercent] =
    useState(CARD_SCALE_DEFAULT_PERCENT);
  const [cardSizeSettingsLoaded, setCardSizeSettingsLoaded] = useState(false);

  useEffect(() => {
    const stored = readLocalStorage(CARD_SIZE_SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          minimums?: ScaleMinimums;
          tooltipPercent?: unknown;
          handPercent?: unknown;
          archivePercent?: unknown;
          zonePercent?: unknown;
          boardPercent?: unknown;
          rigPercent?: unknown;
          specialZonePercent?: unknown;
          opponentPercent?: unknown;
        };
        const bounds: ScaleMinimums = {};
        for (const zone of scalableZones) {
          const low = parsed.minimums?.[zone];
          if (typeof low === "number" && Number.isFinite(low))
            bounds[zone] = Math.min(
              normalizeCardScalePercent(low),
              normalizeCardScalePercent(parsed[zone]),
            );
        }
        setMinimums(bounds);
        setCardTooltipScalePercent(
          normalizeCardScalePercent(
            parsed.tooltipPercent ?? CARD_TOOLTIP_SCALE_DEFAULT_PERCENT,
          ),
        );
        setCardHandScalePercent(normalizeCardScalePercent(parsed.handPercent));
        setCardArchiveScalePercent(
          normalizeCardScalePercent(
            parsed.archivePercent ?? parsed.zonePercent,
          ),
        );
        setCardZoneScalePercent(normalizeCardScalePercent(parsed.zonePercent));
        setCardBoardScalePercent(
          normalizeCardScalePercent(parsed.boardPercent),
        );
        setCardRigScalePercent(
          normalizeCardScalePercent(
            parsed.rigPercent ?? parsed.opponentPercent,
          ),
        );
        setCardSpecialZoneScalePercent(
          normalizeCardScalePercent(parsed.specialZonePercent),
        );
      } catch {
        removeLocalStorageKey(CARD_SIZE_SETTINGS_STORAGE_KEY);
      }
    }
    setCardSizeSettingsLoaded(true);
  }, []);

  useEffect(() => {
    if (!cardSizeSettingsLoaded) return;
    window.localStorage.setItem(
      CARD_SIZE_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        minimums,
        tooltipPercent: cardTooltipScalePercent,
        handPercent: cardHandScalePercent,
        archivePercent: cardArchiveScalePercent,
        zonePercent: cardZoneScalePercent,
        boardPercent: cardBoardScalePercent,
        rigPercent: cardRigScalePercent,
        specialZonePercent: cardSpecialZoneScalePercent,
      }),
    );
  }, [
    cardSizeSettingsLoaded,
    minimums,
    cardTooltipScalePercent,
    cardHandScalePercent,
    cardArchiveScalePercent,
    cardZoneScalePercent,
    cardBoardScalePercent,
    cardRigScalePercent,
    cardSpecialZoneScalePercent,
  ]);

  return {
    minimums,
    setMinimum: (zone: ScalableZone, value: number) =>
      setMinimums((current) => ({ ...current, [zone]: value })),
    cardTooltipScalePercent,
    cardHandScalePercent,
    cardArchiveScalePercent,
    cardZoneScalePercent,
    cardBoardScalePercent,
    cardRigScalePercent,
    cardSpecialZoneScalePercent,
    setCardTooltipScalePercent,
    setCardHandScalePercent,
    setCardArchiveScalePercent,
    setCardZoneScalePercent,
    setCardBoardScalePercent,
    setCardRigScalePercent,
    setCardSpecialZoneScalePercent,
  };
}

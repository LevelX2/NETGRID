"use client";

import { useRef, type ReactNode } from "react";

import type { PublicCardPresentationsById } from "../cards/public-card-presentation";
import {
  CardImagePreferenceContext,
  CardScaleSettingsContext,
  CardTooltipSettingsContext,
} from "../cards/card-display-settings";
import type { usePersistentCardScaleSettings } from "../cards/usePersistentCardScaleSettings";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { BoardLayoutContext } from "../game-board/BoardLayout";
import type { ReplayBoardSettings } from "./replay-board-settings";

/** Applies the viewer's settings to the read-only table of replay and spectator. */
export function ReplayBoardProviders({
  settings,
  cardScale,
  phone,
  playerBars = false,
  cardPresentationsById,
  children,
}: {
  settings: ReplayBoardSettings;
  cardScale: ReturnType<typeof usePersistentCardScaleSettings>;
  phone: boolean;
  playerBars?: boolean;
  cardPresentationsById: PublicCardPresentationsById;
  children: ReactNode;
}) {
  const runFortRef = useRef<HTMLElement>(null);
  return (
    <CardScaleSettingsContext.Provider
      value={{
        tooltipPercent: cardScale.cardTooltipScalePercent,
        minimums: cardScale.minimums,
        handPercent: cardScale.cardHandScalePercent,
        archivePercent: cardScale.cardArchiveScalePercent,
        zonePercent: cardScale.cardZoneScalePercent,
        boardPercent: cardScale.cardBoardScalePercent,
        rigPercent: cardScale.cardRigScalePercent,
        specialZonePercent: cardScale.cardSpecialZoneScalePercent,
      }}
    >
      <CardImagePreferenceContext.Provider
        value={{
          cardLanguage: settings.cardLanguage,
          cardImageSourcePreference: settings.cardImageSourcePreference,
          showSetBadges: settings.showSetBadges,
          setBadgeMode: settings.setBadgeMode,
        }}
      >
        <CardTooltipSettingsContext.Provider
          value={{
            hoverOpenDelayMs: settings.cardTooltipHoverDelayMs,
            mode: settings.cardTooltipMode,
            language: settings.cardTooltipLanguage,
          }}
        >
          <CatalogCardPresentationsProvider value={cardPresentationsById}>
            <BoardLayoutContext.Provider
              value={{
                runFortRef,
                phone,
                columns: phone || settings.fortColumns,
                preferColumns: settings.fortColumns,
                iceOverlap: settings.iceOverlap,
                handInfo: playerBars,
                playerBars,
              }}
            >
              {children}
            </BoardLayoutContext.Provider>
          </CatalogCardPresentationsProvider>
        </CardTooltipSettingsContext.Provider>
      </CardImagePreferenceContext.Provider>
    </CardScaleSettingsContext.Provider>
  );
}

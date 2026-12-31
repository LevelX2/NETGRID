"use client";

import { useRef, type ReactNode } from "react";

import type { PublicCardPresentationsById } from "../cards/public-card-presentation";
import {
  CardImagePreferenceContext,
  CardScaleSettingsContext,
  CardTooltipSettingsContext,
} from "../cards/card-display-settings";
import type { CardScaleSettings } from "../settings/settings-model";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { BoardLayoutContext } from "../game-board/BoardLayout";
import type { ReplayBoardSettings } from "./replay-board-settings";

/** Applies the viewer's settings to the read-only table of replay and spectator. */
export function ReplayBoardProviders({
  settings,
  cardScale,
  phone,
  cardPresentationsById,
  children,
}: {
  settings: ReplayBoardSettings;
  cardScale: CardScaleSettings;
  phone: boolean;
  cardPresentationsById: PublicCardPresentationsById;
  children: ReactNode;
}) {
  const runFortRef = useRef<HTMLElement>(null);
  return (
    <CardScaleSettingsContext.Provider
      value={cardScale}
    >
      <CardImagePreferenceContext.Provider
        value={{
          cardLanguage: settings.cardLanguage,
          cardImageSourcePreference: settings.cardImageSourcePreference,
          showSetBadges: settings.showSetBadges,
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
                boardView: settings.boardView,
                iceOverlap: settings.iceOverlap,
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

"use client";
import { useMemo } from "react";
import type { CSSProperties } from "react";
import type { CardScaleSettings } from "../settings/settings-model";
const CARD_DISPLAY_BASE_MIN_WIDTH = 108;
export function useBoardCardStyles({
  handPercent,
  boardPercent,
}: Pick<CardScaleSettings, "handPercent" | "boardPercent">) {
  const handCardsStyle = useMemo(
    () =>
      ({
        "--cards-min-width": `${Math.round((CARD_DISPLAY_BASE_MIN_WIDTH * handPercent) / 100)}px`,
      }) as CSSProperties,
    [handPercent],
  );
  return useMemo(() => {
    const scale = String(boardPercent / 100);
    return {
      handCardsStyle,
      ownRigCardsStyle: {
        "--cards-min-width": `${Math.round((CARD_DISPLAY_BASE_MIN_WIDTH * boardPercent) / 100)}px`,
      } as CSSProperties,
      zoneCardsStyle: { "--zone-card-scale": scale } as CSSProperties,
      boardLaneStyle: { "--lane-card-scale": scale } as CSSProperties,
    };
  }, [handCardsStyle, boardPercent]);
}

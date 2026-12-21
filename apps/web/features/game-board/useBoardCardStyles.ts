"use client";
import { useMemo } from "react";
import type { CSSProperties } from "react";
import {
  CARD_SCALE_PERCENT_MIN,
  HAND_SCALE_PERCENT_MIN,
} from "../settings/settings-model";
const CARD_DISPLAY_BASE_MIN_WIDTH = 108;
export function useBoardCardStyles({
  cardHandScalePercent,
  cardZoneScalePercent,
  cardBoardScalePercent,
  cardRigScalePercent,
}: {
  cardHandScalePercent: number;
  cardZoneScalePercent: number;
  cardBoardScalePercent: number;
  cardRigScalePercent: number;
}) {
  const handCardScale = Math.max(
    HAND_SCALE_PERCENT_MIN / 100,
    cardHandScalePercent / 100,
  );
  const zoneCardScale = Math.max(
    CARD_SCALE_PERCENT_MIN / 100,
    cardZoneScalePercent / 100,
  );
  const boardCardScale = Math.max(
    CARD_SCALE_PERCENT_MIN / 100,
    cardBoardScalePercent / 100,
  );
  const rigCardScale = Math.max(
    CARD_SCALE_PERCENT_MIN / 100,
    cardRigScalePercent / 100,
  );
  const handCardsStyle = useMemo(
    () =>
      ({
        "--cards-min-width": `${Math.round(CARD_DISPLAY_BASE_MIN_WIDTH * handCardScale)}px`,
      }) as CSSProperties,
    [handCardScale],
  );
  const ownRigCardsStyle = useMemo(
    () =>
      ({
        "--cards-min-width": `${Math.round(CARD_DISPLAY_BASE_MIN_WIDTH * rigCardScale)}px`,
      }) as CSSProperties,
    [rigCardScale],
  );
  const zoneCardsStyle = useMemo(
    () => ({ "--zone-card-scale": String(zoneCardScale) }) as CSSProperties,
    [zoneCardScale],
  );
  const boardLaneStyle = useMemo(
    () => ({ "--lane-card-scale": String(boardCardScale) }) as CSSProperties,
    [boardCardScale],
  );
  return { handCardsStyle, boardLaneStyle, zoneCardsStyle, ownRigCardsStyle };
}

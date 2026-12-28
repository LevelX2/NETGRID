import type { CardInstanceId } from "@netgrid/shared";

/** Observations from one step. Drawn identities stay with the private choice. */
export type RunnerDrawSummary = {
  drawnCount: number;
  drawTaxSourceCount: number;
  replacement?: { sourceCardId: CardInstanceId; extraDrawn: 0 | 1 };
};

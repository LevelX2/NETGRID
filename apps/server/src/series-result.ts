import type { ApiSeriesPlayerSlot } from "@netgrid/shared";

export function seriesDecisionFor(
  forfeitedBy: ApiSeriesPlayerSlot | undefined,
  viewer: ApiSeriesPlayerSlot,
  viewerMatchPoints: number,
  opponentMatchPoints: number,
): {
  outcome: "won" | "lost" | "draw";
  decision: "match_points" | "draw" | "forfeit";
} {
  if (forfeitedBy)
    return {
      outcome: forfeitedBy === viewer ? "lost" : "won",
      decision: "forfeit",
    };
  if (viewerMatchPoints > opponentMatchPoints)
    return { outcome: "won", decision: "match_points" };
  if (viewerMatchPoints < opponentMatchPoints)
    return { outcome: "lost", decision: "match_points" };
  return { outcome: "draw", decision: "draw" };
}

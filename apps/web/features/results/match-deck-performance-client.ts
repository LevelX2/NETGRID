import type { MatchDeckPerformanceResponse, Side } from "@netgrid/shared";

import { configuredServerHttp } from "../../lib/server-endpoint";

export type MatchDeckPerformanceSession = {
  matchId: string;
  side: Side;
  sessionToken: string;
};

export async function fetchMatchDeckPerformance(
  session: MatchDeckPerformanceSession,
  deckSide: Side,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<MatchDeckPerformanceResponse> {
  const matchId = encodeURIComponent(session.matchId);
  const query = new URLSearchParams({ deckSide, side: session.side });
  const response = await fetcher(
    `${configuredServerHttp()}/api/matches/${matchId}/deck-performance?${query}`,
    {
      headers: { authorization: `Bearer ${session.sessionToken}` },
      cache: "no-store",
      signal,
    },
  );
  if (!response.ok) throw new Error("match_deck_performance_request_failed");
  return (await response.json()) as MatchDeckPerformanceResponse;
}

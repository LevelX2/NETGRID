import { describe, expect, it, vi } from "vitest";
import {
  loadAccountMatchHistory,
  loadAccountStatistics,
} from "./account-statistics-client";

describe("account statistics client", () => {
  it("loads private filters with credential cookies and cursor pagination", async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("match-history"))
        return new Response(
          JSON.stringify({
            schemaVersion: "netgrid-account-match-history-v1",
            statisticsSince: "2026-07-19T00:00:00.000Z",
            generatedAt: "2026-07-19T01:00:00.000Z",
            entries: [],
            nextCursor: "result_2",
          }),
          { status: 200 },
        );
      return new Response(
        JSON.stringify({
          schemaVersion: "netgrid-account-statistics-v1",
          statisticsSince: "2026-07-19T00:00:00.000Z",
          generatedAt: "2026-07-19T01:00:00.000Z",
          period: "30d",
          filters: { side: "runner", opponentKind: "ai", matchMode: "human_runner_vs_corp_ai" },
          totals: {},
          bySide: {},
          byOpponentKind: {},
          byMode: {},
          byMatchFormat: {},
          series: {},
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const stats = await loadAccountStatistics(
      {
        period: "30d",
        side: "runner",
        opponentKind: "ai",
        matchMode: "human_runner_vs_corp_ai",
      },
      fetcher,
    );
    const history = await loadAccountMatchHistory(
      {
        period: "30d",
        side: "runner",
        opponentKind: "ai",
        matchMode: "human_runner_vs_corp_ai",
      },
      { cursor: "result_1", limit: 10 },
      fetcher,
    );

    const [statisticsUrl, statisticsInit] = (
      fetcher as unknown as ReturnType<typeof vi.fn>
    ).mock.calls[0] as [string, RequestInit];
    const [historyUrl, historyInit] = (
      fetcher as unknown as ReturnType<typeof vi.fn>
    ).mock.calls[1] as [string, RequestInit];
    const statistics = new URL(statisticsUrl);
    const historyRequest = new URL(historyUrl);
    expect(statistics.pathname).toBe("/api/account/statistics");
    expect(historyRequest.pathname).toBe("/api/account/match-history");
    for (const url of [statistics, historyRequest]) {
      for (const [key, value] of Object.entries({
        period: "30d", side: "runner", opponentKind: "ai", matchMode: "human_runner_vs_corp_ai",
      })) expect(url.searchParams.getAll(key)).toEqual([value]);
      expect(url.searchParams.has("accountId")).toBe(false);
    }
    expect(historyRequest.searchParams.get("limit")).toBe("10");
    expect(historyRequest.searchParams.get("cursor")).toBe("result_1");
    expect(stats).toMatchObject({
      period: "30d", filters: { side: "runner", opponentKind: "ai", matchMode: "human_runner_vs_corp_ai" },
    });
    expect(history.nextCursor).toBe("result_2");
    expect(statisticsInit.credentials).toBe("include");
    expect(historyInit.credentials).toBe("include");
    expect(statisticsInit.method).toBe("GET");
    expect(historyInit.method).toBe("GET");
    expect(new Headers(statisticsInit.headers).has("x-netgrid-csrf")).toBe(false);
    expect(new Headers(historyInit.headers).has("x-netgrid-csrf")).toBe(false);
  });
});

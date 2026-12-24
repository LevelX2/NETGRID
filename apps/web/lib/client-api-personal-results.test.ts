import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchPersonalRecentGameResults } from "./client-api";

describe("personal recent results client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the authenticated account endpoint with cookies", async () => {
    const fetcher = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            schemaVersion: "netgrid-personal-recent-results-v1",
            generatedAt: "2026-07-20T12:00:00.000Z",
            results: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetcher);

    const response = await fetchPersonalRecentGameResults();

    expect(response.results).toHaveLength(0);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0]!;
    const request = new URL(String(url));
    expect(request.pathname).toBe("/api/account/recent-results");
    expect(request.searchParams.get("limit")).toBe("20");
    expect(options?.credentials).toBe("include");
    expect(options?.cache).toBe("no-store");
  });
  it("does not return a denied account response as a successful result list", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ error: { message: "Access denied" }, results: [] }, { status: 403 }),
    ));
    const response = await fetchPersonalRecentGameResults();
    expect(response.error?.message).toBe("Access denied");
    expect(response.results).toBeUndefined();
  });
});

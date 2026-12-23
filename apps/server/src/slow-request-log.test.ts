import { describe, expect, it } from "vitest";
import {
  SlowRequestLog,
  SLOW_REQUEST_MS,
  httpRouteLabel,
  wsRouteLabel,
} from "./slow-request-log";

function fixture() {
  const lines: Record<string, unknown>[] = [];
  let clock = 0;
  const log = new SlowRequestLog(
    (line) => lines.push(JSON.parse(line) as Record<string, unknown>),
    () => clock,
  );
  const request = (route: string, durationMs: number) =>
    log.measure(
      () => route,
      async () => {
        clock += durationMs;
        return "result";
      },
    );
  return { lines, log, request, wait: (ms: number) => (clock += ms) };
}

describe("SlowRequestLog", () => {
  it("reports only requests that reach the limit and returns their result", async () => {
    const { lines, request } = fixture();
    expect(await request("GET /api/a", SLOW_REQUEST_MS - 1)).toBe("result");
    expect(lines).toEqual([]);
    expect(await request("GET /api/a", SLOW_REQUEST_MS)).toBe("result");
    expect(lines).toEqual([
      {
        event: "slow_request",
        route: "GET /api/a",
        durationMs: SLOW_REQUEST_MS,
        busyMs: expect.any(Number),
      },
    ]);
  });

  it("limits each route to one line a minute and reports what was left out", async () => {
    const { lines, request, wait } = fixture();
    await request("GET /api/a", 300);
    await request("GET /api/a", 900);
    await request("GET /api/a", 400);
    await request("GET /api/b", 300);
    expect(lines.map((line) => line.route)).toEqual([
      "GET /api/a",
      "GET /api/b",
    ]);
    wait(60_000);
    await request("GET /api/a", 500);
    expect(lines.at(-1)).toMatchObject({
      route: "GET /api/a",
      durationMs: 500,
      skipped: 2,
      skippedMaxMs: 900,
    });
  });

  it("reports failed requests and passes their error on", async () => {
    const { lines, log, wait } = fixture();
    const failure = new Error("failed");
    await expect(
      log.measure(
        () => "GET /api/a",
        async () => {
          wait(300);
          throw failure;
        },
      ),
    ).rejects.toBe(failure);
    expect(lines).toHaveLength(1);
  });

  it("tells computing apart from waiting", async () => {
    const lines: { route: string; busyMs: number }[] = [];
    const log = new SlowRequestLog((line) =>
      lines.push(JSON.parse(line) as (typeof lines)[number]),
    );
    await new Promise((resolve) => setTimeout(resolve, 10));
    await log.measure(
      () => "computing",
      async () => {
        const end = performance.now() + 250;
        while (performance.now() < end);
      },
    );
    await log.measure(
      () => "waiting",
      () => new Promise<void>((resolve) => setTimeout(resolve, 250)),
    );
    const [computing, waiting] = lines;
    expect(computing!.busyMs).toBeGreaterThan(200);
    expect(waiting!.busyMs).toBeLessThan(computing!.busyMs);
  });
});

describe("slow request labels", () => {
  const token = "Ab3".repeat(14) + "x";
  it.each([
    ["/api/decks/standards", "GET /api/decks/standards"],
    ["/api/matches/match_1a2b/bootstrap", "GET /api/matches/:id/bootstrap"],
    [
      `/api/account/invites/${token}/accept?x=1`,
      "GET /api/account/invites/:id/accept",
    ],
    [
      `/api/account/resets/${"a".repeat(43)}/accept`,
      "GET /api/account/resets/:id/accept",
    ],
    ["/api/matches/%6Dax/bootstrap", "GET /api/matches/:id/bootstrap"],
    ["/api/server/overview?view=summary", "GET /api/server/overview"],
    ["/health", "GET /health"],
    ["/anything/private", "GET other"],
    [undefined, "GET other"],
  ])("reduces %s to its fixed parts", (url, label) => {
    expect(httpRouteLabel("GET", url)).toBe(label);
  });

  it("names known messages only and never their content", () => {
    expect(
      wsRouteLabel('{"type":"submit_action","payload":{"matchId":"secret"}}'),
    ).toBe("WS submit_action");
    for (const raw of ['{"type":"secret"}', "secret", "null", '{"type":1}'])
      expect(wsRouteLabel(raw)).toBe("WS other");
  });
});

describe("slow request log privacy", () => {
  it.each([
    ["/api/matches/private-match/bootstrap", "GET /api/matches/:id/bootstrap"],
    ["/api/matches/open/bootstrap", "GET /api/matches/:id/bootstrap"],
    [
      "/api/account/invites/private-token/accept",
      "GET /api/account/invites/:id/accept",
    ],
    [
      "/api/account/invites/login/accept",
      "GET /api/account/invites/:id/accept",
    ],
    [
      "/api/account/decks/private-deck/snapshot",
      "GET /api/account/decks/:id/snapshot",
    ],
    [
      "/api/account/matches/private-match/rejoin",
      "GET /api/account/matches/:id/rejoin",
    ],
    [
      "/api/storage/maintenance/analysis/matches/private-match/decisions/17",
      "GET /api/storage/maintenance/analysis/matches/:id/decisions/:id",
    ],
    [
      "/api/account/email/verify?token=private-token#private-email",
      "GET /api/account/email/verify",
    ],
    [
      "/api/matches/%2Fprivate%0Avalue/bootstrap",
      "GET /api/matches/:id/bootstrap",
    ],
    ["/api/private-words/private-value", "GET other"],
    ["/api/matches/private-match/state", "GET other"],
    ["/api/decks/standards/private-value", "GET other"],
    ["/api/matches/private-match/private-operation", "GET other"],
    ["/api/matches/private-match/bootstrap/extra", "GET other"],
    ["/api/%64ecks/standards", "GET other"],
  ])("logs only the route template for %s", async (url, expected) => {
    const { request, lines } = fixture();
    await request(httpRouteLabel("GET", url), SLOW_REQUEST_MS);
    expect(lines[0]!.route).toBe(expected);
    expect(JSON.stringify(lines)).not.toMatch(/private|token=|%2F|%0A/);
  });

  it.each([undefined, "private-method", "get", "GET private-value"])(
    "does not echo an unsupported method %s",
    (method) => {
      expect(httpRouteLabel(method, "/api/decks/standards")).toBe(
        "OTHER /api/decks/standards",
      );
    },
  );

  it.each([
    [
      '{"type":"submit_action","payload":{"matchId":"private-match","hand":["private-card"]}}',
      "WS submit_action",
    ],
    ['{"type":"private-type","payload":"private-content"}', "WS other"],
    ["private-unreadable-message", "WS other"],
  ])("never serializes WebSocket content for %s", async (raw, expected) => {
    const { request, lines } = fixture();
    await request(wsRouteLabel(raw), SLOW_REQUEST_MS);
    expect(lines[0]!.route).toBe(expected);
    expect(JSON.stringify(lines)).not.toContain("private-");
  });

  it("groups different private IDs under the same route's rate limit", async () => {
    const { request, lines, wait } = fixture();
    for (const id of ["private-alpha", "private-beta", "private-gamma"])
      await request(httpRouteLabel("GET", `/api/matches/${id}/bootstrap`), 300);
    expect(lines).toHaveLength(1);
    wait(60_000);
    await request(
      httpRouteLabel("GET", "/api/matches/private-delta/bootstrap"),
      300,
    );
    expect(lines[1]).toMatchObject({
      route: "GET /api/matches/:id/bootstrap",
      skipped: 2,
      skippedMaxMs: 300,
    });
    expect(JSON.stringify(lines)).not.toContain("private-");
  });
});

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
    ["/api/matches/match_1a2b/state", "GET /api/matches/:id/state"],
    [
      `/api/account/invites/${token}/accept?x=1`,
      "GET /api/account/invites/:id/accept",
    ],
    [
      `/api/account/resets/${"a".repeat(43)}/accept`,
      "GET /api/account/resets/:id/accept",
    ],
    ["/api/matches/%6Dax/state", "GET /api/matches/:id/state"],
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

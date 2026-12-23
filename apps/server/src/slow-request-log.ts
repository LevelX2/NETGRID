import { performance } from "node:perf_hooks";

export const SLOW_REQUEST_MS = 200;
const REPEAT_AFTER_MS = 60_000;
const MAX_ROUTES = 200;

const WS_MESSAGE_TYPES = new Set([
  "accept_undo",
  "advance_ai",
  "cancel_countdown",
  "decline_undo",
  "join_match",
  "ping",
  "player_clock_presence",
  "read_match_chat",
  "request_state_update",
  "request_undo",
  "send_lobby_chat",
  "send_match_chat",
  "set_card_order",
  "set_ready",
  "submit_action",
  "sync_match_chat",
]);

type RouteState = { loggedAt: number; skipped: number; skippedMaxMs: number };

/**
 * Reports slow requests without personal or match data. `busyMs` is the time
 * the server thread was working meanwhile, for this or any other request. A
 * low value means that the request mostly waited. Each route is reported at
 * most once a minute; the next line carries what was left out.
 */
export class SlowRequestLog {
  private readonly routes = new Map<string, RouteState>();

  constructor(
    private readonly write: (line: string) => void = (line) =>
      console.warn(line),
    private readonly now: () => number = () => performance.now(),
  ) {}

  async measure<T>(route: () => string, run: () => Promise<T>): Promise<T> {
    const startedAt = this.now();
    const loop = performance.eventLoopUtilization();
    try {
      return await run();
    } finally {
      const durationMs = this.now() - startedAt;
      if (durationMs >= SLOW_REQUEST_MS)
        this.record(
          route(),
          durationMs,
          performance.eventLoopUtilization(loop).active,
        );
    }
  }

  private record(route: string, durationMs: number, busyMs: number): void {
    const now = this.now();
    const state = this.routes.get(route);
    if (state && now - state.loggedAt < REPEAT_AFTER_MS) {
      state.skipped += 1;
      state.skippedMaxMs = Math.max(state.skippedMaxMs, durationMs);
      return;
    }
    if (!state && this.routes.size >= MAX_ROUTES) this.routes.clear();
    this.routes.set(route, { loggedAt: now, skipped: 0, skippedMaxMs: 0 });
    this.write(
      JSON.stringify({
        event: "slow_request",
        route,
        durationMs: Math.round(durationMs),
        busyMs: Math.round(busyMs),
        ...(state?.skipped
          ? {
              skipped: state.skipped,
              skippedMaxMs: Math.round(state.skippedMaxMs),
            }
          : {}),
      }),
    );
  }
}

/** Keeps fixed path words only. IDs, codes and tokens become `:id`. */
export function httpRouteLabel(
  method: string | undefined,
  url: string | undefined,
): string {
  const path = (url ?? "").split(/[?#]/, 1)[0]!;
  if (path !== "/health" && !path.startsWith("/api/")) return `${method} other`;
  const segments = path
    .split("/")
    .slice(1, 9)
    .map((part) => (/^[a-z][a-z-]{0,29}$/.test(part) ? part : ":id"));
  return `${method} /${segments.join("/")}`;
}

export function wsRouteLabel(raw: string): string {
  try {
    const type = (JSON.parse(raw) as { type?: unknown } | null)?.type;
    if (typeof type === "string" && WS_MESSAGE_TYPES.has(type))
      return `WS ${type}`;
  } catch {
    // An unreadable message has no type; its content must not be logged.
  }
  return "WS other";
}

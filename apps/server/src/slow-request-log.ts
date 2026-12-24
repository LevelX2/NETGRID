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

// Only these trusted literals may appear in HTTP route labels. This catalog
// classifies requests for logging; it neither dispatches nor authorizes them.
// A new route stays in the fixed "other" bucket until its template is added.
const HTTP_ROUTE_TEMPLATES = [
  "/api/account",
  "/api/account/access-policy",
  "/api/account/active-matches",
  "/api/account/admin/invites",
  "/api/account/admin/invites/email",
  "/api/account/admin/maintenance",
  "/api/account/admin/resets",
  "/api/account/admin/web-update",
  "/api/account/admin/web-update/catalog",
  "/api/account/beta",
  "/api/account/beta/admin",
  "/api/account/decks",
  "/api/account/decks/copy-standard",
  "/api/account/email/activate",
  "/api/account/email/bind",
  "/api/account/email/confirm",
  "/api/account/email/forgot",
  "/api/account/email/status",
  "/api/account/email/verify",
  "/api/account/export",
  "/api/account/issues",
  "/api/account/issues/diagnostics",
  "/api/account/issues/preview",
  "/api/account/login",
  "/api/account/logout",
  "/api/account/match-history",
  "/api/account/match-start-preferences",
  "/api/account/password",
  "/api/account/profiles",
  "/api/account/profiles/select",
  "/api/account/recent-results",
  "/api/account/register",
  "/api/account/resets/accept",
  "/api/account/session",
  "/api/account/sessions/revoke-all",
  "/api/account/statistics",
  "/api/account/ui-preferences",
  "/api/account/web-update",
  "/api/decks/performance",
  "/api/decks/standards",
  "/api/matches",
  "/api/matches/open",
  "/api/matches/recent-results",
  "/api/public/matches",
  "/api/replays",
  "/api/server/overview",
  "/api/simulations/ai-vs-ai",
  "/api/storage/maintenance/accounts/access-policy",
  "/api/storage/maintenance/ai-decision-traces/matches",
  "/api/storage/maintenance/auth/login",
  "/api/storage/maintenance/auth/logout",
  "/api/storage/maintenance/auth/password",
  "/api/storage/maintenance/auth/reauthenticate",
  "/api/storage/maintenance/auth/session",
  "/api/storage/maintenance/beta-announcement",
  "/api/storage/maintenance/card-images/capabilities",
  "/api/storage/maintenance/card-images/imports/apply",
  "/api/storage/maintenance/card-images/imports/preview",
  "/api/storage/maintenance/card-images/inbox",
  "/api/storage/maintenance/card-images/inbox/mappings",
  "/api/storage/maintenance/card-images/inbox/package-archives",
  "/api/storage/maintenance/card-images/inbox/package-files",
  "/api/storage/maintenance/card-images/inventory",
  "/api/storage/maintenance/card-images/packs/build",
  "/api/storage/maintenance/card-images/packs/import",
  "/api/storage/maintenance/card-images/packs/preview",
  "/api/storage/maintenance/card-images/template",
  "/api/storage/maintenance/cleanup/apply",
  "/api/storage/maintenance/cleanup/policy",
  "/api/storage/maintenance/cleanup/policy/run",
  "/api/storage/maintenance/cleanup/preview",
  "/api/storage/maintenance/matches",
  "/api/storage/maintenance/snapshot-compaction/apply",
  "/api/storage/maintenance/summary",
  "/api/system/update-preparation",
  "/api/system/update-readiness",
  "/health",
  "/ops/diagnostics",
  "/api/account/admin/invites/:id/block",
  "/api/account/admin/invites/:id/delete",
  "/api/account/admin/invites/:id/unblock",
  "/api/account/decks/:id",
  "/api/account/decks/:id/snapshot",
  "/api/account/invites/:id",
  "/api/account/invites/:id/accept",
  "/api/account/matches/:id/rejoin",
  "/api/account/resets/:id/accept",
  "/api/decks/standards/:id/snapshot",
  "/api/matches/:id/ai-advance",
  "/api/matches/:id/ai-decision-debug",
  "/api/matches/:id/bootstrap",
  "/api/matches/:id/cancel",
  "/api/matches/:id/deck-performance",
  "/api/matches/:id/forfeit",
  "/api/matches/:id/join",
  "/api/matches/:id/join-info",
  "/api/matches/:id/join-pin",
  "/api/matches/:id/leave",
  "/api/matches/:id/reconnect",
  "/api/matches/:id/recreate",
  "/api/matches/:id/renew-invitation",
  "/api/matches/:id/retention-protection",
  "/api/matches/:id/series-next",
  "/api/matches/:id/ai-void",
  "/api/public/matches/:id/spectator",
  "/api/replays/:id",
  "/api/replays/:id/export",
  "/api/replays/:id/gamebook",
  "/api/storage/maintenance/accounts/:id/password",
  "/api/storage/maintenance/ai-decision-traces/matches/:id",
  "/api/storage/maintenance/ai-decision-traces/matches/:id/decisions/:id",
  "/api/storage/maintenance/ai-decision-traces/matches/:id/enable",
  "/api/storage/maintenance/analysis/matches/:id/bundle",
  "/api/storage/maintenance/analysis/matches/:id/current-ai-input",
  "/api/storage/maintenance/analysis/matches/:id/decisions/:id",
  "/api/storage/maintenance/card-images/jobs/:id",
  "/api/storage/maintenance/matches/:id",
  "/api/storage/maintenance/matches/:id/private-replay-proof",
  "/api/storage/maintenance/matches/:id/recovery-access",
  "/api/storage/maintenance/matches/:id/retention-protection",
].map((label) => ({ label, segments: label.split("/") }));
const HTTP_METHODS = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];

/** Never copies request words: dynamic positions become :id, unknown routes other. */
export function httpRouteLabel(
  method: string | undefined,
  url: string | undefined,
): string {
  const methodLabel = HTTP_METHODS.find((known) => known === method) ?? "OTHER";
  const segments = (url ?? "").split(/[?#]/, 1)[0]!.split("/");
  const route = HTTP_ROUTE_TEMPLATES.find(
    (template) =>
      template.segments.length === segments.length &&
      template.segments.every((part, index) =>
        part === ":id" ? segments[index] !== "" : part === segments[index],
      ),
  );
  return `${methodLabel} ${route?.label ?? "other"}`;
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

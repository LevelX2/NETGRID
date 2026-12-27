import { describe, expect, it, vi } from "vitest";
import {
  ACCOUNT_MATCH_START_PREFERENCES_SCHEMA_VERSION,
  loadAccountMatchStartPreferences,
  resetAccountMatchStartPreferences,
  saveAccountMatchStartPreferences,
  type AccountMatchStartPreferences,
} from "./account-match-start-preferences-client";

const preferences: AccountMatchStartPreferences = {
  visibility: {
    lobbyAccess: "pin",
    aiGamePublic: false,
    spectatorsAllowed: false,
    replaySharing: "view",
  },
  rulesFormatId: "unlimited" as const,
  schemaVersion: ACCOUNT_MATCH_START_PREFERENCES_SCHEMA_VERSION,
  playMode: "human_vs_ai",
  humanSideSelection: "runner",
  humanAiSideSelection: "corp",
  matchFormat: "two_game_side_swap",
  seriesGamesPlanned: 3,
  matchCardPool: "originalset_classic",
  runnerDifficulty: "hard",
  corpDifficulty: "normal",
  aiDeckPolicy: "selected",
  countdownSeconds: 5,
  playerClockMode: "player_clock",
  playerClockMinutes: 20,
  playerClockGraceSeconds: 10,
  playerClockGraceReset: "action",
  runnerDeck: { kind: "account", cloudDeckId: "cloud_runner" },
  corpDeck: { kind: "random_standard" },
};

describe("account match-start preferences client", () => {
  it.each([
    "originalset_maintenance_window",
    "originalset_classic_proteus_maintenance_window",
    "originalset_unknown",
  ])(
    "rejects the invalid server pool %s before it reaches UI state",
    async (matchCardPool) => {
      const fetcher = vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              preferences: { ...preferences, matchCardPool },
              invalidDeckSlots: [],
            }),
            { status: 200 },
          ),
      );
      await expect(
        loadAccountMatchStartPreferences(fetcher),
      ).rejects.toMatchObject({
        code: "account_match_start_preferences_invalid",
        message: "account_match_start_preferences_card_pool_invalid",
      });
      await expect(
        saveAccountMatchStartPreferences(preferences, "csrf", fetcher),
      ).rejects.toMatchObject({
        code: "account_match_start_preferences_invalid",
      });
    },
  );

  it("loads the current Wartungsfenster selection unchanged", async () => {
    const current = {
      ...preferences,
      matchCardPool: "originalset_classic_maintenance-window_proteus" as const,
    };
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ preferences: current, invalidDeckSlots: [] }),
          { status: 200 },
        ),
    );
    expect(
      (await loadAccountMatchStartPreferences(fetcher)).preferences,
    ).toMatchObject(current);
  });

  it("accepts an account without saved preferences", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ preferences: null, invalidDeckSlots: [] }),
          { status: 200 },
        ),
    );
    await expect(loadAccountMatchStartPreferences(fetcher)).resolves.toMatchObject({
      preferences: null,
      invalidDeckSlots: [],
    });
  });
  it("uses the private endpoint, cookie credentials and CSRF only for mutations", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(JSON.stringify({ preferences, invalidDeckSlots: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ) as unknown as typeof fetch;

    await loadAccountMatchStartPreferences(fetcher);
    await saveAccountMatchStartPreferences(
      preferences,
      "csrf-memory-only",
      fetcher,
    );
    await resetAccountMatchStartPreferences("csrf-memory-only", fetcher);

    const calls = (fetcher as unknown as ReturnType<typeof vi.fn>).mock
      .calls as Array<[string, RequestInit]>;
    expect(calls.map(([url, init]) => ({
      path: new URL(url, "http://netgrid.local").pathname,
      method: init.method,
    }))).toEqual([
      { path: "/api/account/match-start-preferences", method: "GET" },
      { path: "/api/account/match-start-preferences", method: "PUT" },
      { path: "/api/account/match-start-preferences", method: "DELETE" },
    ]);
    expect(JSON.parse(String(calls[1]![1].body))).toMatchObject({ preferences });
    expect(calls[0]![1].body).toBeUndefined();
    expect(calls[2]![1].body).toBeUndefined();
    expect(calls.every(([, init]) => init.credentials === "include")).toBe(
      true,
    );
    expect(new Headers(calls[0]![1].headers).get("x-netgrid-csrf")).toBeNull();
    expect(new Headers(calls[1]![1].headers).get("x-netgrid-csrf")).toBe(
      "csrf-memory-only",
    );
    expect(new Headers(calls[2]![1].headers).get("x-netgrid-csrf")).toBe(
      "csrf-memory-only",
    );
    expect(String(calls[1]![1].body)).not.toMatch(
      /seed|sessionToken|participantB|testSetup|trace/i,
    );
  });
});

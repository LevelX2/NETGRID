import { afterEach, describe, expect, it, vi } from "vitest";
import { matchCardPoolDisplayName } from "@netgrid/shared";
import { fetchPublicMatches, type PublicMatchEntry } from "./client-api";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const match = (cardPool: PublicMatchEntry["cardPool"]): PublicMatchEntry => ({
  matchId: "match_public_pool",
  status: "finished",
  matchMode: "human_corp_vs_runner_ai",
  matchFormat: "rules_match",
  cardPool,
  createdAt: "2026-11-29T18:14:23.868Z",
  updatedAt: "2026-11-30T06:46:59.674Z",
  participantNames: { runner: "Runner-KI", corp: "Lui" },
});

function respond(payload: unknown, status = 200) {
  vi.stubEnv("NETGRID_SERVER_BASE_URL", "http://127.0.0.1:8787");
  const fetch = vi.fn<typeof globalThis.fetch>(
    async () => new Response(JSON.stringify(payload), { status }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("public match response card pools", () => {
  it.each([
    "originalset_classic_proteus_maintenance_window",
    "originalset_maintenance_window",
    "originalset_unknown",
    "originalset_proteus_classic",
    "originalset_classic_classic",
  ] as const)(
    "rejects %s before it reaches the games panel",
    async (cardPool) => {
      respond({ matches: [match("originalset"), match(cardPool)] });

      const response = await fetchPublicMatches();

      expect(response).toMatchObject({
        error: { message: "public_matches_card_pool_invalid" },
      });
      expect(response).not.toHaveProperty("matches");
    },
  );

  it("preserves valid Wartungsfenster selections and their display names", async () => {
    const matches = [
      match("originalset"),
      {
        ...match("originalset_classic_maintenance-window_proteus"),
        matchId: "match_maintenance",
        participantNames: { runner: "Runner-2", corp: "Corp-2" },
      },
    ];
    const fetch = respond({ matches });
    const response = await fetchPublicMatches("12919");
    const [url, options] = fetch.mock.calls[0]!;
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/api/public/matches");
    expect(parsed.searchParams.get("view")).toBe("versioned");
    expect(parsed.searchParams.get("version")).toBe("12919");
    expect(options).toMatchObject({
      cache: "no-store",
      credentials: "include",
    });
    expect(response.error).toBeUndefined();
    expect(
      response.matches?.map(
        ({
          matchId,
          cardPool,
          participantNames,
          status,
          matchMode,
          matchFormat,
        }) => ({
          matchId,
          cardPool,
          participantNames,
          status,
          matchMode,
          matchFormat,
        }),
      ),
    ).toEqual(
      matches.map(
        ({
          matchId,
          cardPool,
          participantNames,
          status,
          matchMode,
          matchFormat,
        }) => ({
          matchId,
          cardPool,
          participantNames,
          status,
          matchMode,
          matchFormat,
        }),
      ),
    );
    expect(
      response.matches?.map((entry) =>
        matchCardPoolDisplayName(entry.cardPool, "de"),
      ),
    ).toEqual([
      "Originalset",
      "Originalset + Classic + Wartungsfenster + Proteus",
    ]);
  });

  it("accepts an empty directory", async () => {
    respond({ matches: [] });
    await expect(fetchPublicMatches()).resolves.toEqual({ matches: [] });
  });

  it.each([{ matches: [null] }, { matches: [{}] }, {}, null])(
    "rejects a response without a usable card pool list",
    async (payload) => {
      respond(payload);
      const response = await fetchPublicMatches();
      expect(response.error?.message).toBe("public_matches_card_pool_invalid");
      expect(response.matches).toBeUndefined();
    },
  );

  it("preserves the server error path without attempting to render matches", async () => {
    respond({ error: { message: "Serverfehler." } }, 500);
    const response = await fetchPublicMatches();
    expect(response.error?.message).toBe("Serverfehler.");
    expect(response.matches).toBeUndefined();
  });
});

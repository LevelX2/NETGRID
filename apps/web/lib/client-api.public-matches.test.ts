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

function respond(payload: unknown, status = 200): void {
  vi.stubEnv("NETGRID_SERVER_BASE_URL", "http://127.0.0.1:8787");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(payload), { status })),
  );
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

      expect(response).toEqual({
        error: { message: "public_matches_card_pool_invalid" },
      });
      expect(response).not.toHaveProperty("matches");
    },
  );

  it("preserves valid Wartungsfenster selections and their display names", async () => {
    const matches = [
      match("originalset"),
      match("originalset_classic_maintenance-window_proteus"),
    ];
    respond({ matches });

    const response = await fetchPublicMatches();

    expect(response).toEqual({ matches });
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
      await expect(fetchPublicMatches()).resolves.toEqual({
        error: { message: "public_matches_card_pool_invalid" },
      });
    },
  );

  it("preserves the server error path without attempting to render matches", async () => {
    respond({ error: { message: "Serverfehler." } }, 500);
    await expect(fetchPublicMatches()).resolves.toEqual({
      error: { message: "Serverfehler." },
    });
  });
});

import { describe, expect, it, vi } from "vitest";
import {
  copyStandardDeck,
  createAccountDeck,
  deleteAccountDeck,
  loadAccountDecks,
  loadStandardDecks,
  snapshotAccountDeck,
  updateAccountDeck,
} from "./account-deck-client";

const deck = {
  deckId: "cloud_deck_1",
  iconId: "Ghost" as const,
  deckVersion: "1",
  name: "Mein Deck",
  side: "runner" as const,
  identityCardId: 587,
  cardPoolSnapshotId: "card-snapshot-0.8",
  cardPoolVersion: "private-local-onr-v1",
  formatProfileId: "netgrid_private_local_v1",
  formatProfileVersion: "1.3.0",
  cards: [{ cardId: 9138, quantity: 3 }],
  createdAt: "2026-07-18T00:00:00.000Z",
  updatedAt: "2026-07-18T00:00:00.000Z",
};

describe("account deck client", () => {
  it("uses cookie credentials and CSRF for every personal deck mutation", async () => {
    const fetcher = vi.fn(async (url: string | URL | Request) => {
      const path = String(url);
      if (path.endsWith("/snapshot"))
        return response({ snapshot: { deckSnapshotId: "snapshot_1" } });
      if (path.includes("copy-standard"))
        return response({
          deck: { cloudDeckId: "copy" },
          quota: { limit: 50, used: 2, remaining: 48 },
        });
      if (path.endsWith("/api/account/decks"))
        return response({
          deck: { cloudDeckId: "created" },
          decks: [],
          quota: { limit: 50, used: 1, remaining: 49 },
        });
      return response({
        ok: true,
        deck: { cloudDeckId: "cloud_deck_1" },
        quota: { limit: 50, used: 0, remaining: 50 },
      });
    }) as unknown as typeof fetch;

    await loadAccountDecks(fetcher);
    const created = await createAccountDeck(deck, "csrf-memory-only", fetcher);
    const copied = await copyStandardDeck("standard_runner", "csrf-memory-only", fetcher);
    const updated = await updateAccountDeck(deck, 1, "csrf-memory-only", fetcher);
    const snapshot = await snapshotAccountDeck(deck.deckId, "csrf-memory-only", fetcher);
    const deleted = await deleteAccountDeck(deck.deckId, "csrf-memory-only", fetcher);
    expect(created.deck.cloudDeckId).toBe("created");
    expect(copied.deck.cloudDeckId).toBe("copy");
    expect(updated.deck.cloudDeckId).toBe(deck.deckId);
    expect(snapshot.snapshot.deckSnapshotId).toBe("snapshot_1");
    expect(deleted.ok).toBe(true);

    const calls = (fetcher as unknown as ReturnType<typeof vi.fn>).mock
      .calls as Array<[string, RequestInit]>;
    expect(calls.map(([url, init]) => [new URL(url).pathname, init.method])).toEqual([
      ["/api/account/decks", "GET"],
      ["/api/account/decks", "POST"],
      ["/api/account/decks/copy-standard", "POST"],
      ["/api/account/decks/cloud_deck_1", "PUT"],
      ["/api/account/decks/cloud_deck_1/snapshot", "POST"],
      ["/api/account/decks/cloud_deck_1", "DELETE"],
    ]);
    expect(new Headers(calls[0]![1].headers).has("x-netgrid-csrf")).toBe(false);
    expect(JSON.parse(String(calls[2]![1].body))).toMatchObject({ standardDeckId: "standard_runner" });
    expect(JSON.parse(String(calls[3]![1].body))).toMatchObject({ expectedVersion: 1 });
    expect(calls.every(([, init]) => init.credentials === "include")).toBe(
      true,
    );
    expect(
      calls
        .slice(1)
        .every(
          ([, init]) =>
            new Headers(init.headers).get("x-netgrid-csrf") ===
            "csrf-memory-only",
        ),
    ).toBe(true);
    for (const index of [1, 3]) {
      expect(JSON.parse(String(calls[index]![1].body))).toMatchObject({
        deck: { iconId: "Ghost", side: "runner", identityCardId: 587, cards: [{ cardId: 9138, quantity: 3 }] },
      });
    }
    expect(JSON.stringify(calls)).not.toContain("ng_account_session");

    const rejected = vi.fn(async () => new Response(
      JSON.stringify({ error: { code: "synthetic_version_conflict", message: "Synthetic stale version" } }),
      { status: 409 },
    )) as unknown as typeof fetch;
    await expect(updateAccountDeck(deck, 1, "csrf-memory-only", rejected)).rejects.toMatchObject({
      status: 409, code: "synthetic_version_conflict",
    });
  });

  it("loads curated standards and their immutable snapshot descriptors without browser storage", async () => {
    const controller = new AbortController();
    const fetcher = vi.fn(async () =>
      response({
        catalog: {
          decks: [
            {
              standardDeckId: "standard_runner",
              status: "active",
              guideStatus: "missing",
            },
          ],
          snapshots: [
            {
              deckSnapshotId: "standard_standard_runner_1.0.0",
              immutable: true,
            },
          ],
        },
      }),
    ) as unknown as typeof fetch;
    const loaded = await loadStandardDecks(fetcher, controller.signal);
    expect(loaded.catalog.decks).toHaveLength(1);
    expect(loaded.catalog.decks[0]?.standardDeckId).toBe("standard_runner");
    expect(loaded.catalog.snapshots.find((s) => s.deckSnapshotId === "standard_standard_runner_1.0.0")?.immutable).toBe(true);
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining("/api/decks/standards"),
      expect.objectContaining({ signal: controller.signal }),
    );
  });
});

function response(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

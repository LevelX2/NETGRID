import { afterEach, describe, expect, it, vi } from "vitest";

import { AccountClientError } from "./account-client";
import {
  INITIAL_STANDARD_DECK_CATALOG_STATE,
  StandardDeckCatalogPayloadError,
  StandardDeckCatalogTimeoutError,
  beginStandardDeckCatalogLoad,
  completeStandardDeckCatalogLoad,
  failStandardDeckCatalogLoad,
  requestStandardDeckCatalog,
  requestStandardDeckCatalogWithRetry,
  standardDeckCatalogBlocksSources,
  standardDeckCatalogNotice,
  standardDeckCatalogDiagnostic,
  standardDeckCatalogStatusView,
  validateStandardDeckCatalogPayload,
  type StandardDeckCatalogPayload,
} from "./standard-deck-catalog-state";

afterEach(() => {
  vi.useRealTimers();
});

describe("standard deck catalog state", () => {
  it("accepts a catalog only when both sides have a valid snapshot", () => {
    const payload = catalogPayload();
    const accepted = validateStandardDeckCatalogPayload(payload);
    expect(accepted.catalog.snapshots
      .map(({ side, deckSnapshotId, identityCardId }) => ({ side, deckSnapshotId, identityCardId }))
      .sort((left, right) => left.side.localeCompare(right.side)),
    ).toEqual([
      { side: "corp", deckSnapshotId: "corp_snapshot", identityCardId: 3 },
      { side: "runner", deckSnapshotId: "runner_snapshot", identityCardId: 587 },
    ]);
    expect(accepted.catalog.decks.map(({ standardDeckId }) => standardDeckId))
      .toEqual(["standard_runner"]);

    expect(() =>
      validateStandardDeckCatalogPayload({
        catalog: {
          decks: payload.catalog.decks,
          snapshots: payload.catalog.snapshots.filter(
            (snapshot) => snapshot.side === "runner",
          ),
        },
      }),
    ).toThrowError(StandardDeckCatalogPayloadError);
  });

  it.each(["decks", "snapshots"] as const)(
    "rejects textual, absent and out-of-range identity/card IDs in %s before ready",
    async (collection) => {
      for (const value of [
        "587",
        "onr_v1_001_identity",
        undefined,
        null,
        0,
        -1,
        1.5,
        Number.MAX_SAFE_INTEGER + 1,
      ]) {
        for (const field of ["identityCardId", "cardId"] as const) {
          const payload = catalogPayload();
          const deck = payload.catalog[collection][0]!;
          if (field === "identityCardId")
            Object.assign(deck, { identityCardId: value });
          else Object.assign(deck, { cards: [{ cardId: value, quantity: 1 }] });
          await expect(
            requestStandardDeckCatalog(async () => payload),
          ).rejects.toMatchObject({
            code: "standard_deck_catalog_card_id_invalid",
          });
        }
      }
    },
  );

  it("preserves a previously usable catalog when a refresh fails", () => {
    const loading = beginStandardDeckCatalogLoad(
      INITIAL_STANDARD_DECK_CATALOG_STATE,
      1,
    );
    const ready = completeStandardDeckCatalogLoad(
      loading,
      "2026-07-31T20:00:00.000Z",
    );
    const refreshing = beginStandardDeckCatalogLoad(ready, 2);
    const failed = failStandardDeckCatalogLoad(
      refreshing,
      standardDeckCatalogDiagnostic(
        new TypeError("secret browser detail"),
        2,
        "2026-07-31T20:01:00.000Z",
        "http://127.0.0.1:8787/private/path",
      ),
    );

    expect(failed).toMatchObject({
      phase: "ready",
      refreshing: false,
      hasUsableCatalog: true,
      loadedAt: "2026-07-31T20:00:00.000Z",
      lastError: {
        category: "network",
        serverOrigin: "http://127.0.0.1:8787",
        attempt: 2,
      },
    });
    expect(JSON.stringify(failed)).not.toContain("secret browser detail");
    expect(standardDeckCatalogNotice(ready)).toBe("loaded");
    expect(standardDeckCatalogNotice(refreshing)).toBe("pending");
    expect(standardDeckCatalogNotice(failed)).toBe("cachedFailure");
    expect(standardDeckCatalogNotice(completeStandardDeckCatalogLoad(failed, "2026-07-31T20:01:00Z"))).toBe("loaded");
  });

  it("classifies HTTP failures without retaining response messages", () => {
    const diagnostic = standardDeckCatalogDiagnostic(
      new AccountClientError(
        "standard_catalog_failed",
        "sensitive response detail",
        503,
      ),
      1,
      "2026-07-31T20:00:00.000Z",
    );
    expect(diagnostic).toMatchObject({
      category: "http",
      code: "standard_catalog_failed",
      status: 503,
    });
    expect(JSON.stringify(diagnostic)).not.toContain(
      "sensitive response detail",
    );
  });

  it("turns a hanging request into a timeout and ignores its late result", async () => {
    vi.useFakeTimers();
    let resolveLate!: (payload: StandardDeckCatalogPayload) => void;
    let signal!: AbortSignal;
    const pending = requestStandardDeckCatalog(
      (requestSignal) => {
        signal = requestSignal;
        return new Promise<StandardDeckCatalogPayload>((resolve) => {
          resolveLate = resolve;
        });
      },
      50,
    );
    const rejected = expect(pending).rejects.toMatchObject({
      name: "StandardDeckCatalogTimeoutError",
    });
    await vi.advanceTimersByTimeAsync(50);
    await rejected;
    expect(signal.aborted).toBe(true);
    resolveLate(catalogPayload());
    await expect(pending).rejects.toMatchObject({
      name: "StandardDeckCatalogTimeoutError",
    });
  });

  it("recovers from passing failures without user action", async () => {
    vi.useFakeTimers();
    const payload = catalogPayload();
    const request = vi
      .fn<() => Promise<StandardDeckCatalogPayload>>()
      .mockRejectedValueOnce(new StandardDeckCatalogTimeoutError())
      .mockRejectedValueOnce(
        new AccountClientError("update_preparing", "detail", 503),
      )
      .mockResolvedValueOnce(payload);
    const pending = requestStandardDeckCatalogWithRetry({
      request,
      delaysMs: [10, 20],
    });
    await vi.advanceTimersByTimeAsync(30);
    await expect(pending).resolves.toBe(payload);
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("reports the last error once all retries failed", async () => {
    vi.useFakeTimers();
    const request = vi.fn(async (): Promise<StandardDeckCatalogPayload> => {
      throw new TypeError("offline");
    });
    const rejected = expect(
      requestStandardDeckCatalogWithRetry({ request, delaysMs: [10, 20] }),
    ).rejects.toThrow("offline");
    await vi.advanceTimersByTimeAsync(30);
    await rejected;
    expect(request).toHaveBeenCalledTimes(3);
  });

  it.each([
    new StandardDeckCatalogPayloadError("standard_deck_catalog_shape_invalid"),
    new AccountClientError("account_auth_required", "detail", 401),
  ])("does not retry a lasting failure ($code)", async (error) => {
    const request = vi.fn(async (): Promise<StandardDeckCatalogPayload> => {
      throw error;
    });
    await expect(
      requestStandardDeckCatalogWithRetry({ request, delaysMs: [0, 0] }),
    ).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("stops retrying once a newer load has replaced it", async () => {
    vi.useFakeTimers();
    const request = vi.fn(async (): Promise<StandardDeckCatalogPayload> => {
      throw new StandardDeckCatalogTimeoutError();
    });
    const rejected = expect(
      requestStandardDeckCatalogWithRetry({
        request,
        delaysMs: [10, 20],
        isCurrent: () => false,
      }),
    ).rejects.toBeInstanceOf(StandardDeckCatalogTimeoutError);
    await vi.advanceTimersByTimeAsync(10);
    await rejected;
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("blocks only standard-backed starts while no usable catalog exists", () => {
    expect(
      standardDeckCatalogBlocksSources(INITIAL_STANDARD_DECK_CATALOG_STATE, [
        "snapshot",
        "local",
      ]),
    ).toBe(true);
    expect(
      standardDeckCatalogBlocksSources(INITIAL_STANDARD_DECK_CATALOG_STATE, [
        "local",
        "local",
      ]),
    ).toBe(false);
    expect(
      standardDeckCatalogBlocksSources({ hasUsableCatalog: true }, [
        "random_standard",
        "snapshot",
      ]),
    ).toBe(false);
  });

  it("distinguishes initial failure, stale data and a healthy settled state", () => {
    const initialError = failStandardDeckCatalogLoad(
      beginStandardDeckCatalogLoad(INITIAL_STANDARD_DECK_CATALOG_STATE, 2),
      standardDeckCatalogDiagnostic(
        new TypeError("offline"),
        2,
        "2026-07-31T20:00:00.000Z",
      ),
    );
    expect(standardDeckCatalogStatusView(initialError)).toMatchObject({
      visible: true,
      title: "Standarddecks konnten nicht geladen werden",
      description: expect.stringContaining("Persönliche Decks bleiben nutzbar"),
      showRecoveryHint: true,
    });

    const ready = completeStandardDeckCatalogLoad(
      beginStandardDeckCatalogLoad(INITIAL_STANDARD_DECK_CATALOG_STATE, 1),
      "2026-07-31T20:00:00.000Z",
    );
    expect(standardDeckCatalogStatusView(ready)).toMatchObject({
      visible: false,
    });
    const stale = failStandardDeckCatalogLoad(
      beginStandardDeckCatalogLoad(ready, 2),
      standardDeckCatalogDiagnostic(
        new TypeError("offline"),
        2,
        "2026-07-31T20:01:00.000Z",
      ),
    );
    expect(standardDeckCatalogStatusView(stale)).toMatchObject({
      title: "Standarddeck-Katalog konnte nicht aktualisiert werden",
      description: "Der zuletzt erfolgreich geladene Stand bleibt verfügbar.",
    });
  });
});

function catalogPayload(): StandardDeckCatalogPayload {
  return {
    catalog: {
      decks: [
        {
          standardDeckId: "standard_runner",
          version: "1.0.0",
          status: "active",
          name: "Runner Standard",
          side: "runner",
          identityCardId: 587,
          cardPoolSnapshotId: "card-snapshot-0.8",
          formatProfileId: "netgrid_private_local_v1",
          cards: [],
          guideStatus: "missing",
        },
      ],
      snapshots: [
        snapshot("runner", "runner_snapshot"),
        snapshot("corp", "corp_snapshot"),
      ],
    },
  };
}

function snapshot(side: "runner" | "corp", deckSnapshotId: string) {
  return {
    deckSnapshotId,
    side,
    identityCardId: side === "runner" ? 587 : 3,
    cards: [{ cardId: side === "runner" ? 595 : 518, quantity: 1 }],
    validation: { ok: true },
  } as StandardDeckCatalogPayload["catalog"]["snapshots"][number];
}

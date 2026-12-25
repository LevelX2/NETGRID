import { afterEach, describe, expect, it } from "vitest";
import {
  deckSnapshotsResponse,
  deckTemplatesResponse,
  deckValidationResponse,
} from "./deck-data";
import {
  createDeckSnapshot,
  classicFormatProfile,
  type DeckFormatProfile,
  type DeckSnapshot,
  type DeckValidationResult,
  type EditableDeck,
} from "@netgrid/decks";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { deckFormatProfiles130Data } from "@netgrid/runtime-data/deck-format-profiles";
import standardDecks from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { POST } from "./validate/route";

const previousTestCardSetting = process.env.NETGRID_ENABLE_TEST_CARDS;

afterEach(() => {
  if (previousTestCardSetting === undefined)
    delete process.env.NETGRID_ENABLE_TEST_CARDS;
  else process.env.NETGRID_ENABLE_TEST_CARDS = previousTestCardSetting;
});

describe("deck test-card availability", () => {
  it("validates the selected normal Maintenance Window pool through the HTTP route", async () => {
    const base = standardDecks.decks.find(
      (deck) => deck.standardDeckId === "standard_runner_bit_denial_lock",
    )!;
    const profile = classicFormatProfile("unlimited");
    const cards = base.cards.map((entry) => ({ ...entry }));
    cards[0]!.quantity -= 1;
    cards.push({ cardId: 651, quantity: 1 });
    const deck: EditableDeck = {
      ...base,
      side: "runner",
      deckId: "new-set-selection",
      name: "GameState", // A field name in user text is harmless.
      deckVersion: "test",
      cards,
      createdAt: "2026-11-29",
      updatedAt: "2026-11-29",
    };
    expect(
      createDeckSnapshot(deck, { cardsById: createRuntimeCardsById(), profile })
        .validation.ok,
    ).toBe(true);
    for (const [matchCardPool, expected] of [
      ["originalset", false],
      ["originalset_classic_proteus", false],
      ["originalset_maintenance-window", true],
      ["originalset_classic_maintenance-window_proteus", true],
    ] as const) {
      const response = await POST(
        new Request("http://localhost/api/decks/validate", {
          method: "POST",
          body: JSON.stringify({
            deck: { ...deck, privatePayload: "not a deck field" },
            matchCardPool,
          }),
        }),
      );
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.validation.ok, matchCardPool).toBe(expected);
      if (expected) {
        expect(body.snapshot).not.toHaveProperty("privatePayload");
        expect(body.snapshot).toMatchObject({
          name: deck.name,
          side: deck.side,
          identityCardId: deck.identityCardId,
          sourceDeckId: deck.deckId,
        });
        expect(body.snapshot.cards.map(({ cardId, quantity }: { cardId: number; quantity: number }) => [cardId, quantity]).sort())
          .toEqual(deck.cards.map(({ cardId, quantity }) => [cardId, quantity]).sort());
      } else expect(body.snapshot).toBeNull();
    }
  });
  it("rejects a string ID on the validation route without dropping the entry", async () => {
    process.env.NETGRID_ENABLE_TEST_CARDS = "true";
    const { snapshots } = deckSnapshotsResponse().body as {
      snapshots: DeckSnapshot[];
    };
    const snapshot = snapshots.find((candidate) => candidate.validation.ok);
    if (!snapshot) throw new Error("Expected a valid numeric deck snapshot");
    const deck = { ...snapshot, deckId: snapshot.sourceDeckId };
    const evaluate = (value: unknown) =>
      POST(
        new Request("http://localhost/api/decks/validate", {
          method: "POST",
          body: JSON.stringify({ deck: value }),
        }),
      );
    const valid = await evaluate(deck);
    expect(valid.status).toBe(200);
    expect(await valid.json()).toMatchObject({ validation: { ok: true } });

    const invalid = await evaluate({
      ...deck,
      cards: [
        ...deck.cards,
        { cardId: String(deck.cards[0]!.cardId), quantity: 1 },
      ],
    });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({
      error: { code: "deck_invalid" },
    });
  });

  it.each(["netgrid_private_local_v1", "unknown-profile"])(
    "transports structured validation issues through JSON for %s",
    (formatProfileId) => {
      const deck: EditableDeck = {
        deckId: "invalid-probe",
        deckVersion: "test",
        name: "Own deck",
        side: "corp",
        identityCardId: 3,
        cardPoolSnapshotId: "card-snapshot-0.8",
        formatProfileId,
        cards: [{ cardId: 9127, quantity: 45 }],
        createdAt: "2026-09-13",
        updatedAt: "2026-09-13",
      };
      const response = deckValidationResponse(deck).body as {
        validation: DeckValidationResult;
      };
      const validation = JSON.parse(JSON.stringify(response))
        .validation as DeckValidationResult;
      expect(validation.ok).toBe(false);
      if (formatProfileId === "unknown-profile")
        expect(validation.issues).toEqual([
          { code: "format_profile_unsupported", severity: "error", params: {} },
        ]);
      else {
        expect(validation.issues).toContainEqual({
          code: "unknown_card",
          severity: "error",
          params: { cardId: 9127 },
        });
        expect(validation.issues).toContainEqual({
          code: "agenda_points_too_low",
          severity: "error",
          params: { actual: 0, cards: 45, minimum: 20, maximum: 21 },
        });
      }
    },
  );
  it("omits test-card snapshots and templates by default", () => {
    delete process.env.NETGRID_ENABLE_TEST_CARDS;

    const snapshotPayload = deckSnapshotsResponse().body as {
      snapshots: Array<{ deckSnapshotId: string }>;
    };
    const templatePayload = deckTemplatesResponse().body as {
      templates: Array<{ templateId: string }>;
    };

    expect(
      snapshotPayload.snapshots.some((snapshot) =>
        snapshot.deckSnapshotId.startsWith("demo_runner_00"),
      ),
    ).toBe(false);
    expect(
      templatePayload.templates.some((template) =>
        template.templateId.startsWith("demo_runner_00"),
      ),
    ).toBe(false);
  });

  it("returns the test fixtures only after explicit backend activation", () => {
    process.env.NETGRID_ENABLE_TEST_CARDS = "true";

    const payload = deckSnapshotsResponse().body as {
      snapshots: Array<{ deckSnapshotId: string }>;
    };
    expect(
      payload.snapshots.some(
        (snapshot) =>
          snapshot.deckSnapshotId === "demo_runner_008_snapshot_v0_8",
      ),
    ).toBe(true);
  });
});

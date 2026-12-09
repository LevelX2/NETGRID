import { createRuntimeCardsById } from "@netgrid/catalog";
import { describe, expect, it, vi } from "vitest";

vi.mock(
  "../../../packages/shared/src/generated/card-set-metadata",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../../packages/shared/src/generated/card-set-metadata")
      >();
    return {
      GENERATED_CARD_SET_METADATA: [
        ...actual.GENERATED_CARD_SET_METADATA,
        {
          setId: "future-set",
          displayNames: { de: "Neues Set", en: "New Set", fr: "Nouveau set" },
          cardPoolRole: "addon",
          sortOrder: 50,
        },
      ],
    };
  },
);

import {
  CLASSIC_DECK_FORMAT_PROFILE_ID,
  CLASSIC_PROTEUS_DECK_FORMAT_PROFILE_ID,
  PROTEUS_DECK_FORMAT_PROFILE_ID,
  deckProfileForMatchCardPool,
  editableDeckAllowedForMatchCardPool,
  snapshotAllowedForMatchCardPool,
} from "../features/decks/deck-match-filters";

const cardSetsById = createRuntimeCardsById();

const baseDeck = {
  deckId: "local_runner",
  deckVersion: "test",
  name: "Runner",
  side: "runner" as const,
  identityCardId: 587,
  cardPoolSnapshotId: "card-snapshot-0.8",
  formatProfileId: "netgrid_private_local_v1",
  cards: [{ cardId: 213, quantity: 1 }],
  createdAt: "2026-06-30T00:00:00.000Z",
  updatedAt: "2026-06-30T00:00:00.000Z",
};

describe("deck match card-pool filters", () => {
  it("excludes Original Set cards when only an extension is selected", () => {
    const deck = { ...baseDeck, cards: [{ cardId: 651, quantity: 1 }] };
    expect(
      editableDeckAllowedForMatchCardPool(
        deck,
        "maintenance-window",
        cardSetsById,
      ),
    ).toBe(true);
    expect(
      snapshotAllowedForMatchCardPool(deck, "maintenance-window", cardSetsById),
    ).toBe(true);
    expect(
      editableDeckAllowedForMatchCardPool(
        baseDeck,
        "maintenance-window",
        cardSetsById,
      ),
    ).toBe(false);
    expect(
      snapshotAllowedForMatchCardPool(
        { ...deck, cards: [...deck.cards, ...baseDeck.cards] },
        "maintenance-window",
        cardSetsById,
      ),
    ).toBe(false);
  });
  it("requires an arbitrary future set without adding another special-case filter", () => {
    const cards = { ...cardSetsById, 213: { setId: "future-set" } };
    expect(
      editableDeckAllowedForMatchCardPool(baseDeck, "originalset", cards),
    ).toBe(false);
    expect(
      editableDeckAllowedForMatchCardPool(
        baseDeck,
        "originalset_future-set",
        cards,
      ),
    ).toBe(true);
    expect(
      snapshotAllowedForMatchCardPool(
        baseDeck,
        "originalset_future-set",
        cards,
      ),
    ).toBe(true);
  });
  it("includes the normal new set only when selected, while retaining the usual deck format", () => {
    const deck = { ...baseDeck, cards: [{ cardId: 651, quantity: 1 }] };
    expect(
      editableDeckAllowedForMatchCardPool(deck, "originalset", cardSetsById),
    ).toBe(false);
    expect(
      editableDeckAllowedForMatchCardPool(
        deck,
        "originalset_maintenance-window",
        cardSetsById,
      ),
    ).toBe(true);
    expect(
      snapshotAllowedForMatchCardPool(
        deck,
        "originalset_classic_proteus",
        cardSetsById,
      ),
    ).toBe(false);
    expect(
      snapshotAllowedForMatchCardPool(
        deck,
        "originalset_classic_maintenance-window_proteus",
        cardSetsById,
      ),
    ).toBe(true);
    expect(
      deckProfileForMatchCardPool(
        "originalset_classic_maintenance-window_proteus",
      ),
    ).toMatchObject({
      formatProfileId: "unlimited",
      cardPoolVersion: "originalset_classic_maintenance-window_proteus",
    });
    expect(
      editableDeckAllowedForMatchCardPool(
        { ...deck, cards: [{ cardId: 45, quantity: 1 }] },
        "originalset_maintenance-window",
        cardSetsById,
      ),
    ).toBe(false);
  });
  it("keeps the selected rule independent of additive card sets", () => {
    for (const pool of [
      "originalset",
      "originalset_classic",
      "originalset_proteus",
      "originalset_classic_proteus",
    ] as const) {
      expect(deckProfileForMatchCardPool(pool)).toMatchObject({
        formatProfileId: "unlimited",
        cardPoolVersion: pool,
      });
      expect(
        deckProfileForMatchCardPool(pool, "revised_constructed"),
      ).toMatchObject({
        formatProfileId: "revised_constructed",
        cardPoolVersion: pool,
      });
    }
  });

  it("blocks Classic and Proteus cards unless their additive set is selected", () => {
    const classicDeck = {
      ...baseDeck,
      formatProfileId: CLASSIC_DECK_FORMAT_PROFILE_ID,
      cards: [{ cardId: 45, quantity: 1 }],
    };
    const proteusDeck = {
      ...baseDeck,
      formatProfileId: PROTEUS_DECK_FORMAT_PROFILE_ID,
      cards: [{ cardId: 105, quantity: 1 }],
    };
    const combinedDeck = {
      ...baseDeck,
      formatProfileId: CLASSIC_PROTEUS_DECK_FORMAT_PROFILE_ID,
      cards: [
        { cardId: 45, quantity: 1 },
        { cardId: 105, quantity: 1 },
      ],
    };

    expect(
      editableDeckAllowedForMatchCardPool(
        classicDeck,
        "originalset",
        cardSetsById,
      ),
    ).toBe(false);
    expect(
      editableDeckAllowedForMatchCardPool(
        classicDeck,
        "originalset_classic",
        cardSetsById,
      ),
    ).toBe(true);
    expect(
      editableDeckAllowedForMatchCardPool(
        classicDeck,
        "originalset_classic_proteus",
        cardSetsById,
      ),
    ).toBe(true);
    expect(
      editableDeckAllowedForMatchCardPool(
        classicDeck,
        "originalset_proteus",
        cardSetsById,
      ),
    ).toBe(false);
    expect(
      editableDeckAllowedForMatchCardPool(
        proteusDeck,
        "originalset_proteus",
        cardSetsById,
      ),
    ).toBe(true);
    expect(
      editableDeckAllowedForMatchCardPool(
        proteusDeck,
        "originalset_classic_proteus",
        cardSetsById,
      ),
    ).toBe(true);
    expect(
      editableDeckAllowedForMatchCardPool(
        proteusDeck,
        "originalset_classic",
        cardSetsById,
      ),
    ).toBe(false);
    expect(
      editableDeckAllowedForMatchCardPool(
        combinedDeck,
        "originalset_classic_proteus",
        cardSetsById,
      ),
    ).toBe(true);
    expect(
      editableDeckAllowedForMatchCardPool(
        combinedDeck,
        "originalset_classic",
        cardSetsById,
      ),
    ).toBe(false);
  });

  it("uses the same additive checks for immutable snapshots", () => {
    const snapshot = {
      formatProfileId: CLASSIC_PROTEUS_DECK_FORMAT_PROFILE_ID,
      cards: [
        { cardId: 45, quantity: 1 },
        { cardId: 105, quantity: 1 },
      ],
    };

    expect(
      snapshotAllowedForMatchCardPool(snapshot, "originalset", cardSetsById),
    ).toBe(false);
    expect(
      snapshotAllowedForMatchCardPool(
        snapshot,
        "originalset_proteus",
        cardSetsById,
      ),
    ).toBe(false);
    expect(
      snapshotAllowedForMatchCardPool(
        snapshot,
        "originalset_classic_proteus",
        cardSetsById,
      ),
    ).toBe(true);
  });
});

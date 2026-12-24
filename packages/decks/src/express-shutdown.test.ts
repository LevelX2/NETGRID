import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import catalog from "../../../data/decks/standard-deck-catalog-1.0.0.json";
import { classicFormatProfile, validateEditableDeck, type EditableDeck } from "./index";
import curation from "../../../data/decks/standard-deck-curation-2026-07-18.json";

describe("Express Shutdown standard deck", () => {
  it("preserves the approved 45-card flatline core, 21 agenda points and standard classification", () => {
    const deck = catalog.decks.find(
      (entry) => entry.standardDeckId === "standard_corp_express_shutdown",
    );
    expect(deck).toMatchObject({
      name: "Express Shutdown",
      version: "1.0.0",
      status: "active",
      side: "corp",
      formatProfileId: "unlimited",
    });
    expect(deck?.cards.slice().sort((a, b) => a.cardId - b.cardId)).toEqual([
      {
        cardId: 62,
        quantity: 3,
      },
      {
        cardId: 408,
        quantity: 3,
      },
      {
        cardId: 424,
        quantity: 1,
      },
      {
        cardId: 514,
        quantity: 3,
      },
      {
        cardId: 513,
        quantity: 3,
      },
      {
        cardId: 496,
        quantity: 3,
      },
      {
        cardId: 518,
        quantity: 2,
      },
      {
        cardId: 552,
        quantity: 3,
      },
      {
        cardId: 557,
        quantity: 3,
      },
      {
        cardId: 502,
        quantity: 3,
      },
      {
        cardId: 507,
        quantity: 3,
      },
      {
        cardId: 493,
        quantity: 3,
      },
      {
        cardId: 473,
        quantity: 3,
      },
      {
        cardId: 491,
        quantity: 3,
      },
      {
        cardId: 90,
        quantity: 3,
      },
      {
        cardId: 96,
        quantity: 3,
      },
    ].sort((a, b) => a.cardId - b.cardId));
    expect(deck!.cards.reduce((sum, card) => sum + card.quantity, 0)).toBe(45);
    const cards = createRuntimeCardsById();
    expect(
      deck!.cards.reduce(
        (sum, card) =>
          sum + card.quantity * (cards[card.cardId]?.numeric.agendaPoints ?? 0),
        0,
      ),
    ).toBe(21);
    for (const card of deck!.cards)
      expect(cards[card.cardId], String(card.cardId)).toBeDefined();
    const editable: EditableDeck = {
      ...deck!,
      deckId: deck!.standardDeckId,
      deckVersion: deck!.version,
      side: "corp",
      createdAt: "2026-07-18",
      updatedAt: "2026-07-18",
    };
    const context = {
      cardsById: cards,
      profile: classicFormatProfile("unlimited"),
      matchCardPool: "originalset_proteus" as const,
    };
    expect(validateEditableDeck(editable, context).ok).toBe(true);
    const wrongSide = Object.values(cards).find(
      (card) => card.side === "runner" && card.setId === "originalset-v1" &&
        card.type !== "identity" && card.statuses.human_playable && card.statuses.deck_legal,
    )!;
    const changed = structuredClone(editable);
    changed.cards[0]!.cardId = wrongSide.catalogCardId;
    const rejected = validateEditableDeck(changed, context);
    expect(rejected.ok).toBe(false);
    expect(rejected.issues).toContainEqual({
      code: "wrong_side_card",
      params: { cardId: wrongSide.catalogCardId },
      severity: "error",
    });
    expect(
      curation.localDeckLibrary.entries.find(
        (entry) => entry.standardDeckId === deck!.standardDeckId,
      ),
    ).toMatchObject({ classification: "standard", name: "Express Shutdown" });
  });
});

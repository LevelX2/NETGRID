import { describe, expect, it } from "vitest";

import type { StandardDeck } from "../account/account-deck-client";
import { editableStandardDeckPreview } from "./standard-deck-table-preview";

const standardDeck: StandardDeck = {
  standardDeckId: "standard_runner_preview",
  version: "1.0.0",
  status: "active",
  name: "Ghost Circuit",
  side: "runner",
  identityCardId: 9139,
  cardPoolSnapshotId: "card_pool_original",
  cardPoolVersion: "1.0.0",
  formatProfileId: "format_original",
  formatProfileVersion: "1.0.0",
  cards: [{ cardId: 9141, quantity: 3 }],
  guideStatus: "missing",
};

describe("standard deck table preview", () => {
  it("reopens the selected standard deck without keeping changes from the discarded draft", () => {
    const selected = structuredClone(standardDeck);
    const sameNameOtherDeck: StandardDeck = {
      ...selected,
      standardDeckId: "standard_runner_other",
      cards: [{ cardId: 9142, quantity: 1 }],
    };
    const draft = editableStandardDeckPreview(selected);

    // Probe accidental data aliasing, not a permission to edit cards in the UI.
    draft.cards[0]!.quantity = 1;
    draft.cards.push({ cardId: 9142, quantity: 1 });

    expect(selected.cards).toEqual([{ cardId: 9141, quantity: 3 }]);
    expect(editableStandardDeckPreview(sameNameOtherDeck)).toMatchObject({
      deckId: "standard-preview:standard_runner_other",
      cards: [{ cardId: 9142, quantity: 1 }],
    });
    expect(editableStandardDeckPreview(selected)).toMatchObject({
      deckId: "standard-preview:standard_runner_preview",
      deckVersion: "1.0.0",
      name: "Ghost Circuit",
      side: "runner",
      validationStatus: "valid",
      cards: [{ cardId: 9141, quantity: 3 }],
    });
  });
});

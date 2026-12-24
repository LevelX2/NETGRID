import { describe, expect, it } from "vitest";
import { isCardDefinitionId, ORIGINALSET_DEFAULT_DECKS } from "./index";
import snapshots from "../../../data/decks/deck-snapshots-0.8.json";

describe("Originalset defaults", () => {
  it("contain numeric definition references and the technical system identities", () => {
    expect(ORIGINALSET_DEFAULT_DECKS.runner.identity).toBe(587);
    expect(ORIGINALSET_DEFAULT_DECKS.corp.identity).toBe(3);
    for (const side of ["runner", "corp"] as const) {
      const deck = ORIGINALSET_DEFAULT_DECKS[side];
      const snapshotId = `onr_origin_${side}_ai_snapshot_v1`;
      const source = snapshots.snapshots.find(
        (snapshot) => snapshot.deckSnapshotId === snapshotId,
      );
      expect(source, snapshotId).toBeDefined();
      expect(source?.side).toBe(side);
      expect(source?.immutable).toBe(true);
      expect(deck.id).toBe(`onr_origin_${side}_ai_v1`);
      expect(deck.side).toBe(side);
      expect(deck.identity).toBe(source?.identityCardId);
      expect(deck.cards.length).toBeGreaterThan(0);
      expect(deck.cards.every((entry) => isCardDefinitionId(entry.id))).toBe(
        true,
      );
      expect(new Set(deck.cards.map((entry) => entry.id)).size).toBe(
        deck.cards.length,
      );
      expect([...deck.cards].sort((a, b) => a.id - b.id)).toEqual(
        source!.cards
          .map((entry) => ({ id: entry.cardId, quantity: entry.quantity }))
          .sort((a, b) => a.id - b.id),
      );
      expect(
        deck.cards.reduce((total, entry) => total + entry.quantity, 0),
      ).toBe(source?.validation.totalCards);
    }
  });
});

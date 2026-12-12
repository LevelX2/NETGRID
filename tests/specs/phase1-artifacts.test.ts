import { describe, expect, it } from "vitest";
import {
  listPublicCardViews,
  listPublicSetViews,
} from "../../packages/cards/src/server/index";
import { loadCardSets } from "../../packages/catalog/src/card-set-loader";

const REQUIRED_SET_IDS = [
  "testset",
  "system",
  "originalset-v1",
  "proteus",
  "classic",
] as const;

describe("active card set artifacts", () => {
  it("keeps exactly one canonical card/support projection per active set", () => {
    const setIds = loadCardSets().map(({ set }) => set.setId);
    expect(setIds).toEqual(expect.arrayContaining([...REQUIRED_SET_IDS]));
    expect(new Set(setIds).size).toBe(setIds.length);
    expect(setIds.sort()).toEqual(
      listPublicSetViews()
        .map((set) => set.setId)
        .sort(),
    );
  });

  it("uses the current card-set and card-support schemas", () => {
    for (const { set: cardSet, support: supportSet } of loadCardSets()) {
      const setId = cardSet.setId;
      expect(cardSet.schemaVersion).toBe("card-set-v1");
      expect(supportSet.schemaVersion).toBe("card-support-v1");
      expect(cardSet.setId).toBe(setId);
      expect(supportSet.setId).toBe(setId);
      expect(cardSet.cards.map((card) => card.cardId).sort()).toEqual(
        supportSet.cards.map((card) => card.cardId).sort(),
      );
      expect(cardSet.cards.every((card) => card.setId === setId)).toBe(true);
      expect(supportSet.cards.every((card) => card.setId === setId)).toBe(true);
    }
  });

  it("projects each registered card exactly once under its primary printing", () => {
    const expected = listPublicCardViews().map((card) => {
      const printing = card.printings[0];
      if (!printing)
        throw new Error("Missing printing for card " + card.cardDefinitionId);
      return {
        cardId: card.cardDefinitionId,
        setId: printing.setId,
        printingId: printing.printingId,
      };
    });
    const actual = loadCardSets().flatMap(({ set }) => {
      expect(set.cards.length, set.setId).toBeGreaterThan(0);
      return set.cards.map(({ cardId, printingId }) => ({
        cardId,
        setId: set.setId,
        printingId,
      }));
    });
    expect(new Set(actual.map((card) => card.cardId)).size).toBe(actual.length);
    expect(actual.sort((a, b) => a.cardId - b.cardId)).toEqual(
      expected.sort((a, b) => a.cardId - b.cardId),
    );
  });
});

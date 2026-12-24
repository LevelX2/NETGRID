import { describe, expect, it } from "vitest";
import type { ApiMatchCardPool } from "@netgrid/shared";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { validateClassicFormats } from "@netgrid/decks";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
} from "./account-decks";
import { resolveParticipantDeckPair } from "./deck-setup";

const cardsById = createRuntimeCardsById();
const trq = standardDeckCatalogData.decks.filter((deck) =>
  deck.standardDeckId.includes("_trq"),
);

describe("TRQ standard decks", () => {
  it("publishes every approved list with bound bilingual guides and immutable match snapshots", async () => {
    expect(trq).toHaveLength(62);
    const service = new AccountDeckService(new InMemoryAccountDeckStorage());
    for (const deck of trq) {
      const standard = service.getStandard(deck.standardDeckId);
      expect(standard.guideStatus, deck.name).toBe("available");
      const guide = standard.guide!;
      expect(Object.keys(guide.contentByLocale)).toEqual(["en", "de"]);
      for (const content of Object.values(guide.contentByLocale)) {
        expect(content.keyCards.length, deck.name).toBeGreaterThan(1);
        expect(
          content.keyCards.every((card) =>
            deck.cards.some((entry) => entry.cardId === card.cardId),
          ),
        ).toBe(true);
      }
      const snapshot = service.standardSnapshot(deck.standardDeckId);
      expect(snapshot.validation.ok, deck.name).toBe(true);
      expect(snapshot.immutable).toBe(true);
      expect(snapshot.cards).toEqual(
        [...deck.cards].sort((a, b) => a.cardId - b.cardId),
      );
      const copy = await service.copyStandard(
        deck.standardDeckId,
        deck.standardDeckId,
      );
      expect([...copy.deck.cards].sort((a, b) => a.cardId - b.cardId)).toEqual(
        snapshot.cards,
      );
      expect(
        validateClassicFormats(copy.deck, {
          cardsById,
          matchCardPool: deck.cardPoolVersion as ApiMatchCardPool,
        }).some(
          (report) =>
            report.rulesFormatId === deck.formatProfileId && report.aiPlayable,
        ),
        deck.name,
      ).toBe(true);
    }
  });

  it("keeps high historical quantities and repairs Panzer with exactly one additional Corporate Downsizing", async () => {
    const panzer = trq.find(
      (deck) => deck.standardDeckId === "standard_corp_trq16_a6_1",
    )!;
    expect(panzer.cards.reduce((sum, entry) => sum + entry.quantity, 0)).toBe(
      45,
    );
    expect(
      panzer.cards.reduce(
        (sum, entry) =>
          sum +
          entry.quantity * (cardsById[entry.cardId]!.numeric.agendaPoints ?? 0),
        0,
      ),
    ).toBe(18);
    const quantity = (name: string) =>
      panzer.cards.find((entry) => cardsById[entry.cardId]!.title === name)
        ?.quantity;
    expect(quantity("Corporate Downsizing")).toBe(3);
    expect(quantity("Colonel Failure")).toBe(14);
    expect(quantity("Rent-to-Own Contract")).toBe(14);
    const service = new AccountDeckService(new InMemoryAccountDeckStorage());
    const panzerCopy = await service.copyStandard(
      "panzer-owner",
      panzer.standardDeckId,
    );
    const formats = validateClassicFormats(panzerCopy.deck, { cardsById });
    expect(formats.map((report) => report.playable)).toEqual([
      true,
      true,
      false,
    ]);
    const runner = service.standardSnapshot("standard_runner_trq16_a6_2");
    const corp = service.standardSnapshot(panzer.standardDeckId);
    const matchRules = {
      cardPool: "originalset_classic_proteus",
      rulesFormatId: "revised_constructed",
    } as const;
    const pair = {
      runnerDeckSnapshotId: runner.deckSnapshotId,
      corpDeckSnapshotId: corp.deckSnapshotId,
    };
    expect(() =>
      resolveParticipantDeckPair(
        { ...pair, corpDeckSnapshotId: runner.deckSnapshotId },
        matchRules,
      ),
    ).toThrow("deck_snapshot_wrong_side");
    const bound = resolveParticipantDeckPair(pair, matchRules);
    const state = createGameAfterSetup({
      seed: "trq16-native-pair",
      rulesFormatId: matchRules.rulesFormatId,
      runnerDeck: bound.runnerDeck,
      corpDeck: bound.corpDeck,
    });
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    for (const [side, snapshot] of [
      ["runner", runner],
      ["corp", corp],
    ] as const) {
      const actual = Object.values(state.cardInstances)
        .filter(
          (card) => card.owner === side && card.instanceId !== state[side].identity,
        )
        .map((card) => card.definitionId)
        .sort((a, b) => a - b);
      const expected = snapshot.cards
        .flatMap(({ cardId, quantity }) => Array<number>(quantity).fill(cardId))
        .sort((a, b) => a - b);
      expect(actual).toEqual(expected);
    }

    const wall = trq.find(
      (deck) => deck.standardDeckId === "standard_corp_trq25_p4l_1",
    )!;
    const wallCopy = await service.copyStandard(
      "wall-owner",
      wall.standardDeckId,
    );
    expect(
      validateClassicFormats(wallCopy.deck, { cardsById }).map(
        (report) => report.playable,
      ),
    ).toEqual([true, true, true]);
  });
});

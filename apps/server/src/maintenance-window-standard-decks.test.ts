import { createRuntimeCardsById } from "@netgrid/catalog";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { matchCardPoolFromAddons } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
} from "./account-decks";
import {
  resolveParticipantDeckPair,
  resolveParticipantDeckSetup,
} from "./deck-setup";

const cardsById = createRuntimeCardsById();
const service = new AccountDeckService(new InMemoryAccountDeckStorage());
const standards = service
  .listStandards()
  .filter((deck) =>
    deck.cards.some(
      (entry) => cardsById[entry.cardId]?.setId === "maintenance-window",
    ),
  );
const runners = standards.filter((deck) => deck.side === "runner");
const corps = standards.filter((deck) => deck.side === "corp");

describe("Maintenance Window standard decks", () => {
  it.each(["runner", "corp"] as const)(
    "publishes three valid %s decks covering every current set card",
    (side) => {
      const decks = standards.filter((deck) => deck.side === side);
      expect(decks).toHaveLength(3);
      const covered = new Set(
        decks.flatMap((deck) => deck.cards.map((c) => c.cardId)),
      );
      const setCards = Object.values(cardsById).filter(
        (card) => card.setId === "maintenance-window" && card.side === side,
      );
      expect(setCards.length).toBeGreaterThan(0);
      for (const card of setCards)
        expect(covered.has(card.catalogCardId), card.title).toBe(true);

      for (const deck of decks) {
        const snapshot = service.standardSnapshot(deck.standardDeckId);
        expect(snapshot.validation).toMatchObject({ ok: true, totalCards: 45 });
        if (side === "corp") expect(snapshot.validation.agendaPoints).toBe(20);
        expect(deck.guideStatus).toBe("available");
        expect(deck.guide?.contentByLocale.en).toBeDefined();
        expect(deck.guide?.contentByLocale.de).toBeDefined();

        const setCopies = deck.cards
          .filter((c) => cardsById[c.cardId]?.setId === "maintenance-window")
          .reduce((sum, c) => sum + c.quantity, 0);
        expect(setCopies).toBeGreaterThanOrEqual(36);
        expect(
          deck.cards.every((c) =>
            ["originalset-v1", "maintenance-window"].includes(
              cardsById[c.cardId]!.setId,
            ),
          ),
        ).toBe(true);
      }
    },
  );

  for (const runner of runners) {
    for (const corp of corps) {
      it(`starts ${runner.name} against ${corp.name} with either side controlled by AI`, () => {
        const pair = {
          runnerDeckSnapshotId: service.standardSnapshot(runner.standardDeckId)
            .deckSnapshotId,
          corpDeckSnapshotId: service.standardSnapshot(corp.standardDeckId)
            .deckSnapshotId,
        };
        const seed = `${runner.standardDeckId}:${corp.standardDeckId}`;
        const participants = resolveParticipantDeckSetup(
          { participantADecks: pair, participantBDecks: pair },
          {
            seed,
            aiPlayers: ["player_a", "player_b"],
            aiDeckPolicy: "selected",
            cardPool: matchCardPoolFromAddons({ "maintenance-window": true }),
          },
        );
        const state = createGameAfterSetup({
          seed,
          runnerDeck: participants.player_a.runnerDeck,
          corpDeck: participants.player_b.corpDeck,
        });
        expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
        expect(() =>
          resolveParticipantDeckPair(pair, { cardPool: "originalset" }),
        ).toThrow("deck_snapshot_card_pool_mismatch");
      });
    }
  }
});

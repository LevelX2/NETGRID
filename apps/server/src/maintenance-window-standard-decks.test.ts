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
    "publishes the current, valid %s decks from the current set pool",
    (side) => {
      const decks = standards.filter((deck) => deck.side === side);
      expect(decks.map((deck) => deck.standardDeckId)).toEqual(
        side === "runner"
          ? ["standard_runner_mobile_werkstatt"]
          : [
              "standard_corp_geplanter_verschleiss",
              "standard_corp_mauerwerk_zum_werkspreis",
            ],
      );

      for (const deck of decks) {
        const isWerkspreis =
          deck.standardDeckId === "standard_corp_mauerwerk_zum_werkspreis";
        expect(deck.version).toBe(isWerkspreis ? "0.4.0" : "0.2.0");
        const snapshot = service.standardSnapshot(deck.standardDeckId);
        expect(snapshot.validation).toMatchObject({ ok: true, totalCards: 45 });
        if (side === "corp") expect(snapshot.validation.agendaPoints).toBe(20);
        expect(deck.guideStatus).toBe("available");
        expect(deck.guide?.contentByLocale.en).toBeDefined();
        expect(deck.guide?.contentByLocale.de).toBeDefined();

        const setCopies = deck.cards
          .filter((c) => cardsById[c.cardId]?.setId === "maintenance-window")
          .reduce((sum, c) => sum + c.quantity, 0);
        expect(setCopies).toBe(isWerkspreis ? 28 : side === "runner" ? 43 : 45);
        expect(
          deck.cards.every((c) =>
            ["originalset-v1", "maintenance-window"].includes(
              cardsById[c.cardId]!.setId,
            ),
          ),
        ).toBe(true);
        for (const entry of deck.cards) {
          expect(cardsById[entry.cardId]!.statuses).toMatchObject({
            engine_supported: true,
            human_playable: true,
            ai_supported: true,
            deck_legal: true,
            blocked: false,
          });
        }
      }
    },
  );

  it("supports the Runner's wear and maintenance plan with a complete breaker suite, memory and program search", () => {
    expect(runners[0]!.cards).toEqual(
      expect.arrayContaining([
        { cardId: 326, quantity: 2 }, // Temple Microcode Outlet
        { cardId: 710, quantity: 2 }, // Crowbar: walls
        { cardId: 711, quantity: 2 }, // Tuning Fork: code gates
        { cardId: 712, quantity: 2 }, // Bodyguard: sentries
        { cardId: 713, quantity: 2 }, // Dr. Keen's Diagnosis
        { cardId: 714, quantity: 2 }, // Cavitation
        { cardId: 716, quantity: 2 }, // Kestrel M-2: memory
        { cardId: 677, quantity: 2 }, // Pit Crew
        { cardId: 694, quantity: 2 }, // Back Online
        { cardId: 701, quantity: 2 }, // All at Once
        { cardId: 719, quantity: 3 }, // Look What Turned Up: final set card
      ]),
    );
  });

  it("supports the Corp's wear agenda with wear sources, repair, economy and independent defense", () => {
    const deck = corps[0]!;
    expect(
      deck.cards
        .filter((entry) => cardsById[entry.cardId]!.type === "ice")
        .reduce((sum, entry) => sum + entry.quantity, 0),
    ).toBe(15);
    expect(deck.cards).toEqual(
      expect.arrayContaining([
        { cardId: 691, quantity: 3 }, // Mule: immediate wear
        { cardId: 703, quantity: 3 }, // Sheet Pile: delayed wear
        { cardId: 702, quantity: 2 }, // Running on Borrowed Time
        { cardId: 708, quantity: 1 }, // Mara Voss: repair across forts
        { cardId: 638, quantity: 3 }, // We Call It Efficiency
        { cardId: 705, quantity: 2 }, // Hourglass: overload
        { cardId: 669, quantity: 2 }, // Overhaul
        { cardId: 704, quantity: 2 }, // The Tollkeeper: permanent stopper
        { cardId: 690, quantity: 3 }, // Security Pays: opening economy
        { cardId: 706, quantity: 3 }, // Cycles for Lease: recurring economy
      ]),
    );
  });

  it("keeps Werkspreis on Walls with local rez and install discounts and a program ambush", () => {
    const deck = corps.find(
      (candidate) =>
        candidate.standardDeckId === "standard_corp_mauerwerk_zum_werkspreis",
    )!;
    const ice = deck.cards.filter(
      (entry) => cardsById[entry.cardId]!.type === "ice",
    );
    expect(ice.reduce((sum, entry) => sum + entry.quantity, 0)).toBe(14);
    expect(
      ice.every((entry) => cardsById[entry.cardId]!.subtypes.includes("wall")),
    ).toBe(true);
    expect(
      ice.reduce(
        (sum, entry) =>
          sum + cardsById[entry.cardId]!.numeric.rezCost! * entry.quantity,
        0,
      ) / 14,
    ).toBeCloseTo(55 / 14);
    expect(deck.cards).toEqual(
      expect.arrayContaining([
        { cardId: 444, quantity: 3 }, // Crystal Wall: fixed strength 3
        { cardId: 457, quantity: 2 }, // Fire Wall: fixed strength 4
        { cardId: 535, quantity: 2 }, // Experimental AI: program-trash ambush
        { cardId: 564, quantity: 3 }, // Chester Mix: local install discount
        { cardId: 406, quantity: 3 }, // Corporate Downsizing: 3/2 and HQ relief
        { cardId: 507, quantity: 3 }, // Night Shift: economy without hand growth
        { cardId: 684, quantity: 1 }, // System Housekeeping: flexible draw and purge
        { cardId: 516, quantity: 1 }, // Systematic Layoffs: independent burst
        { cardId: 722, quantity: 2 }, // Prefabrication Line: repeatable fast score
        { cardId: 622, quantity: 3 }, // Boreas: outermost strength bonus
        { cardId: 635, quantity: 3 }, // Composite Wall: two stopping subroutines
        { cardId: 672, quantity: 3 }, // Calibration Station: choose Wall
        { cardId: 702, quantity: 2 }, // Running on Borrowed Time: worn ICE
        { cardId: 703, quantity: 3 }, // Sheet Pile: affordable strength boost
      ]),
    );
    const guide = deck.guide!.contentByLocale;
    for (const locale of ["de", "en"] as const) {
      expect(guide[locale]!.keyCards.map((card) => card.cardId)).toEqual(
        expect.arrayContaining([406, 516, 535, 564, 672, 722]),
      );
    }
    expect(deck.cards.filter((entry) => [572, 624, 628].includes(entry.cardId))).toEqual([]);
    expect(deck.cards.some((entry) => entry.cardId === 697)).toBe(false);
  });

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

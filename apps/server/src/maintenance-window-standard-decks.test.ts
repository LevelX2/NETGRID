import { createRuntimeCardsById } from "@netgrid/catalog";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { matchCardPoolFromSelection } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";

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
// Exact deck recipes and versions belong to these reviewed decks, not to
// every future standard deck that happens to include a Maintenance Window card.
const requiredDeckIds = {
  runner: [
    "standard_runner_mobile_werkstatt",
    "standard_runner_modellcup_drei_karten_tief_auf_vorschuss",
    "standard_runner_umweg_uebers_archiv",
    "standard_runner_restwert_express",
    "standard_runner_gestohlenes_feuer",
  ],
  corp: [
    "standard_corp_geplanter_verschleiss",
    "standard_corp_mauerwerk_zum_werkspreis",
    "standard_corp_modellcup_auftragstakt",
    "standard_corp_noch_eine_tuer",
    "standard_corp_zoll_oder_zunder",
    "standard_corp_schichtwechsel",
  ],
};
const reviewedDeckIds = new Set(Object.values(requiredDeckIds).flat());
const reviewedDecks = standards.filter((deck) =>
  reviewedDeckIds.has(deck.standardDeckId),
);
const runners = reviewedDecks.filter((deck) => deck.side === "runner");
const corps = reviewedDecks.filter((deck) => deck.side === "corp");

describe("Maintenance Window standard decks", () => {
  it.each(["runner", "corp"] as const)(
    "preserves the reviewed %s decks, versions and compositions",
    (side) => {
      const currentIds = standards
        .filter((deck) => deck.side === side)
        .map((deck) => deck.standardDeckId);
      expect(new Set(currentIds).size).toBe(currentIds.length);
      const decks = reviewedDecks.filter((deck) => deck.side === side);
      expect(decks.map((deck) => deck.standardDeckId).sort()).toEqual(
        [...requiredDeckIds[side]].sort(),
      );

      for (const deck of decks) {
        const isWerkspreis =
          deck.standardDeckId === "standard_corp_mauerwerk_zum_werkspreis";
        const isModellcup = deck.standardDeckId.startsWith(
          `standard_${side}_modellcup_`,
        );
        const isRevised = deck.formatProfileId === "revised_constructed";
        if (isRevised) expect(deck.cardPoolVersion).toBe("maintenance-window");
        expect(deck.version).toBe(
          isModellcup ||
            deck.standardDeckId === "standard_runner_gestohlenes_feuer" ||
            deck.standardDeckId === "standard_corp_schichtwechsel"
            ? "1.0.0"
            : isRevised
              ? "1.2.0"
              : isWerkspreis
                ? "0.4.0"
                : "0.2.0",
        );
        const snapshot = service.standardSnapshot(deck.standardDeckId);
        expect(snapshot.validation).toMatchObject({ ok: true, totalCards: 45 });
        if (side === "corp")
          expect(snapshot.validation.agendaPoints).toBe(
            isModellcup || isRevised ? 18 : 20,
          );
        expect(deck.guideStatus).toBe("available");
        expect(deck.guide?.contentByLocale.en).toBeDefined();
        expect(deck.guide?.contentByLocale.de).toBeDefined();

        const setCopies = deck.cards
          .filter((c) => cardsById[c.cardId]?.setId === "maintenance-window")
          .reduce((sum, c) => sum + c.quantity, 0);
        expect(setCopies).toBe(
          isModellcup || isRevised
            ? 45
            : isWerkspreis
              ? 28
              : side === "runner"
                ? 43
                : 45,
        );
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

  it.each(standards)(
    "validates and starts current standard $standardDeckId with its actual pool",
    (deck) => {
      const snapshot = service.standardSnapshot(deck.standardDeckId);
      expect(snapshot.validation.ok).toBe(true);
      expect(snapshot.validation.totalCards).toBe(
        deck.cards.reduce((sum, entry) => sum + entry.quantity, 0),
      );
      expect(deck.guideStatus).toBe("available");
      expect(deck.guide?.contentByLocale.en).toBeDefined();
      expect(deck.guide?.contentByLocale.de).toBeDefined();
      for (const entry of deck.cards)
        expect(
          cardsById[entry.cardId]?.statuses,
          String(entry.cardId),
        ).toMatchObject({
          engine_supported: true,
          human_playable: true,
          ai_supported: true,
          deck_legal: true,
          blocked: false,
        });

      const runner =
        deck.side === "runner"
          ? deck
          : service.getStandard("standard_runner_mobile_werkstatt");
      const corp =
        deck.side === "corp"
          ? deck
          : service.getStandard("standard_corp_geplanter_verschleiss");
      const cardPool = matchCardPoolFromSelection(
        Object.fromEntries(
          [...runner.cards, ...corp.cards].map((entry) => [
            cardsById[entry.cardId]!.setId,
            true,
          ]),
        ),
      );
      const pair = {
        runnerDeckSnapshotId: service.standardSnapshot(runner.standardDeckId)
          .deckSnapshotId,
        corpDeckSnapshotId: service.standardSnapshot(corp.standardDeckId)
          .deckSnapshotId,
      };
      const resolved = resolveParticipantDeckPair(pair, { cardPool });
      const state = createGameAfterSetup({
        seed: `maintenance-window-standard:${deck.standardDeckId}`,
        runnerDeck: resolved.runnerDeck,
        corpDeck: resolved.corpDeck,
      });
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      expect(() =>
        resolveParticipantDeckPair(pair, { cardPool: "originalset" }),
      ).toThrow("deck_snapshot_card_pool_mismatch");
    },
  );

  it("supports the Runner's wear and maintenance plan with a complete breaker suite, memory and program search", () => {
    expect(
      runners.find(
        (deck) => deck.standardDeckId === "standard_runner_mobile_werkstatt",
      )!.cards,
    ).toEqual(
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
        { cardId: 701, quantity: 2 }, // Panorama 2.0
        { cardId: 719, quantity: 3 }, // Look What Turned Up: final set card
      ]),
    );
  });

  it("supports the Corp's wear agenda with wear sources, repair, economy and independent defense", () => {
    const deck = corps.find(
      (deck) => deck.standardDeckId === "standard_corp_geplanter_verschleiss",
    )!;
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
    for (const entry of ice) {
      const spec = authoredCardSpecByDefinitionId(entry.cardId);
      expect(spec?.identity.cardType, String(entry.cardId)).toBe("ice");
      expect(
        cardsById[entry.cardId]!.numeric.rezCost,
        String(entry.cardId),
      ).toBe(spec!.engine.characteristics.numeric.rezCost);
    }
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
        { cardId: 722, quantity: 2 }, // Line Nine: repeatable fast score
        { cardId: 622, quantity: 3 }, // Boreas: outermost strength bonus
        { cardId: 635, quantity: 3 }, // Bastion: two stopping subroutines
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
    expect(
      deck.cards.filter((entry) => [572, 624, 628].includes(entry.cardId)),
    ).toEqual([]);
    expect(deck.cards.some((entry) => entry.cardId === 697)).toBe(false);
  });

  it.each([
    {
      id: "standard_corp_modellcup_auftragstakt",
      name: "Auftragstakt",
      side: "corp",
      cards: {
        "The Next Big Contract": 6,
        "On Standby": 4,
        "Made-to-Measure Blueprint": 2,
        Mule: 5,
        "Sheet Pile": 4,
        "The Tollkeeper": 4,
        "Barn Owl": 3,
        "Line Nine": 5,
        "Security Pays": 8,
        "Nemesis Defense Center": 4,
      },
    },
    {
      id: "standard_runner_modellcup_drei_karten_tief_auf_vorschuss",
      name: "Drei Karten tief auf Vorschuss",
      side: "runner",
      cards: {
        "For Services Rendered": 2,
        "Front Money": 2,
        "Just One More File": 2,
        "In This Order": 1,
        "The Walls Have Ears": 1,
        "Panorama 2.0": 2,
        Crowbar: 4,
        "Tuning Fork": 4,
        Bodyguard: 5,
        "Lena Pays on Time": 2,
        "Just a Small Favor": 8,
        "Look What Turned Up": 6,
        "Through the Sparks": 3,
        "Fragment Catcher": 2,
        "One Step Ahead": 1,
      },
    },
  ] as const)(
    "preserves the approved Unlimited winner $name through snapshot and editable copy",
    async ({ id, name, side, cards: approved }) => {
      const deck = service.getStandard(id);
      expect(deck).toMatchObject({
        name,
        side,
        formatProfileId: "unlimited",
        cardPoolVersion: "originalset_maintenance-window",
        guideStatus: "available",
      });
      const snapshot = service.standardSnapshot(id);
      expect(snapshot.validation).toMatchObject({ ok: true, totalCards: 45 });
      if (side === "corp") expect(snapshot.validation.agendaPoints).toBe(18);
      const actualCards = (entries: typeof snapshot.cards) =>
        Object.fromEntries(
          entries.map((entry) => [
            cardsById[entry.cardId]!.title,
            entry.quantity,
          ]),
        );
      expect(actualCards(snapshot.cards)).toEqual(approved);
      const copied = await service.copyStandard(`modellcup-${side}-owner`, id);
      expect(actualCards(copied.deck.cards)).toEqual(approved);
      expect(deck.guide?.contentByLocale.en).toBeDefined();
      expect(deck.guide?.contentByLocale.de).toBeDefined();
    },
  );

  it.each([
    [
      "standard_runner_umweg_uebers_archiv",
      [1220, 1221, 698, 1323, 1324, 1327],
    ],
    [
      "standard_runner_restwert_express",
      [1236, 1242, 668, 1224, 1225, 1240, 1247, 1255, 1256, 714, 1326],
    ],
    [
      "standard_corp_noch_eine_tuer",
      [1245, 1229, 1235, 1230, 1243, 1253, 1254, 705, 1319, 1321],
    ],
    [
      "standard_corp_zoll_oder_zunder",
      [725, 724, 723, 727, 728, 1239, 1252, 658, 726, 695],
    ],
    ["standard_runner_gestohlenes_feuer", [1322, 1325, 1222, 632, 701, 733]],
    [
      "standard_corp_schichtwechsel",
      [1246, 722, 721, 657, 1316, 1317, 1318, 1320],
    ],
  ] as const)("keeps %s on its Revised Constructed plan", (id, core) => {
    const deck = service.getStandard(id);
    expect(deck.formatProfileId).toBe("revised_constructed");
    expect(deck.cards.map((entry) => entry.cardId)).toEqual(
      expect.arrayContaining([...core]),
    );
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
        const revisedPair =
          runner.formatProfileId === "revised_constructed" &&
          corp.formatProfileId === "revised_constructed";
        const rulesFormatId = revisedPair ? "revised_constructed" : "unlimited";
        const participants = resolveParticipantDeckSetup(
          { participantADecks: pair, participantBDecks: pair },
          {
            seed,
            aiPlayers: ["player_a", "player_b"],
            aiDeckPolicy: "selected",
            rulesFormatId,
            cardPool: revisedPair
              ? "maintenance-window"
              : matchCardPoolFromSelection({
                  "originalset-v1": true,
                  "maintenance-window": true,
                }),
          },
        );
        const state = createGameAfterSetup({
          seed,
          rulesFormatId,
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

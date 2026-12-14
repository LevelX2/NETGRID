import { describe, expect, it } from "vitest";
import {
  getPublicCardView,
  getPublicPrintingView,
} from "../../packages/cards/src/server/index";
import { createRuntimeCardsById } from "../../packages/catalog/src/index";
import {
  classicFormatProfile,
  createDeckSnapshot,
  validateEditableDeck,
  validateDeckSnapshot,
  type EditableDeck,
} from "../../packages/decks/src/index";
import {
  createGameAfterSetup,
  validateGameState,
} from "../../packages/engine/src/index";
import {
  SELECTABLE_CARD_SETS,
  matchCardPoolFromSelection,
  matchCardPoolSetIds,
} from "../../packages/shared/src/index";
import {
  resolveParticipantDeckPair,
  resolveParticipantDeckSetup,
} from "../../apps/server/src/deck-setup";
import {
  InMemoryMatchStorage,
  MultiplayerService,
} from "../../apps/server/src/multiplayer";

const cardsById = createRuntimeCardsById();
const profile = classicFormatProfile("unlimited");
const cardPool = matchCardPoolFromSelection({
  "originalset-v1": true,
  "repeat-intrusion-patterns": true,
});
const ripCards = [
  {
    cardId: 1110,
    printingId: "repeat_intrusion_patterns_rip-c010",
    collectorNumber: "RIP-C010",
    type: "agenda",
  },
  {
    cardId: 1113,
    printingId: "repeat_intrusion_patterns_rip-c013",
    collectorNumber: "RIP-C013",
    type: "ice",
  },
  {
    cardId: 1127,
    printingId: "repeat_intrusion_patterns_rip-c027",
    collectorNumber: "RIP-C027",
    type: "ice",
  },
] as const;
const corpCards = [
  { cardId: 1110, quantity: 9 },
  { cardId: 1113, quantity: 18 },
  { cardId: 1127, quantity: 18 },
];

/** Deliberate Unlimited fixture: 45 Corp cards and exactly 18 agenda points. */
function draft(side: "corp" | "runner"): EditableDeck {
  return {
    deckId: `rip-integration-${side}`,
    deckVersion: "1",
    name: `RIP integration ${side}`,
    side,
    identityCardId: side === "corp" ? 3 : 587,
    cardPoolSnapshotId: profile.cardPoolSnapshotId,
    formatProfileId: profile.profileId,
    cards:
      side === "corp"
        ? corpCards.map((entry) => ({ ...entry }))
        : [{ cardId: 240, quantity: 45 }],
    createdAt: "2026-12-14",
    updatedAt: "2026-12-14",
  };
}

function snapshots() {
  const context = {
    cardsById,
    profile,
    matchCardPool: cardPool,
    requireAiSupported: true,
  };
  return {
    runnerDeckSnapshot: createDeckSnapshot(draft("runner"), context),
    corpDeckSnapshot: createDeckSnapshot(draft("corp"), context),
  };
}

describe("RIP expansion import: catalog, deck and server integration", () => {
  it("includes RIP through the normal selectable match pool", () => {
    expect(
      SELECTABLE_CARD_SETS.some(
        (set) => set.setId === "repeat-intrusion-patterns",
      ),
    ).toBe(true);
    expect(matchCardPoolSetIds(cardPool)).toEqual([
      "originalset-v1",
      "repeat-intrusion-patterns",
    ]);
  });

  it.each(ripCards)(
    "publishes $cardId with its canonical printing and human/AI support",
    ({ cardId, printingId, collectorNumber, type }) => {
      const card = cardsById[cardId]!;
      expect(card).toMatchObject({
        catalogCardId: cardId,
        engineCardId: cardId,
        printingId,
        setId: "repeat-intrusion-patterns",
        side: "corp",
        type,
        statuses: {
          human_playable: true,
          ai_supported: true,
          playable: true,
          deck_legal: true,
        },
      });
      const printing = {
        printingId,
        collectorNumber,
        setId: "repeat-intrusion-patterns",
      };
      expect(getPublicPrintingView(printingId)).toMatchObject(printing);
      expect(getPublicCardView(cardId)?.printings).toContainEqual(
        expect.objectContaining(printing),
      );
      expect(card.localizations?.de?.rulesText).toBeTruthy();
    },
  );

  it("validates an immutable supported Corp deck and starts its normal Engine game", () => {
    const pair = snapshots();
    expect(pair.corpDeckSnapshot.validation).toMatchObject({
      ok: true,
      totalCards: 45,
      agendaPoints: 18,
    });
    expect(pair.corpDeckSnapshot.immutable).toBe(true);
    expect(
      validateDeckSnapshot(pair.corpDeckSnapshot, {
        cardsById,
        profile,
        matchCardPool: cardPool,
        requireAiSupported: true,
      }).ok,
    ).toBe(true);
    const resolved = resolveParticipantDeckPair(pair, {
      cardPool,
      rulesFormatId: "unlimited",
    });
    expect(resolved.corpDeck.cards).toEqual(
      corpCards.map(({ cardId, quantity }) => ({ id: cardId, quantity })),
    );
    const state = createGameAfterSetup({
      seed: "rip-normal-deck-start",
      corpDeck: resolved.corpDeck,
      runnerDeck: resolved.runnerDeck,
    });
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    for (const { cardId, quantity } of corpCards) {
      expect(
        Object.values(state.cardInstances).filter(
          (card) => card.definitionId === cardId,
        ),
      ).toHaveLength(quantity);
    }
  });

  it("accepts the same selected Corp snapshot at the Server AI support gate", () => {
    const pair = snapshots();
    const setup = resolveParticipantDeckSetup(
      { participantADecks: pair, participantBDecks: pair },
      {
        seed: "rip-selected-ai-deck",
        aiPlayer: "player_b",
        aiRequiredSides: { player_b: ["corp"] },
        aiDeckPolicy: "selected",
        cardPool,
        rulesFormatId: "unlimited",
      },
    );
    expect(setup.player_b.corpSnapshot.cards).toEqual(corpCards);
  });

  it("creates a normal Server match using the selected Corp snapshot", async () => {
    const pair = snapshots();
    const storage = new InMemoryMatchStorage();
    const service = new MultiplayerService(storage, {
      tokenSalt: "rip-import-integration",
    });
    const created = await service.createMatch({
      hostSide: "corp",
      mode: "human_vs_human",
      seed: "rip-server-match",
      settings: { cardPool, rulesFormatId: "unlimited" },
      participantADecks: pair,
      participantBDecks: pair,
    });
    const stored = await storage.load(created.matchId);
    expect(stored?.match.settings.cardPool).toBe(cardPool);
    expect(validateGameState(stored!.gameState)).toEqual({
      ok: true,
      errors: [],
    });
    for (const { cardId, quantity } of corpCards) {
      expect(
        Object.values(stored!.gameState.cardInstances).filter(
          (card) => card.definitionId === cardId,
        ),
      ).toHaveLength(quantity);
    }
  });

  it("rejects all three Corp entries and the Server snapshot when RIP is disabled", () => {
    const withoutRip = matchCardPoolFromSelection({
      "originalset-v1": true,
      "repeat-intrusion-patterns": false,
    });
    const validation = validateEditableDeck(draft("corp"), {
      cardsById,
      profile,
      matchCardPool: withoutRip,
    });
    expect(validation.ok).toBe(false);
    expect(
      validation.issues.filter((issue) => issue.code === "card_outside_pool"),
    ).toEqual(
      corpCards.map(({ cardId }) => ({
        code: "card_outside_pool",
        params: { cardId },
        severity: "error",
      })),
    );
    expect(() =>
      resolveParticipantDeckPair(snapshots(), {
        cardPool: withoutRip,
        rulesFormatId: "unlimited",
      }),
    ).toThrow("deck_snapshot_card_pool_mismatch");
  });

  it.each(ripCards)(
    "rejects Corp card $cardId in a Runner deck at deck and Server boundaries",
    ({ cardId }) => {
      const runner = draft("runner");
      runner.cards = [
        { cardId: 240, quantity: 44 },
        { cardId, quantity: 1 },
      ];
      const invalid = createDeckSnapshot(runner, {
        cardsById,
        profile,
        matchCardPool: cardPool,
      });
      expect(invalid.validation.ok).toBe(false);
      expect(invalid.validation.issues).toContainEqual({
        code: "wrong_side_card",
        params: { cardId },
        severity: "error",
      });
      const pair = snapshots();
      expect(() =>
        resolveParticipantDeckPair(
          { ...pair, runnerDeckSnapshot: invalid },
          { cardPool, rulesFormatId: "unlimited" },
        ),
      ).toThrow("deck_snapshot_not_validated");
      // A caller's cached success flag cannot bypass current Server validation.
      const forged = {
        ...invalid,
        validation: pair.runnerDeckSnapshot.validation,
      };
      expect(() =>
        resolveParticipantDeckPair(
          { ...pair, runnerDeckSnapshot: forged },
          { cardPool, rulesFormatId: "unlimited" },
        ),
      ).toThrow("deck_snapshot_invalid");
    },
  );

  it("rejects assigning the valid Corp snapshot to the Runner slot", () => {
    const pair = snapshots();
    expect(() =>
      resolveParticipantDeckPair(
        { ...pair, runnerDeckSnapshot: pair.corpDeckSnapshot },
        { cardPool, rulesFormatId: "unlimited" },
      ),
    ).toThrow("deck_snapshot_wrong_side");
  });
});

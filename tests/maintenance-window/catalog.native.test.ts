import { describe, expect, it } from "vitest";
import { cardDefinitionId } from "../../packages/cards/src/index";
import { authoredCardSpecByDefinitionId } from "../../packages/cards/src/editor/index";
import {
  getPublicSetView,
  listPublicCardViews,
} from "../../packages/cards/src/server/index";
import {
  createRuntimeCardsById,
  createRuntimeCardSnapshot,
  validateSnapshot,
} from "../../packages/catalog/src/index";
import {
  buildEngineDeck,
  CLASSIC_FORMAT_PROFILES,
  createDeckSnapshot,
  validateEditableDeck,
  type EditableDeck,
} from "../../packages/decks/src/index";
import {
  createGameAfterSetup,
  validateGameState,
} from "../../packages/engine/src/index";
import standardDecks from "../../data/decks/standard-deck-catalog-1.0.0.json";

// Reviewed cards remain required when the set grows.
const requiredCardIds = [
  622,
  ...Array.from({ length: 111 }, (_, i) => 624 + i),
  ...Array.from({ length: 42 }, (_, i) => 1216 + i),
];
const requiredCardIdSet = new Set(requiredCardIds);

describe("Wartungsfenster as a normal additional set", () => {
  it("retains the reviewed bilingual cards and discovers current set additions", () => {
    expect(getPublicSetView("maintenance-window")?.name).toBe(
      "Wartungsfenster / Maintenance Window",
    );
    const snapshot = createRuntimeCardSnapshot({ excludedSetIds: ["testset"] });
    const cards = snapshot.cards.filter(
      (c) => c.setId === "maintenance-window",
    );
    const discoveredIds = new Set(cards.map((c) => c.catalogCardId));
    expect([...discoveredIds]).toEqual(expect.arrayContaining(requiredCardIds));
    expect(discoveredIds.size).toBe(cards.length);
    expect(validateSnapshot({ ...snapshot, cards })).toEqual({
      ok: true,
      errors: [],
    });
    const publicIds = new Set(
      listPublicCardViews().map((c) => c.cardDefinitionId),
    );
    expect(publicIds.has(cardDefinitionId(621))).toBe(false);
    expect(publicIds.has(cardDefinitionId(623))).toBe(false);
    for (const card of cards) {
      const spec = authoredCardSpecByDefinitionId(card.catalogCardId);
      expect(spec, String(card.catalogCardId)).toBeDefined();
      expect(spec!.printings.map((printing) => printing.setId)).toContain(
        "maintenance-window",
      );
      expect(card).toMatchObject({
        title: spec!.identity.title,
        side: spec!.identity.side,
        type: spec!.identity.cardType,
      });
      expect(card.text, String(card.catalogCardId)).toBe(spec!.text.rulesText);
      expect(JSON.stringify(spec?.text)).not.toContain("\uFFFD");
      expect(Object.isFrozen(spec?.engine)).toBe(true);

      if (requiredCardIdSet.has(card.catalogCardId)) {
        expect(card.statuses).toMatchObject({
          playable: true,
          human_playable: true,
          ai_supported: true,
          deck_legal: true,
          format_legal: true,
          blocked: false,
        });
        expect(spec!.publication.status).toBe("active");
        expect(spec!.text.rulesText.trim().length).toBeGreaterThan(0);
        expect(
          spec!.text.localizations?.de?.rulesText?.trim().length,
        ).toBeGreaterThan(0);
      }
    }
  });

  it("builds and starts ordinary validated Runner and Corp decks with the set", () => {
    const cardsById = createRuntimeCardsById();
    function deckFor(side: "corp" | "runner"): EditableDeck {
      // New catalog entries must not replace this scenario's control decks.
      const sourceId =
        side === "runner"
          ? "standard_runner_bit_denial_lock"
          : "standard_corp_cheap_bag_tricks";
      const source = standardDecks.decks.find(
        (deck) => deck.standardDeckId === sourceId,
      );
      if (!source) throw Error(`Missing control deck ${sourceId}`);
      const cards = source.cards.map((c) => ({
        cardId: cardDefinitionId(c.cardId),
        quantity: c.quantity,
      }));
      const replaced = cards.find((entry) => {
        const c = cardsById[entry.cardId];
        return side === "runner"
          ? c?.type === "program"
          : c?.type === "agenda" && c.numeric.agendaPoints === 2;
      });
      if (!replaced)
        throw Error(`Missing replacement in standard ${side} deck`);
      replaced.quantity--;
      cards.push({
        cardId: cardDefinitionId(side === "runner" ? 629 : 638),
        quantity: 1,
      });
      if (side === "corp") {
        for (const definitionId of [654, 655]) {
          const oldIce = cards.find(
            (entry) =>
              entry.quantity > 0 && cardsById[entry.cardId]?.type === "ice",
          );
          if (!oldIce) throw Error("Missing ordinary ICE replacement");
          oldIce.quantity--;
          cards.push({ cardId: cardDefinitionId(definitionId), quantity: 1 });
        }
      }
      return {
        deckId: `maintenance-window-normal-${side}`,
        deckVersion: source.version,
        name: `Wartungsfenster ${side}`,
        side,
        identityCardId: cardDefinitionId(source.identityCardId),
        cardPoolSnapshotId: source.cardPoolSnapshotId,
        ...(source.cardPoolVersion
          ? { cardPoolVersion: source.cardPoolVersion }
          : {}),
        formatProfileId: source.formatProfileId,
        ...(source.formatProfileVersion
          ? { formatProfileVersion: source.formatProfileVersion }
          : {}),
        cards: cards.filter((entry) => entry.quantity > 0),
        createdAt: "2026-11-29T00:00:00.000Z",
        updatedAt: "2026-11-29T00:00:00.000Z",
      };
    }
    const engineDecks = (["runner", "corp"] as const).map((side) => {
      const deck = deckFor(side);
      const profile = CLASSIC_FORMAT_PROFILES.find(
        (p) => p.profileId === deck.formatProfileId,
      );
      if (!profile) throw Error(`Missing format ${deck.formatProfileId}`);
      const context = { cardsById, profile };
      expect(validateEditableDeck(deck, context).errors).toEqual([]);
      return buildEngineDeck(createDeckSnapshot(deck, context));
    });
    const state = createGameAfterSetup({
      seed: "maintenance-window-normal-catalog-deck-game",
      runnerDeck: engineDecks[0]!,
      corpDeck: engineDecks[1]!,
    });
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const definitions = Object.values(state.cardInstances).map(
      (c) => c.definitionId,
    );
    expect(definitions).toContain(629);
    expect(definitions).toContain(638);
    expect(definitions).toContain(654);
    expect(definitions).toContain(655);
  });
});

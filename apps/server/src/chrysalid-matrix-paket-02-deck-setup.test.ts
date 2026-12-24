import { createRuntimeCardPool, type CatalogCard } from "@netgrid/catalog";
import { CLASSIC_FORMAT_PROFILES, createDeckSnapshot } from "@netgrid/decks";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { resolveDeckSetup, resolveParticipantDeckPair } from "./deck-setup";

const expectedCorp = [2, 3, 8, 10, 11, 14, 19, 24, 31, 35, 36, 37] as const;
const expectedRunner = [
  3, 11, 12, 13, 14, 15, 17, 19, 21, 22, 24, 25, 27, 28, 29, 33, 37,
] as const;

it("offers all 29 package-2 cards in the live catalog and accepts them in both real participant deck snapshots", () => {
  const { cardsById, validation } = createRuntimeCardPool();
  expect(validation.ok).toBe(true);
  const catalog = Object.values(cardsById);
  const family = catalog.filter((card) => card.setId === "chrysalid-matrix");
  expect(family.filter((card) => card.side === "corp")).toHaveLength(37);
  expect(family.filter((card) => card.side === "runner")).toHaveLength(37);
  const expected = [
    ...expectedCorp.map((n) => ({
      id: 1000 + n,
      side: "corp" as const,
      suffix: `c${String(n).padStart(3, "0")}`,
    })),
    ...expectedRunner.map((n) => ({
      id: 1037 + n,
      side: "runner" as const,
      suffix: `r${String(n).padStart(3, "0")}`,
    })),
  ];
  const additions = expected.map(({ id, side, suffix }) => {
    const card = cardsById[id]!;
    expect(card).toMatchObject({
      catalogCardId: id,
      engineCardId: id,
      side,
      setId: "chrysalid-matrix",
      collectorNumber: `CM-${suffix.toUpperCase()}`,
      printingId: `chrysalid_matrix_cm-${suffix}`,
      statuses: {
        playable: true,
        engine_supported: true,
        human_playable: true,
        ai_supported: true,
        deck_legal: true,
        format_legal: true,
      },
    });
    expect(card.localizations?.de?.title).toBeTruthy();
    return card;
  });
  const profile = CLASSIC_FORMAT_PROFILES.find(
    (candidate) => candidate.profileId === "unlimited",
  )!;
  const starting = resolveDeckSetup();
  function makeSnapshot(side: "corp" | "runner") {
    const matching = additions.filter((card) => card.side === side);
    const cards = matching.map((card) => ({
      cardId: card.catalogCardId,
      quantity: 1,
    }));
    const fixed = (predicate: (card: CatalogCard) => boolean) => {
      const match = catalog.find(
        (card) =>
          card.setId === "originalset-v1" &&
          card.side === side &&
          card.statuses.ai_supported &&
          card.statuses.deck_legal &&
          predicate(card),
      );
      if (!match) throw Error(`package2_catalog_fixture_missing:${side}`);
      return match.catalogCardId;
    };
    if (side === "corp") {
      const agendaPoints = matching.reduce(
        (sum, card) => sum + (card.numeric.agendaPoints ?? 0),
        0,
      );
      const pointsNeeded = 20 - agendaPoints;
      expect(pointsNeeded).toBeGreaterThan(1);
      cards.push({
        cardId: fixed(
          (card) => card.type === "agenda" && card.numeric.agendaPoints === 2,
        ),
        quantity: Math.floor(pointsNeeded / 2),
      });
      if (pointsNeeded % 2 !== 0)
        cards.push({
          cardId: fixed(
            (card) => card.type === "agenda" && card.numeric.agendaPoints === 1,
          ),
          quantity: 1,
        });
    }
    const count = cards.reduce((sum, card) => sum + card.quantity, 0);
    cards.push({
      cardId: fixed(
        (card) => card.type === (side === "corp" ? "operation" : "event"),
      ),
      quantity: 45 - count,
    });
    const template =
      side === "corp" ? starting.corpSnapshot : starting.runnerSnapshot;
    return createDeckSnapshot(
      {
        ...template,
        deckId: `chrysalid-package-2-${side}`,
        createdAt: "",
        updatedAt: "",
        formatProfileId: "unlimited",
        cards,
      },
      { cardsById, profile, matchCardPool: "originalset_chrysalid-matrix" },
    );
  }
  const corpDeckSnapshot = makeSnapshot("corp");
  const runnerDeckSnapshot = makeSnapshot("runner");
  expect(corpDeckSnapshot.validation).toMatchObject({ ok: true });
  expect(runnerDeckSnapshot.validation).toMatchObject({ ok: true });
  const pair = resolveParticipantDeckPair(
    { corpDeckSnapshot, runnerDeckSnapshot },
    { cardPool: "originalset_chrysalid-matrix", rulesFormatId: "unlimited" },
  );
  const state = createGameAfterSetup({
    seed: "chrysalid-package-2-runtime-decks",
    corpDeck: pair.corpDeck,
    runnerDeck: pair.runnerDeck,
  });
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const packageIds = new Set(expected.map(({ id }) => id));
  expect(
    Object.values(state.cardInstances)
      .filter((card) => packageIds.has(card.definitionId))
      .map((card) => ({ id: card.definitionId, side: card.owner }))
      .sort((a, b) => a.id - b.id),
  ).toEqual(expected.map(({ id, side }) => ({ id, side })));
  expect(() =>
    resolveParticipantDeckPair(
      { corpDeckSnapshot, runnerDeckSnapshot },
      { cardPool: "originalset", rulesFormatId: "unlimited" },
    ),
  ).toThrow("deck_snapshot_card_pool_mismatch");
});

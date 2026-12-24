import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { RULES_FORMAT_IDS } from "@netgrid/shared";
import {
  agendaPointBounds,
  classicFormatProfile,
  createDeckSnapshot,
  computeDeckHash,
  validateClassicFormats,
  validateDeckSnapshot,
  validateEditableDeck,
  type EditableDeck,
} from "./index";

const cardsById = createRuntimeCardsById();
const bannedFixtureCardIds = new Set(
  RULES_FORMAT_IDS.flatMap((format) => classicFormatProfile(format).bannedCardIds ?? []),
);
const runnerCards = Object.values(cardsById).filter(
  (card) =>
    card.side === "runner" &&
    card.setId === "originalset-v1" &&
    !bannedFixtureCardIds.has(card.catalogCardId) &&
    card.type !== "identity" &&
    card.statuses.human_playable &&
    card.statuses.deck_legal,
);
function runner(size = 45): EditableDeck {
  return {
    deckId: "format-test",
    deckVersion: "1",
    name: "Classical deck",
    side: "runner",
    identityCardId: 587,
    cardPoolSnapshotId: "card-snapshot-0.8",
    formatProfileId: "unlimited",
    cards: runnerCards
      .slice(0, 15)
      .map((card) => ({ cardId: card.catalogCardId, quantity: 3 })),
    createdAt: "2026-12-06",
    updatedAt: "2026-12-06",
    ...(size === 45
      ? {}
      : { cards: [{ cardId: runnerCards[0]!.catalogCardId, quantity: size }] }),
  };
}

describe("classical format rules", () => {
  it("reports all three formats without changing a draft or mistaking its preference for legality", () => {
    const deck = runner();
    const before = structuredClone(deck);
    expect(
      validateClassicFormats(deck, { cardsById }).map((report) => [
        report.rulesFormatId,
        report.playable,
      ]),
    ).toEqual(RULES_FORMAT_IDS.map((id) => [id, true]));
    expect(deck).toEqual(before);
  });
  it("supports unlimited quantities and binds 1/15 to the full original list", () => {
    const deck = runner(60);
    const report = validateClassicFormats(deck, { cardsById });
    expect(report.map((entry) => entry.playable)).toEqual([true, true, false]);
    expect(report[2]!.validation.issues).toContainEqual({
      code: "too_many_copies",
      params: { cardId: deck.cards[0]!.cardId, maximum: 4 },
      severity: "error",
    });
    // At 59 cards four copies of even an unrelated card become illegal.
    deck.cards = runnerCards.slice(0, 15).map((card, index) => ({
      cardId: card.catalogCardId,
      quantity: index === 14 ? 3 : 4,
    }));
    expect(validateClassicFormats(deck, { cardsById })[2]!.playable).toBe(
      false,
    );
    deck.cards[14]!.quantity = 4;
    expect(validateClassicFormats(deck, { cardsById })[2]!.playable).toBe(true);
  });
  it("counts duplicate rows and printings together through canonical engine IDs", () => {
    const deck = runner();
    const id = deck.cards[0]!.cardId;
    deck.cards[0]!.quantity = 2;
    deck.cards.push({ cardId: id, quantity: 2 });
    expect(validateClassicFormats(deck, { cardsById })[2]!.playable).toBe(
      false,
    );
    const alias = 99990;
    deck.cards[deck.cards.length - 1]!.cardId = alias;
    const aliased = {
      ...cardsById,
      [alias]: { ...cardsById[id]!, catalogCardId: alias, engineCardId: id },
    };
    expect(
      validateClassicFormats(deck, { cardsById: aliased })[2]!.validation
        .errorCodes,
    ).toContain("too_many_copies");
  });
  it("rejects 44 cards and accepts 45 without counting the neutral engine anchor", () => {
    const deck = runner();
    deck.cards[0]!.quantity--;
    expect(
      validateClassicFormats(deck, { cardsById }).every(
        (report) => !report.playable,
      ),
    ).toBe(true);
    deck.cards[0]!.quantity++;
    expect(
      validateClassicFormats(deck, { cardsById }).every(
        (report) => report.playable,
      ),
    ).toBe(true);
  });
  it.each([
    [59, false],
    [60, true],
    [61, false],
    [74, false],
    [75, true],
  ] as const)("rechecks the complete 1/15 list at %s cards", (size, valid) => {
    const deck = runner();
    const quantity = size < 74 ? 4 : 5;
    deck.cards = runnerCards.slice(0, 15).map((card, index) => ({
      cardId: card.catalogCardId,
      quantity: index === 14 ? size - 14 * quantity : quantity,
    }));
    expect(validateClassicFormats(deck, { cardsById })[2]!.playable).toBe(
      valid,
    );
  });
  it.each([
    [45, 18],
    [46, 20],
    [49, 20],
    [50, 20],
    [51, 22],
    [55, 22],
    [60, 24],
  ])(
    "binds every format's explicit agenda policy at %s cards",
    (size, minimum) => {
      for (const id of RULES_FORMAT_IDS)
        expect(agendaPointBounds(size!, classicFormatProfile(id))).toEqual({
          minimum,
          maximum: null,
        });
    },
  );
  it("uses deliberately different agenda policies independently for the same list", () => {
    const historical = structuredClone(classicFormatProfile("unlimited"));
    const alternative = structuredClone(
      classicFormatProfile("revised_constructed"),
    );
    alternative.bannedCardIds = [];
    alternative.agenda = {
      policy: "points_minimum",
      missingDataPolicy: "block",
      minimumAgendaPoints: { corp: 22 },
    };
    const filler = Object.values(cardsById).find(
      (card) =>
        card.side === "corp" &&
        card.type === "ice" &&
        card.statuses.human_playable &&
        card.statuses.deck_legal,
    )!;
    const deck: EditableDeck = {
      ...runner(),
      side: "corp",
      identityCardId: 3,
      cards: [
        { cardId: 432, quantity: 5 },
        { cardId: filler.catalogCardId, quantity: 40 },
      ],
    };
    expect(
      validateEditableDeck(deck, { cardsById, profile: historical }).ok,
    ).toBe(true);
    expect(
      validateEditableDeck(deck, { cardsById, profile: alternative }).ok,
    ).toBe(false);
    expect(agendaPointBounds(45, historical)).toEqual({
      minimum: 18,
      maximum: null,
    });
    expect(agendaPointBounds(45, alternative)).toEqual({
      minimum: 22,
      maximum: null,
    });
    expect(classicFormatProfile("revised_constructed").agenda?.policy).toBe(
      "classic_minimum",
    );
  });
  it("allows excess agenda points and bans Tycho only in Revised", () => {
    const agenda = cardsById[432]!;
    const filler = Object.values(cardsById)
      .filter(
        (card) =>
          card.side === "corp" &&
          card.type === "ice" &&
          card.statuses.deck_legal,
      )
      .slice(0, 14);
    const deck: EditableDeck = {
      ...runner(),
      side: "corp",
      identityCardId: 3,
      cards: [
        { cardId: 432, quantity: 5 },
        ...filler.map((card, index) => ({
          cardId: card.catalogCardId,
          quantity: index < 12 ? 3 : 2,
        })),
      ],
    };
    expect(agenda.numeric.agendaPoints).toBe(4);
    const reports = validateClassicFormats(deck, { cardsById });
    expect(reports[0]!.playable).toBe(true);
    expect(reports[1]!.validation.errorCodes).toContain("card_banned");
    expect(reports[2]!.validation.errorCodes).toContain("too_many_copies");
    expect(reports[2]!.validation.errorCodes).not.toContain("card_banned");
  });
  it("bans Enterprise, Inc., Shields only in Revised, independently from Corp agenda rules", () => {
    const deck = runner();
    deck.cards[0]!.cardId = 144;
    const reports = validateClassicFormats(deck, { cardsById });
    expect(reports.map((report) => report.formatLegal)).toEqual([
      true,
      false,
      true,
    ]);
    expect(reports[1]!.validation.issues).toContainEqual({
      code: "card_banned",
      severity: "error",
      params: { cardId: 144 },
    });
  });
  it("separates unavailable mechanics from format legality, and cannot certify unknown data", () => {
    const deck = runner();
    const id = deck.cards[0]!.cardId;
    const unavailable = {
      ...cardsById,
      [id]: {
        ...cardsById[id]!,
        statuses: {
          ...cardsById[id]!.statuses,
          human_playable: false,
          playable: false,
        },
      },
    };
    expect(
      validateClassicFormats(deck, { cardsById: unavailable })[0],
    ).toMatchObject({ formatLegal: true, playable: false, status: "valid" });
    const unknown = { ...cardsById };
    delete unknown[id];
    expect(
      validateClassicFormats(deck, { cardsById: unknown })[0],
    ).toMatchObject({
      formatLegal: false,
      playable: false,
      status: "unverifiable",
    });
  });
  it("freezes target format and revision in snapshots, then rejects mismatched contexts and altered lists", () => {
    const deck = runner();
    const context = {
      cardsById,
      profile: classicFormatProfile("revised_constructed"),
    };
    const snapshot = createDeckSnapshot(deck, context);
    expect(snapshot.formatProfileId).toBe("revised_constructed");
    expect(deck.formatProfileId).toBe("unlimited");
    expect(validateDeckSnapshot(snapshot, context).ok).toBe(true);
    expect(
      validateDeckSnapshot(snapshot, {
        ...context,
        profile: classicFormatProfile("unlimited"),
      }).ok,
    ).toBe(false);
    snapshot.cards[0]!.quantity++;
    expect(validateDeckSnapshot(snapshot, context).errorCodes).toContain(
      "snapshot_hash_mismatch",
    );
  });
  it("uses the selected card pool rather than stored pool preferences", () => {
    const deck = runner();
    const expansion = Object.values(cardsById).find(
      (card) => card.side === "runner" && card.setId === "proteus" &&
        card.statuses.human_playable && card.statuses.deck_legal,
    )!;
    const originalCardId = deck.cards[0]!.cardId;
    deck.cards[0]!.cardId = expansion.catalogCardId;
    const context = {
      cardsById,
      profile: classicFormatProfile("unlimited"),
      matchCardPool: "originalset" as const,
    };
    const excluded = validateEditableDeck(deck, context);
    expect(excluded.ok).toBe(false);
    expect(excluded.issues).toContainEqual({
      code: "card_outside_pool",
      params: { cardId: expansion.catalogCardId },
      severity: "error",
    });
    expect(validateEditableDeck(deck, {
      ...context,
      matchCardPool: "originalset_proteus",
    }).ok).toBe(true);
    deck.cards[0]!.cardId = originalCardId;
    expect(validateEditableDeck(deck, context).ok).toBe(true);
  });
  it("rejects inconsistent public metadata even when its altered hash is self-consistent", () => {
    const context = { cardsById, profile: classicFormatProfile("unlimited") };
    const snapshot = createDeckSnapshot(runner(), context);
    snapshot.publicMetadata.cardPoolSnapshotId += ":stale";
    snapshot.deckHash = computeDeckHash(snapshot);
    snapshot.publicMetadata.deckHash = snapshot.deckHash;
    expect(validateDeckSnapshot(snapshot, context).errorCodes).toContain(
      "snapshot_metadata_mismatch",
    );
  });
});

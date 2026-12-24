import { describe, expect, it, vi } from "vitest";
import type { DeckSnapshot } from "../decks/deck-api-types";
import { deckFingerprint, type EditableDeck } from "../decks/deck-table-model";
import {
  matchDeckSlotIsEligible,
  resolveMatchDeckPair,
} from "./resolve-match-deck-pair";

const localDeck: EditableDeck = {
  deckId: "local-r",
  deckVersion: "1",
  name: "Local Runner",
  side: "runner",
  identityCardId: 1,
  cards: [{ cardId: 630, quantity: 3 }],
  cardPoolSnapshotId: "pool",
  formatProfileId: "profile",
  createdAt: "2026-12-07",
  updatedAt: "2026-12-07",
};
const frozenDeck: DeckSnapshot = {
  ...localDeck,
  sourceDeckId: localDeck.deckId,
  deckSnapshotId: "frozen-r",
  immutable: true,
  deckHash: "deck-hash",
  rulesBaselineId: "rules",
  publicMetadata: {
    deckName: localDeck.name,
    side: localDeck.side,
    identityCardId: localDeck.identityCardId,
    cardPoolSnapshotId: "pool",
    formatProfileId: "profile",
    deckHash: "deck-hash",
  },
  validation: {
    ok: true,
    issues: [],
    errors: [],
    warnings: [],
    totalCards: 3,
    agendaPoints: null,
  },
};

function setup(): Parameters<typeof resolveMatchDeckPair>[0] {
  const report = {
    rulesFormatId: "unlimited",
    playable: true,
    aiPlayable: true,
  } as const;
  return {
    participant: "participant_a",
    seed: "lobby-test",
    rulesFormatId: "unlimited",
    slots: {
      runner: {
        source: "local",
        selectedLocalDeckId: localDeck.deckId,
        selectedSnapshotId: "",
      },
      corp: {
        source: "snapshot",
        selectedLocalDeckId: "",
        selectedSnapshotId: "c2",
      },
    },
    snapshots: {
      runner: [{ deckSnapshotId: "r1", formatReports: [report] }],
      corp: [
        {
          deckSnapshotId: "human-only",
          formatReports: [{ ...report, aiPlayable: false }],
        },
        { deckSnapshotId: "c2", formatReports: [report] },
        {
          deckSnapshotId: "wrong-format",
          formatReports: [{ ...report, rulesFormatId: "one_fifteenth" }],
        },
        { deckSnapshotId: "c1", formatReports: [report] },
      ],
    },
    localDecks: [
      { ...localDeck, deckId: "other-r", identityCardId: 587, cards: [{ cardId: 630, quantity: 2 }] },
      localDeck,
    ],
    savedFingerprints: { [localDeck.deckId]: deckFingerprint(localDeck) },
    validateLocalDeck: vi.fn(async () => frozenDeck),
    needsAi: (side) => side === "corp",
  };
}

describe("host and join deck payloads", () => {
  it("uses the current format report and side for the visible slot", () => {
    const input = setup();
    const slot = { ...input.slots.corp, selectedSnapshotId: "human-only" };
    expect(matchDeckSlotIsEligible(input, "corp", slot, false)).toBe(true);
    expect(matchDeckSlotIsEligible(input, "corp", slot, true)).toBe(false);
    expect(matchDeckSlotIsEligible(input, "runner", slot, false)).toBe(false);
    expect(
      matchDeckSlotIsEligible(
        { ...input, rulesFormatId: undefined },
        "corp",
        slot,
        false,
      ),
    ).toBe(false);
  });

  it("submits a validated local Runner deck and the selected Corp snapshot", async () => {
    const input = setup();
    const pair = await resolveMatchDeckPair(input);
    expect(pair).not.toHaveProperty("runnerDeckSnapshotId");
    expect(pair).not.toHaveProperty("corpDeckSnapshot");
    expect(pair).toMatchObject({
      runnerDeckSnapshot: {
        deckSnapshotId: frozenDeck.deckSnapshotId, sourceDeckId: localDeck.deckId,
        side: "runner", identityCardId: localDeck.identityCardId,
        cards: [{ cardId: 630, quantity: 3 }], deckHash: frozenDeck.deckHash,
        immutable: true, cardPoolSnapshotId: localDeck.cardPoolSnapshotId,
        formatProfileId: localDeck.formatProfileId, validation: { ok: true, totalCards: 3 },
      },
      corpDeckSnapshotId: "c2",
    });
    expect(input.validateLocalDeck).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ deckId: localDeck.deckId, side: "runner",
        identityCardId: localDeck.identityCardId, cards: [{ cardId: 630, quantity: 3 }] }),
    );
  });

  it("leaves both random human decks to the server", async () => {
    const input = setup();
    input.slots.runner.source = "random_standard";
    input.slots.corp.source = "random_standard";
    expect(await resolveMatchDeckPair({ ...input, seed: undefined })).toEqual({
      runnerDeckSnapshotId: "random_standard",
      corpDeckSnapshotId: "random_standard",
    });
  });

  it("binds seeded random decks to the participant, side, rules format and AI eligibility", async () => {
    const input = setup();
    input.slots.runner.source = "random_standard";
    input.slots.corp.source = "random_standard";
    expect(await resolveMatchDeckPair(input)).toEqual({
      runnerDeckSnapshotId: "r1",
      corpDeckSnapshotId: "c2",
    });
    input.snapshots.corp.reverse();
    expect(
      await resolveMatchDeckPair({ ...input, participant: "participant_b" }),
    ).toEqual({ runnerDeckSnapshotId: "r1", corpDeckSnapshotId: "c1" });
    expect(input.validateLocalDeck).not.toHaveBeenCalled();
  });

  it("rejects a changed local deck before validation and refuses a snapshot outside the selected format", async () => {
    const input = setup();
    await expect(
      resolveMatchDeckPair({ ...input, localDecks: input.localDecks.map((deck) =>
        deck.deckId === localDeck.deckId ? { ...deck, cards: [{ cardId: 630, quantity: 2 }] } : deck) }),
    ).rejects.toThrow("match_start_local_deck_unsaved:runner");
    expect(input.validateLocalDeck).not.toHaveBeenCalled();
    input.slots.corp.selectedSnapshotId = "wrong-format";
    await expect(resolveMatchDeckPair(input)).rejects.toThrow(
      "match_start_deck_unavailable:corp",
    );
  });
});

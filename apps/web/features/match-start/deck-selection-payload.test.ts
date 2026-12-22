import { describe, expect, it, vi } from "vitest";
import type { DeckSnapshot } from "../decks/deck-api-types";
import { deckFingerprint, type EditableDeck } from "../decks/deck-table-model";
import { resolveMatchDeckPair } from "./resolve-match-deck-pair";

import {
  aiDeckSlot,
  matchAiDeckPolicy,
  primaryDeckNeedsAi,
} from "./ai-deck-selection";
import {
  buildMatchStartDeckPayload,
  usesSecondaryDeckSelection,
} from "./deck-selection-payload";

const primaryDecks = {
  runnerDeckSnapshotId: "personal_fulltest_runner",
  corpDeckSnapshotId: "personal_fulltest_corp",
};
const secondaryDecks = {
  runnerDeckSnapshotId: "other_runner",
  corpDeckSnapshotId: "other_corp",
};
const context = {
  playMode: "human_vs_ai",
  matchFormat: "rules_match",
  aiDeckPolicy: "selected",
  testSetupMode: false,
} as const;

describe("visible match-start deck selection", () => {
  it("binds a separate AI pair only to its own saved references", () => {
    const aiDecks = {
      runner: { kind: "account", cloudDeckId: "own-ai" },
      corp: { kind: "standard", standardDeckId: "corp-ai" },
    } as const;
    expect(matchAiDeckPolicy("human_vs_ai", "selected", aiDecks)).toBe(
      "selected",
    );
    expect(
      matchAiDeckPolicy("human_vs_ai", "same_as_participant_a", aiDecks),
    ).toBe("same_as_participant_a");
    expect(matchAiDeckPolicy("ai_vs_ai", "selected", undefined)).toBe(
      "selected",
    );
    expect(aiDeckSlot(aiDecks.runner, [])).toMatchObject({
      source: "local",
      selectedLocalDeckId: "own-ai",
    });
    expect(aiDeckSlot(aiDecks.corp, [])).toMatchObject({
      source: "snapshot",
      selectedSnapshotId: "",
    });
    expect(
      aiDeckSlot(aiDecks.corp, [
        {
          sourceDeckId: "corp-ai",
          deckSnapshotId: "current-version",
          name: "AI",
        },
      ]).selectedSnapshotId,
    ).toBe("current-version");
    expect(aiDeckSlot({ kind: "random_standard" }, []).source).toBe(
      "random_standard",
    );
  });

  it.each(["runner", "corp"] as const)(
    "checks AI support on both shared sides including the human's initial %s deck",
    (side) => {
      expect(
        primaryDeckNeedsAi(
          "human_vs_ai",
          "two_game_side_swap",
          "same_as_participant_a",
          side,
          side,
        ),
      ).toBe(true);
      expect(
        primaryDeckNeedsAi(
          "human_vs_ai",
          "two_game_side_swap",
          "selected",
          side,
          side,
        ),
      ).toBe(false);
      expect(
        primaryDeckNeedsAi(
          "human_vs_ai",
          "rules_match",
          "same_as_participant_a",
          side,
          side,
        ),
      ).toBe(false);
    },
  );

  it.each(["human_vs_ai", "ai_vs_ai"] as const)(
    "binds both sides of a single %s game to the visible primary selection",
    (playMode) => {
      const input = { ...context, playMode, primaryDecks, secondaryDecks };
      expect(usesSecondaryDeckSelection(input)).toBe(false);
      expect(buildMatchStartDeckPayload(input)).toEqual({
        participantADecks: primaryDecks,
        participantBDecks: primaryDecks,
        aiDeckPolicy: "selected",
      });
    },
  );

  it.each(["two_game_side_swap", "fixed_pairing_repeat"] as const)(
    "keeps both participants' explicit selections for %s",
    (matchFormat) => {
      const input = { ...context, matchFormat, primaryDecks, secondaryDecks };
      expect(usesSecondaryDeckSelection(input)).toBe(true);
      expect(buildMatchStartDeckPayload(input)).toMatchObject({
        participantADecks: primaryDecks,
        participantBDecks: secondaryDecks,
      });
      expect(() =>
        buildMatchStartDeckPayload({
          ...context,
          matchFormat,
          primaryDecks,
        }),
      ).toThrow("match_start_secondary_deck_selection_missing");
    },
  );

  it.each(["fixed", "seeded_random", "same_as_participant_a"] as const)(
    "keeps the explicit AI policy %s",
    (aiDeckPolicy) => {
      expect(
        buildMatchStartDeckPayload({
          ...context,
          aiDeckPolicy,
          primaryDecks,
          secondaryDecks,
        }),
      ).toEqual({ participantADecks: primaryDecks, aiDeckPolicy });
    },
  );

  it("repeats a fixed AI pairing with the primary deck pair", () => {
    expect(
      usesSecondaryDeckSelection({
        ...context,
        playMode: "ai_vs_ai",
        matchFormat: "fixed_pairing_repeat",
      }),
    ).toBe(false);
  });

  it("keeps a human joiner's deck selection separate from the host", () => {
    expect(
      buildMatchStartDeckPayload({
        ...context,
        playMode: "human_vs_human",
        primaryDecks,
      }),
    ).toEqual({ participantADecks: primaryDecks });
    expect(
      buildMatchStartDeckPayload({
        ...context,
        playMode: "human_vs_human",
        testSetupMode: true,
        primaryDecks,
        secondaryDecks,
      }),
    ).toEqual({
      participantADecks: primaryDecks,
      participantBDecks: secondaryDecks,
    });
  });
});

type MatchDeckInput = Parameters<typeof resolveMatchDeckPair>[0];

const playable = {
  rulesFormatId: "unlimited",
  playable: true,
  aiPlayable: true,
} as const;

function sameNameRunner(deckId: string): EditableDeck {
  return {
    deckId,
    deckVersion: "1",
    name: "Identischer sichtbarer Name",
    side: "runner",
    identityCardId: 587,
    cards: [],
    cardPoolSnapshotId: "test-pool",
    formatProfileId: "unlimited",
    createdAt: "2026-12-01",
    updatedAt: "2026-12-01",
  };
}

function freezeLocalDeck(deck: EditableDeck): DeckSnapshot {
  return {
    ...deck,
    sourceDeckId: deck.deckId,
    deckSnapshotId: `validated-${deck.deckId}`,
    immutable: true,
    deckHash: `fixture-${deck.deckId}`,
    rulesBaselineId: "synthetic-rules",
    publicMetadata: {
      deckName: deck.name,
      side: deck.side,
      identityCardId: deck.identityCardId,
      cardPoolSnapshotId: deck.cardPoolSnapshotId,
      formatProfileId: deck.formatProfileId,
      deckHash: `fixture-${deck.deckId}`,
    },
    validation: {
      ok: true,
      issues: [],
      errors: [],
      warnings: [],
      totalCards: 0,
      agendaPoints: null,
    },
  };
}

function chosenDeckSlots(
  selected: EditableDeck,
  other: EditableDeck,
): MatchDeckInput {
  return {
    participant: "participant_a",
    seed: undefined,
    rulesFormatId: "unlimited",
    slots: {
      runner: {
        source: "local",
        selectedLocalDeckId: selected.deckId,
        selectedSnapshotId: "runner-standard",
      },
      corp: {
        source: "snapshot",
        selectedLocalDeckId: "",
        selectedSnapshotId: "corp-selected",
      },
    },
    snapshots: {
      runner: [
        { deckSnapshotId: "runner-standard", formatReports: [playable] },
      ],
      corp: [
        { deckSnapshotId: "corp-other", formatReports: [playable] },
        { deckSnapshotId: "corp-selected", formatReports: [playable] },
      ],
    },
    localDecks: [other, selected],
    savedFingerprints: {
      [selected.deckId]: deckFingerprint(selected),
      [other.deckId]: deckFingerprint(other),
    },
    needsAi: () => false,
    validateLocalDeck: vi.fn(async (deck: EditableDeck) =>
      freezeLocalDeck(deck),
    ),
  };
}

describe("slot references carried into the real match-start deck payload", () => {
  it.each(["host", "guest"] as const)(
    "preserves the %s references with duplicate names and reordered standards",
    async (role) => {
      const chosen = sameNameRunner(`${role}-selected`);
      const sameName = sameNameRunner(`${role}-other`);
      const input = chosenDeckSlots(chosen, sameName);
      const expected = {
        runnerDeckSnapshot: freezeLocalDeck(chosen),
        corpDeckSnapshotId: "corp-selected",
      };
      for (const corp of [
        input.snapshots.corp,
        [...input.snapshots.corp].reverse(),
      ]) {
        const pair = await resolveMatchDeckPair({
          ...input,
          participant: role === "host" ? "participant_a" : "participant_b",
          snapshots: { ...input.snapshots, corp },
        });
        // Create wraps the pair; join sends its deck fields directly.
        if (role === "host") {
          expect(
            buildMatchStartDeckPayload({
              ...context,
              playMode: "human_vs_human",
              primaryDecks: pair,
            }),
          ).toEqual({ participantADecks: expected });
        } else {
          expect(pair).toEqual(expected);
        }
      }
      expect(input.validateLocalDeck).toHaveBeenCalledTimes(2);
      expect(input.validateLocalDeck).toHaveBeenNthCalledWith(1, chosen);
      expect(input.validateLocalDeck).toHaveBeenNthCalledWith(2, chosen);
    },
  );

  it("fails closed when the exact selected personal or standard reference disappears", async () => {
    const chosen = sameNameRunner("selected");
    const sameName = sameNameRunner("other");
    const input = chosenDeckSlots(chosen, sameName);
    await expect(
      resolveMatchDeckPair({ ...input, localDecks: [sameName] }),
    ).rejects.toThrow("match_start_deck_selection_missing:runner");
    expect(input.validateLocalDeck).not.toHaveBeenCalled();
    await expect(
      resolveMatchDeckPair({
        ...input,
        snapshots: {
          ...input.snapshots,
          corp: input.snapshots.corp.filter(
            (deck) => deck.deckSnapshotId !== "corp-selected",
          ),
        },
      }),
    ).rejects.toThrow("match_start_deck_selection_missing:corp");
  });

  it("keeps a human random slot deferred and binds the seeded AI slot only to eligible standards", async () => {
    const input = chosenDeckSlots(
      sameNameRunner("selected"),
      sameNameRunner("other"),
    );
    input.slots.runner = { ...input.slots.runner, source: "snapshot" };
    input.slots.corp = { ...input.slots.corp, source: "random_standard" };
    const deferred = await resolveMatchDeckPair(input);
    expect(
      buildMatchStartDeckPayload({
        ...context,
        playMode: "human_vs_human",
        primaryDecks: deferred,
      }),
    ).toEqual({
      participantADecks: {
        runnerDeckSnapshotId: "runner-standard",
        corpDeckSnapshotId: "random_standard",
      },
    });

    const eligible = ["ai-corp-one", "ai-corp-two"];
    const aiInput: MatchDeckInput = {
      ...input,
      participant: "participant_b",
      seed: "contract-fixture",
      needsAi: (side) => side === "corp",
      snapshots: {
        ...input.snapshots,
        corp: [
          {
            deckSnapshotId: "human-only",
            formatReports: [{ ...playable, aiPlayable: false }],
          },
          ...eligible.map((deckSnapshotId) => ({
            deckSnapshotId,
            formatReports: [playable],
          })),
        ],
      },
    };
    const chosen = await resolveMatchDeckPair(aiInput);
    if (!("corpDeckSnapshotId" in chosen))
      throw new Error("Expected a standard Corp deck reference");
    expect(eligible).toContain(chosen.corpDeckSnapshotId);
    const reordered = await resolveMatchDeckPair({
      ...aiInput,
      snapshots: {
        ...aiInput.snapshots,
        corp: [...aiInput.snapshots.corp].reverse(),
      },
    });
    const primaryAiPair = await resolveMatchDeckPair({
      ...input,
      seed: aiInput.seed,
      slots: {
        ...input.slots,
        corp: { ...input.slots.corp, source: "snapshot" },
      },
    });
    expect(
      buildMatchStartDeckPayload({
        ...context,
        matchFormat: "two_game_side_swap",
        primaryDecks: primaryAiPair,
        secondaryDecks: reordered,
      }),
    ).toEqual({
      participantADecks: {
        runnerDeckSnapshotId: "runner-standard",
        corpDeckSnapshotId: "corp-selected",
      },
      participantBDecks: {
        runnerDeckSnapshotId: "runner-standard",
        corpDeckSnapshotId: chosen.corpDeckSnapshotId,
      },
      aiDeckPolicy: "selected",
    });
    expect(input.validateLocalDeck).not.toHaveBeenCalled();
  });
});

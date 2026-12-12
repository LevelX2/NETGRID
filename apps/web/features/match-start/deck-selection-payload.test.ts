import { describe, expect, it } from "vitest";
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

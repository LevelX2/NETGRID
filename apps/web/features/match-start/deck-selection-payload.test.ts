import { describe, expect, it } from "vitest";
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

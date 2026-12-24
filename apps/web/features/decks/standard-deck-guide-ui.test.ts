import { describe, expect, it } from "vitest";

import type { StandardDeckGuideEntry } from "@netgrid/decks";
import {
  attachStandardDeckGuides,
  standardDeckGuideControlState,
} from "./standard-deck-guide-ui";

describe("standard deck guide selection UI", () => {
  it("shows an actionable guide only for a current fixed standard", () => {
    const guide = fixtureGuide();
    expect(
      standardDeckGuideControlState({
        source: "snapshot",
        snapshot: {
          deckSnapshotId: "snapshot",
          sourceDeckId: "standard_current",
          name: "Standard",
          guideStatus: "available",
          guide,
        },
      }),
    ).toMatchObject({
      label: "Deck-Anleitung",
      disabled: false,
      status: "available",
      guide,
    });
    expect(standardDeckGuideControlState({ source: "local" })).toBeNull();
    expect(
      standardDeckGuideControlState({ source: "random_standard" }),
    ).toBeNull();
  });

  it("distinguishes missing and update-required maintenance states", () => {
    expect(
      standardDeckGuideControlState({
        source: "snapshot",
        snapshot: {
          deckSnapshotId: "missing",
          sourceDeckId: "standard_current",
          name: "Missing",
          guideStatus: "missing",
        },
      }),
    ).toMatchObject({
      label: "Anleitung fehlt noch",
      disabled: true,
      status: "missing",
    });
    for (const status of ["stale", "invalid"] as const) {
      expect(
        standardDeckGuideControlState({
          source: "snapshot",
          snapshot: {
            deckSnapshotId: status,
            sourceDeckId: "standard_current",
            name: status,
            guideStatus: status,
          },
        }),
      ).toMatchObject({
        label: "Anleitung muss aktualisiert werden",
        disabled: true,
        status,
      });
    }
  });

  it("binds the class to the catalog version even when the snapshot has revision 1", () => {
    const standardDeckId = "standard_runner_schlagzeilenjaeger";
    const snapshots = ["1.1.0", "1.0.0"].map((version) => ({
      deckSnapshotId: `standard_${standardDeckId}_${version}`,
      sourceDeckId: standardDeckId,
      deckVersion: "1",
      name: "Schlagzeilenjäger",
    }));
    const [current, old] = attachStandardDeckGuides(snapshots, [
      { standardDeckId, version: "1.1.0" },
    ]);
    expect(current?.standardDeckVersion).toBe("1.1.0");
    expect(old?.standardDeckVersion).toBeUndefined();
  });

  it("joins guide metadata by stable standard id and defaults to missing", () => {
    const guide = fixtureGuide();
    const attached = attachStandardDeckGuides(
      [
        {
          deckSnapshotId: "snapshot_current",
          sourceDeckId: "standard_current",
          name: "Current",
        },
        {
          deckSnapshotId: "snapshot_new",
          sourceDeckId: "standard_new",
          name: "Current",
        },
      ],
      [
        {
          standardDeckId: "standard_current",
          version: "1.0.0",
          guideStatus: "available" as const,
          guide,
        },
      ],
    );
    expect(attached).toHaveLength(2);
    expect(attached.find((entry) => entry.deckSnapshotId === "snapshot_current")).toMatchObject({
      sourceDeckId: "standard_current", guideStatus: "available", guide,
    });
    const newDeck = attached.find((entry) => entry.deckSnapshotId === "snapshot_new");
    expect(newDeck).toMatchObject({ sourceDeckId: "standard_new", guideStatus: "missing" });
    expect(newDeck?.guide).toBeUndefined();
  });
});

function fixtureGuide(): StandardDeckGuideEntry {
  return {
    standardDeckId: "standard_current",
    sourceDeckVersion: "1.0.0",
    sourceDeckHash: "standard-deck:test",
    sourceAnalysisHash: "deck-analysis:test",
    reviewedAt: "2026-08-02",
    analysis: {
      primaryStrategyIds: ["runner.rig_first"],
      secondaryStrategyIds: [],
      reviewStatus: "plausible",
    },
    contentByLocale: {
      en: {
        summary: "Summary",
        deckIdea: "Deck idea",
        gamePlan: {
          opening: "Opening",
          midgame: "Midgame",
          endgame: "Endgame",
        },
        keyCards: [],
        noDistinctKeyCardsReason: "No individual anchors.",
        pilotingTips: ["Tip"],
        weaknesses: ["Weakness"],
      },
      de: {
        summary: "Zusammenfassung",
        deckIdea: "Deckidee",
        gamePlan: {
          opening: "Eröffnung",
          midgame: "Mittelspiel",
          endgame: "Endphase",
        },
        keyCards: [],
        noDistinctKeyCardsReason: "Keine einzelnen Anker.",
        pilotingTips: ["Tipp"],
        weaknesses: ["Schwäche"],
      },
    },
  };
}

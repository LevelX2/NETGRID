import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { describe, expect, it } from "vitest";
import standardDeckCatalog from "../../../data/decks/standard-deck-catalog-1.0.0.json";
import snapshotData from "../../../data/decks/deck-snapshots-0.8.json";
import strategyGoals from "../../../data/ai/strategy-goals-v1.json";
import type { AiDeckStrategyDeckSnapshot } from "./deck-strategy-snapshot";
import {
  buildDeckStrategyProfile,
  DECK_STRATEGY_METADATA_CONSUMER_CONTRACT,
  type AiDeckStrategyProfile,
  type DeckStrategyScore,
  isHardProductiveSupportGap,
} from "./deck-doctrine-strategy";
import { buildStrategicIntentState } from "./strategic-intent-state";
import {
  STRATEGY_RUNTIME_FAMILY_BY_ID,
  strategicFamilyForStrategyId,
} from "./strategy-runtime-registry";

describe("deck strategy completeness gate", () => {
  const activeDecks = standardDeckCatalog.decks.filter(
    (deck) => deck.status === "active",
  );
  const versionedSnapshots = snapshotData.snapshots;

  it("classifies every active deck, proves historical neutrality and preserves productive template coverage", () => {
    // Catalog growth must not invalidate this completeness gate. The lower bound
    // still catches accidental bulk removal; the loop below proves coverage for
    // every currently active deck, regardless of the current catalog size.
    expect(activeDecks.length).toBeGreaterThanOrEqual(50);
    let productiveDeckCount = 0;

    for (const deck of activeDecks) {
      const snapshot = standardSnapshot(deck.name);
      const profile = buildDeckStrategyProfile(snapshot);
      expect(profile).toEqual(buildDeckStrategyProfile(snapshot));
      expect(Object.keys(profile.strategyScores).sort()).toEqual(
        strategyGoals.strategyGoals
          .filter((goal) => goal.side === deck.side)
          .map((goal) => goal.strategyId)
          .sort(),
      );
      assertWarningsHaveCardProvenance(profile, snapshot);
      if (profile.primaryStrategies.length === 0) {
        // Periodical imports preserve historical lists, including incomplete
        // combo doctrines. They have no promise of a supported productive line.
        // Regular AI templates retain the stronger admission requirement.
        const periodical =
          "periodical" in deck.source ? deck.source.periodical : undefined;
        expect(
          periodical,
          `${deck.name}: regular AI template lost its productive line`,
        ).toBeDefined();
        expect(
          Object.values(profile.strategyScores).some(
            (score) =>
              score.anchorEvidence.length > 0 ||
              score.supportEvidence.length > 0,
          ),
        ).toBe(true);
        expect(profile.secondaryStrategies).toEqual([]);
        for (const [strategyId, score] of Object.entries(
          profile.strategyScores,
        )) {
          expect(score.runtimeStatus, `${deck.name}: ${strategyId}`).not.toBe(
            "productive",
          );
          const blockers = score.runtimeBlockers;
          if (!blockers)
            throw new Error(
              `${deck.name}: ${strategyId} missing runtime blocker facts`,
            );
          expect(
            blockers.length,
            `${deck.name}: ${strategyId} needs an actual blocker`,
          ).toBeGreaterThan(0);
          for (const blocker of blockers) {
            if (blocker.startsWith("hard_support_gap:")) {
              const gap = blocker.slice("hard_support_gap:".length);
              expect(isHardProductiveSupportGap(gap)).toBe(true);
              expect(score.supportGaps).toContain(gap);
            }
            if (blocker === "missing_strategy_anchor")
              expect(score.anchorScore).toBe(0);
            if (blocker === "below_productive_score_threshold")
              expect(score.finalScore).toBeLessThan(45);
          }
        }
      } else productiveDeckCount++;
      for (const strategyId of profile.primaryStrategies) {
        expect(strategicFamilyForStrategyId(strategyId)).not.toBe("unknown");
        expect(profile.strategyScores[strategyId]?.runtimeStatus).toBe(
          "productive",
        );
      }
    }

    expect(productiveDeckCount).toBeGreaterThanOrEqual(50);
  });

  it("counts R&D liquidation as potential income and rez support in Musterlabor", () => {
    const snapshot = standardSnapshot("Musterlabor");
    const profile = buildDeckStrategyProfile(snapshot);
    expect(profile.primaryStrategies).toContain("corp.ambush_bluff");
    // Isolate the source so unrelated ICE cannot fill the evidence limit.
    const income = buildDeckStrategyProfile({
      ...snapshot,
      deckSnapshotId: "technology-sell-off-only",
      cards: snapshot.cards.filter(({ cardId }) => cardId === 1155),
    });
    const reserve = income.strategyScores["corp.economy_rez_reserve"];
    for (const dimension of ["economy", "rezReserve"]) {
      expect(reserve?.supportEvidence).toContainEqual(
        expect.objectContaining({
          cardId: 1155,
          signal: "economy.rd_liquidation",
          reason: `support:${dimension}`,
        }),
      );
    }

    const withoutIncome = buildDeckStrategyProfile({
      ...snapshot,
      deckSnapshotId: "musterlabor-without-technology-sell-off",
      cards: snapshot.cards.filter(({ cardId }) => cardId !== 1155),
    });
    expect(
      withoutIncome.strategyScores["corp.ambush_bluff"]?.runtimeBlockers,
    ).toContain("hard_support_gap:low_rez_economy");
  });

  it("keeps missing deck support explicit rather than manufacturing productive strategies", () => {
    const runner = buildDeckStrategyProfile(
      standardSnapshot("TRQ 13 – Masochism Rules"),
    );
    expect(runner.primaryStrategies).toEqual([]);
    expect(
      runner.strategyScores["runner.search.breaker"]?.runtimeBlockers,
    ).toEqual(
      expect.arrayContaining([
        "hard_support_gap:missing_wall_coverage",
        "hard_support_gap:missing_code_gate_coverage",
      ]),
    );
    const corp = buildDeckStrategyProfile(
      standardSnapshot("TRQ 8 – Rent-to-Own – Grundfassung"),
    );
    expect(
      corp.strategyScores["corp.remote_scoring"]?.finalScore,
    ).toBeGreaterThanOrEqual(45);
    expect(
      corp.strategyScores["corp.remote_scoring"]?.runtimeBlockers,
    ).toContain("hard_support_gap:low_rez_economy");
    expect(corp.primaryStrategies).not.toContain("corp.remote_scoring");
  });

  it.each(["TRQ 25 – Stealthy Mystery Box", "TRQ 25 – Silence Sucks"])(
    "does not misclassify independently configurable physical copies as missing coverage: %s",
    (name) => {
      const profile = buildDeckStrategyProfile(standardSnapshot(name));
      const capacity =
        profile.runnerProfile?.coverageProfile.configurationCapacity;
      expect(capacity?.copies).toBeGreaterThanOrEqual(3);
      expect(capacity?.maximumSimultaneousTypes).toBe(3);
      expect(profile.primaryStrategies.length).toBeGreaterThan(0);
      for (const score of Object.values(profile.strategyScores))
        for (const gap of [
          "missing_wall_coverage",
          "missing_code_gate_coverage",
          "weak_sentry_coverage",
          "insufficient_simultaneous_breaker_coverage",
        ])
          expect(score.supportGaps).not.toContain(gap);
    },
  );

  it.each(["Krashkurs: Clown-Kreditmaschine", "Rent-I-Con: Das Shellspiel"])(
    "recognizes universal coverage and a productive breaker strategy in %s",
    (name) => {
      const profile = buildDeckStrategyProfile(standardSnapshot(name));
      expect(profile.runnerProfile?.coverageProfile.universal.count).toBe(3);
      expect(profile.primaryStrategies).toContain("runner.search.breaker");
      expect(
        profile.strategyScores["runner.search.breaker"]?.runtimeBlockers,
      ).toEqual([]);
    },
  );

  it("classifies Counter Shell as a productive counter-to-score doctrine", () => {
    const profile = buildDeckStrategyProfile(standardSnapshot("Counter Shell"));

    // FTE, three Teams, Chicago and three Vapor copies provide eight
    // current score.fast_advance_support signals, not a support gap.
    expect(profile.corpProfile?.scoreProfile.scoreAcceleration).toBe(8);
    expect(profile.strategyScores["corp.fast_advance"]?.supportGaps).toEqual(
      [],
    );
    expect(profile.primaryStrategies).toEqual([
      "corp.fast_advance",
      "corp.overadvance_value",
      "corp.ambush_bluff",
    ]);
    expect(profile.secondaryStrategies).toEqual([
      "corp.remote_scoring",
      "corp.draw_engine",
      "corp.rush_score",
    ]);
    expect(profile.warnings).toEqual([]);
    for (const strategyId of [
      ...profile.primaryStrategies,
      ...profile.secondaryStrategies,
    ]) {
      expect(profile.strategyScores[strategyId]?.runtimeStatus).toBe(
        "productive",
      );
      expect(profile.strategyScores[strategyId]?.runtimeBlockers).toEqual([]);
    }
  });

  it("keeps all 21 versioned snapshots deterministic and taxonomy-complete", () => {
    expect(
      versionedSnapshots.map((snapshot) => snapshot.deckSnapshotId).sort(),
    ).toEqual([
      "classic_corp_ai_snapshot_v1",
      "classic_runner_ai_snapshot_v1",
      "demo_corp_001_snapshot_v0_6",
      "demo_corp_004_snapshot_v0_6",
      "demo_corp_008_snapshot_v0_8",
      "demo_corp_123_snapshot_v1_2_3",
      "demo_corp_130_snapshot_v1_3_0",
      "demo_runner_001_snapshot_v0_6",
      "demo_runner_004_snapshot_v0_6",
      "demo_runner_008_snapshot_v0_8",
      "demo_runner_123_snapshot_v1_2_3",
      "demo_runner_130_snapshot_v1_3_0",
      "king_of_the_road_runner_ai_snapshot_v1",
      "onr_origin_corp_ai_snapshot_v1",
      "onr_origin_corp_ai_tag_ops_snapshot_v1",
      "onr_origin_runner_ai_event_pressure_snapshot_v1",
      "onr_origin_runner_ai_snapshot_v1",
      "proteus_corp_antibody_tax_snapshot_v2026_05_25",
      "proteus_corp_region_fast_score_snapshot_v2026_05_25",
      "proteus_runner_hq_virus_derez_snapshot_v2026_05_25",
      "proteus_runner_rd_bad_publicity_snapshot_v2026_05_25",
    ]);
    for (const { side, publicMetadata, ...source } of versionedSnapshots) {
      if (side !== "runner" && side !== "corp")
        throw new Error(`Invalid deck side ${side}`);
      if (publicMetadata && publicMetadata.side !== side)
        throw new Error(
          `Snapshot metadata side mismatch for ${source.deckSnapshotId}`,
        );
      const snapshot: AiDeckStrategyDeckSnapshot = {
        ...source,
        side,
        ...(publicMetadata
          ? { publicMetadata: { ...publicMetadata, side } }
          : {}),
      };
      const profile = buildDeckStrategyProfile(snapshot);
      expect(profile).toEqual(buildDeckStrategyProfile(snapshot));
      expect(Object.keys(profile.strategyScores).sort()).toEqual(
        strategyGoals.strategyGoals
          .filter((goal) => goal.side === snapshot.side)
          .map((goal) => goal.strategyId)
          .sort(),
      );
      assertWarningsHaveCardProvenance(profile, snapshot);
    }
  });

  it("gives every taxonomy id a classified non-recover runtime contract", () => {
    const taxonomyIds = strategyGoals.strategyGoals
      .map((goal) => goal.strategyId)
      .sort();
    expect(Object.keys(STRATEGY_RUNTIME_FAMILY_BY_ID).sort()).toEqual(
      taxonomyIds,
    );

    for (const goal of strategyGoals.strategyGoals) {
      const state = buildStrategicIntentState({
        side: goal.side as "runner" | "corp",
        stateVersion: 1,
        strategyProfile: singleStrategyProfile(
          goal.side as "runner" | "corp",
          goal.strategyId,
        ),
        availableCredits: 10,
      });

      expect(state.primaryStrategy.strategyId).toBe(goal.strategyId);
      expect(state.primaryStrategy.family).not.toBe("unknown");
      expect(state.targetVector.evidence.join("|")).not.toMatch(/unknown/);
      expect(state.phase).not.toBe("recover");
      expect(
        state.blockers.some((blocker) => blocker.severity === "hard"),
      ).toBe(false);
    }
  });

  it("keeps every derived public metadata group assigned to a consumer", () => {
    expect(
      Object.values(DECK_STRATEGY_METADATA_CONSUMER_CONTRACT).every(
        (entry) => entry.consumers.length > 0,
      ),
    ).toBe(true);
    expect(
      Object.values(DECK_STRATEGY_METADATA_CONSUMER_CONTRACT).every(
        (entry) =>
          entry.mode === "productive_and_diagnostic" ||
          entry.mode === "diagnostic_only",
      ),
    ).toBe(true);
  });
});

function standardSnapshot(name: string): AiDeckStrategyDeckSnapshot {
  const deck = standardDeckCatalog.decks.find(
    (candidate) => candidate.name === name,
  );
  if (!deck) throw new Error(`Missing standard deck ${name}`);
  return {
    deckSnapshotId: `standard_${deck.standardDeckId}_${deck.version}`,
    side: deck.side as "runner" | "corp",
    cards: deck.cards.map((card) => ({
      cardId: card.cardId,
      quantity: card.quantity,
    })),
  };
}

function singleStrategyProfile(
  side: "runner" | "corp",
  strategyId: string,
): AiDeckStrategyProfile {
  return {
    schemaVersion: "ai-deck-strategy-profile-v1",
    taskId: "AI006",
    deckId: `liveness-${strategyId}`,
    side,
    cardCount: 1,
    strategyScores: { [strategyId]: productiveScore(strategyId) },
    primaryStrategies: [strategyId],
    secondaryStrategies: [],
    functionSignalCounts: {},
    legacySignalCounts: {},
    warnings: [],
    source: {
      mode: "ai_internal_strategy_profile",
      strategyGoals: "data/ai/strategy-goals-v1.json",
      activeHints: "effective-ai-hints:legacy-json+generated-card-spec-v1",
      plannerEffect: "strategic_intent_input",
    },
  };
}

function productiveScore(strategyId: string): DeckStrategyScore {
  return {
    anchorScore: 70,
    supportScore: 80,
    finalScore: 75,
    confidence: "high",
    runtimeStatus: "productive",
    runtimeBlockers: [],
    supportGaps: [],
    anchorEvidence: [
      {
        cardId: syntheticCardDefinitionId("fixture-anchor"),
        quantity: 1,
        source: "derivedStrategyAnchor",
        strategyId,
        reason: "liveness_gate",
      },
    ],
    supportEvidence: [],
  };
}

function assertWarningsHaveCardProvenance(
  profile: AiDeckStrategyProfile,
  snapshot: AiDeckStrategyDeckSnapshot,
): void {
  const cardIds = new Set(snapshot.cards.map((card) => String(card.cardId)));
  for (const warning of profile.warnings) {
    expect(warning.split(":").some((token) => cardIds.has(token))).toBe(true);
  }
}

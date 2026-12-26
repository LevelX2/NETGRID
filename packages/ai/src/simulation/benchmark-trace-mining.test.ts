import { describe, expect, it } from "vitest";
import { benchmarkDeckFromFrozenLocalSnapshot, benchmarkDeckFromSnapshot, runAiSelfplayTraceMining } from "../simulation";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

describe("benchmark report formatting", () => {
  it("keeps action alternative snapshots opt-in and redaction-safe", () => {
    const { runner, corp } = selfplayDeckPair(
      "real_scene_runner_stealth_interface_starter_snapshot_v1",
      "real_scene_corp_manhunt_pressure_bureau_snapshot_v1",
    );
    const base = runAiSelfplayTraceMining({
      seeds: ["ai-benchmark-tuning-005"],
      runnerDeck: runner.deck,
      corpDeck: corp.deck,
      runnerDeckMetadata: runner.metadata,
      corpDeckMetadata: corp.metadata,
      // The opt-in contract needs actual decisions around the requested
      // snapshots, not hundreds of unrelated subsequent gameplay decisions.
      maxActions: 24,
      maxFindings: 50,
    });
    expect(JSON.stringify(base.summaries)).not.toContain("actionAlternatives");

    const withAlternatives = runAiSelfplayTraceMining({
      seeds: ["ai-benchmark-tuning-005"],
      runnerDeck: runner.deck,
      corpDeck: corp.deck,
      runnerDeckMetadata: runner.metadata,
      corpDeckMetadata: corp.metadata,
      maxActions: 24,
      maxFindings: 5,
      includeActionAlternativesForFindings: true,
      maxAlternativesPerFinding: 3,
      opportunitySnapshotRequests: [
        { seed: "ai-benchmark-tuning-005", actionIndices: [9, 11, 20] },
      ],
    });
    const entriesWithAlternatives = withAlternatives.summaries.flatMap(
      (summary) =>
        summary.actionSequence.filter(
          (entry) => (entry.actionAlternatives?.length ?? 0) > 0,
        ),
    );

    expect(withAlternatives.config.includeActionAlternativesForFindings).toBe(
      true,
    );
    expect(withAlternatives.config.maxAlternativesPerFinding).toBe(3);
    expect(
      withAlternatives.summaries.map((summary) =>
        summary.actionSequence.map((entry) => entry.selectedActionId),
      ),
    ).toEqual(
      base.summaries.map((summary) =>
        summary.actionSequence.map((entry) => entry.selectedActionId),
      ),
    );
    expect(entriesWithAlternatives.length).toBeGreaterThan(0);
    expect(
      entriesWithAlternatives.every(
        (entry) => (entry.actionAlternatives?.length ?? 0) <= 3,
      ),
    ).toBe(true);
    expect(JSON.stringify(withAlternatives)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  }, 90_000);

  it("keeps selfplay trace mining independent across deck pairs with the same seed", () => {
    const seed = "ai-benchmark-tuning-001";
    const pairF = selfplayDeckPair(
      "demo_runner_008_snapshot_v0_8",
      "demo_corp_008_snapshot_v0_8",
    );
    const pairG = selfplayDeckPair(
      "real_scene_runner_stealth_interface_starter_snapshot_v1",
      "local_realistic_corp_ivory_bastion_snapshot_v1",
    );

    resetResidentPlanPortfolioMemory();
    const isolated = runAiSelfplayTraceMining({
      seeds: [seed],
      runnerDeck: pairG.runner.deck,
      corpDeck: pairG.corp.deck,
      runnerDeckMetadata: pairG.runner.metadata,
      corpDeckMetadata: pairG.corp.metadata,
      maxActions: 120,
      maxFindings: 50,
    }).summaries[0]!;

    resetResidentPlanPortfolioMemory();
    runAiSelfplayTraceMining({
      seeds: [seed],
      runnerDeck: pairF.runner.deck,
      corpDeck: pairF.corp.deck,
      runnerDeckMetadata: pairF.runner.metadata,
      corpDeckMetadata: pairF.corp.metadata,
      maxActions: 120,
      maxFindings: 50,
    });
    const afterOtherPair = runAiSelfplayTraceMining({
      seeds: [seed],
      runnerDeck: pairG.runner.deck,
      corpDeck: pairG.corp.deck,
      runnerDeckMetadata: pairG.runner.metadata,
      corpDeckMetadata: pairG.corp.metadata,
      maxActions: 120,
      maxFindings: 50,
    }).summaries[0]!;

    expect(afterOtherPair.finalStateHash).toBe(isolated.finalStateHash);
    expect(afterOtherPair.winner).toBe(isolated.winner);
    expect(afterOtherPair.finalAgendaPoints).toEqual(
      isolated.finalAgendaPoints,
    );
  }, 120_000);

  it("keeps action alternatives scoped to action-limit finding windows", () => {
    const { runner, corp } = selfplayDeckPair(
      "real_scene_runner_deep_market_engine_snapshot_v1",
      "real_scene_corp_siren_fortress_snapshot_v1",
    );

    const withoutActionLimitFindings = runAiSelfplayTraceMining({
      seeds: ["ai-benchmark-tuning-001"],
      runnerDeck: runner.deck,
      corpDeck: corp.deck,
      runnerDeckMetadata: runner.metadata,
      corpDeckMetadata: corp.metadata,
      maxActions: 300,
      maxFindings: 5,
      includeActionAlternativesForFindings: true,
      maxAlternativesPerFinding: 3,
    });

    expect(
      withoutActionLimitFindings.findings.flatMap(
        (finding) => finding.detectorIds,
      ),
    ).not.toContain("action_limit_reached");
    expect(JSON.stringify(withoutActionLimitFindings.summaries)).not.toContain(
      "actionAlternatives",
    );
    expect(JSON.stringify(withoutActionLimitFindings)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  }, 90_000);
});

function selfplayDeckPair(runnerSnapshotId: string, corpSnapshotId: string) {
  return {
    runner: benchmarkDeckFromAnySnapshot(runnerSnapshotId),
    corp: benchmarkDeckFromAnySnapshot(corpSnapshotId),
  };
}

function benchmarkDeckFromAnySnapshot(
  snapshotId: string,
): ReturnType<typeof benchmarkDeckFromFrozenLocalSnapshot> {
  try {
    return benchmarkDeckFromFrozenLocalSnapshot(snapshotId);
  } catch (error) {
    if (
      error instanceof Error &&
      !error.message.includes("Unknown frozen local benchmark deck snapshot")
    ) {
      throw error;
    }
  }
  return benchmarkDeckFromSnapshot(snapshotId);
}

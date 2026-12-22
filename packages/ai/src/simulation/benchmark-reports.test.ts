import { describe, expect, it } from "vitest";
import {
  evaluateDoctrineQualityGate,
  formatAiSelfplayTraceMiningReport,
  formatDoctrineQualityBenchmarkReport,
  formatMatchProgressionBenchmarkReport,
  formatMatchProgressionBenchmarkSuiteReport,
} from "./benchmark-reports";
import { buildSelfplayActionTypeDominanceReport } from "./selfplay-action-type-dominance";
import {
  summarizeSelfplayActionLimitClusters,
  summarizeSelfplayActionLimitSubclusters,
} from "./selfplay-trace-mining";
import {
  benchmarkDeckFromFrozenLocalSnapshot,
  benchmarkDeckFromSnapshot,
  detectAiSelfplaySuspiciousDecisions,
  listMatchProgressionBenchmarkDeckSlots,
  runAiSelfplayTraceMining,
  runDoctrineQualityBenchmark,
  runMatchProgressionBenchmark,
  runMatchProgressionBenchmarkSuite,
  type AiSimulationSummary,
} from "../simulation";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

describe("benchmark report formatting", () => {
  it("formats doctrine quality benchmark reports with gate interpretation", () => {
    const benchmark = runDoctrineQualityBenchmark({
      includeHoldout: false,
      runnerDeckId: "demo_runner_008",
      corpDeckId: "demo_corp_008",
      maxActions: 20,
      baselineProfile: "random_legal_bot",
      candidateProfile: "current_candidate",
    });
    const gate = evaluateDoctrineQualityGate(benchmark);
    const report = formatDoctrineQualityBenchmarkReport(benchmark, gate);

    expect(report).toContain("# AI Deck Doctrine Quality Benchmark Report");
    expect(report).toContain("| nakedAgendaInstalls |");
    expect(report).toContain("## Safety Delta");
    expect(report).toContain("runtimeFailureDelta");
    expect(report).toContain(`Gate: ${gate.accepted ? "PASS" : "FAIL"}`);
    expect(gate.thresholds.maxCandidateIllegalActions).toBe(0);
    const runtimeFailure = {
      ...benchmark.candidateRun.summaries[0]!,
      terminationKind: "runtime_failure" as const,
      replayOk: true,
    };
    expect(
      evaluateDoctrineQualityGate({
        ...benchmark,
        baselineRun: { ...benchmark.baselineRun, summaries: [runtimeFailure] },
        candidateRun: {
          ...benchmark.candidateRun,
          summaries: [runtimeFailure],
        },
      }).hardFailures,
    ).toContain("candidate_runtime_failures:1");
    expect(JSON.stringify({ gate, report })).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState/i,
    );
  }, 120_000);

  it("reports match progression metrics alongside safety signals", () => {
    const benchmark = runMatchProgressionBenchmark({
      includeHoldout: false,
      runnerDeckId: "demo_runner_008",
      corpDeckId: "demo_corp_008",
      maxActions: 20,
      seeds: ["match-progression-seed-001"],
      baselineProfile: "random_legal_bot",
      candidateProfile: "current_candidate",
    });
    const report = formatMatchProgressionBenchmarkReport(benchmark);

    expect(benchmark.version).toBe("ai-match-progression-v1");
    expect(benchmark.diagnosticOnly).toBe(true);
    expect(benchmark.baselineProfile).toBe("random_legal_bot");
    expect(benchmark.candidateProfile).toBe("current_candidate");
    expect(benchmark.runnerDeckId).toBe("demo_runner_008");
    expect(benchmark.corpDeckId).toBe("demo_corp_008");
    expect(benchmark.maxActions).toBe(20);
    expect(benchmark.seeds).toEqual(["match-progression-seed-001"]);
    expect(benchmark.baseline.games).toBe(benchmark.seeds.length);
    expect(benchmark.candidate.games).toBe(benchmark.seeds.length);
    expect(benchmark.baseline.actionLimitRate).toBeGreaterThanOrEqual(0);
    expect(benchmark.candidate.actionLimitRate).toBeLessThanOrEqual(1);
    expect(benchmark.delta.actionLimitRate).toBe(
      benchmark.candidate.actionLimitRate - benchmark.baseline.actionLimitRate,
    );
    expect(benchmark.candidate.averageTurns).toBeGreaterThanOrEqual(0);
    expect(
      benchmark.candidate.scoreOrStealActionsPerMatch,
    ).toBeGreaterThanOrEqual(0);
    expect(benchmark.profileComparisons.map((entry) => entry.profile)).toEqual([
      "current_candidate",
      "random_legal_bot",
    ]);
    expect(
      benchmark.candidate.centralPressureRuns +
        benchmark.candidate.remotePressureRuns,
    ).toBeGreaterThanOrEqual(0);
    expect(benchmark.candidate.illegalActions).toBe(0);
    expect(benchmark.candidate.replayFailures).toBe(0);
    expect(report).toContain("# AI Match Progression Benchmark Report");
    expect(report).toContain("## Progression Metrics");
    expect(report).toContain("successfulCentralRuns");
    expect(report).toContain("scoringRemoteDevelopmentActions");
    expect(report).toContain("## Profile Comparison");
    expect(report).toContain("## Safety Metrics");
    expect(report).toContain("Gate: diagnostic_only");
    expect(JSON.stringify({ benchmark, report })).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState/i,
    );
  }, 120_000);

  it("reports a deck-separated match progression suite with pending real-scene slots", () => {
    const suite = runMatchProgressionBenchmarkSuite({
      includeHoldout: false,
      maxActions: 10,
      seeds: ["strategy-suite-seed-001"],
      baselineProfile: "random_legal_bot",
      candidateProfile: "current_candidate",
      comparisonProfiles: ["random_legal_bot", "current_candidate"],
    });
    const report = formatMatchProgressionBenchmarkSuiteReport(suite);
    const suiteRows = report.split("\n");
    const tableIndex = suiteRows.findIndex((row) =>
      row.startsWith("| Slot | Type | Use |"),
    );
    expect(tableIndex).toBeGreaterThanOrEqual(0);
    const [tableHeader, tableSeparator, metricRow] =
      suiteRows.slice(tableIndex);
    expect(tableHeader!.split("|")).toHaveLength(77);
    expect(tableSeparator!.split("|")).toHaveLength(77);
    expect(metricRow!.split("|")).toHaveLength(77);
    const slots = listMatchProgressionBenchmarkDeckSlots();
    const smoke = suite.slots.find(
      (slot) => slot.slotId === "safety_smoke_demo_008",
    );
    const snapshot = suite.slots.find(
      (slot) => slot.slotId === "progression_tuning_origin_rig_vs_tax",
    );
    const localRealisticSlots = suite.slots.filter(
      (slot) => slot.slotType === "local_realistic_holdout",
    );
    const realSceneSlots = suite.slots.filter(
      (slot) => slot.slotType === "real_scene_holdout",
    );
    const strategyPanelGaps = suite.slots.filter(
      (slot) => slot.slotType === "strategy_panel_gap",
    );
    const runnableCorpArchetypes = new Set(
      suite.slots
        .filter((slot) => slot.status === "runnable")
        .map((slot) => slot.corpArchetype),
    );

    expect(suite.seeds).toEqual(["strategy-suite-seed-001"]);
    expect(slots.some((slot) => slot.slotType === "smoke")).toBe(true);
    expect(slots.every((slot) => slot.runnerArchetype)).toBe(true);
    expect(slots.every((slot) => slot.corpArchetype)).toBe(true);
    expect(
      slots.filter((slot) => slot.slotType === "snapshot_tuning"),
    ).toHaveLength(2);
    expect(
      slots.filter((slot) => slot.slotType === "local_realistic_holdout"),
    ).toHaveLength(5);
    expect(smoke?.status).toBe("runnable");
    expect(smoke?.runnerDeckRef).toBe("demo_runner_008");
    expect(smoke?.corpArchetype).toBe("starter_scoreline");
    expect(snapshot?.status).toBe("runnable");
    expect(snapshot?.corpArchetype).toBe("remote_scoring");
    expect(snapshot?.benchmark?.runnerDeckId).toBe(
      "onr_origin_runner_ai_snapshot_v1",
    );
    expect(snapshot?.benchmark?.corpDeckId).toBe(
      "onr_origin_corp_ai_snapshot_v1",
    );
    expect(snapshot?.benchmark?.runnerDeckId).not.toBe("demo_runner_008");
    expect(snapshot?.benchmark?.candidate.illegalActions).toBe(0);
    expect(snapshot?.benchmark?.candidate.replayFailures).toBe(0);
    expect(localRealisticSlots).toHaveLength(5);
    expect(
      localRealisticSlots.every((slot) => slot.status === "runnable"),
    ).toBe(true);
    expect(
      localRealisticSlots.every(
        (slot) => !slot.runnerDeckRef.includes("demo_008"),
      ),
    ).toBe(true);
    for (const slot of localRealisticSlots) {
      expect(slot.runnerDeckRef).toContain("local_realistic_");
      expect(slot.benchmark?.runnerDeckId).toContain("local_realistic_");
      expect(slot.benchmark?.corpDeckId).toContain("local_realistic_");
      expect(slot.benchmark?.runnerDeckId).not.toBe("demo_runner_008");
      expect(slot.benchmark?.corpDeckId).not.toBe("demo_corp_008");
      expect(
        slot.benchmark?.candidate.illegalActions,
        `candidate illegal action in benchmark slot ${slot.slotId}: ${JSON.stringify(
          slot.benchmark?.candidateRun.summaries.map((summary) => ({
            errors: summary.errors,
            lastActions: summary.actionSequence.slice(-4).map((entry) => ({
              side: entry.side,
              stateVersionBefore: entry.stateVersionBefore,
              actionType: entry.actionType,
              selectedActionId: entry.selectedActionId,
              planKind: entry.planKind,
              reasonCode: entry.reasonCode,
            })),
          })) ?? [],
        )}`,
      ).toBe(0);
      expect(
        slot.benchmark?.candidate.replayFailures,
        `candidate replay failure in benchmark slot ${slot.slotId}`,
      ).toBe(0);
    }
    expect(realSceneSlots).toHaveLength(2);
    expect(realSceneSlots.every((slot) => slot.status === "runnable")).toBe(
      true,
    );
    expect(strategyPanelGaps).toHaveLength(1);
    expect(strategyPanelGaps.every((slot) => slot.status === "pending")).toBe(
      true,
    );
    expect(strategyPanelGaps.every((slot) => !slot.benchmark)).toBe(true);
    expect(strategyPanelGaps.map((slot) => slot.corpArchetype)).toEqual([
      "virus_damage",
    ]);
    expect(
      realSceneSlots.every((slot) => !slot.runnerDeckRef.includes("demo_008")),
    ).toBe(true);
    for (const slot of realSceneSlots) {
      expect(slot.benchmark?.runnerDeckId).toContain("real_scene_");
      expect(slot.benchmark?.corpDeckId).toContain("real_scene_");
      expect(slot.benchmark?.runnerDeckId).not.toBe("demo_runner_008");
      expect(slot.benchmark?.corpDeckId).not.toBe("demo_corp_008");
      expect(
        slot.benchmark?.candidate.illegalActions,
        `candidate illegal action in benchmark slot ${slot.slotId}`,
      ).toBe(0);
      expect(
        slot.benchmark?.candidate.replayFailures,
        `candidate replay failure in benchmark slot ${slot.slotId}`,
      ).toBe(0);
    }
    expect([...runnableCorpArchetypes]).toEqual(
      expect.arrayContaining([
        "starter_scoreline",
        "remote_scoring",
        "fast_advance",
        "tag_punish",
        "net_damage",
        "hybrid_score_punish",
      ]),
    );
    expect(report).toContain("## Demo Smoke");
    expect(report).toContain("## Strategy Panel Coverage");
    expect(report).toContain("## Strategy Panel Gaps");
    expect(report).toContain("Missing runnable Corp archetypes:");
    expect(report).not.toContain("strategy_panel_gap_net_damage");
    expect(report).not.toContain("strategy_panel_gap_hybrid_score_punish");
    expect(report).toContain("strategy_panel_gap_virus_damage");
    expect(report).toContain("fast_advance");
    expect(report).toContain("net_damage");
    expect(report).toContain("hybrid_score_punish");
    expect(report).toContain("virus_damage");
    expect(report).toContain("## Snapshot Progression");
    expect(report).toContain("## Local Realistic Holdout");
    expect(report).toContain("## Real Scene Holdout");
    expect(report).toContain("remoteBuildActions");
    expect(JSON.stringify({ suite, report })).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState/i,
    );
  }, 120_000);

  it("runs a filtered strategy panel suite for chunked long benchmarks", () => {
    const suite = runMatchProgressionBenchmarkSuite({
      includeHoldout: false,
      maxActions: 10,
      seeds: ["strategy-suite-filter-seed-001"],
      baselineProfile: "random_legal_bot",
      candidateProfile: "current_candidate",
      comparisonProfiles: ["random_legal_bot", "current_candidate"],
      slotIds: ["strategy_panel_fast_advance_chrome_rush"],
    });

    expect(suite.slots).toHaveLength(1);
    expect(suite.slots[0]?.slotId).toBe(
      "strategy_panel_fast_advance_chrome_rush",
    );
    expect(suite.slots[0]?.status).toBe("runnable");
    expect(suite.slots[0]?.corpArchetype).toBe("fast_advance");
    expect(suite.slots[0]?.benchmark?.seeds).toEqual([
      "strategy-suite-filter-seed-001",
    ]);
    expect(
      suite.slots[0]?.benchmark?.profileComparisons.map(
        (entry) => entry.profile,
      ),
    ).toEqual(["current_candidate", "random_legal_bot"]);
  }, 120_000);

  it("detects suspicious selfplay decisions from redaction-safe synthetic traces", () => {
    const summary: AiSimulationSummary = {
      matchId: "benchmark-match-1",
      seed: "selfplay-detector-synthetic",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 6,
      turns: 3,
      finalAgendaPoints: { runner: 0, corp: 0 },
      finalStateHash: "fnv1a:selfplay",
      eventLogLength: 4,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "start_run", {
          selectedActionId: "run-remote-a",
          targetServerId: "r1",
          planKind: "runner.contest_remote",
          evidence: ["known_no_current_payoff"],
        }),
        selfplayAction("runner", 2, "gain_credit", {
          selectedActionId: "gain-credit",
          reasonCode: "runner.plan.recover_economy",
        }),
        selfplayAction("runner", 3, "start_run", {
          selectedActionId: "run-remote-b",
          targetServerId: "r1",
          planKind: "runner.contest_remote",
          evidence: ["known_no_current_payoff"],
          runnerRunPenalizedAsKnownNoAccess: true,
          runnerRepeatRunOnKnownUnpayableRemotePath: true,
        }),
        selfplayAction("runner", 4, "trigger_ability", {
          selectedActionId: "bank-load",
          reasonCode: "runner.bank.load",
          evidence: [
            "bankOverDesiredTarget:true",
            "bankConcreteFundingNeed:false",
          ],
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };

    const findings = detectAiSelfplaySuspiciousDecisions([summary], {
      detectorIds: [
        "repeated_no_progress_run",
        "repeated_known_no_payoff_remote",
        "bank_over_target_without_funding_need",
      ],
    });
    const detectorIds = findings.flatMap((finding) => finding.detectorIds);

    expect(detectorIds).toContain("repeated_no_progress_run");
    expect(detectorIds).toContain("repeated_known_no_payoff_remote");
    expect(detectorIds).toContain("bank_over_target_without_funding_need");
    expect(
      findings.every((finding) => finding.relevantDebugFacts.length > 0),
    ).toBe(true);
    expect(JSON.stringify(findings)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  });

  it("categorizes recovery loop findings without suppressing the detector", () => {
    const summary: AiSimulationSummary = {
      matchId: "benchmark-match-2",
      seed: "selfplay-recovery-loop-categories",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 4,
      turns: 2,
      finalAgendaPoints: { runner: 0, corp: 0 },
      finalStateHash: "fnv1a:selfplay-recovery-categories",
      eventLogLength: 4,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "activated_card_ability", {
          selectedActionId: "junkyard-low-1",
          reasonCode: "runner.recovery.low_value",
          evidence: ["junkyard recovery without payoff"],
        }),
        selfplayAction("runner", 2, "activated_card_ability", {
          selectedActionId: "junkyard-low-2",
          reasonCode: "runner.recovery.low_value",
          evidence: ["junkyard recovery without payoff"],
        }),
        selfplayAction("runner", 3, "activated_card_ability", {
          selectedActionId: "junkyard-funded-1",
          reasonCode: "runner.recovery.funding",
          evidence: [
            "junkyard recovery",
            "fundingNeedReducesRecoveryLoopPenalty:true",
          ],
        }),
        selfplayAction("runner", 4, "activated_card_ability", {
          selectedActionId: "junkyard-funded-2",
          reasonCode: "runner.recovery.funding",
          evidence: [
            "junkyard recovery",
            "fundingNeedReducesRecoveryLoopPenalty:true",
          ],
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };

    const findings = detectAiSelfplaySuspiciousDecisions([summary], {
      detectorIds: ["recovery_low_value_loop"],
    });
    const lowValue = findings.find(
      (finding) => finding.selectedActionId === "junkyard-low-2",
    );

    expect(findings.flatMap((finding) => finding.detectorIds)).toEqual([
      "recovery_low_value_loop",
    ]);
    expect(lowValue?.relevantDebugFacts).toContain(
      "recovery_loop_category:low_value_repeat_no_funding_need",
    );
    expect(
      findings.some(
        (finding) => finding.selectedActionId === "junkyard-funded-2",
      ),
    ).toBe(false);
    expect(JSON.stringify(findings)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  });

  it("keeps explained semantic overrides out of suspicious selfplay findings", () => {
    const summary: AiSimulationSummary = {
      matchId: "benchmark-match-3",
      seed: "selfplay-detector-explained-overrides",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 2,
      turns: 1,
      finalAgendaPoints: { runner: 0, corp: 0 },
      finalStateHash: "fnv1a:selfplay-overrides",
      eventLogLength: 2,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "gain_credit", {
          selectedActionId: "explained-gain",
          planKind: "runner.opportunistic_central_run",
          reasonCode: "runner.semantic.basic_economy_draw",
          evidence: [
            "semantic_runtime_actual_differs_from_legacy_debug",
            "runner_recent_same_server_runs",
            "action_semantic_candidate:economy.gain_credit",
            "legacy_reference_action_type:start_run",
          ],
        }),
        selfplayAction("runner", 2, "draw_card", {
          selectedActionId: "unexplained-draw",
          planKind: "runner.opportunistic_central_run",
          reasonCode: "runner.semantic.basic_economy_draw",
          evidence: [
            "semantic_runtime_actual_differs_from_legacy_debug",
            "legacy_reference_action_type:start_run",
          ],
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };

    const findings = detectAiSelfplaySuspiciousDecisions([summary], {
      detectorIds: [
        "plan_step_action_mismatch",
        "semantic_override_suspicious",
      ],
    });
    const explained = findings.filter(
      (finding) => finding.selectedActionId === "explained-gain",
    );
    const unexplained = findings.find(
      (finding) => finding.selectedActionId === "unexplained-draw",
    );

    expect(explained).toEqual([]);
    expect(unexplained?.detectorIds).toEqual([
      "plan_step_action_mismatch",
      "semantic_override_suspicious",
    ]);
    expect(JSON.stringify(findings)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  });

  it("runs and formats a small selfplay trace-mining smoke", () => {
    const result = runAiSelfplayTraceMining({
      seeds: ["ai-benchmark-tuning-001"],
      runnerDeckId: "demo_runner_008",
      corpDeckId: "demo_corp_008",
      maxActions: 40,
      maxFindings: 50,
    });
    const report = formatAiSelfplayTraceMiningReport(result);

    expect(result.version).toBe("ai-selfplay-trace-mining-v1");
    expect(result.diagnosticOnly).toBe(true);
    expect(result.noTraining).toBe(true);
    expect(result.noAutofix).toBe(true);
    expect(result.aggregate.games).toBe(1);
    expect(result.aggregate.decisions).toBeGreaterThan(0);
    expect(result.aggregate.redactionSafe).toBe(true);
    expect(result.aggregate.allRedactionSafe).toBe(true);
    expect(result.aggregate.averageGameLength).toBeGreaterThan(0);
    expect(result.aggregate.corpAgendaScores).toBeGreaterThanOrEqual(0);
    expect(result.aggregate.runnerAgendaSteals).toBeGreaterThanOrEqual(0);
    expect(result.aggregate.corpFlatlines).toBeGreaterThanOrEqual(0);
    expect(result.aggregate.scoreWindowMissed).toBeGreaterThanOrEqual(0);
    expect(
      Object.values(result.aggregate.actionLimitClusters).reduce(
        (sum, count) => sum + count,
        0,
      ),
    ).toBe(result.aggregate.actionLimitReached);
    expect(
      result.findings.some((finding) =>
        finding.detectorIds.includes("action_limit_reached"),
      ),
    ).toBe(true);
    expect(report).toContain("# AI Selfplay Trace Mining Report");
    expect(report).toContain("## Top Findings");
    expect(report).toContain("Gate: diagnostic_only");
    expect(report).toContain("| allRedactionSafe | 1 |");
    expect(report).toContain("| averageGameLength |");
    expect(report).toContain("| scoreWindowMissed |");
    expect(report).toContain("## Action Type Dominance");
    expect(report).toContain("- Status:");
    expect(report).toContain(
      "| Side | Top Action Type | Decisions | Top Share | Status |",
    );
    expect(report).toContain("## Action Limit Clusters");
    expect(report).toContain("## Action Limit Subclusters");
    expect(report).toContain("## Why Coverage");
    expect(report).toContain("- Audit status:");
    expect(report).toContain("- Decisions sampled:");
    expect(report).toContain("- Decisions requiring WhyNot:");
    expect(report).toContain("- Decisions not requiring WhyNot:");
    expect(report).toContain("- Decisions with Runtime WhyNot section:");
    expect(report).toContain("- Selected ActionAlternatives with WhyChosen:");
    expect(report).toContain("- Non-selected ActionAlternatives with WhyNot:");
    expect(report).toContain("- Missing coverage signals:");
    expect(JSON.stringify({ result, report })).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  }, 60_000);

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

  it("clusters action-limit roots without hidden trace data", () => {
    const summary: AiSimulationSummary = {
      seed: "selfplay-action-limit-cluster",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 4,
      turns: 2,
      finalAgendaPoints: { runner: 0, corp: 0 },
      finalStateHash: "fnv1a:selfplay-action-limit-cluster",
      eventLogLength: 4,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "start_run", {
          selectedActionId: "run-rd-1",
          targetServerId: "rd",
          reasonCode: "runner.plan.pressure_rnd",
        }),
        selfplayAction("corp", 2, "gain_credit", {
          selectedActionId: "corp-gain",
        }),
        selfplayAction("runner", 3, "start_run", {
          selectedActionId: "run-rd-2",
          targetServerId: "rd",
          reasonCode: "runner.plan.pressure_rnd",
        }),
        selfplayAction("runner", 4, "start_run", {
          selectedActionId: "run-rd-3",
          targetServerId: "rd",
          reasonCode: "runner.plan.pressure_rnd",
        }),
        selfplayAction("runner", 5, "start_run", {
          selectedActionId: "run-rd-4",
          targetServerId: "rd",
          reasonCode: "runner.plan.pressure_rnd",
        }),
        selfplayAction("runner", 6, "start_run", {
          selectedActionId: "run-rd-5",
          targetServerId: "rd",
          reasonCode: "runner.plan.pressure_rnd",
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };

    const clusters = summarizeSelfplayActionLimitClusters([summary]);

    expect(clusters.action_limit_runner_repeated_no_progress_run).toBe(1);
    expect(Object.values(clusters).reduce((sum, count) => sum + count, 0)).toBe(
      1,
    );
    expect(JSON.stringify(clusters)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  });

  it("summarizes action type dominance by side from selfplay traces", () => {
    const balanced: AiSimulationSummary = {
      seed: "selfplay-action-type-balanced",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 8,
      turns: 4,
      finalAgendaPoints: { runner: 0, corp: 0 },
      finalStateHash: "fnv1a:selfplay-action-type-balanced",
      eventLogLength: 8,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "start_run"),
        selfplayAction("runner", 2, "gain_credit"),
        selfplayAction("runner", 3, "draw_card"),
        selfplayAction("runner", 4, "install_card"),
        selfplayAction("corp", 5, "install_card"),
        selfplayAction("corp", 6, "gain_credit"),
        selfplayAction("corp", 7, "rez_ice"),
        selfplayAction("corp", 8, "advance_card"),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };
    const dominant: AiSimulationSummary = {
      ...balanced,
      seed: "selfplay-action-type-dominant",
      finalStateHash: "fnv1a:selfplay-action-type-dominant",
      actionSequence: [
        selfplayAction("runner", 1, "gain_credit"),
        selfplayAction("runner", 2, "gain_credit"),
        selfplayAction("runner", 3, "gain_credit"),
        selfplayAction("runner", 4, "gain_credit"),
        selfplayAction("runner", 5, "gain_credit"),
        selfplayAction("runner", 6, "start_run"),
        selfplayAction("corp", 7, "install_card"),
        selfplayAction("corp", 8, "gain_credit"),
      ],
    };

    const complete = buildSelfplayActionTypeDominanceReport([balanced], {
      minDecisions: 4,
      threshold: 0.7,
    });
    const review = buildSelfplayActionTypeDominanceReport([dominant], {
      minDecisions: 4,
      threshold: 0.7,
    });

    const justAboveCutoff = buildSelfplayActionTypeDominanceReport([dominant], {
      minDecisions: 4,
      threshold: 0.8332,
    });
    expect(justAboveCutoff.bySide.runner).toMatchObject({
      topShare: 0.833,
      status: "dominance_review_required",
    });
    expect(complete.status).toBe("complete");
    expect(complete.bySide.runner.topShare).toBe(0.25);
    expect(review.status).toBe("dominance_review_required");
    expect(review.bySide.runner).toMatchObject({
      topActionType: "gain_credit",
      topShare: 0.833,
      status: "dominance_review_required",
    });
    expect(review.findings).toContain("runner:gain_credit_share:0.833");
    expect(JSON.stringify({ complete, review })).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  });

  it("subclusters action-limit roots from the final forty actions", () => {
    const summary: AiSimulationSummary = {
      seed: "selfplay-action-limit-subcluster",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 5,
      turns: 3,
      finalAgendaPoints: { runner: 6, corp: 3 },
      finalStateHash: "fnv1a:selfplay-action-limit-subcluster",
      eventLogLength: 5,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "gain_credit", {
          selectedActionId: "runner-gain-1",
          reasonCode: "runner.semantic.basic_economy_draw",
          evidence: ["activeFundingNeed:false"],
          runnerPressureReadyTrue: true,
          runnerPressureReadyByTargetRemote: true,
        }),
        selfplayAction("runner", 2, "gain_credit", {
          selectedActionId: "runner-gain-2",
          reasonCode: "runner.semantic.basic_economy_draw",
          evidence: ["activeFundingNeed:false"],
          runnerPressureReadyTrue: true,
          runnerPressureReadyByTargetRemote: true,
        }),
        selfplayAction("runner", 3, "start_run", {
          selectedActionId: "run-rd",
          targetServerId: "rd",
          reasonCode: "runner.semantic.simple_hq_or_rnd_pressure",
        }),
        selfplayAction("runner", 4, "draw_card", {
          selectedActionId: "runner-draw",
          reasonCode: "runner.semantic.basic_economy_draw",
        }),
        selfplayAction("corp", 5, "gain_credit", {
          selectedActionId: "corp-gain",
          reasonCode: "corp.semantic.basic_economy_draw",
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };

    const subclusters = summarizeSelfplayActionLimitSubclusters([summary]);

    expect(subclusters.runner_late_gain_credit_without_funding_need).toBe(1);
    expect(subclusters.late_gain_credit_without_funding_need).toBe(0);
    expect(
      Object.values(subclusters).reduce((sum, count) => sum + count, 0),
    ).toBe(1);
    expect(JSON.stringify(subclusters)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  });

  it("keeps reserve and no-alternative gain-credit cases out of no-need subclusters", () => {
    const reserveSummary: AiSimulationSummary = {
      seed: "selfplay-action-limit-runner-reserve-subcluster",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 3,
      turns: 2,
      finalAgendaPoints: { runner: 3, corp: 3 },
      finalStateHash: "fnv1a:selfplay-action-limit-runner-reserve-subcluster",
      eventLogLength: 3,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "gain_credit", {
          selectedActionId: "runner-reserve-gain",
          reasonCode: "runner.semantic.basic_economy_draw",
          evidence: ["activeFundingNeed:false"],
          runnerEconomyTakenToReachRunReserve: true,
          runnerPressureReadyTrue: true,
          runnerPressureReadyByTargetRemote: true,
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };
    const noAlternativeSummary: AiSimulationSummary = {
      ...reserveSummary,
      seed: "selfplay-action-limit-runner-no-alternative-subcluster",
      finalStateHash:
        "fnv1a:selfplay-action-limit-runner-no-alternative-subcluster",
      actionSequence: [
        selfplayAction("runner", 1, "gain_credit", {
          selectedActionId: "runner-no-alternative-gain",
          reasonCode: "runner.semantic.basic_economy_draw",
          evidence: ["activeFundingNeed:false"],
        }),
      ],
    };
    const plausibleOnlySummary: AiSimulationSummary = {
      ...reserveSummary,
      seed: "selfplay-action-limit-runner-plausible-only-subcluster",
      finalStateHash:
        "fnv1a:selfplay-action-limit-runner-plausible-only-subcluster",
      actionSequence: [
        selfplayAction("runner", 1, "gain_credit", {
          selectedActionId: "runner-plausible-only-gain",
          reasonCode: "runner.semantic.basic_economy_draw",
          evidence: ["activeFundingNeed:false"],
          runnerEconomyChoicePlausible: true,
          runnerPressureReadyTrue: true,
          runnerPressureReadyByTargetRemote: true,
        }),
      ],
    };

    const subclusters = summarizeSelfplayActionLimitSubclusters([
      reserveSummary,
      noAlternativeSummary,
      plausibleOnlySummary,
    ]);

    expect(subclusters.runner_late_gain_credit_real_reserve).toBe(1);
    expect(subclusters.runner_late_gain_credit_no_safe_alternative).toBe(1);
    expect(subclusters.runner_late_gain_credit_without_funding_need).toBe(1);
  });

  it("splits corp gain-credit stalls by rez or scoreline alternative", () => {
    const reserveSummary: AiSimulationSummary = {
      seed: "selfplay-action-limit-corp-reserve-subcluster",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 3,
      turns: 2,
      finalAgendaPoints: { runner: 3, corp: 3 },
      finalStateHash: "fnv1a:selfplay-action-limit-corp-reserve-subcluster",
      eventLogLength: 3,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("corp", 1, "gain_credit", {
          selectedActionId: "corp-reserve-gain",
          reasonCode: "corp.semantic.basic_economy_draw",
          evidence: ["activeFundingNeed:false"],
          corpCreditsBelowCheapestRelevantRez: true,
          scoreActionsAvailable: 1,
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };
    const noNeedSummary: AiSimulationSummary = {
      ...reserveSummary,
      seed: "selfplay-action-limit-corp-no-need-subcluster",
      finalStateHash: "fnv1a:selfplay-action-limit-corp-no-need-subcluster",
      actionSequence: [
        selfplayAction("corp", 1, "gain_credit", {
          selectedActionId: "corp-no-need-gain",
          reasonCode: "corp.semantic.basic_economy_draw",
          evidence: ["activeFundingNeed:false"],
          scoreActionsAvailable: 1,
        }),
      ],
    };

    const subclusters = summarizeSelfplayActionLimitSubclusters([
      reserveSummary,
      noNeedSummary,
    ]);

    expect(
      subclusters.corp_late_gain_credit_real_rez_or_protection_reserve,
    ).toBe(1);
    expect(
      subclusters.corp_late_gain_credit_without_rez_score_protection_need,
    ).toBe(1);
  });

  it("does not treat run microsteps as stalls when access follows", () => {
    const summary: AiSimulationSummary = {
      seed: "selfplay-action-limit-run-microstep-subcluster",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 5,
      turns: 2,
      finalAgendaPoints: { runner: 4, corp: 3 },
      finalStateHash: "fnv1a:selfplay-action-limit-run-microstep-subcluster",
      eventLogLength: 5,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "start_run", {
          selectedActionId: "run-rd",
          targetServerId: "rd",
          reasonCode: "runner.semantic.simple_hq_or_rnd_pressure",
        }),
        selfplayAction("runner", 2, "continue_run", {
          selectedActionId: "continue-rd-1",
          reasonCode: "runner.semantic.simple_run_choice",
        }),
        selfplayAction("runner", 3, "continue_run", {
          selectedActionId: "continue-rd-2",
          reasonCode: "runner.semantic.simple_run_choice",
        }),
        selfplayAction("runner", 4, "access_card", {
          selectedActionId: "access-rd",
          reasonCode: "runner.semantic.access_trash_steal",
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };

    const subclusters = summarizeSelfplayActionLimitSubclusters([summary]);

    expect(subclusters.continue_chain_to_access).toBe(1);
    expect(subclusters.late_run_step_stall).toBe(0);
    expect(JSON.stringify(subclusters)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  });

  it("catches continue and jack-out loops without progress", () => {
    const continueLoop: AiSimulationSummary = {
      seed: "selfplay-action-limit-continue-loop-subcluster",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 5,
      turns: 2,
      finalAgendaPoints: { runner: 4, corp: 3 },
      finalStateHash: "fnv1a:selfplay-action-limit-continue-loop-subcluster",
      eventLogLength: 5,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "start_run", {
          selectedActionId: "run-rd-loop",
          targetServerId: "rd",
          reasonCode: "runner.semantic.simple_hq_or_rnd_pressure",
        }),
        selfplayAction("runner", 2, "continue_run", {
          selectedActionId: "continue-loop-1",
          reasonCode: "runner.semantic.simple_run_choice",
        }),
        selfplayAction("runner", 3, "continue_run", {
          selectedActionId: "continue-loop-2",
          reasonCode: "runner.semantic.simple_run_choice",
        }),
        selfplayAction("runner", 4, "continue_run", {
          selectedActionId: "continue-loop-3",
          reasonCode: "runner.semantic.simple_run_choice",
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };
    const jackOutLoop: AiSimulationSummary = {
      ...continueLoop,
      seed: "selfplay-action-limit-jackout-loop-subcluster",
      finalStateHash: "fnv1a:selfplay-action-limit-jackout-loop-subcluster",
      actionSequence: [
        selfplayAction("runner", 1, "jack_out", {
          selectedActionId: "jackout-loop-1",
          reasonCode: "runner.run.jack_out_safe_exit",
        }),
        selfplayAction("runner", 2, "jack_out", {
          selectedActionId: "jackout-loop-2",
          reasonCode: "runner.run.jack_out_safe_exit",
        }),
      ],
    };

    const subclusters = summarizeSelfplayActionLimitSubclusters([
      continueLoop,
      jackOutLoop,
    ]);

    expect(subclusters.continue_without_progress).toBe(1);
    expect(subclusters.jackout_loop).toBe(1);
    expect(subclusters.late_run_step_stall).toBe(0);
  });

  it("breaks mixed subcluster ties by the latest end-window evidence", () => {
    const summary: AiSimulationSummary = {
      seed: "selfplay-action-limit-terminal-tie-subcluster",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 4,
      turns: 2,
      finalAgendaPoints: { runner: 4, corp: 3 },
      finalStateHash: "fnv1a:selfplay-action-limit-terminal-tie-subcluster",
      eventLogLength: 4,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "gain_credit", {
          selectedActionId: "reserve-credit-1",
          reasonCode: "runner.semantic.basic_economy_draw",
          evidence: ["activeFundingNeed:false"],
          runnerEconomyTakenToReachRunReserve: true,
        }),
        selfplayAction("runner", 2, "gain_credit", {
          selectedActionId: "reserve-credit-2",
          reasonCode: "runner.semantic.basic_economy_draw",
          evidence: ["activeFundingNeed:false"],
          runnerEconomyTakenToReachRunReserve: true,
        }),
        selfplayAction("runner", 3, "draw_card", {
          selectedActionId: "late-draw-1",
          reasonCode: "runner.semantic.basic_economy_draw",
        }),
        selfplayAction("runner", 4, "draw_card", {
          selectedActionId: "late-draw-2",
          reasonCode: "runner.semantic.basic_economy_draw",
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };

    const subclusters = summarizeSelfplayActionLimitSubclusters([summary]);

    expect(subclusters.late_draw_without_coverage_or_hand_goal).toBe(1);
    expect(subclusters.runner_late_gain_credit_real_reserve).toBe(0);
    expect(subclusters.mixed_unknown).toBe(0);
  });

  it("keeps late draws with coverage gaps out of no-goal draw subclusters", () => {
    const summary: AiSimulationSummary = {
      seed: "selfplay-action-limit-coverage-draw-subcluster",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 2,
      turns: 2,
      finalAgendaPoints: { runner: 4, corp: 3 },
      finalStateHash: "fnv1a:selfplay-action-limit-coverage-draw-subcluster",
      eventLogLength: 2,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "draw_card", {
          selectedActionId: "coverage-draw",
          reasonCode: "runner.semantic.basic_economy_draw",
          runnerSetupMissingCoverageTypes: ["wall"],
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };

    const subclusters = summarizeSelfplayActionLimitSubclusters([summary]);

    expect(subclusters.late_draw_for_coverage_or_hand_goal).toBe(1);
    expect(subclusters.late_draw_without_coverage_or_hand_goal).toBe(0);
  });

  it("keeps the pair A late no-goal draw regression separate from coverage draws", () => {
    const pairANoGoalDraw: AiSimulationSummary = {
      seed: "pair-a-ai-benchmark-tuning-006-late-no-goal-draw",
      terminationKind: "action_limit",
      winner: "action_limit_reached",
      actions: 4,
      turns: 2,
      finalAgendaPoints: { runner: 2, corp: 0 },
      finalStateHash: "fnv1a:pair-a-ai-benchmark-tuning-006-late-no-goal-draw",
      eventLogLength: 4,
      replayOk: true,
      replayErrors: [],
      actionSequence: [
        selfplayAction("runner", 1, "draw_card", {
          selectedActionId: "pair-a-no-goal-draw-1",
          reasonCode: "runner.semantic.basic_economy_draw",
          planKind: "basic_economy_draw",
        }),
        selfplayAction("runner", 2, "draw_card", {
          selectedActionId: "pair-a-no-goal-draw-2",
          reasonCode: "runner.semantic.basic_economy_draw",
          planKind: "basic_economy_draw",
        }),
      ],
      errors: [],
      cardPoolVersion: "0.99.0",
      metrics: selfplayMetricsFixture(),
    };
    const pairACoverageDraw: AiSimulationSummary = {
      ...pairANoGoalDraw,
      seed: "pair-a-ai-benchmark-tuning-008-coverage-draw",
      finalAgendaPoints: { runner: 5, corp: 2 },
      finalStateHash: "fnv1a:pair-a-ai-benchmark-tuning-008-coverage-draw",
      actionSequence: [
        selfplayAction("runner", 1, "draw_card", {
          selectedActionId: "pair-a-coverage-draw",
          reasonCode: "runner.semantic.basic_economy_draw",
          planKind: "runner.obtain_breaker_coverage",
          runnerSetupMissingCoverageTypes: ["special"],
        }),
      ],
    };

    const subclusters = summarizeSelfplayActionLimitSubclusters([
      pairANoGoalDraw,
      pairACoverageDraw,
    ]);

    expect(subclusters.late_draw_without_coverage_or_hand_goal).toBe(1);
    expect(subclusters.late_draw_for_coverage_or_hand_goal).toBe(1);
    expect(subclusters.mixed_unknown).toBe(0);
    expect(JSON.stringify(subclusters)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|fullGameState|AIInput|DecisionDebug/i,
    );
  });
});

function selfplayAction(
  side: AiSimulationSummary["actionSequence"][number]["side"],
  stateVersionBefore: number,
  actionType: AiSimulationSummary["actionSequence"][number]["actionType"],
  overrides: Partial<AiSimulationSummary["actionSequence"][number]> = {},
): AiSimulationSummary["actionSequence"][number] {
  return {
    ...overrides,
    side,
    stateVersionBefore,
    actionType,
    reasonCode: overrides.reasonCode ?? `${side}.synthetic`,
    explanation: overrides.explanation ?? "Synthetic selfplay action.",
    confidence: overrides.confidence ?? 0.5,
    evidence: overrides.evidence ?? [],
    fallbackUsed: overrides.fallbackUsed ?? false,
    timeoutUsed: overrides.timeoutUsed ?? false,
    qualityTags: overrides.qualityTags ?? [],
    stateHashAfter: overrides.stateHashAfter ?? `fnv1a:${stateVersionBefore}`,
  };
}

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

function selfplayMetricsFixture(): AiSimulationSummary["metrics"] {
  return {
    illegalActions: 0,
    runtimeFailures: 0,
    fallbackRate: 0,
    timeoutRate: 0,
    reasonCodeCoverage: [],
    actionTypeCoverage: [],
    roleCoverage: [],
    progressScore: 0,
    holdout: false,
    doctrine: {
      nakedAgendaInstalls: 0,
      agendaFloodExposure: 0,
      scoreWindowMissed: 0,
      remoteOverbuild: 0,
      economyStall: 0,
      repeatedLowValueCentralRun: 0,
      rigStall: 0,
      assetTrashNeglect: 0,
    },
  };
}

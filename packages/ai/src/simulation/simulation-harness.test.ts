import { isDeepStrictEqual } from "node:util";
import type { AiDecisionInput, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createAiGameSimulator } from "./ai-game-simulator";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildRealEngineDecisionCorpusScenarios } from "../evaluation/real-engine-decision-corpus-fixtures";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { simulateAiGame, summarizeDoctrineQualityMetrics } from "../simulation";
import { extractAiSelfplayDecisionPoints } from "./selfplay-trace-mining";
import { getStrategicIntentMemorySnapshot } from "../strategic-intent-memory";

describe("AI simulation harness", () => {
  it("samples replays deterministically without changing play or its score", () => {
    const config = { matchId: "fixed", maxActions: 4, seed: "audit-0" };
    const skipped = simulateAiGame(config);
    const checked = simulateAiGame({ ...config, replayPolicy: "always" });
    expect(skipped.replayOk).toBeNull();
    expect(skipped.replayErrors).toEqual([]);
    expect(checked.replayOk).toBe(true);
    expect(skipped.finalStateHash).toBe(checked.finalStateHash);
    expect(skipped.metrics.progressScore).toBe(skipped.actions);
    expect(skipped.metrics).toEqual(checked.metrics);
    expect(simulateAiGame({ ...config, seed: "audit-87" }).replayOk).toBe(true);
  });

  it.each(["completion", "abort"] as const)(
    "isolates runtime memory on simulation %s",
    (ending) => {
      const scenarios = buildRealEngineDecisionCorpusScenarios();
      const liveFixtures = [
        ["isolation-live-runner", "runner_real_safe_hq_access"],
        ["isolation-live-corp", "corp_real_advance_not_score_yet"],
      ] as const;
      const liveInputs = liveFixtures.map(([matchId, scenarioId]) => {
        const fixture = scenarios.find(
          (entry) => entry.scenarioId === scenarioId,
        );
        if (!fixture) throw new Error(`Missing fixture: ${scenarioId}`);
        return {
          ...fixture.input,
          matchId,
          decisionId: `${matchId}:${fixture.input.playerView.stateVersion}:${fixture.input.side}`,
        };
      });
      const readLiveMemory = () =>
        liveInputs.map((input) => ({
          portfolio: residentPlanPortfolioSnapshot(input),
          intent: structuredClone(getStrategicIntentMemorySnapshot(input)),
        }));
      const simulationInputs = new Map<Side, AiDecisionInput>();
      const failure = new Error("synthetic simulation abort");
      let observedSimulationPortfolio = false;
      const maxActions = 12;
      try {
        for (const input of liveInputs) chooseAiAction(input);
        const before = readLiveMemory();
        for (const { portfolio, intent } of before) {
          expect(portfolio?.turnPlanExecutionLease).toBeDefined();
          expect(intent).toBeDefined();
        }

        const run = () =>
          simulateAiGame({
            replayPolicy: "always",
            seed: "simulation-runtime-isolation",
            matchId: liveFixtures[0][0],
            maxActions,
            testOnlyDecisionCheckpointCapture: {
              actionIndices: Array.from({ length: maxActions }, (_, i) => i),
              capture({ input }) {
                simulationInputs.set(input.side, input);
                if (residentPlanPortfolioSnapshot(input)) {
                  observedSimulationPortfolio = true;
                  if (ending === "abort") throw failure;
                }
              },
            },
          });

        if (ending === "abort") expect(run).toThrow(failure);
        else expect(run()).toMatchObject({ replayOk: true, errors: [] });
        expect(observedSimulationPortfolio).toBe(true);
        expect(
          isDeepStrictEqual(readLiveMemory(), before),
          "unrelated live portfolios and strategic intent must remain unchanged",
        ).toBe(true);
        for (const input of simulationInputs.values()) {
          expect(residentPlanPortfolioSnapshot(input)).toBeUndefined();
          expect(getStrategicIntentMemorySnapshot(input)).toBeUndefined();
        }
      } finally {
        for (const [matchId] of liveFixtures) releaseAiMatchRuntime(matchId);
        for (const input of simulationInputs.values()) {
          releaseAiMatchRuntime(input.decisionId.split(":")[0]!);
        }
      }
    },
  );

  it("keeps the seed out of the full actor input and binds the real match in traces", () => {
    const seed = "private-simulation-seed/with spaces:777";
    function record(value: string, matchId?: string) {
      const ids = new Set<string>();
      const summary = simulateAiGame({
        replayPolicy: "always",
        seed: value,
        ...(matchId === undefined ? {} : { matchId }),
        maxActions: 3,
        testOnlyDecisionCheckpointCapture: {
          actionIndices: [0, 1, 2],
          capture({ input, state }) {
            expect(state.seed).toBe(value);
            expect(input.matchId).toBe(state.matchId);
            expect(JSON.stringify(input)).not.toContain(value);
            expect(input.matchId).not.toContain("private-simulation-seed");
            ids.add(state.matchId);
          },
        },
      });
      expect(summary.errors).toEqual([]);
      expect(summary.replayOk).toBe(true);
      expect(ids.size).toBe(1);
      const [id] = ids;
      const points = extractAiSelfplayDecisionPoints([summary]);
      expect(points).toHaveLength(3);
      expect(points.every((point) => point.matchId === id)).toBe(true);
      return { id, hash: summary.finalStateHash };
    }

    const generated = record(seed);
    expect(record(seed)).toEqual(generated);
    expect(record(seed, generated.id)).toEqual(generated);
    expect(record(seed.replace("/", "?")).id).not.toBe(generated.id);
    expect(record(seed, "selfplay:" + seed)).toEqual(generated);
    expect(record(seed, seed)).toEqual(generated);
    expect(record(seed, "independent-match").id).toBe("independent-match");
  });

  it("can resubmit a generated ID even when it contains a short seed by chance", () => {
    const config = { seed: "ai", maxActions: 1 };
    const first = simulateAiGame({ ...config, replayPolicy: "always" });
    if (!first.matchId) throw Error("missing generated ID");
    const repeated = simulateAiGame({ replayPolicy: "always", ...config, matchId: first.matchId });
    expect(repeated.matchId).toBe(first.matchId);
    expect(repeated.finalStateHash).toBe(first.finalStateHash);
    expect(repeated.replayOk).toBe(true);
  });

  it("captures defensive exact-state copies before requested selfplay decisions", () => {
    const captures: Array<{ actionIndex: number; stateVersion: number }> = [];
    const result = simulateAiGame({
      replayPolicy: "always",
      seed: "ai-sim-checkpoint-capture",
      maxActions: 3,
      testOnlyDecisionCheckpointCapture: {
        actionIndices: [1],
        capture: (snapshot) => {
          captures.push({
            actionIndex: snapshot.actionIndex,
            stateVersion: snapshot.state.stateVersion,
          });
          snapshot.state.stateVersion = 999;
          snapshot.input.legalActions.splice(0);
        },
      },
    });

    expect(captures).toEqual([{ actionIndex: 1, stateVersion: 1 }]);
    expect(result.actions).toBe(3);
    expect(result.terminationKind).toBe("action_limit");
    expect(result.winner).toBe("action_limit_reached");
    expect(result.errors).toEqual([]);
  });

  it("selects checkpoints before cloning and preserves play when snapshots are mutated", () => {
    const config = { seed: "window-checkpoint", maxActions: 5, replayPolicy: "always" } as const;
    const baseline = simulateAiGame(config);
    const visited: number[] = [];
    const captured: number[] = [];
    const observed = simulateAiGame({
      ...config,
      testOnlyDecisionCheckpointCapture: {
        select: ({ actionIndex, stateVersion }) => {
          visited.push(actionIndex);
          return stateVersion === 2;
        },
        captureOnFailure: true,
        capture: ({ actionIndex, state, input }) => {
          captured.push(actionIndex);
          state.eventLog.length = 0;
          input.legalActions.length = 0;
        },
      },
    });
    expect(visited).toEqual([0, 1, 2, 3, 4]);
    expect(captured).toEqual([2]);
    expect(observed.actionSequence).toEqual(baseline.actionSequence);
    expect(observed.finalStateHash).toBe(baseline.finalStateHash);
    expect(observed.replayOk).toBe(true);
  });

  it.each([false, true])("captures a rejected decision exactly once (already selected: %s)", (selected) => {
    const simulator = createAiGameSimulator({
      chooseDecisionForSimulation() {
        return {
          actionId: "not-an-offered-action",
          reasonCode: "test.rejected",
          explanation: "Rejected decision",
          consideredActionIds: [],
          fallbackUsed: false,
        };
      },
      simulationSideUsesSemanticRuntime: () => true,
      runnerHandUseDiagnosticsForSimulationAction: () => ({}),
      runnerReserveDiagnosticsForSimulationAction: () => ({}),
      runnerCentralPressureDiagnosticsForSimulationAction: () => ({}),
      runnerBreakerCoverageDiagnosticsForSimulationAction: () => ({}),
      runnerEconomySetupDiagnosticsForSimulationAction: () => ({}),
      tagPunishWindowDiagnosticsForSimulationAction: () => ({}),
      corpFutureRunIceDiagnosticsForSimulationAction: () => ({}),
      qualityTagsForAction: () => [],
    });
    const versions: number[] = [];
    const failed = simulator.simulateAiGame({
      seed: "capture-rejection",
      maxActions: 1,
      testOnlyDecisionCheckpointCapture: {
        select: () => selected,
        captureOnFailure: true,
        capture: ({ state }) => versions.push(state.stateVersion),
      },
    });
    expect(failed.terminationKind).toBe("runtime_failure");
    expect(failed.runtimeFailures).toHaveLength(1);
    expect(versions).toEqual([failed.runtimeFailures![0]!.stateVersion]);
    expect(failed.errors).toHaveLength(1);
  });

  it("classifies a technical abort as a runtime failure instead of an action limit", () => {
    const result = simulateAiGame({
      replayPolicy: "always",
      seed: "ai-sim-invalid-deck-support",
      runnerDeck: {
        id: "invalid-runtime-deck",
        name: "Invalid runtime deck",
        side: "runner",
        identity: 587,
        cards: [{ id: "missing-card", quantity: 1 }],
      } as never,
    });

    expect(result.terminationKind).toBe("runtime_failure");
    expect(result.winner).toBe("runtime_failure");
    expect(result.actions).toBe(0);
    expect(result.metrics).toMatchObject({ illegalActions: 0, runtimeFailures: 1 });
    expect(result.runtimeFailures).toEqual([
      expect.objectContaining({
        code: "simulation_deck_support_invalid",
      }),
    ]);
  });

  it("runs deterministic AI-vs-AI simulations and replays the event log", () => {
    const first = simulateAiGame({ replayPolicy: "always", seed: "ai-sim-golden", maxActions: 80 });
    const second = simulateAiGame({ replayPolicy: "always", seed: "ai-sim-golden", maxActions: 80 });

    expect(first.finalStateHash).toBe(second.finalStateHash);
    expect(first.actionSequence).toEqual(second.actionSequence);
    expect(first.errors).toEqual([]);
    expect(first.replayOk).toBe(true);
    expect(first.finalStateHash).toMatch(/^fnv1a:/);
    expect(
      first.actionSequence.every((entry) => Array.isArray(entry.qualityTags)),
    ).toBe(true);
    expect(first.metrics.doctrine).toEqual(
      summarizeDoctrineQualityMetrics(first.actionSequence),
    );
    expect(JSON.stringify(first)).not.toContain("cardInstances");
    expect(JSON.stringify(first)).not.toContain("sessionToken");
  }, 60_000);

  it("exercises distinct live trajectories instead of relying on one golden seed", () => {
    const summaries = [
      "ai-sim-realism-a",
      "ai-sim-realism-b",
      "ai-sim-realism-c",
    ].map((seed) => simulateAiGame({ replayPolicy: "always", seed, maxActions: 40 }));

    for (const summary of summaries) {
      expect(summary.errors, summary.seed).toEqual([]);
      expect(summary.replayOk, summary.seed).toBe(true);
      expect(summary.actionSequence.length, summary.seed).toBeGreaterThan(10);
      expect(
        new Set(summary.actionSequence.map((entry) => entry.side)),
        summary.seed,
      ).toEqual(new Set(["corp", "runner"]));
    }
    expect(
      new Set(summaries.map((summary) => summary.finalStateHash)).size,
    ).toBe(summaries.length);
  }, 60_000);

  it("summarizes doctrine quality error classes from redaction-safe action tags", () => {
    const metrics = summarizeDoctrineQualityMetrics([
      {
        side: "corp",
        stateVersionBefore: 1,
        actionType: "install_card",
        reasonCode: "corp.plan.build_scoring_remote",
        explanation: "metric fixture",
        confidence: 0.7,
        evidence: [],
        fallbackUsed: false,
        timeoutUsed: false,
        targetServerId: "new_remote",
        qualityTags: ["agenda_flood_exposure", "naked_agenda_install"],
        stateHashAfter: "fnv1a:metric001",
      },
      {
        side: "runner",
        stateVersionBefore: 2,
        actionType: "start_run",
        runnerRunStarted: true,
        reasonCode: "runner.plan.pressure_rnd",
        explanation: "metric fixture",
        confidence: 0.7,
        evidence: [],
        fallbackUsed: false,
        timeoutUsed: false,
        targetServerId: "rd",
        qualityTags: ["rig_stall"],
        stateHashAfter: "fnv1a:metric002",
      },
      {
        side: "runner",
        stateVersionBefore: 3,
        actionType: "play_event",
        runnerRunStarted: true,
        reasonCode: "runner.plan.pressure_rnd",
        explanation: "metric fixture",
        confidence: 0.7,
        evidence: [],
        fallbackUsed: false,
        timeoutUsed: false,
        targetServerId: "rd",
        qualityTags: ["asset_trash_neglect"],
        stateHashAfter: "fnv1a:metric003",
      },
    ]);

    expect(metrics).toMatchObject({
      nakedAgendaInstalls: 1,
      agendaFloodExposure: 1,
      repeatedLowValueCentralRun: 1,
      rigStall: 1,
      assetTrashNeglect: 1,
    });
    expect(JSON.stringify(metrics)).not.toMatch(
      /cardInstances|privatePayload|simple_agenda|simple_run_event/,
    );
  });
});

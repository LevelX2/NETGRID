import { sortedUnique } from "../runtime/collection";
import { roundNumber as round } from "../runtime/number-rounding";
import type { AiSimulationConfig } from "./ai-simulation-config";
import type { AiSimulationSummary } from "./ai-simulation-summary";
import type { AiSoakResult } from "./quality-metrics";
import { SOAK_SEEDS } from "./soak-seed-data";

export type AiSoakConfig = Pick<
  AiSimulationConfig,
  | "runnerDeckId"
  | "corpDeckId"
  | "agendaPointsToWin"
  | "maxActions"
  | "runnerDifficulty"
  | "corpDifficulty"
>;

export type AiSoakRunnerDependencies = {
  simulateAiGame: (config?: AiSimulationConfig) => AiSimulationSummary;
};

export function createAiSoakRunner(dependencies: AiSoakRunnerDependencies): {
  simulateAiSoak: (config?: AiSoakConfig) => AiSoakResult;
} {
  function simulateAiSoak(config: AiSoakConfig = {}): AiSoakResult {
    const difficultyPairs =
      config.runnerDifficulty !== undefined &&
      config.corpDifficulty !== undefined
        ? [
            {
              runnerDifficulty: config.runnerDifficulty,
              corpDifficulty: config.corpDifficulty,
            },
          ]
        : SOAK_SEEDS.matrix.difficulties.map((difficulty) => ({
            runnerDifficulty: config.runnerDifficulty ?? difficulty,
            corpDifficulty: config.corpDifficulty ?? difficulty,
          }));
    const seeds = [...SOAK_SEEDS.tuningSeeds, ...SOAK_SEEDS.holdoutSeeds];
    const summaries = seeds.flatMap((seed) =>
      difficultyPairs.map((difficulties) =>
        dependencies.simulateAiGame({
          seed,
          runnerDeckId: config.runnerDeckId ?? SOAK_SEEDS.matrix.runnerDeckId,
          corpDeckId: config.corpDeckId ?? SOAK_SEEDS.matrix.corpDeckId,
          agendaPointsToWin:
            config.agendaPointsToWin ?? SOAK_SEEDS.matrix.agendaPointsToWin,
          maxActions: config.maxActions ?? SOAK_SEEDS.matrix.maxActions,
          runnerDifficulty: difficulties.runnerDifficulty,
          corpDifficulty: difficulties.corpDifficulty,
        }),
      ),
    );
    const totalActions =
      summaries.reduce(
        (sum, summary) => sum + summary.actionSequence.length,
        0,
      ) || 1;
    const fallbacks = summaries.reduce(
      (sum, summary) =>
        sum +
        summary.actionSequence.filter((entry) => entry.fallbackUsed).length,
      0,
    );
    const timeouts = summaries.reduce(
      (sum, summary) =>
        sum +
        summary.actionSequence.filter((entry) => entry.timeoutUsed).length,
      0,
    );
    return {
      summaries,
      aggregate: {
        seeds: new Set(seeds).size,
        games: summaries.length,
        illegalActions: summaries.reduce(
          (sum, summary) => sum + summary.metrics.illegalActions,
          0,
        ),
        runtimeFailures: summaries.reduce(
          (sum, summary) => sum + summary.metrics.runtimeFailures,
          0,
        ),
        replayFailures: summaries.filter((summary) => summary.replayOk === false).length,
        fallbackRate: round(fallbacks / totalActions),
        timeoutRate: round(timeouts / totalActions),
        reasonCodeCoverage: sortedUnique(
          summaries.flatMap((summary) => summary.metrics.reasonCodeCoverage),
        ),
        actionTypeCoverage: sortedUnique(
          summaries.flatMap((summary) => summary.metrics.actionTypeCoverage),
        ),
        holdoutSeeds: SOAK_SEEDS.holdoutSeeds,
      },
    };
  }

  return { simulateAiSoak };
}

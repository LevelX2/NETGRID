import {
  localPerformanceTarget,
  recordPerformance,
  reportPerformanceFailure,
  type PerformancePurpose,
} from "../deck-performance-local";
import type { PerformanceGame } from "../deck-performance";
import type { AiSimulationConfig } from "./ai-simulation-config";

export function simulationPerformanceSink(config: AiSimulationConfig) {
  if (config.deckPerformance !== undefined) return config.deckPerformance;
  // No hypothetical branches, test fixtures or private training studies.
  if (
    config.corpStrategyExperiment ||
    config.corpProjectTrial ||
    config.corpScoreTrial ||
    config.corpOrderTrial ||
    config.corpStudyCapture ||
    config.corpStrategyCapture ||
    config.corpPositionCapture ||
    config.corpDeckPreparationCapture ||
    config.corpTurnTrial ||
    config.corpDefenseTrial
  )
    return;
  try {
    const target = localPerformanceTarget();
    if (!target) return;
    let purpose: PerformancePurpose = "selfplay";
    const requested = process.env.NETGRID_DECK_PERFORMANCE;
    if (
      config.runnerControllerMode === "random_legal_bot" ||
      config.corpControllerMode === "random_legal_bot" ||
      config.aiDecisionRuntimeOptions ||
      config.testOnlyDecisionCheckpointCapture
    )
      purpose = "diagnostic";
    else if (
      requested === "training" ||
      requested === "reference" ||
      requested === "diagnostic"
    )
      purpose = requested;
    else if (config.diagnosticAppliedActionCapture) purpose = "diagnostic";
    return (game: PerformanceGame) => {
      try {
        recordPerformance(target.path, game, {
          source: "simulation",
          purpose,
          revision: target.revision,
          ...(target.buildNumber ? { buildNumber: target.buildNumber } : {}),
        });
      } catch (error) {
        reportPerformanceFailure(error);
      }
    };
  } catch (error) {
    reportPerformanceFailure(error);
    return;
  }
}

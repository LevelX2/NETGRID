export type {
  AiBenchmarkDeckSlotResult,
  AiMatchProgressionBenchmarkResult,
  AiMatchProgressionBenchmarkSuiteResult,
  AiMatchProgressionMetrics,
  AiMatchProgressionProfileComparison,
} from "./simulation/ai-match-progression-types";
export {
  evaluateCorpTurn,
  type CorpTurnInput,
  type CorpTurnRoute,
  type CorpTurnTrial,
} from "./plans/corp-turn-evaluation";
export {
  evaluateDefenseTurn,
  type CorpDefenseInput,
  type CorpDefenseTrial,
} from "./plans/corp-defense-turn-evaluation";
export { CorpTurnUnavailable } from "./simulation/corp-opening-projection";
export type { AiSimulationConfig } from "./simulation/ai-simulation-config";
export type { CorpPositionBatch } from "./simulation/corp-position-recorder";
export { prepareRunnerHandLimitStudy } from "./simulation/runner-hand-limit-study";
export {
  prepareCorpDeck,
  type CorpDeckPreparation,
} from "./simulation/corp-deck-preparation";
export type { CorpStudyBatch } from "./simulation/corp-agenda-recorder";
export { compareCorpProjectTurns } from "./simulation/corp-project-turns";
export type {
  CorpStrategicInput,
  CorpStrategicEvaluator,
  CorpStrategyExperiment,
} from "./plans/corp-strategy-choice";
export {
  evaluateDeterministicCorpStrategy,
  explainCorpStrategy,
  CORP_STRATEGY_RULE,
} from "./plans/corp-strategy-evaluation";
export type { CorpStrategicOffer } from "./plans/corp-strategic-offers";
export { maestroPlanCompetition } from "./runtime/maestro";
export type { CorpStrategyBatch } from "./simulation/corp-strategy-recorder";
export {
  explainCorpDecisions,
  type CorpDecisionExplanation,
} from "./simulation/corp-decision-explanation";
export { explainCreditVsProtectionDraw } from "./simulation/corp-credit-vs-protection-draw";
export { compareCorpFirstClick } from "./simulation/corp-first-click-comparison";
export { assessOpeningVariation } from "./simulation/corp-opening-variation";
export { explainProtectionDrawCopyBound } from "./simulation/corp-protection-draw-copy-bound";
export type { CorpPlanOffer } from "./simulation/corp-plan-offer-contract";
export type { CorpReviewedDeckAdvice } from "./simulation/corp-offer-deck";
export {
  evaluateCorpAllocation,
  type CorpAllocationEvaluator,
  type CorpAllocationInput,
  type CorpAllocationValues,
} from "./plans/corp-allocation-evaluation";
export {
  confirmCorpStudyGame,
  mergeCorpStudySeries,
  type CorpStudyRecord,
  type CorpStudyStart,
} from "./simulation/corp-study-series";
export type {
  AiSimulationSummary,
  AiSimulationTerminationKind,
} from "./simulation/ai-simulation-summary";
export {
  benchmarkDeckFromFrozenLocalSnapshot,
  benchmarkDeckFromSnapshot,
} from "./simulation/benchmark-deck-snapshot-resolver";
export { benchmarkDeckFromLocalEditableDeck } from "./simulation/benchmark-local-editable-deck-resolver";
export { buildSemanticRuntimeWhyCoverageReportFromSimulationSummaries } from "./simulation/selfplay-why-coverage";
export { summarizeActionCapacityBaselineMetrics } from "./simulation/action-capacity-baseline-metrics";
export type { ActionCapacityBaselineMetrics } from "./simulation/action-capacity-baseline-metrics";
export { summarizeRunnerActionValuationBaselineMetrics } from "./simulation/runner-action-valuation-baseline-metrics";
export type { RunnerActionValuationBaselineMetrics } from "./simulation/runner-action-valuation-baseline-metrics";
export { buildSelfplayActionTypeDominanceReport } from "./simulation/selfplay-action-type-dominance";
export type {
  AiSelfplayActionTypeDominanceBucket,
  AiSelfplayActionTypeDominanceReport,
  AiSelfplayActionTypeDominanceRow,
  AiSelfplayActionTypeDominanceStatus,
} from "./simulation/selfplay-action-type-dominance";
export type {
  SimulationBenchmarkProfile,
  SimulationBenchmarkProfileId,
  SimulationControllerMode,
} from "./simulation/simulation-types";
export {
  runAiSelfplayTraceMining,
  runDoctrineQualityBenchmark,
  runMatchProgressionBenchmark,
  runMatchProgressionBenchmarkSuite,
  runSimulationLeague,
  simulateAiGame,
  simulateAiSoak,
  summarizeMatchProgressionMetrics,
} from "./ai-simulation-public-entrypoints";
export { formatDoctrineQualityCaseAnalysisReport } from "./reports/simulation-report-formatters";
export { listMatchProgressionBenchmarkDeckSlots } from "./simulation/benchmark-deck-slot-list";
export {
  compareAiBehaviorBaselines,
  createAiBehaviorBaseline,
  createAiBehaviorBaselineSlotResult,
  evaluateAiBehaviorBaselineGate,
  formatAiBehaviorBaselineReport,
} from "./simulation/ai-behavior-baseline";
export type {
  AiBehaviorBaselineComparison,
  AiBehaviorBaselineConfig,
  AiBehaviorBaselineGame,
  AiBehaviorBaselineGate,
  AiBehaviorBaselineMetrics,
  AiBehaviorBaselineResult,
  AiBehaviorBaselineSlotDescriptor,
  AiBehaviorBaselineSlotInput,
  AiBehaviorBaselineSlotResult,
} from "./simulation/ai-behavior-baseline";
export type {
  AiBenchmarkCorpArchetype,
  AiBenchmarkDeckReference,
  AiBenchmarkDeckSlotDefinition,
  AiBenchmarkDeckSlotStatus,
  AiBenchmarkDeckSlotType,
  AiBenchmarkLocalEditableDeckResult,
  AiBenchmarkRunnerArchetype,
  AiBenchmarkSnapshotDeck,
  AiLocalBenchmarkDeckClassification,
} from "./simulation/benchmark-deck-types";
export {
  evaluateDoctrineQualityGate,
  formatAiSelfplayTraceMiningReport,
  formatDoctrineQualityBenchmarkReport,
  formatMatchProgressionBenchmarkReport,
  formatMatchProgressionBenchmarkSuiteReport,
} from "./simulation/benchmark-reports";
export type {
  AiDoctrineQualityBenchmarkConfig,
  AiDoctrineQualityBenchmarkResult,
} from "./simulation/doctrine-quality-benchmark-types";
export {
  analyzeDoctrineQualityCases,
  summarizeDoctrineQualityMetrics,
} from "./simulation/doctrine-quality-tags";
export type {
  AiDoctrineQualityCaseAnalysis,
  AiDoctrineQualityCaseExample,
  AiDoctrineQualityDelta,
  AiDoctrineQualityGateResult,
  AiDoctrineQualityGateThresholds,
  AiDoctrineQualityMetricName,
  AiDoctrineQualityMetrics,
} from "./simulation/doctrine-quality-tags";
export type {
  AiQualityMetrics,
  AiSoakResult,
} from "./simulation/quality-metrics";
export type { AiSoakConfig } from "./simulation/ai-soak-runner";
export { detectAiSelfplaySuspiciousDecisions } from "./simulation/selfplay-trace-mining";
export type {
  AiSelfplayActionLimitClusterId,
  AiSelfplayActionLimitSubclusterId,
  AiSelfplaySuspicionSeverity,
  AiSelfplaySuspiciousDecision,
  AiSelfplayTraceMiningConfig,
  AiSelfplayTraceMiningDetectorId,
  AiSelfplayTraceMiningDetectorOptions,
  AiSelfplayTraceMiningResult,
} from "./simulation/selfplay-trace-mining";
export { assertAiInputIsSideSafe } from "./simulation/side-safe-input";
export { listCurrentBenchmarkProfiles } from "./simulation/benchmark-profile-data";
export { evaluateSimulationQualityGate } from "./simulation/simulation-quality-gate";
export type {
  AiSimulationLeagueConfig,
  AiSimulationLeagueResult,
  AiSimulationQualityGateResult,
  AiSimulationRunResult,
} from "./simulation/simulation-quality-gate";

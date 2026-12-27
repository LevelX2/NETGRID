import {
  type AiDecision,
  type AiDecisionInput,
  type CorpPunishRouteQuoteRequest,
  type CorpPunishRouteQuoteResult,
  type EngineRandomizedIceInstallSelectionQuoteResult,
  type EngineRandomizedIceInstallSelectionRequest,
  type EngineRandomizedTurnPlanSelectionQuoteResult,
  type EngineRandomizedTurnPlanSelectionRequest,
  type EngineRandomizedTraceBidSelectionQuoteResult,
  type EngineRandomizedTraceBidSelectionRequest,
} from "@netgrid/shared";

export type AiDecisionRuntimeOptions = {
  /** Private observation of Development discovery. No selection authority. */
  runnerHandLimitProbe?: import("../runner/hand-development/hand-limit-access").HandLimitProbe;
  /** One decision of the opt-in Maestro planner or a simulator comparison. */
  corpStrategyRequest?: import("../plans/corp-strategy-choice").CorpStrategyRequest;
  corpScoreReview?: import("../plans/corp-score-continuation").ScoreReview;
  corpProjectTrial?: import("../plans/corp-project-comparison").CorpProjectTrial;
  corpProtectionOrder?: import("../plans/corp-protection-order").CorpDefenseOrderTrial;
  /** Decision-local Corp discovery and observation. Never supplied to the Runner. */
  corpAgendaProbe?: import("../plans/corp-agenda-probe").CorpAgendaProbe;
  persistTacticalPlanMemory?: boolean;
  /**
   * Explicit comparison/diagnostic gate. Productive Corp decisions default to
   * `cutover`; `legacy_compare` keeps the former scheduler winner and lets the
   * TurnPlanner observe it without action-by-action fallback.
   */
  corpTurnPlannerMode?: "cutover" | "legacy_compare";
  /**
   * Explicit Runner comparison/diagnostic gate. Productive Runner decisions
   * default to `cutover`; `legacy_compare` keeps the former scheduler winner
   * while emitting the same complete planner diagnostics.
   */
  runnerTurnPlannerMode?: "cutover" | "legacy_compare";
  /** Opt-in control for the Runner central access variation pilot. */
  runnerCentralAccessVariation?: boolean;
  quoteCorpPunishRoute?: (
    request: CorpPunishRouteQuoteRequest,
  ) => CorpPunishRouteQuoteResult;
  quoteRandomizedIceInstallSelection?: (
    request: EngineRandomizedIceInstallSelectionRequest,
  ) => EngineRandomizedIceInstallSelectionQuoteResult;
  quoteRandomizedTurnPlanSelection?: (
    request: EngineRandomizedTurnPlanSelectionRequest,
  ) => EngineRandomizedTurnPlanSelectionQuoteResult;
  quoteRandomizedTraceBidSelection?: (
    request: EngineRandomizedTraceBidSelectionRequest,
  ) => EngineRandomizedTraceBidSelectionQuoteResult;
  practicalMicroRuntime?: PracticalMicroRuntimeOptions;
  practicalTacticOverlay?: PracticalTacticOverlayOptions;
};

export type PracticalMicroRuntimeMode = "off" | "compare" | "apply";

export type PracticalMicroRuntimeRuleId =
  | "runner_visible_coverage_install"
  | "corp_stale_punish_deactivation"
  | "corp_safe_scoreline"
  | "runner_run_payoff_completion";

export type PracticalMicroRuntimeOptions = {
  mode?: PracticalMicroRuntimeMode;
  enabledRules?: readonly PracticalMicroRuntimeRuleId[];
};

export type PracticalTacticOverlayOptions = {
  enabled?: boolean;
};

export type ChooseSideAction = (
  input: AiDecisionInput,
  options?: AiDecisionRuntimeOptions,
) => AiDecision;

export function chooseAiActionFromSides(
  input: AiDecisionInput,
  options: AiDecisionRuntimeOptions,
  delegates: {
    corp: ChooseSideAction;
    runner: ChooseSideAction;
  },
): AiDecision {
  return input.side === "runner"
    ? delegates.runner(input, options)
    : delegates.corp(input, options);
}

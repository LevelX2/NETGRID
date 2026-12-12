import type { AiPlanFirstDecisionDebug } from "./ai-plan-first-debug";

export const AI_DECISION_DEBUG_SCHEMA_VERSION = "ai-decision-debug-v1";

export const AI_DECISION_DEBUG_REPLAY_FIELDS = [
  "schemaVersion",
  "aiLevel",
  "planFirstDecision",
  "planKind",
  "memoryVersion",
  "facts",
  "hypotheses",
  "uncertainty",
  "fallbackUsed",
  "timeoutUsed",
  "confidence",
  "summary",
  "rankedAlternatives",
  "actionAlternatives",
  "scoreBreakdown",
  "whyNot",
  "longTermPlan",
  "warnings",
  "detailSections",
  "decisionChain",
] as const;

export type AiDecisionScoreComponent = {
  key: string;
  label: string;
  value: number;
  weight?: number;
  reason?: string;
};

export type AiDecisionRankedAlternative = {
  rank: number;
  planId?: string;
  planKind?: string;
  selectedActionType?: string;
  summary?: string;
  score?: number;
  confidence?: number;
  visibleReasons?: string[];
  scoreBreakdown?: AiDecisionScoreComponent[];
  whyNot?: string[];
  warnings?: string[];
};

export type AiDecisionActionEconomyDetail = {
  economyKind: string;
  ability?: string;
  immediateGain?: number;
  netCredits?: number;
  storedCredits?: number;
  futurePoolAfter?: number;
  economyNeed?: string;
};

export type AiDecisionActionAlternative = {
  rank: number;
  actionId: string;
  actionType: string;
  label?: string;
  source?: string;
  sourceTitle?: string;
  selected: boolean;
  excluded?: boolean;
  score?: number;
  priority?: number;
  scoreBreakdown?: AiDecisionScoreComponent[];
  whyChosen?: string[];
  whyNot?: string[];
  economy?: AiDecisionActionEconomyDetail;
};

export type AiDecisionDetailSection = {
  id: string;
  title: string;
  items: string[];
};

export const AI_DECISION_CHAIN_DEBUG_SCHEMA_VERSION =
  "ai-decision-chain-debug-v1" as const;

export type AiDecisionSelectionRoute =
  | "runner_run_plan"
  | "inevitable_corp_deckout"
  | "reactive_choice"
  | "self_damage_immediate_win"
  | "opponent_matchpoint_contest"
  | "tactical_plan_mapping"
  | "tactical_plan_override"
  | "semantic_score"
  | "semantic_coverage_fallback";

export type AiDecisionChainDebug = {
  schemaVersion: typeof AI_DECISION_CHAIN_DEBUG_SCHEMA_VERSION;
  legalActionCount: number;
  legalActionIds: string[];
  exclusions: Array<{
    actionId: string;
    key: string;
  }>;
  rawScoreWinner?: {
    actionId: string;
    score: number;
  };
  planSelection?: {
    planId: string;
    planKind: string;
    mappedActionIds: string[];
    contributionMode: "diagnostic_only" | "action_capacity_scoring";
  };
  planArbitration?: {
    outcome?:
      | "plan_mapping_selected"
      | "semantic_choice_selected"
      | "semantic_choice_blocked";
    selectedActionId?: string;
    mappedActionId?: string;
    overrideActionId?: string;
    overrideBlockedActionId?: string;
    reason?: string;
    scoreGap?: number;
    threshold?: number | "absolute";
    policy?: "score_gap" | "absolute_plan_control";
  };
  priorityCandidates: Array<{
    route: AiDecisionSelectionRoute;
    actionId: string;
  }>;
  initialSelection: {
    route: AiDecisionSelectionRoute;
    actionId: string;
  };
  adjustments: Array<{
    kind: "runner_run_only_adjustment";
    fromActionId: string;
    toActionId: string;
  }>;
  finalSelection: {
    actionId: string;
    selectedOptionCount: number;
    choiceResolution?: {
      choiceId: string;
      kind: string;
      source: string;
      selectedOptionIds: string[];
    };
  };
};

export type AiDecisionDebug = {
  schemaVersion: typeof AI_DECISION_DEBUG_SCHEMA_VERSION;
  aiLevel: number;
  planFirstDecision?: AiPlanFirstDecisionDebug;
  summary?: string;
  planId?: string;
  planKind?: string;
  selectedActionType?: string;
  score?: number;
  confidence?: number;
  visibleReasons?: string[];
  rankedAlternatives?: AiDecisionRankedAlternative[];
  actionAlternatives?: AiDecisionActionAlternative[];
  scoreBreakdown?: AiDecisionScoreComponent[];
  whyNot?: string[];
  longTermPlan?: string[];
  warnings?: string[];
  detailSections?: AiDecisionDetailSection[];
  decisionChain?: AiDecisionChainDebug;
  uncertainty?: string[];
  evidence?: string[];
  fallbackUsed?: boolean;
  seed?: string;
  profileId?: string;
  timeBudgetMs?: number;
  timeoutUsed?: boolean;
  memoryVersion?: string;
  facts?: string[];
  hypotheses?: string[];
  invalidations?: string[];
  beliefUncertainty?: string[];
  opponentModel?: Record<string, unknown>;
};

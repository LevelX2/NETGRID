import type { AiDecisionInput, LegalAction, Side } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate";
import type { AccessOutcomeMemoryStatus } from "../access/access-outcome-memory";
import type { DeckCapabilityProfile } from "../deck-capabilities";
import type { CorpStrategicIntentProfile } from "../corp-strategic-intent";
import type { KnownRemoteAccessCommitment } from "../decision/known-remote-access-commitment";
import type { TacticalGoalLike } from "../decision/tactical-goal-types";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../runner-run-target-evaluation";
import type { RunnerHandDevelopmentEvaluation } from "../runner/hand-development/runner-hand-development-types";
import type { RunnerTacticalGoal } from "../runner-tactical-goals";
import type { RunnerStrategicIntentProfile } from "../runner-strategic-intent";
import type { StrategicIntentState } from "../strategic-intent-state";
import type { RemoteDoctrineProfile } from "../remote-doctrine-profile";
import type {
  PlanStepKind,
  PlanTarget,
  TacticalPlanType,
  RequiredCapabilityKind,
  PlanBlockerKind,
} from "./tactical-plan-contract-types";
import type {
  PlanActionContributionScore,
  PlanPortfolioSnapshot,
} from "./plan-portfolio-types";
import type { CreditDemand } from "./credit-demand";
import type { FundingRoute } from "./funding-route";
import type { ActionDemand } from "./action-demand";
import type { ActionCapacityRoute } from "./action-capacity-route";

export type {
  PlanStepKind,
  PlanTarget,
  TacticalPlanType,
  RequiredCapabilityKind,
  PlanBlockerKind,
} from "./tactical-plan-contract-types";

export const TACTICAL_PLAN_SCHEMA_VERSION = "tactical-plan-v1" as const;

export type PlanLifecycle =
  | "proposed"
  | "active"
  | "blocked"
  | "progressing"
  | "satisfied"
  | "failed"
  | "expired"
  | "abandoned";

export type PlanMappingStatus =
  | "unmapped"
  | "matched"
  | "blocked_no_legal_action"
  | "blocked_missing_capability"
  | "blocked_too_expensive"
  | "blocked_timing"
  | "defer_to_reactive_window";

export type RequiredCapability = {
  capabilityId: string;
  kind: RequiredCapabilityKind;
  side: Side;
  target?: PlanTarget;
  minimumCredits?: number;
  evidence: string[];
};

export type PlanBlocker = {
  blockerId: string;
  kind: PlanBlockerKind;
  severity: "soft" | "hard";
  target?: PlanTarget;
  removalStepKind?: PlanStepKind;
  evidence: string[];
};

export type PlanScoreBreakdown = {
  key: string;
  label: string;
  value: number;
  reason: string;
};

export type RunnerDrawOverflowSeverity = "none" | "minor" | "moderate" | "high";

export type RunnerDrawOverflowUrgencyOverride =
  | "none"
  | "find_breaker_for_score_threat"
  | "find_survival_answer"
  | "find_run_access_payoff"
  | "find_economy";

export type RunnerPressureBudget = {
  canSpendActionOnPressure: boolean;
  pressureActionBudgetThisTurn: number;
  maxCreditLossForProbe: number;
  allowedProbeTargets: string[];
  nearTieProbeTargets: string[];
  variationEligibleProbeTargets?: string[];
  preferredProbeTarget?: string;
  blockedReasons: string[];
  boundedVariationApplied: boolean;
  variationReason: string;
  probeDisposition?: "probe" | "hold";
  variationBucket?: number;
  flatlineRiskLevel?: "none" | "suspected" | "confirmed" | "critical";
  evidence: string[];
};

export type RunnerDrawOverflowAssessment = {
  currentHandCount: number;
  maxHandSize: number;
  cardsToDraw: number;
  remainingClicks: number;
  projectedHandAfterDraw: number;
  projectedOverflow: number;
  severity: RunnerDrawOverflowSeverity;
  discardFodderCount: number;
  valuableCardsAtRisk: number;
  usefulPlayableCardsInHand: number;
  usefulHandCardsBlockedByCredits: number;
  urgencyOverride: RunnerDrawOverflowUrgencyOverride;
  penalty: number;
  reasons: string[];
};

export type PlanStep = {
  stepId: string;
  kind: PlanStepKind;
  desiredActionSemantics: string[];
  requiredCapabilities: RequiredCapability[];
  mappingStatus?: PlanMappingStatus;
  actionCandidateIds: string[];
  rationale: string[];
  followupBudget?: PlanFollowupActionBudget;
};

export type PlanFollowupActionBudget = {
  recommendation:
    | "convert_now"
    | "acquire_then_convert"
    | "acquire_for_next_turn"
    | "defer_acquisition";
  horizon: "same_turn_required" | "next_turn_allowed";
  availableActions: number;
  acquisitionActionCost: number;
  requiredFollowupActions: number;
  conversionAvailable: boolean;
  sameTurnReachable: boolean;
  evidence: string[];
};

export type TacticalPlan = {
  schemaVersion: typeof TACTICAL_PLAN_SCHEMA_VERSION;
  planId: string;
  side: Side;
  type: TacticalPlanType;
  status: PlanLifecycle;
  priority: number;
  horizonTurns: number;
  creditDemands?: CreditDemand[];
  actionDemands?: ActionDemand[];
  target?: PlanTarget;
  requiredCapabilities: RequiredCapability[];
  blockers: PlanBlocker[];
  currentStep: PlanStep;
  nextSteps: PlanStep[];
  evidence: string[];
  scoreBreakdown: PlanScoreBreakdown[];
  createdAtStateVersion: number;
  updatedAtStateVersion: number;
};

export type TacticalPlanBuildContext = {
  input: AiDecisionInput;
  candidates?: readonly ActionSemanticCandidate[];
  previousPlan?: TacticalPlanSnapshot;
  deckCapabilities?: DeckCapabilityProfile;
  strategicIntentState?: StrategicIntentState;
  corpStrategicIntent?: CorpStrategicIntentProfile;
  remoteDoctrine?: RemoteDoctrineProfile;
  previousPlanPortfolio?: PlanPortfolioSnapshot;
  tacticalGoals?: readonly TacticalGoalLike[];
  runnerStrategicIntent?: RunnerStrategicIntentProfile;
  runnerRunTargetEvaluations?: readonly RunnerRunTargetEvaluation[];
  runnerEconomyPosture?: RunnerEconomyPosture;
  runnerHandDevelopmentEvaluations?: readonly RunnerHandDevelopmentEvaluation[];
  runnerTacticalGoals?: readonly RunnerTacticalGoal[];
  accessCommitment?: KnownRemoteAccessCommitment;
  accessOutcomeMemory?: AccessOutcomeMemoryStatus;
};

export type PlanProgressionStatus =
  | "active"
  | "blocked"
  | "progressing"
  | "satisfied"
  | "abandoned";

export type TacticalPlanMemorySnapshot = {
  schemaVersion: typeof TACTICAL_PLAN_SCHEMA_VERSION;
  memoryId: string;
  side: Side;
  planId: string;
  type: TacticalPlanType;
  status: PlanProgressionStatus;
  target?: PlanTarget;
  selectedStepKind?: PlanStepKind;
  selectedActionId?: string;
  selectedActionType?: LegalAction["type"];
  scoreConversionDesiredAdvancementCounters?: number;
  blockedBy: string[];
  creditDemands?: CreditDemand[];
  selectedFundingRoute?: FundingRoute;
  actionDemands?: ActionDemand[];
  selectedActionCapacityRoute?: ActionCapacityRoute;
  ttlDecisionsRemaining: number;
  planProgressionReason: string;
  progressBaseline?: {
    ownCredits: number;
    opponentCredits: number;
    ownAgendaPoints: number;
    opponentAgendaPoints: number;
    opponentTags: number;
    opponentCoreDamage: number;
    ownHandCount?: number;
    runnerFlatlineRiskLevel?: "none" | "suspected" | "confirmed" | "critical";
    runnerSurvivalMinimumCredits?: number;
    runnerSurvivalReserveGap?: number;
  };
  whyPlanAbandoned?: string;
  updatedAtStateVersion: number;
};

export type TacticalPlanSnapshot = TacticalPlanMemorySnapshot;

export type PlanStepMappingResult = {
  plan: TacticalPlan;
  step: PlanStep;
  status: PlanMappingStatus;
  actionCandidateIds: string[];
  actionPriorities: Array<{
    actionId: string;
    priority: number;
  }>;
  legalActions: LegalAction[];
  rationale: string[];
};

export type TacticalPlanRuntimeResult = {
  planPortfolio?: PlanPortfolioSnapshot;
  planPortfolioUsed?: string[];
  planActionContributionsUsed?: string[];
  planActionContributionScores?: PlanActionContributionScore[];
  previousPlan?: TacticalPlanMemorySnapshot;
  deckCapabilitiesUsed?: string[];
  strategicIntentStateUsed?: string[];
  corpStrategicIntentUsed?: string[];
  remoteDoctrineUsed?: string[];
  tacticalGoalsUsed?: string[];
  runnerStrategicIntentUsed?: string[];
  runnerRunTargetEvaluationsUsed?: string[];
  runnerEconomyPostureUsed?: string[];
  runnerHandDevelopmentEvaluationsUsed?: string[];
  runnerTacticalGoalsUsed?: string[];
  accessCommitmentUsed?: string[];
  accessOutcomeMemoryUsed?: string[];
  planAlternatives: TacticalPlan[];
  blockedPlans: TacticalPlan[];
  selectedPlan?: TacticalPlan;
  selectedStep?: PlanStep;
  selectedMapping?: PlanStepMappingResult;
  planProgressionReason?: string;
  whyPlanAbandoned?: string;
};

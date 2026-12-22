import type {
  KnownRezzedIcePathAssessment,
  VisibleIceRunHazard,
} from "./visible-run-analysis-contracts";
import type { RunnerAccessFacts } from "../access/runner-access-facts";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate";
import type { AccessOutcomeMemoryStatus } from "../access/access-outcome-memory";
import type { RankedKnownRemoteAccessCandidate } from "../access/access-target-ranking";
import type { BeliefState } from "../belief-state";
import type { DeckCapabilityProfile } from "../deck-capabilities";
import type { RunnerStrategicIntentProfile } from "../runner-strategic-intent";
import type { RunnerHandDevelopmentEvaluation } from "../runner/hand-development/runner-hand-development-types";
import type { RunnerRunRouteQuote } from "./runner-run-route-quote";

export const RUNNER_RUN_TARGET_EVALUATION_SCHEMA_VERSION =
  "runner-run-target-evaluation-v1" as const;
export const RUNNER_CONSUMABLE_RUN_OPPORTUNITY_SCHEMA_VERSION =
  "runner-consumable-run-opportunity-v1" as const;
export const RUNNER_ECONOMY_POSTURE_SCHEMA_VERSION =
  "runner-economy-posture-v1" as const;
export const RUNNER_CREDIT_BASE_PLAN_SCHEMA_VERSION =
  "runner-credit-base-plan-v1" as const;

export type RunnerRunTargetKind = "hq" | "rd" | "archives" | "remote";

export type RunnerAccessPayoff =
  | "agenda"
  | "trash_affordable"
  | "trash_unaffordable"
  | "known_low_value"
  | "unknown"
  | "fresh"
  | "access_bonus"
  | "score_threat";

export type RunnerInstalledRunPayoff = {
  immediateAccessValue: number;
  futureSetupValue: number;
  /** Live successful-run progress would reach public future HQ discards, not an access payoff. */
  opensPublicHqDiscardInformation?: true;
  purgeTaxValue: number;
  economyValue: number;
  /** Spendable only after a successful run; access itself need not offer value. */
  centralRunCreditBankCredits?: number;
  riskPenalty: number;
  scoreBonus: number;
  multiaccessAvailable: boolean;
  evidence: string[];
};

export type RunnerConsumableRunOpportunityQuote = {
  schemaVersion: typeof RUNNER_CONSUMABLE_RUN_OPPORTUNITY_SCHEMA_VERSION;
  kind: "bypass_first_ice" | "card_backed_run";
  sourceDefinitionId: number;
  gripCopyCount: number;
  handAtCapacity: boolean;
  baseOpportunityCost: number;
  duplicateRelief: number;
  handCapacityRelief: number;
  immediatePayoffRelief: number;
  opportunityCost: number;
  rawRouteScore: number;
  effectiveRouteScore: number;
  evidence: string[];
};

export type RunnerRunActionSourceKind =
  | "basic_action"
  | "event"
  | "resource_ability"
  | "program_ability"
  | "hardware_ability"
  | "identity_ability"
  | "card_ability"
  | "choice"
  | "extra_action"
  | "unknown";

export type RunnerRunActionStructure =
  | "direct_start_run"
  | "event_run"
  | "extra_run"
  | "bonus_run"
  | "followup_run"
  | "multi_run_sequence"
  | "target_choice"
  | "run_enabler";

export type RunnerRunActionProjectionStatus =
  | "concrete_target"
  | "missing_target_options";

export type RunActionProjection = {
  actionId: string;
  actionType: string;
  sourceKind: RunnerRunActionSourceKind;
  sourceCardId?: number;
  targetServerId?: string;
  targetKind?: RunnerRunTargetKind;
  accessServerId?: string;
  structure: RunnerRunActionStructure;
  accessPayoffSignals: string[];
  baseAccessDepth?: number;
  cyberpunkBreachProjection?: {
    server: string;
    extraAccess: number;
    soloTrashes: number;
  };
  accessReplacement?: string;
  accessReplacementCreditLoss?: number;
  accessReplacementFortIceStrengthReduction?: {
    serverId: "rd";
    amount: number;
  };
  accessReplacementRequiresCorpCredits?: boolean;
  accessReplacementLookCount?: number;
  constraintSignals: string[];
  riskSignals: string[];
  temporaryRunCredits?: number;
  postRunSelfDamage?: number;
  /** Advance is in the liquid pool before the run; full due amount is removed after access. */
  runRepayment?: { advance: number; due: number; meatDamage: number };
  runRepaymentFromOfferedEvent?: true;
  runTraceLinkBonus?: number;
  corpRezCostSurcharge?: import("@netgrid/shared").CorpRunRezSurchargeDefinition & {
    sourceDefinitionId?: number;
  };
  runnerCreditGainOnCorpRez?: number;
  /** Current crew-based value of a future occurrence, never available run money. */
  crewOccurrenceCredits?: number;
  successfulRunSelfTags?: number;
  successfulRunRunnerCreditGain?: number;
  successfulRunHardwareInstallMaxCost?: number;
  successfulRunArchiveService?: import("@netgrid/shared").ArchiveServiceRule;
  successfulRunBeforeAccessCreditGain?: number;
  successfulRunRunnerCreditGainRequiresOpponentCredits?: boolean;
  conditionalAccessBonus?: {
    kind: "runner_overloaded_before_success";
    amount: number;
  };
  damagePreventionPool?: number;
  eventApproachIceExposeBeforeRez?: boolean;
  spendLimit?: number;
  noNoisyBreakers: boolean;
  bypassFirstIce: boolean;
  rezLockTargetPosition?: number;
  encounterIceStrengthDelta?: number;
  encounterIceBaseStrengthZeroSubtype?: "code_gate" | "wall";
  ignoreApSubroutinesAndNetCoreDamage?: true;
  projectionStatus: RunnerRunActionProjectionStatus;
  evidence: string[];
};

export type RunnerKnownAccessState =
  | "known_payoff"
  | "known_no_current_payoff"
  | "unknown"
  | "changed"
  | "fresh";

export type RunnerPathPassability =
  | "reachable"
  | "unknown_post_rez"
  | "unknown_tag_receipt"
  | "blocked_by_run_start_redirect"
  | "blocked_missing_coverage"
  | "blocked_by_random_break_damage_hand_buffer"
  | "blocked_by_visible_damage_hand_buffer"
  | "blocked_unpayable"
  | "blocked_unbreakable";

export type RunnerRunTargetRecommendation =
  | "run_now"
  | "run_if_free"
  | "setup_first"
  | "draw_for_damage_buffer"
  | "gain_credits_first"
  | "find_breaker_first"
  | "known_no_current_payoff"
  | "remote_changed_reassess"
  | "declined_trash_memory_active"
  | "do_not_run_now";

export type RandomBreakOrDamageRiskSeverity =
  | "none"
  | "low"
  | "medium"
  | "high"
  | "lethal";

export type RandomBreakOrDamageRiskPayoffOverride =
  | "none"
  | "known_agenda"
  | "remote_score_threat"
  | "immediate_win"
  | "survival";

export type RandomBreakOrDamageRiskAssessment = {
  currentHandCount: number;
  handAfterActionCost: number;
  randomBreakUsesLikely: number;
  visibleSubroutinesLikely: number;
  maxSingleFailureDamage: number;
  unbrokenEncounterDamageLikely: number;
  worstCaseDamageEstimate: number;
  lethalOnAnyFailure: boolean;
  lethalOnHighFailure: boolean;
  survivesOneFailedUse: boolean;
  riskSeverity: RandomBreakOrDamageRiskSeverity;
  payoffOverride: RandomBreakOrDamageRiskPayoffOverride;
  stableCoverageAvailable: boolean;
  /** Exact successful encounter branch survives an otherwise certain loss. */
  certainLossRescue?: true;
  /** Missing grip in the failure branch of a forced next encounter. */
  forcedNextIceHandBufferGap?: number;
  pathDependsOnRandomBreakOrDamage: boolean;
  breakWouldBeExcludedInEncounter: boolean;
  blockedByHandBuffer: boolean;
  noProgressRunExpected: boolean;
  expectedEtrUnbroken: boolean;
  recentFailure: boolean;
  recentDamageAmount: number;
  sameServerRepeatedRiskPenalty: number;
  evidence: string[];
};

export type RunnerRandomBreakRecoveryAssessment = {
  active: boolean;
  targetServerId?: string;
  currentHandCount: number;
  handBufferTooLow: boolean;
  recentFailure: boolean;
  recentDamageAmount: number;
  sameServerRepeatedRiskPenalty: number;
  evidence: string[];
};

export type RunnerCreditBasePlanRecommendation =
  | "build_credit_base"
  | "acquire_economy"
  | "fund_useful_hand_card"
  | "preserve_reserve"
  | "allow_setup_spend"
  | "allow_pressure";

export type RunnerCreditReservePhase = "opening" | "midgame" | "late_contest";

export type RunnerRemoteScoreThreat =
  | "none"
  | "possible"
  | "visible"
  | "urgent";

export type RunnerEconomyRoute =
  | "bank_cashout"
  | "bank_build"
  | "installed_action_economy"
  | "hand_bank_tool"
  | "hand_economy_engine"
  | "draw_for_economy"
  | "burst_event"
  | "basic_credit_fallback";

export type RunnerEconomyTransitionPhase =
  | "opening_access"
  | "economy_transition"
  | "sustainable_pressure"
  | "endgame_contest";

export type RunnerEconomyTransitionAssessment = {
  phase: RunnerEconomyTransitionPhase;
  commitment:
    | "none"
    | "acquire_economy"
    | "fund_economy"
    | "install_economy"
    | "activate_economy";
  fundingHorizon: "none" | "short" | "long";
  targetCardInstanceId?: string;
  missingCredits?: number;
  sustainableEconomyInstalled: boolean;
  ordinaryPaidRunsDeferred: boolean;
  evidence: string[];
};

export type RunnerCreditReservePolicy = {
  schemaVersion: 1;
  phase: RunnerCreditReservePhase;
  currentCredits: number;
  liquidCredits: number;
  convertibleBankCredits: number;
  economyTurnCreditCeiling: number;
  minimumCreditFloor: number;
  breakerUseReserve: number;
  contestReserve: number;
  remotePressureReserve?: number;
  remotePressureServerId?: string;
  remotePressureReserveActive?: boolean;
  rdPressureSpendTarget?: number;
  pressureRunwayTarget?: number;
  developmentReserve: number;
  emergencyReserve: number;
  desiredCreditReserve: number;
  remoteScoreThreat: RunnerRemoteScoreThreat;
  canContestIfFunded: boolean;
  belowReserveNow: boolean;
  spendingWouldDropBelowReserve: boolean;
  creditsAfterAction?: number;
  reserveDrivers: string[];
  reserveOverrides: string[];
  evidence: string[];
};

export type RunnerCreditBaseHandCandidate = {
  developmentRole: RunnerHandDevelopmentEvaluation["developmentRole"];
  currentNeed: RunnerHandDevelopmentEvaluation["currentNeed"];
  priority: number;
  installOrPlayCost: number;
  missingCredits: number;
  deferReason: RunnerHandDevelopmentEvaluation["deferReason"];
};

export type RunnerCreditBasePlan = {
  schemaVersion: typeof RUNNER_CREDIT_BASE_PLAN_SCHEMA_VERSION;
  currentCredits: number;
  minimumCreditFloor: number;
  desiredCreditReserve: number;
  runCostReserve: number;
  creditReservePolicy: RunnerCreditReservePolicy;
  fundingNeed: boolean;
  usefulHandCardsBlockedByCredits: number;
  usefulHandCardsAffordableNow: number;
  topBlockedHandCandidate?: RunnerCreditBaseHandCandidate;
  recommendation: RunnerCreditBasePlanRecommendation;
  economyPriority: "low" | "medium" | "high";
  evidence: string[];
};

export type RunnerPrerunReserveQuote = {
  purpose: "information" | "access" | "multiaccess" | "contest";
  status: "not_required" | "satisfied" | "information_probe_only" | "blocked";
  riskTolerance:
    | "standard"
    | "matchpoint_with_stable_universal_coverage"
    | "terminal_remote_last_chance";
  knownPathCost: number;
  creditsAfterKnownPath: number;
  unknownIceCount: number;
  unknownIcePositions: number[];
  corpRezCredits: number;
  visibleCoverage:
    | "stable_universal"
    | "risky_universal"
    | "typed_only"
    | "none";
  requiredCredits: number;
  scoringRemoteTrashCredits?: number;
  creditGap: number;
  requiredHandBuffer: number;
  handBufferGap: number;
  evidence: string[];
};

export type RunnerRunTargetFundingNeed = {
  reason: "none" | "route_funding_gap" | "post_run_floor_gap";
  /** General credits missing before the current run-start action can execute. */
  startActionFundingGap?: number;
  routeFundingGap: number;
  postRunFloorGap: number;
  protectedLiquidReserve: number;
};

export type RunnerFortIceTrashObjective = Readonly<{
  kind: "trash_rezzed_ice_on_fort_and_tag_runner";
  actionId: string;
  sourceCardInstanceId: string;
  serverId: string;
  observedAtStateVersion: number;
  tagsAdded: number;
  followupPayoff: RunnerAccessPayoff;
}>;

export type RunnerHqAccessAssessment = {
  accessDepth: number;
  quotedDepth?: number;
  informationChance: number;
};

export type RunnerRunTargetEvaluation = {
  /** Conditional recovery on success; neither installed coverage nor spendable credits. */
  programReserveRecovery?: {
    value: number;
    sourceCardInstanceIds: string[];
    targetCardInstanceIds: string[];
  };
  schemaVersion: typeof RUNNER_RUN_TARGET_EVALUATION_SCHEMA_VERSION;
  targetServerId: string;
  targetKind: RunnerRunTargetKind;
  accessServerId: string;
  accessTargetKind: RunnerRunTargetKind;
  actionId: string;
  accessPayoff: RunnerAccessPayoff;
  accessFacts: RunnerAccessFacts;
  fortIceTrashObjective?: RunnerFortIceTrashObjective;
  accessPayoffContestable?: boolean;
  /** A known credit shortfall blocks the current route, while its access
   * payoff remains useful for a separately quoted preparation/funding need. */
  accessPayoffRequiresFunding?: true;
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio?: number;
  hqAccess?: RunnerHqAccessAssessment;
  hqInspection?: { sourceCardInstanceId: string; unknownHqCards: number };
  multiaccessAvailable: boolean;
  pathPassability: RunnerPathPassability;
  missingCoverage?: NonNullable<
    KnownRezzedIcePathAssessment["missingCoverage"]
  >;
  pathCost: number;
  futureClicksLost?: number;
  routeQuote?: RunnerRunRouteQuote;
  /** Exact installed sources consumed if this fully known path completes. */
  guaranteedRunEndTrashSourceIds?: readonly string[];
  /** Public Corp options attached to this exact start action. */
  runStartRedirects?: Array<
    import("@netgrid/engine").VisibleRunStartRedirect & {
      reachability: RunnerRunRouteQuote["reachability"] | "unknown";
      knownCost?: number;
      unknownIceCount?: number;
      openingDamage?: number;
      openingFlatline?: boolean;
      consequence?: import("./runner-redirect-outcome").RunnerRedirectOutcome;
    }
  >;
  /** Conditional ICE outcomes for the current start offer. */
  iceDeflection?: {
    sourceIceInstanceId: string;
    subroutineId: string;
    costCredits: number;
    prefer: "break" | "allow" | "avoid";
    destinations: Array<{
      serverId: string;
      consequence: import("./runner-redirect-outcome").RunnerRedirectOutcome;
    }>;
    corpDecline?: import("./runner-redirect-outcome").RunnerRedirectOutcome;
  };
  redirectOutcome?: import("./runner-redirect-outcome").RunnerRedirectOutcome;
  creditsAfterRun: number;
  runCommitment: "probe_only" | "full_path";
  unknownUnrezzedIceCount?: number;
  unrezzedIceRisk?: number;
  unrezzedIceRiskCreditBuffer?: number;
  unrezzedIceRiskUnderfunded?: boolean;
  visibleDuringRunRezSupport?: boolean;
  prerunReserveQuote?: RunnerPrerunReserveQuote;
  fundingNeed: RunnerRunTargetFundingNeed;
  visibleIceRunHazards?: VisibleIceRunHazard[];
  visibleIceHazardPenalty?: number;
  visibleIceHazardAvoidanceCost?: number;
  creditsAfterAvoidingVisibleIceHazards?: number;
  expectedTagsFromVisibleIce?: number;
  unavoidableVisibleIceHazardCount?: number;
  visibleTraceTagHazardUnavoidable?: boolean;
  stealOrTrashAffordable: boolean | "unknown";
  installedRunPayoff: RunnerInstalledRunPayoff;
  runActionPayoff: RunnerInstalledRunPayoff;
  runActionProjection: RunActionProjection;
  consumableRunOpportunityQuote?: RunnerConsumableRunOpportunityQuote;
  bypassedFirstIce?: boolean;
  riskyUniversalCoverage: boolean;
  randomBreakOrDamageRiskAssessment?: RandomBreakOrDamageRiskAssessment;
  scoreThreat: boolean;
  recommendation: RunnerRunTargetRecommendation;
  score: number;
  evidence: string[];
};

export type RunnerEconomyPosture = {
  schemaVersion: typeof RUNNER_ECONOMY_POSTURE_SCHEMA_VERSION;
  minimumCreditFloor: number;
  desiredCreditReserve: number;
  creditReservePolicy: RunnerCreditReservePolicy;
  creditBasePlan: RunnerCreditBasePlan;
  preferredEconomyRoute?: RunnerEconomyRoute;
  transition?: RunnerEconomyTransitionAssessment;
  riskAdjustedRunReserve: boolean;
  buildEconomyBeforePressure: boolean;
  bankToolsRelevant: boolean;
  fundingNeed: boolean;
  recommendation:
    | "stable"
    | "build_economy"
    | "cash_out_bank"
    | "can_spend_for_high_payoff";
  evidence: string[];
};

export type EvaluateRunnerRunTargetsParams = {
  input: AiDecisionInput;
  strategicIntent?: RunnerStrategicIntentProfile;
  deckCapabilities?: DeckCapabilityProfile;
  beliefState?: BeliefState;
  handDevelopmentEvaluations?: readonly RunnerHandDevelopmentEvaluation[];
  actionCandidates?: readonly ActionSemanticCandidate[];
  accessOutcomeMemory?: AccessOutcomeMemoryStatus;
  rankedAccessTargets?: readonly RankedKnownRemoteAccessCandidate[];
};

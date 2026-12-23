import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate";
import type { DeckCapabilityProfile } from "../../deck-capabilities";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import type {
  RunnerRigCardInstallReadiness,
  RunnerRigCardRetentionValue,
  RunnerRigDemandProjection,
} from "../rig-demand/runner-rig-demand-projection";

export const RUNNER_HAND_DEVELOPMENT_EVALUATION_SCHEMA_VERSION =
  "runner-hand-development-evaluation-v4" as const;
export const RUNNER_PERSISTENT_INSTALL_EVALUATION_SCHEMA_VERSION =
  "runner-persistent-install-evaluation-v3" as const;

export type RunnerHandDevelopmentAvailability =
  | "legal_now"
  | "missing_credits"
  | "missing_mu"
  | "timing_blocked"
  | "not_relevant_now";

export type RunnerHandDevelopmentRole =
  | "access_payoff"
  | "breaker_or_rig_piece"
  | "memory_support"
  | "maintenance_support"
  | "delayed_install_engine"
  | "economy_engine"
  | "bank_tool"
  | "draw_or_search_engine"
  | "defense_support"
  | "run_event"
  | "duplicate_or_low_value"
  | "unknown";

export type RunnerHandDevelopmentStrategicFit =
  | "strong"
  | "medium"
  | "weak"
  | "blocked";

export type RunnerHandDevelopmentCurrentNeed =
  | "acute"
  | "useful_now"
  | "setup"
  | "later"
  | "none";

export type RunnerHandDevelopmentDeferReason =
  | "none"
  | "missing_credits"
  | "missing_mu"
  | "no_current_need"
  | "duplicate"
  | "timing"
  | "replacement_conflict"
  | "preserve_credit_floor"
  | "stronger_override";

export type RunnerHandDevelopmentLiquidityTiming =
  | "immediate"
  | "delayed"
  | "none";

export type RunnerHandDevelopmentFundingNeed = {
  installOrPlayCost: number;
  targetCredits: number;
  missingCredits: number;
  reason: "cannot_pay" | "would_break_floor" | "would_break_run_reserve";
};

export type RunnerHandDevelopmentActivationPrerequisite = {
  kind:
    | "same_turn_access"
    | "hosted_icebreaker"
    | "first_successful_run"
    | "safe_tag_receipt";
  satisfied: boolean;
};

export type RunnerPersistentInstallCapabilityDelta =
  | "none"
  | "backup_only"
  | "new_coverage"
  | "stable_upgrade"
  | "cost_upgrade"
  | "risk_reduction"
  | "cumulative_capacity"
  | "synergy_support";

export type RunnerPersistentInstallStackabilityClass =
  | "absolute_non_stackable"
  | "replacement_upgrade"
  | "backup_redundancy"
  | "cumulative_capacity"
  | "action_bank_parallel"
  | "synergy_support"
  | "risk_mitigation"
  | "unknown";

export type RunnerPersistentInstallDuplicateRole =
  | "none"
  | "useful_backup"
  | "redundant_duplicate"
  | "emergency_redundancy";

export type RunnerPersistentEngineKind =
  | "none"
  | "delayed_install_engine"
  | "repeatable_income_engine"
  | "multi_output_action_engine"
  | "successful_run_followup_engine";

export type RunnerPersistentEngineReadiness =
  | "not_applicable"
  | "blocked"
  | "setup"
  | "ready_now"
  | "already_satisfied";

export type RunnerPersistentEngineCapability =
  | "cards"
  | "conditional_run"
  | "credits"
  | "install";

export type RunnerPersistentEngineConsumptionBlocker =
  | "mechanic:once_per_game"
  | "mechanic:source_counter_cost"
  | "mechanic:trash_source"
  | "risk:self_trash"
  | "role:self_trash";

export type RunnerPersistentEngineAssessment = {
  kind: RunnerPersistentEngineKind;
  readiness: RunnerPersistentEngineReadiness;
  outputCapabilities: RunnerPersistentEngineCapability[];
  repeatable: boolean;
  consumptionBlockers: RunnerPersistentEngineConsumptionBlocker[];
  deckCompatible: boolean;
  alreadySatisfied: boolean;
  evidence: string[];
};

export type RunnerPersistentDeckReplacementStatus =
  | "not_applicable"
  | "no_conflict"
  | "already_satisfied"
  | "positive_upgrade"
  | "blocked_unvalued_loss";

export type RunnerPersistentDeckReplacementAssessment = {
  status: RunnerPersistentDeckReplacementStatus;
  admitted: boolean;
  conflictingDefinitionIds: number[];
  unassessedDefinitionIds: number[];
  gainedFunctionalCoverage: string[];
  lostFunctionalCoverage: string[];
  evidence: string[];
};

export type RunnerPersistentInstallEvaluation = {
  schemaVersion: typeof RUNNER_PERSISTENT_INSTALL_EVALUATION_SCHEMA_VERSION;
  actionId: string;
  cardId?: number;
  title?: string;
  cardType?: VisibleCard["type"];
  installCost: number;
  creditsAfterInstall: number;
  handAfterInstall: number;
  memoryCost?: number;
  memoryAfterInstall?: number;
  protectedCreditReserve?: number;
  safeInstallTargetCredits?: number;
  incomeRecovery?: {
    incomePerClick: number;
    recoveryClicks: number;
    creditGain: number;
  };
  installedSameDefinitionCount: number;
  installedSameFunctionalGroupCount: number;
  engineAssessment: RunnerPersistentEngineAssessment;
  replacementAssessment: RunnerPersistentDeckReplacementAssessment;
  existingFunctionalCoverage: string[];
  newFunctionalCoverage: string[];
  capabilityDelta: RunnerPersistentInstallCapabilityDelta;
  stackabilityClass: RunnerPersistentInstallStackabilityClass;
  duplicateRole: RunnerPersistentInstallDuplicateRole;
  marginalUtilityScore: number;
  opportunityPenalty: number;
  reservePenalty: number;
  handBufferPenalty: number;
  muPressurePenalty: number;
  displacementPenalty: number;
  rigDemandFitScore?: number;
  boundRigDemandIds?: string[];
  finalInstallFit: number;
  evidence: string[];
};

export type RunnerHandDevelopmentRigDemandBinding = {
  boundDemandIds: string[];
  retentionValue: RunnerRigCardRetentionValue;
  installReadiness: RunnerRigCardInstallReadiness;
};

export type RunnerHandRetentionCounterfactual = {
  handAtOrAboveCapacity: boolean;
  retentionProtected: boolean;
  bestKnownCleanupAlternativeCardInstanceId?: string;
  installationAvoidsProtectedCleanup: boolean;
  installValueAdjustment: number;
};

export type RunnerHandDevelopmentEvaluation = {
  hostedBreakerDevelopment?: import("./hosted-breaker-development").HostedBreakerDevelopment;
  schemaVersion: typeof RUNNER_HAND_DEVELOPMENT_EVALUATION_SCHEMA_VERSION;
  cardInstanceId: string;
  definitionId?: number;
  title?: string;
  cardType?: VisibleCard["type"];
  availability: RunnerHandDevelopmentAvailability;
  developmentRole: RunnerHandDevelopmentRole;
  strategicFit: RunnerHandDevelopmentStrategicFit;
  currentNeed: RunnerHandDevelopmentCurrentNeed;
  liquidityTiming?: RunnerHandDevelopmentLiquidityTiming;
  priority: number;
  installPreparation?: {
    kind:
      | "finite_breaker_pool"
      | "normal_maintenance_funding"
      | "normal_maintenance_discount"
      | "program_install_discount"
      | "access_trash_discount"
      | "runner_installation_reward"
      | "run_access";
    actionId: string;
    receiverCardIds: string[];
    priorityClass: "P4" | "P5";
    value: number;
  };
  fundingNeed?: RunnerHandDevelopmentFundingNeed;
  activationPrerequisites: RunnerHandDevelopmentActivationPrerequisite[];
  deferReason: RunnerHandDevelopmentDeferReason;
  legalActionId?: string;
  rigDemandBinding?: RunnerHandDevelopmentRigDemandBinding;
  retentionCounterfactual?: RunnerHandRetentionCounterfactual;
  persistentInstallEvaluation?: RunnerPersistentInstallEvaluation;
  evidence: string[];
};

/** Run-owner assessments of one current invocation on a paid native board. */
export type RunnerDevelopmentRunAccessServices = {
  routes: readonly {
    actionId: string;
    targetServerId: "hq" | "rd";
    crew: boolean;
  }[];
  assess: (
    input: AiDecisionInput,
    route: { actionId: string; targetServerId: "hq" | "rd" },
  ) =>
    | {
        actionId: string;
        stateVersion: number;
        targetServerId: "hq" | "rd";
        reachable: boolean;
        admitted: boolean;
        score: number;
        crew?: { extraAccess: number; soloTrashes: number };
      }
    | undefined;
};

export type EvaluateRunnerHandDevelopmentParams = {
  input: AiDecisionInput;
  /** Re-evaluate one actual Engine installation variant in the current choice. */
  installChoiceOptionId?: string;
  installMemoryAssessment?: import("../../runtime/runner-program-install-trash-policy").RunnerProgramInstallTrashAssessment;
  strategicIntent?: RunnerStrategicIntentProfile;
  deckCapabilities?: DeckCapabilityProfile;
  actionCandidates?: readonly ActionSemanticCandidate[];
  runAccessInstallations?: RunnerDevelopmentRunAccessServices;
  rigDemandProjection?: RunnerRigDemandProjection;
};

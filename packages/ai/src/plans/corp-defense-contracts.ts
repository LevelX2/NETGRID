import type { RunId, TraceId } from "@netgrid/shared";
import type { CorpRestrictedCreditRouteQuote } from "@netgrid/shared";
import type { CorpDefenseScoreReserveAssessment } from "../corp/defense/corp-defense-score-reserve";
import { type CorpExactIceRezRouteProjection } from "../runtime/corp-exact-ice-rez-route";
import { type KnownCorpFundedIceInstallRouteProjection } from "../runtime/corp-funded-score-protection";
import { type ExactProbability } from "../runtime/corp-score-protection-assessment";

import type { CorpRunStartIceMoveTarget } from "../actions/run-start-ice-move-facts";
import type { CorpRunStartIceStrengthTarget } from "../actions/run-start-ice-strength-facts";
import type { CorpScorePriorityClass } from "./corp-score-contracts";

/** A preparation is a proposal to install. It certifies neither rez nor protection. */
type IceStagingBudget = Readonly<{
  install: number;
  remaining: number;
  clicksLeft: number;
  rez: number;
  gap: number;
}>;

export type CorpIceStagingReview =
  | {
      status: "declined";
      reason: "unknown_remote_path";
      pathReason: string;
      budget?: never;
    }
  | {
      status: "skipped";
      reason:
        | "after_draw"
        | "same_site_alternative"
        | "other_site_alternative"
        | "score_plan"
        | "bound_protection"
        | "secured_project";
    }
  | {
      status: "declined";
      reason:
        | "no_site_objective"
        | "missing_site"
        | "existing_layer"
        | "central_precedence"
        | "no_remote_pressure"
        | "unknown_quote"
        | "future_only"
        | "pending_choice"
        | "no_current_effect"
        | "ineligible_cost"
        | "install_unfunded"
        | "no_path_improvement"
        | "terminal_rez_gap"
        | "funding_horizon"
        | "central_reserve"
        | "limited_layer_value";
      budget?: IceStagingBudget;
    }
  | {
      status: "offered";
      service: string;
      budget: IceStagingBudget;
      pressure: NonNullable<CorpGenericDefenseSignal["centralPressure"]> | null;
      stop: boolean;
      taxOrDamage: boolean;
      disruption: boolean;
    };

export type CorpDefenseSignalBase = {
  defenseId: string;
  serverId: string;
  evidenceCode: string;
};

export type CorpHandArchiveDrawHorizonPreparation = Readonly<{
  observedAtStateVersion: number;
  sourceCardInstanceId: string;
  requiredDrawCount: number;
  currentDeckCount: number;
  recyclingActions: number;
  remainingArchiveTargets: number;
  preparationClicks: number;
  preparationCredits: number;
}>;

export type CorpGenericDefenseSignal = CorpDefenseSignalBase & {
  kind: "generic";
  independentIceComparison?: {
    actionId: string;
    stateVersion: number;
    sourceCardInstanceId: string;
    targetServerId: string;
    installCredits: number;
    conditionalRezCredits: number;
  };
  phase:
    | "install_ice"
    | "install_defense_support"
    | "prepare_access_protection"
    | "resolve_install_targets"
    | "resolve_encounter_augmentation"
    | "resolve_root_to_hq"
    | "resolve_maintenance_pair_strain_repair"
    | "resolve_start_subtype_strain_repair"
    | "resolve_global_ice_strain"
    | "resolve_successful_run_grip_shuffle"
    | "resolve_ice_reserve"
    | "resolve_corp_maintenance"
    | "resolve_rez_subtype"
    | "resolve_trace_boost"
    | "resolve_archives_root_rez"
    | "resolve_sysop_root_support"
    | "deploy_sysop_root_support"
    | "remove_selective_virus"
    | "deploy_multicompile"
    | "resolve_multicompile"
    | "prepare_critical_path"
    | "resolve_critical_path"
    | "resolve_run_redirect"
    | "resolve_temporary_named_ice_rez"
    | "resolve_rez_or_trash"
    | "resolve_ice_rez_payment"
    | "resolve_program_trash"
    | "resolve_breaker_counter"
    | "resolve_hardware_trash"
    | "resolve_subroutine_mode"
    | "resolve_paid_break_countertrace"
    | "resolve_marker_order"
    | "resolve_aardvark_interception"
    | "resolve_runner_bad_publicity"
    | "resolve_ice_protection_or_recovery"
    | "recover_defense_card_from_archives"
    | "resolve_scored_ice_install"
    | "resolve_post_pass_ice_lifecycle"
    | "resolve_strength_counter_transfer"
    | "draw_for_ice"
    | "fund_rez_reserve"
    | "rez_response"
    | "activate_run_defense"
    | "repair_ice_counters"
    | "purchase_paid_fort_ice_strength"
    | "prepare_maintenance"
    | "repair_ice_maintenance"
    | "recover_exposed_agenda"
    | "pass_encounter"
    | "decline_rez";
  sourceDefinitionIds: number[];
  parentKind?: "remote";
  parentProjectId?: string;
  parentNeedId?: string;
  sourceCardInstanceId?: string;
  actionIds?: string[];
  targetIceInstanceId?: string;
  followupIceInstanceId?: string;
  urgent: boolean;
  visibleAgendaExposureDefense?: true;
  centralPressure?: "material" | "acute" | "terminal";
  installedAccessReceiver?: "agenda" | "funded_trap";
  protectedCentralServerId?: "hq" | "rd";
  immediateInstallSupport?: boolean;
  handArchiveDrawHorizon?: CorpHandArchiveDrawHorizonPreparation;
  iceInstallCostSupportActionId?: string;
  rezWindowVerdict?: "productive" | "nonproductive" | "open";
  blocksCurrentTerminalSteal?: true;
  centralPair?: Readonly<{
    fort: "rd" | "hq";
    ice: string;
    credits: number;
    target: number;
    gap: number;
    stateVersion: number;
  }>;
  installRoute?: Readonly<{
    disposition: "productive" | "funding_only";
    progressKind?:
      | "engine_certified_access"
      | "funded_structured_central_defense"
      | "scoreline_central_tax_allocation"
      | "staged_central_defense"
      | "score_material_capacity_release"
      | "agenda_capacity_defense_conversion"
      | "funding_required";
    rezFundingGap?: number;
    projection: KnownCorpFundedIceInstallRouteProjection;
  }>;
  rezReserveNeed?: Readonly<{
    observedAtStateVersion: number;
    currentCredits: number;
    requiredCredits: number;
    fundingGap: number;
    storedRestrictedCredits?: number;
  }>;
  rezRoute?: CorpExactIceRezRouteProjection;
  rezReserveAssessment?: CorpDefenseScoreReserveAssessment;
  restrictedRezFunding?: {
    gap: number;
    quotes: CorpRestrictedCreditRouteQuote[];
  };
  iceRezReserveSourceSupport?: Readonly<{
    context: "rez" | "install_then_rez";
    sourceStateVersion: number;
    needId: string;
    targetIceInstanceId: string;
  }>;
  value: number;
  archivesRecovery?: Readonly<{
    stateVersion: number;
    sourceCardId: string;
    recoveredCardId: string;
  }>;
  choiceResolution?:
    | {
        kind: "ice_protection_or_recovery";
        choiceId: string;
        sourceStateVersion: number;
        selectedOptionId: string;
      }
    | {
        kind: "corp_maintenance";
        choiceId: string;
        sourceCardId: string;
        sourceStateVersion: number;
        selectedOptionId: string;
      }
    | {
        kind: "ice_reserve";
        choiceId: string;
        choiceSource: string;
        sourceStateVersion: number;
        sourceCardId: string;
        runId: RunId | null;
        selectedOptionIds: string[];
        paidCredits: number;
      }
    | {
        kind: "trace_boost";
        choiceId: string;
        choiceSource: string;
        sourceStateVersion: number;
        sourceCardId: string;
        traceId: TraceId;
        selectedOptionId: "boost" | "pass";
      }
    | {
        kind: "maintenance_pair_strain_repair";
        choiceId: string;
        choiceSource: "corp.maintenance_pair_strain_repair";
        sourceStateVersion: number;
        sourceCardId: string;
        selectedOptionId: string;
      }
    | {
        kind: "start_subtype_strain_repair";
        choiceId: string;
        choiceSource: "corp_start.subtype_strain_repair";
        sourceStateVersion: number;
        sourceCardId: string;
        selectedOptionId: string;
      }
    | {
        kind: "successful_run_grip_shuffle";
        choiceId: string;
        choiceSource: string;
        sourceStateVersion: number;
        sourceCardId: string;
        runId: RunId;
        selectedOptionId: "decline" | "shuffle_grip";
      }
    | {
        kind: "global_ice_strain";
        choiceId: string;
        choiceSource: "successful_run.corp_ice_strain";
        sourceStateVersion: number;
        sourceCardId: string;
        runId: RunId;
        selectedOptionId: string;
      }
    | {
        kind: "root_to_hq";
        paidCredits: number;
        choiceId: string;
        choiceSource: "successful_run.corp_root_to_hq";
        sourceStateVersion: number;
        sourceCardId: string;
        runId: RunId;
        selectedOptionIds: string[];
      }
    | {
        kind: "encounter_augmentation";
        choiceId: string;
        choiceSource:
          | "ice_encounter.optional_counter_subroutine"
          | "ice_encounter.optional_strength_counter"
          | "ice_encounter.copy_rezzed_strength";
        sourceStateVersion: number;
        sourceCardId: string;
        runId: RunId;
        selectedOptionId: string;
      }
    | {
        kind: "rez_subtype";
        choiceId: string;
        choiceSource: "corp.rez_ice_subtype";
        sourceStateVersion: number;
        sourceCardId: string;
        selectedOptionId: string;
      }
    | {
        kind: "scored_ice_install";
        choiceId: string;
        choiceSource: string;
        sourceStateVersion: number;
        sourceCardId: string;
        selection: import("../corp/defense/scored-ice-install").ScoredIceInstallSelection;
      }
    | {
        kind: "ice_rez_payment";
        choiceId: string;
        choiceSource: "corp.ice_rez_payment";
        sourceStateVersion: number;
        targetIceInstanceId: string;
        payment: import("../corp/defense/ice-rez-payment-current").CorpDefenseIceRezPayment;
      }
    | {
        kind: "corp_paid_rd_maintenance";
        choiceId: string;
        choiceSource: "corp.paid_rd_maintenance_search";
        sourceStateVersion: number;
        sourceCardInstanceId: string;
        sourceDefinitionId: number;
        selectedOptionId: string;
      }
    | {
        kind: "corp_paid_multicompile";
        choiceId: string;
        choiceSource: "corp.paid_same_title_multicompile";
        sourceStateVersion: number;
        sourceCardInstanceId: string;
        sourceDefinitionId: number;
        selectedOptionId: string;
      }
    | {
        kind: "corp_sysop_root_support";
        choiceId: string;
        choiceSource: "corp.root_support_install" | "corp.root_support_rez";
        sourceStateVersion: number;
        sourceCardInstanceId: string;
        sourceDefinitionId: number;
        selectedOptionId: string;
      }
    | {
        kind: "corp_paid_run_subroutine";
        choiceId: string;
        choiceSource: "printed_subroutine.corp_paid_run";
        sourceStateVersion: number;
        runId: RunId;
        sourceIceInstanceId: string;
        sourceDefinitionId: number;
        subroutineIndex: number;
        selectedOptionId: "pay" | "decline";
      }
    | {
        kind: "runner_bad_publicity";
        choiceId: string;
        sourceStateVersion: number;
        selectedOptionId: string;
      }
    | {
        kind: "marker_order";
        choiceId: string;
        sourceStateVersion: number;
        runId: RunId;
        offer: string;
        selectedOptionId: string;
      }
    | {
        kind: "aardvark_interception";
        choiceId: string;
        sourceStateVersion: number;
        runId: RunId;
        sourceId: string;
        breakerId: string;
        iceId: string;
        rezCredits: number;
        selectedOptionId: "rez_trash_worm" | "decline";
      }
    | {
        kind: "paid_break_countertrace";
        choiceId: string;
        sourceStateVersion: number;
        runId: RunId;
        iceId: string;
        selectedOptionId: string;
        played?: {
          sourceDefinitionId: number;
          bidCredits: number;
          traceLimit: number;
          traceProfile: import("@netgrid/shared").TraceRulesProfile;
        };
      }
    | {
        kind: "subroutine_mode";
        choiceId: string;
        choiceSource: "printed_subroutine.mode";
        sourceStateVersion: number;
        runId: RunId;
        sourceIceInstanceId: string;
        sourceDefinitionId: number;
        subroutineIndex: number;
        selectedOptionId: string;
        traceBidCredits?: number;
        traceRulesProfile?: import("@netgrid/shared").TraceRulesProfile;
      }
    | {
        kind: "archives_root_rez";
        choiceId: string;
        choiceSource: string;
        sourceStateVersion: number;
        selectedOptionId: string;
        targetCardInstanceId: string;
      }
    | {
        kind: "temporary_named_ice_rez";
        choiceId: string;
        choiceSource: "runner_end.rez_temporarily_derezzed_ice";
        sourceStateVersion: number;
        targetIceInstanceId: string;
        selectedOptionId: string;
      }
    | {
        kind: "rez_or_trash_ice";
        choiceId: string;
        choiceSource: string;
        sourceStateVersion: number;
        targetIceInstanceId: string;
        selectedOptionId: string;
        preservedScoreProjectId?: string;
      }
    | {
        kind: "trace_hardware_trash";
        choiceId: string;
        choiceSource: string;
        sourceStateVersion: number;
        traceId: TraceId;
        runId: RunId;
        sourceIceInstanceId: string;
        sourceDefinitionId: number;
        subroutineIndex: number;
        selectedOptionId: string;
        targetCardInstanceId: string;
      }
    | {
        kind: "breaker_counter";
        choiceId: string;
        choiceSource: string;
        sourceStateVersion: number;
        selectedOptionId: string;
        targetCardInstanceId: string;
      }
    | {
        kind: "program_trash";
        choiceId: string;
        choiceSource: string;
        sourceStateVersion: number;
        origin:
          | { kind: "encounter"; runId: RunId }
          | { kind: "trace_success"; traceId: TraceId };
        sourceIceInstanceId: string;
        selectedOptionId: string;
        targetCardInstanceId: string;
        additionalTargets?: readonly {
          optionId: string;
          cardInstanceId: string;
        }[];
      }
    | {
        kind: "agenda_purge_install_targets";
        choiceId: string;
        sourceAgendaId: string;
        sourceStateVersion: number;
        revealedCardIds: string[];
        targets: Array<{
          cardId: string;
          serverId: string;
          optionId: string;
        }>;
      }
    | {
        kind: "start_run_redirect";
        choiceId: string;
        sourceStateVersion: number;
        runId: RunId;
        originalServerId: string;
        selectedOptionId: string;
        target?: {
          sourceCardInstanceId: string;
          sourceDefinitionId: number;
          serverId: string;
          creditCost: number;
        };
      }
    | {
        kind: "start_run_ice_strength";
        choiceId: string;
        sourceStateVersion: number;
        runId: RunId;
        originalServerId: string;
        selectedOptionId: string;
        target: CorpRunStartIceStrengthTarget;
      }
    | {
        kind: "start_run_ice_move";
        choiceId: string;
        sourceStateVersion: number;
        runId: RunId;
        originalServerId: string;
        selectedOptionId: string;
        target: CorpRunStartIceMoveTarget;
      }
    | {
        kind: "classic_deflector_redirect";
        choiceId: string;
        sourceStateVersion: number;
        runId: RunId;
        sourceIceInstanceId: string;
        sourceDefinitionId: number;
        subroutineIndex: number;
        subroutineId: string;
        targetProfile: "archives" | "any_data_fort" | "subsidiary_data_fort";
        creditCost: number;
        autoBreakIfNoTarget: boolean;
        selectedOptionId: string;
        disposition: "redirect" | "decline";
        selectedServerId?: string;
      };
  drawAttemptState?: {
    turnKey: string;
    remainingAttempts: 0 | 1;
    selectedAtStateVersion?: number;
  };
};

export type CorpScoreProtectionInstallSignal = CorpDefenseSignalBase & {
  kind: "score_protection_install";
  phase: "install_ice";
  parentProjectId: string;
  parentNeedId: string;
  delegatedPriorityClass: CorpScorePriorityClass;
  actionId: string;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  effect: "progress" | "satisfied";
  runnerAccessSuccessProbability: ExactProbability;
  totalInstallAndRezCredits: number;
  projection: KnownCorpFundedIceInstallRouteProjection & {
    effect: "progress" | "satisfied";
  };
};

export type CorpScoreProtectionDrawSignal = CorpDefenseSignalBase & {
  kind: "score_protection_draw";
  phase: "draw_for_ice";
  parentProjectId: string;
  parentNeedId: string;
  delegatedPriorityClass: CorpScorePriorityClass;
  actionId: string;
  cleanupReplacementDraw?: boolean;
  drawAttemptState: {
    turnKey: string;
    remainingAttempts: 1;
    selectedAtStateVersion?: number;
  };
};

export type CorpScoreProtectionStagingInstallSignal = CorpDefenseSignalBase & {
  kind: "score_protection_staging_install";
  phase: "install_ice";
  parentProjectId: string;
  parentNeedId: string;
  delegatedPriorityClass: CorpScorePriorityClass;
  actionId: string;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  developmentRisk?: "unmodeled_access_path";
};

export type CorpDefenseSignal =
  | CorpTerminalProtectionInstallSignal
  | CorpGenericDefenseSignal
  | CorpScoreProtectionInstallSignal
  | CorpScoreProtectionStagingInstallSignal
  | CorpScoreProtectionDrawSignal;

export type CorpTerminalProtectionInstallSignal = Omit<
  CorpScoreProtectionStagingInstallSignal,
  "kind" | "phase"
> & {
  kind: "score_protection_terminal_install";
  phase: "install_ice" | "install_defense_support";
};

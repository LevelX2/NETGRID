import type {
  CorpFundedRemoteAccessRiskNeed,
  CorpScoreReserve,
  KnownCorpFundedScoreProtectionAssessment,
} from "../runtime/corp-funded-score-protection";
import type { CorpOpeningRushDecision } from "../runtime/corp-opening-rush";
import type { CorpTerminalAgendaDefense } from "../corp/defense/corp-terminal-agenda-defense";
import type { CorpAgendaWindowComparison } from "../corp/score/score-agenda-window-comparison";

export type CorpScoreSelectionReason =
  | "preserve_asset"
  | "better_window"
  | "prepared_install"
  | "prepared_conversion"
  | "same_project"
  | "reserve_bank_slot";

export type CorpScorePhase =
  | "select_agenda"
  | "recover_score_support"
  | "unlock_remote_creation"
  | "install_counter_bank"
  | "advance_counter_bank"
  | "install_agenda_from_counter_bank"
  | "rez_counter_bank_for_handoff"
  | "rez_counter_bank_for_liquidation"
  | "liquidate_counter_bank"
  | "install_agenda"
  | "hold_safekept_agenda"
  | "convert_agenda"
  | "advance_agenda"
  | "score_agenda";

export type CorpDeferredAdvanceWindow = Readonly<{
  selectedAtStateVersion: number;
  selectedOnTurnSerial: number;
  scoreByTurnSerial: number;
  agendaRequirement: number;
  defenseIceInstanceId: string;
}>;

export type CorpScoreFundingMilestone = Readonly<{
  kind: "score_credit_milestone";
  basis:
    | Readonly<{ kind: "score_route_gap" }>
    | Readonly<{
        kind: "score_protection_gap";
        needId: string;
        observedAtStateVersion: number;
      }>
    | Readonly<{ kind: "score_conversion_floor" }>
    | Readonly<{ kind: "score_deferred_advance_floor" }>
    | Readonly<{ kind: "score_continuation_floor" }>;
  targetCredits: number;
  observedCredits: number;
  remainingGap: number;
  priorityClass: CorpScorePriorityClass;
  hardness: "soft" | "hard";
  deadline: "current_turn" | "next_corp_turn" | "multi_turn";
  releaseCondition: "parent_invalidated_or_higher_priority_preemption";
}>;

export type CorpScoreProjectSignal = {
  /** Current route admission published by cr; evidence only explains it. */
  routeAssessment?:
    | "corp_terminal_agenda_defense"
    | "corp_opening_rush_engine_randomized"
    | "visible_legal_score_conversion"
    | "corp_score_mandatory_draw_exceeds_deck"
    | "corp_funded_protected_score_advance"
    | "corp_first_advance_waits_for_rez_reserve"
    | "corp_last_viable_deckout_matchpoint_advance"
    | "corp_engine_certified_mature_remote_score_advance"
    | "corp_exposed_agenda_progress_preserves_conversion_clock"
    | "corp_deckout_agenda_flood_score_advance"
    | "corp_current_turn_scoreline_unreachable"
    | "corp_forced_agenda_discard_score_attempt"
    | "corp_hq_capacity_score_conversion_attempt"
    | "corp_forced_agenda_lower_exposure_sibling_dominates"
    | "corp_recently_compromised_score_remote_requires_reprotection"
    | "corp_last_draw_hq_agenda_recycle_install"
    | "corp_deckout_agenda_flood_score_install"
    | "corp_access_punishing_agenda_deception_score_install"
    | "corp_uncontested_decoy_bluff"
    | "corp_score_protection_assessment_unknown"
    | "corp_last_click_score_install_deferred"
    | "corp_score_awaits_campaign_slot_release"
    | "corp_score_protection_funding_gap"
    | "corp_last_viable_deckout_matchpoint_install"
    | "corp_engine_certified_mature_remote_score_install"
    | "corp_bounded_staged_score_install"
    | "corp_score_protection_required"
    | "corp_score_horizon_unbounded"
    | "corp_score_credit_horizon_unknown"
    | "corp_same_turn_score_consumes_funded_defense_reserve"
    | "corp_funded_protected_score_install"
    | "corp_comparable_contested_score_window"
    | "corp_contested_install_trial"
    | "corp_contested_advance_trial"
    | "corp_agenda_safekeeping"
    | "corp_agenda_safekeeping_holds"
    | "corp_shorter_terminal_score_route_dominates"
    | "corp_winning_score_sibling_dominates"
    | "corp_ready_score_sibling_dominates_preparation"
    | "corp_resident_score_parent_dominates_sibling_route";
  /** Positive certificate from the existing Engine-quoted same-turn conversion path. */
  sameTurnConversionProof?: "engine_quoted_path";
  advanceBeforeDrawRescue?: true;
  /** Exact fixed costs of an uninterrupted Engine-quoted score route without income or extra clicks. */
  sameTurnConversionResourceCost?: {
    stateVersion: number;
    credits: number;
    clicks: number;
  };
  /** Whole-path valuation facts for action-generating paths without an income prefix.
   * Kept separate from fixed reserve/admission costs: generated clicks are not
   * pre-existing spendable capacity and may not be added to the current budget.
   */
  sameTurnConversionGeneratedActionCost?: {
    stateVersion: number;
    credits: number;
    clicksSpent: number;
    clicksGenerated: number;
  };
  /** Liquid balance after the complete quoted route, before any on-score payout. */
  sameTurnConversionCreditHorizon?: {
    stateVersion: number;
    creditsBeforeScorePayout: number;
  };
  /** Conditional comparison only. No command, choice id or advance funding. */
  scoreShuffle?: import("../corp/defense/score-shuffle-protection").ScoreShuffle;
  taxTrade?: NonNullable<
    ReturnType<typeof import("../corp/defense/score-open-tax").openTerminalTax>
  > & { coveredAlternative?: true };
  /** Disposition only. Never include a rejected cashout in the direct route. */
  rejectedCounterCashout?: {
    stateVersion: number;
    actionId: string;
    evidenceCode: string;
  };
  /** The exact advance that would skip a funded current-turn cashout. */
  sameTurnCounterCashout?: {
    stateVersion: number;
    replacedAdvanceActionId: string;
  };
  normalAdvanceChoice?: import("../corp/normal-advance-choice").NormalAdvanceChoiceBinding;
  startOverloadAdvance?: import("../corp/score/start-overload-advance").StartOverloadAdvanceBinding;
  paidAdvancementChoice?: import("../corp/score/score-paid-advancement-choice").PaidAdvancementChoiceBinding;
  projectId: string;
  agendaDefinitionId?: number;
  agendaPoints: number;
  agendaInstanceId?: string;
  serverId?: string;
  actionIds?: string[];
  routeSemanticActionTypes?: string[];
  phase: CorpScorePhase;
  sameTurnCloseout: boolean;
  deadlinePressure?: boolean;
  /** Advance pressure originates only in exposure, with no independent deadline. */
  exposureOnlyAdvance?: true;
  protectionNeed?: CorpFundedRemoteAccessRiskNeed;
  agendaWindowComparison?: CorpAgendaWindowComparison;
  capacityDevelopment?: true;
  capacityAttempt?: ReturnType<
    typeof import("../corp/score/score-hq-capacity-conversion").congestedScoreAttempt
  >;
  /** Current, native-quoted custody; never a promise of a funded score. */
  safekeeping?: {
    kind: "agenda_safekeeping";
    observedAtStateVersion: number;
    minimumProtectionCredits: number;
    futureScoreCredits?: number;
    protectionReserve: CorpScoreReserve;
    protection: KnownCorpFundedScoreProtectionAssessment;
  };
  terminalDefense?: CorpTerminalAgendaDefense;
  /**
   * Current-state score-horizon evidence derived by cr from
   * state-bound Engine rez and post-rez run quotes. A downstream defense
   * support search may preserve this certificate, but must not replace it
   * with a second protection verdict.
   */
  scoreHorizonCertification?: Readonly<{
    kind: "affordable_engine_quoted_defense_layers";
    observedAtStateVersion: number;
    serverId: string;
    layerInstanceIds: readonly [string, string];
    requiredCredits: number;
    requiredAgendaPoints: number;
  }>;
  uncertainty?: {
    kind: "later_score_route";
    knowledge: "unknown";
    reason: string;
    currentActionScope: "exact_install_only";
  };
  fundingGap?: number;
  sameTurnFundingActionIds?: string[];
  /** Minimum progress for this install before handing over to the Runner. */
  installDevelopment?: Readonly<{
    serverId: string;
    advancesDue: number;
    turn: number;
  }>;
  /** Carried by the score campaign only after its exact funding head is selected. */
  deferredAdvanceWindow?: CorpDeferredAdvanceWindow;
  /** Requotable current-turn draw/credit opportunity cost of preserving the window. */
  deferredAdvanceBudget?: Readonly<{
    advancesDue: number;
    requiredCredits: number;
  }>;
  /**
   * Published by cr for its exact current credit objective.
   * Support leaves may advance it and lower-priority siblings may preserve it,
   * but neither may derive a competing target or retain it after the parent is
   * invalidated.
   */
  fundingMilestone?: CorpScoreFundingMilestone;
  conversion?: {
    remainingAdvancementClicks: number;
    remainingScoreCredits: number;
    existingRemoteIceCount: number;
    existingRemoteRezzedIceCount: number;
    residentParent: boolean;
    runnerStealPoints: number;
    runnerStealIsMatchpoint: boolean;
    realizedStrategySupportCount: number;
  };
  /** Exact route selected by cr for an advancement choice. */
  advancementCounterChoiceBinding?:
    | {
        kind: "move_advancement";
        sourceCardId: string;
        targetCardId: string;
        amount: number;
      }
    | {
        kind: "place_advancement";
        placements: Array<{ targetCardId: string; amount: number }>;
      };
  /** Exact current recovery target chosen by this Score parent. */
  recoveryChoiceBinding?: {
    sourceCardId: string;
    recoveredCardId: string;
    stateVersion: number;
  };
  /**
   * Published only by cr from an Engine continuation quote.
   * corp.defend_servers may preserve this request but must never reconstruct it.
   */
  continuationReserve?: {
    agendaCardId: string;
    serverId: string;
    requiredCreditsBeforeNextCorpTurn: number;
    /** Same handover, conditional on two future mandatory draws and unchanged costs. */
    requiredCreditsForSecondCorpTurn?: number;
    remainingAdvancementCounters: number;
    nextCorpTurnGuaranteedFlexibleClicks: number;
    certifiedCreditGainFromFreeClicks: number;
    /** Current-turn income clicks left after matching basic-funded progress. */
    incomeWindow?: {
      stateVersion: number;
      clicks: number;
      targetCredits: number;
      sameTurnCloseout: boolean;
    };
  };
  openingRush?: CorpOpeningRushDecision;
  setupNeed?: {
    needId: string;
    actionId: string;
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
  };
  /**
   * Narrow, Engine-certified preparation state for an advanceable Corp asset
   * that can later move its own advancement counters to an agenda. This is a
   * score-plan concern, never a generic hand-development or economy route.
   */
  counterBank?: {
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
    serverId: string;
    advancementCounters: number;
    counterTarget: number;
    quoteStateVersion: number;
  };
  /** Free preparation of this same admitted agenda installation, never a separate liquidation goal. */
  counterBankReplacement?: {
    installActionId: string;
    stateVersion: number;
  };
  /** An exact current payout prefix can preserve the same next-turn score. */
  campaignSlotRelease?: {
    payoutActionId: string;
    sourceCardInstanceId: string;
    stateVersion: number;
  };
  terminalScore: boolean;
  preventsTerminalSteal?: boolean;
  /** Exact installation horizon closes a winning score before unavoidable deckout. */
  lastDrawScoreSurvival?: boolean;
  feasible: boolean;
  evidenceCode: string;
};

export type CorpScorePriorityClass = "P1" | "P2" | "P3" | "P4";

export function corpScoreClosesBeforeMandatoryDraw(
  project: CorpScoreProjectSignal,
): boolean {
  return project.feasible && project.sameTurnCloseout && project.terminalScore;
}

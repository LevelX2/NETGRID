import type { RunnerFundingRouteAssessment } from "../../plans/runner-funding-contracts";

export type OnPlayTagRemovalBinding = {
  actionId: string;
  choiceId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  selectedOptionId: string;
  optionIds: string[];
};

export type RunnerSelfTagPreventionNeed = {
  needId: string;
  parentPlanInstanceId: string;
  stateVersion: number;
  serverId: string;
  runActionId: string;
  installActionId: string;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  creditSaving: number;
  parentValue: number;
};

export type RunnerProgramTrashBackupBinding = {
  stage: "offer" | "targets";
  actionId: string;
  choiceId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  optionIds: string[];
  selectedOptionIds: string[];
};

/** Exact Engine option shared by the Run and Defense prevention owners. */
export type RunnerPreventionChoiceBinding = {
  actionId: string;
  choiceId: string;
  stateVersion: number;
  optionId: string;
  sourceId?: string;
  sourceIndex?: number;
  creditCost: number;
  poolCreditCost: number;
  entersMaintenance: boolean;
  drawAmount: number;
  endsRunOnUse?: true;
};

export type RunnerDefenseSignals = {
  deferredTagRemovalPreparations?: Array<{
    actionId: string;
    stateVersion: number;
    removableTags: number;
  }>;
  maintenancePreventionChoice?: RunnerPreventionChoiceBinding;
  onPlayTagRemovalBinding?: OnPlayTagRemovalBinding;
  programTrashBackupBinding?: RunnerProgramTrashBackupBinding;
  selfTagPreventionNeed?: RunnerSelfTagPreventionNeed;
  activeTags: number;
  visibleTagPunish: boolean;
  persistentHazardCounterRemovalAvailable: boolean;
  runQuotaRemovalValues?: Record<string, number>;
  cyberPsychosisRemovalValues?: Record<string, number>;
  murphyRemovalValues?: Record<string, number>;
  persistentHazardCounterFundingNeed?: {
    needId: "runner-defense-persistent-hazard-counter-funding";
    parentPlanInstanceId: string;
    counterType: string;
    observedAmount: number;
    targetCredits: number;
    currentCreditsAtRevalidation: number;
    gap: number;
    actionIds: string[];
    revalidation: { stateVersion: number; status: "defense_parent_open" };
    evidenceCode: string;
  };
  pendingDamage: number;
  damagePreventionNeeded: boolean;
  handSize: number;
  minimumHandBuffer: number;
  nextCorpTurnBufferTarget?: number;
  nextCorpTurnPartialTagClearIds?: string[];
  nextCorpTurnTagProtectionActionIds?: string[];
  nextCorpTurnCapacityInstallActionIds?: string[];
  nextCorpTurnGripPreservation?: true;
  optionalRunEnablesNextCorpPunish?: true;
  preserveHandBeforeIncompleteTagClear?: boolean;
  drawAllowed: boolean;
  handBufferActionIds?: string[];
  confirmedDamageTaxedDrawActionIds?: string[];
  forgoUnsafeRunCapacity: boolean;
  forgoExhaustedStandardCapacity?: boolean;
  forgoTerminalDeckPressureCapacity?: boolean;
  agendaScoreLicenseInstallActionId?: string;
  scoreBonusInstallActionId?: string;
  trashShieldInstallActionId?: string;
  ripCounterShieldInstallActionId?: string;
  scoreBonusBinding?: import("./score-bonus-response").ScoreBonusDefenseBinding;
  negotiatedInitiatorActionId?: string;
  negotiatedInitiatorLowPool?: true;
  negotiatedChoiceBinding?: import("../../actions/negotiated-choice-facts").NegotiatedChoiceBinding;
  discardChoiceBinding?: RunnerDiscardChoiceBinding;
  damageReplacementBinding?: {
    actionId: string;
    choiceId: string;
    stateVersion: number;
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
    replacementKind:
      | "flatline_to_tag"
      | "prevent_meat_add_bad_publicity"
      | "installed_flatline_prevention";
    selectedOptionId: string;
    optionIds: string[];
  };
  tagClearFundingNeed?: {
    needId: "runner-defense-tag-clear-funding";
    parentPlanInstanceId: string;
    targetCredits: number;
    currentCreditsAtRevalidation: number;
    gap: number;
    actionIds: string[];
    bankFunding?: {
      activeTags: number;
      routeAssessment: RunnerFundingRouteAssessment;
    };
    revalidation: {
      stateVersion: number;
      status: "defense_parent_open";
    };
    evidenceCode: string;
  };
  reactionReserveNeed?: {
    needId: "runner-defense-reaction-reserve";
    parentPlanInstanceId: string;
    targetCredits: number;
    currentCreditsAtRevalidation: number;
    gap: number;
    actionIds: string[];
    revalidation: {
      stateVersion: number;
      status: "defense_parent_open";
    };
    evidenceCode: string;
  };
  defenseSupportInstallActionIds?: string[];
  defenseSupportRejectedInstallActionIds?: string[];
  defenseSupportInstallValues?: Record<string, number>;
  handBufferPriorityClass: "P3" | "P4" | "P5";
  evidenceCodes: string[];
};

export type RunnerDiscardChoiceBinding = {
  actionId: string;
  choiceId: string;
  observedAtStateVersion: number;
  selectedOptionIds: string[];
  discardedCardInstanceIds: string[];
  retainedCardInstanceIds: string[];
  emergencyKeepCardInstanceIds: string[];
  evidenceCodes: string[];
};

export type DefenseState = {
  kind: "defense";
  phase:
    | "clear_tags"
    | "choose_tag_removal"
    | "fund_tag_clear"
    | "clear_persistent_hazard_counter"
    | "fund_persistent_hazard_counter"
    | "prevent_damage"
    | "install_defense_support"
    | "build_hand_buffer"
    | "build_reaction_reserve"
    | "negotiated_response"
    | "score_bonus_response"
    | "install_score_bonus_interrupt"
    | "install_runner_trash_shield"
    | "install_runner_rip_counter_shield"
    | "negotiate_offer"
    | "install_agenda_score_license"
    | "discard_window"
    | "replace_damage"
    | "back_up_trashed_programs"
    | "forgo_unsafe_run"
    | "forgo_exhausted_options"
    | "forgo_terminal_deck_pressure";
  signals: RunnerDefenseSignals;
};

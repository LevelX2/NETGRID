import type {
  CounterType,
  DamageType,
  Side,
  TimingPointId,
  ActionType,
  CardType,
} from "./game-types";
import type {
  CardInstanceId,
  SubroutineProvenance,
  CanonicalCapabilityId,
  CardDefinitionId,
} from "./identifiers";

export type FixedPlayCostDefinition = {
  kind: "fixed";
  credits: number;
};

export type VariableXPlayCostDefinition = {
  kind: "variable_x";
  minimumX: number;
  creditsPerX: number;
  maximumX: {
    kind: "context";
  };
};

export type PlayCostDefinition =
  | FixedPlayCostDefinition
  | VariableXPlayCostDefinition;

export type TraceSuccessEffect =
  | { type: "add_tag"; amount: number }
  | {
      type: "add_tags_and_lose_credits";
      tagAmount: number;
      creditAmount: number;
    }
  | { type: "net_damage"; amount: number }
  | { type: "add_tags_by_trace_margin_over_runner_link" }
  | { type: "add_counter"; counterType: CounterType; amount: number }
  | {
      type: "add_tag_and_counter";
      tagAmount: number;
      counterType: CounterType;
      amount: number;
    }
  | { type: "end_run_and_run_lock"; amount: number }
  | { type: "end_run_trash_program_and_run_lock"; amount: number }
  | {
      type: "end_run_trash_hardware_and_unpreventable_meat_damage";
      amount: number;
    }
  | {
      type: "trash_runner_resource_and_add_tag";
      targetCardInstanceId: CardInstanceId;
    }
  | { type: "prevent_first_paid_break" }
  | { type: "none" };

export type SubroutineType =
  | "reduce_next_inner_ice_rez_cost"
  | "gain_credits_and_bypass_inner_ice"
  | "corp_optional_draw"
  | "end_the_run_if_last_passage_resolved"
  | "end_the_run_if_runner_icebreaker_counter"
  | "roll_below_runner_icebreaker_counter_to_end_run"
  | "roll_die_credit_or_optional_draw"
  | "choose_mode"
  | "end_the_run"
  | "end_the_run_unless_runner_pays"
  | "corp_pay_to_end_run"
  | "corp_pay_to_redirect_or_jack_out"
  | "corp_gain_credit"
  | "runner_lose_credits"
  | "runner_lose_actions"
  | "give_runner_tag"
  | "do_damage"
  | "random_damage"
  | "initiate_trace"
  | "end_the_run_and_trash_source_at_end_of_turn"
  | "add_icebreaker_counter_if_runner_icebreaker_counter"
  | "add_icebreaker_strength_penalty"
  | "runner_select_installed_trash"
  | "trash_installed_program"
  | "trash_installed_program_unless_runner_pays"
  | "set_run_encounter_tax"
  | "set_run_break_subroutine_cost_modifier"
  | "set_run_rip_break_subroutine_cost_modifier"
  | "set_run_unbroken_subroutine_damage"
  | "set_run_future_end_the_run_subroutine"
  | "set_run_active_ice_program_trash"
  | "runner_lose_stealth_credits_from_each_source"
  | "set_run_future_strength_bonus"
  | "set_next_encounter_unless_fully_break_damage"
  | "set_next_encounter_lock"
  | "set_next_encounter_no_break_subroutines"
  | "set_run_jack_out_lock"
  | "set_runner_forgo_next_action"
  | "end_the_run_and_runner_forgoes_next_action"
  | "set_runner_run_lock_actions"
  | "set_run_jack_out_additional_cost"
  | "set_run_pass_rezzed_ice_program_trash"
  | "secret_spend_compare_end_run_unless_corp_spent_at_least_runner"
  | "reveal_corp_rd_top"
  | "reorder_corp_rd_top2"
  | "deflect_run"
  | "rewind_run_to_rezzed_ice_by_die"
  | "corp_burn_hosted_ice_trash_program"
  | "first_encounter_outermost_rewind"
  | "corp_optional_paid_same_fort_advancement";

export type SubroutineDefinition = {
  runnerIcebreakerCounter?: { counterType: CounterType; minimum: number };
  runnerSelectedTrashTargetType?: "program" | "hardware";
  programTarget?: "faceup_runner_controlled_programs";
  trashCountByRunnerIcebreakerCounter?: {
    counterType: "rip";
    multiplier: number;
  };
  id: string;
  /** Stable internal origin, independent of its current encounter slot. */
  provenance?: SubroutineProvenance;
  type: SubroutineType;
  amount?: number;
  derivedAmount?: {
    kind: "relative_ice_dynamic_damage";
    ownerCapabilityKey: string;
  };
  damageType?: DamageType;
  damagePerRunnerIcebreakerCounter?: "rip";
  jackOutCostPerRunnerIcebreakerCounter?: "rip";
  /** Whether damage from this subroutine permits prevention; absent means true. */
  preventable?: boolean;
  /** One damage subroutine also ends the run when it resolves. */
  endRunAfterDamage?: true;
  dieFaces?: 6;
  damageOnResults?: number[];
  corpCreditsOnOtherResults?: number;
  creditOnResults?: readonly number[];
  creditAmount?: number;
  drawAmount?: number;
  traceLimit?: number;
  additionalCopiesPerRunnerIcebreakerCounter?: "rip";
  traceLimitPerRunnerIcebreakerCounter?: "rip";
  dieEndRunCounterType?: "rip";
  traceSuccessEffect?: TraceSuccessEffect;
  runFutureStrengthCancelPaymentAmount?: number;
  requiresSuccessfulTraceSubroutineIndex?: number;
  deflectorTarget?: "archives" | "any_data_fort" | "subsidiary_data_fort";
  deflectorCost?: number;
  deflectorAutoBreakIfNoTarget?: boolean;
  breakTags?: string[];
  /** One printed, breakable subroutine; the Corp selects one exclusive resolution. */
  modes?: readonly {
    id: string;
    costs: readonly MaintenanceEntryCostDefinition[];
    subroutine: SubroutineDefinition;
  }[];
};

/** Shared source-state cost, used by activated abilities and printed modes. */
export type MaintenanceEntryCostDefinition = {
  kind: "enter_maintenance";
  amount: 1;
};

export type CostRequirement =
  | { kind: "click"; amount: number }
  | {
      kind: "credit";
      amount: number;
      source?: "credit_pool" | "future_hosted" | "future_recurring";
    }
  | { kind: "tag"; amount: number }
  | { kind: "counter"; counterType: string; amount: number; sourceRef: string };

export type AbilityKind =
  | "paid"
  | "triggered"
  | "static"
  | "setup"
  | "future_interrupt"
  | "future_replacement";

export type ModifierKind = "base_link" | "memory_limit" | "starting_credits";

export type ModifierDefinition = {
  modifierId: string;
  kind: ModifierKind;
  side: Side;
  amount: number;
  duration: "setup" | "static";
  sourceAbilityId?: string;
};

export type AbilityRef = {
  sourceCardInstanceId: CardInstanceId;
  sourceAbilityId: CanonicalCapabilityId;
};

export type AbilityDefinition = {
  id: string;
  type: "pump_strength" | "break_subroutine" | "approach_ice_expose";
  cost: { credits: number };
  amount?: number;
  iceSubtype?: string;
  subroutineTypes?: SubroutineType[];
  subroutineBreakTags?: string[];
  postBreakStealthLoss?: number;
  count?: number;
  timingPoint: TimingPointId;
  kind?: AbilityKind;
  allowedTimingPoints?: TimingPointId[];
  effectRef?: string;
  publicActionType?: ActionType;
  useLimit?: "once_per_run";
};

export type CardDefinitionNumericFields = {
  cost: number | null;
  installCost: number | null;
  memoryCost: number | null;
  strength: number | null;
  rezCost: number | null;
  trashCost: number | null;
  advancementRequirement: number | null;
  agendaPoints: number | null;
};

export type VariableStrengthDefinition =
  | {
      kind: "paid_x";
      minimumStrength: number;
      maximumStrength: number;
    }
  | {
      kind: "random_die";
      dieSides: number;
    };

export type ResolvedStrengthDefinition =
  | { kind: "fixed"; value: number }
  | VariableStrengthDefinition
  | { kind: "not_applicable" };

export type CardDefinition = {
  id: CardDefinitionId;
  title: string;
  side: Side;
  type: CardType;
  subtypes: string[];
  implementationStatus: "playable_mvp";
  abilityEnabled?: boolean;
  cost?: number;
  playCost?: PlayCostDefinition | null;
  installCost?: number;
  memoryCost?: number;
  memoryLimitBonus?: number;
  maxHandSizeBonus?: number;
  strength?: number;
  variableStrength?: VariableStrengthDefinition;
  baseLink?: number;
  rezCost?: number;
  trashCost?: number;
  advancementRequirement?: number;
  agendaPoints?: number;
  recurringCredits?: number;
  rulesText: string;
  abilities?: AbilityDefinition[];
  modifiers?: ModifierDefinition[];
  subroutines?: SubroutineDefinition[];
  mechanics: string[];
  markCounterDisplay?: {
    id: string;
    label: string;
    ariaLabelName: string;
  };
};

export type ResolvedCardDefinition =
  | (Omit<CardDefinition, "type" | "playCost" | "variableStrength"> & {
      type: "event" | "operation";
      playCost: PlayCostDefinition;
      numeric: CardDefinitionNumericFields;
      strengthModel: ResolvedStrengthDefinition;
    })
  | (Omit<CardDefinition, "type" | "playCost" | "variableStrength"> & {
      type: Exclude<CardType, "event" | "operation">;
      playCost: null;
      numeric: CardDefinitionNumericFields;
      strengthModel: ResolvedStrengthDefinition;
    });

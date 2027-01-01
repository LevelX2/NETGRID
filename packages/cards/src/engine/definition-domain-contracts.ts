/**
 * Defines serializable access, run, utility, lifecycle, and scored-agenda domains.
 *
 * This module is declarative only: it must not execute effects, query
 * GameState, or contain concrete card IDs.
 */
import type {
  CardType,
  CounterType,
  DamageType,
  EventVisibilityClass,
  PurgeableRunnerVirusCounterType,
  ServerId,
} from "@netgrid/shared";
import type { CardLifecycleTriggeredAbilityImplementation } from "./definition-ability-contracts";
import type {
  AddressableCapabilityContract,
  CapabilityKey,
} from "../capability-identity";
import type {
  CardAccessZone,
  CardAbilityCostImplementation,
  CardConditionImplementation,
} from "./definition-core-contracts";
import type {
  CardEffectImplementation,
  CardTraceSuccessEffectImplementation,
} from "./definition-effect-contracts";

export type CardSelfRezWindowImplementation = AddressableCapabilityContract & {
  kind: "trace_attempt";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardLifecycleImplementation = {
  // These lifecycle hooks are deliberately narrow CardImplementation entry
  // points. They are not a general trigger registry with priorities or choices.
  on_rez?: readonly CardEffectImplementation[];
  on_install?: readonly CardEffectImplementation[];
  on_score?: readonly CardEffectImplementation[];
  on_leave_play?: readonly CardEffectImplementation[];
  /** A rezzed Root source reacts to two distinct causes with its last installed counters. */
  on_corp_root_departure?: {
    drawPerAdvancementOnOverwrite: number;
    discardPerAdvancementOnRunnerTrash: number;
    visibility: "public";
  };
  /** First actual runner trash of another installed card in this fort, shared across copies. */
  on_first_other_corp_fort_card_trashed_during_run?: {
    creditCost: number;
    netDamage: number;
    visibility: "public";
  };
  /** Preventable packets bound at the source's physical departure from the Runner rig. */
  on_own_runner_installation_departure_damage?: {
    simultaneousResolution: { kind: "order_independent_between_copies" };
    packets: readonly { damageType: DamageType; amount: number }[];
    visibility: "public";
  };
  /** A currently installed source reacts to another permanent leaving the Runner rig. */
  on_other_runner_installation_leaves?: {
    watchedTypes: readonly ("program" | "hardware" | "resource")[];
    effect: "trash_source";
    visibility: "public";
  };
  /** A bound, optional repair on a single matching ICE protecting the source fort. */
  on_corp_start_optional_strain_repair?: AddressableCapabilityContract & {
    amount: 1;
    visibility: "hidden_info_barrier";
  };
  /** A Corp root banks public bits at actual Runner start; a successful run on that fort clears them. */
  on_runner_start_corp_fort_income_bank?: {
    amount: number;
    clearOn: "successful_run_on_source_fort";
    visibility: "public";
  };
  start_of_corp_turn?: readonly (CardLifecycleTriggeredAbilityImplementation & {
    /** A single bounded take_hosted_credits effect; choose any whole amount including zero. */
    chooseHostedCreditAmount?: true;
  })[];
  start_of_runner_turn?: readonly CardLifecycleTriggeredAbilityImplementation[];
  end_of_runner_turn?: readonly CardLifecycleTriggeredAbilityImplementation[];
  on_runner_normal_maintenance?: { kind: "optional_run_after_first" | "trash_source_strain_rezzed_ice"; visibility: "public" };
  on_runner_run_tag_receipt?: { effect: "trash_source_remove_one_tag"; visibility: "public" };
  on_runner_run_start?: readonly CardLifecycleTriggeredAbilityImplementation[];
  /** The printed timing explicitly permits rez immediately before this source's Corp-turn-start ability. */
  can_rez_at_start_of_corp_turn?: boolean;
};

export type CardInstallTargetBindingImplementation = {
  kind:
    | "choose_data_fort_on_install"
    | "choose_installed_ice_on_install"
    | "choose_icebreaker_subtype_on_install";
  stores: "selectedServerId" | "selectedCardId" | "selectedSubtype";
  choices?:
    | readonly "code_gate"[]
    | readonly ("code_gate" | "sentry" | "wall")[];
  visibility: Extract<EventVisibilityClass, "public" | "hidden_info_barrier">;
};

export type CardRezTargetBindingImplementation = {
  kind: "choose_ice_subtype_on_rez";
  stores: "selectedSubtype";
  choices: readonly ("code_gate" | "sentry" | "wall")[];
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardCorpUtilityPlayCostImplementation = {
  playCost?: {
    kind: "printed";
    additionalClicks: 1;
  };
};

export type CardCorpUtilityImplementation = (
  | {
      kind: "pay_for_same_title_hq_install_then_rez";
      maximumCopies: 5;
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "corp_sysop_root_support";
      subtype: "sysop";
      relocationCredits: number;
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "swap_two_installed_ice_then_optional_rez";
      targets: 2;
      optionalRez: "swapped_ice_normal_cost";
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "trash_open_runner_resource_or_look_grip";
      resourceSubtypes: readonly string[];
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "trash_unique_resource_or_remove_heap_then_bad_publicity";
      badPublicity: number;
    }
  | {
      kind: "selective_virus_counter_removal";
      maximum: 2;
      turnStartCredits: 6;
      visibility: "public";
    }
  | {
      kind: "return_installed_runner_title_copies";
      minimumRunnerTags: number;
      minimumLifetimeRuns: number;
      creditPerCopy: number;
      excludedProgramSubtypes: readonly ("stealth" | "daemon")[];
      excludedHardwareSubtypes: readonly ("cybernetics" | "chip")[];
      visibility: "public";
    }
  | {
      kind: "recall_runner_stack_definition";
      badPublicity: 3;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "trash_up_to_from_rd_gain_credits";
      maximum: number;
      creditsPerCard: number;
    }
  | {
      kind: "draw_corp_cards_then_order_hq_on_rd";
      drawCount: number;
      putBackCount: number;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "install_hq_ice_innermost_without_install_costs";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      /** Optional differently named, shared-subtype replacement; normal costs after the predecessor leaves. */
      kind: "exchange_rezzed_upgrade_from_rd";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "purge_virus_location_or_draw_then_bottom_hq";
      purgeDrawCount: number;
      drawCount: number;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "gain_restricted_install_actions";
      amount: 3;
      mayStopEarly: true;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "corp_archives_to_hq";
      filter?: {
        cardType: Extract<CardType, "ice" | "upgrade">;
      };
      maxSelections?: 1 | "all";
      revealToRunner?: true;
      activatedRecovery?: { actions: number; credits: number };
      installedIceTrashProtection?: { credits: number; mayRezOnAttempt: true };
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "draw_corp_cards_then_shuffle_hq_card_into_rd";
      drawCount: 5;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "corp_rd_top_reorder";
      count: 5;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "encounter_tag";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "gain_credits_from_stolen_agenda_advancement_history";
      multiplierPerAdvancementCounter: 3;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "trash_runner_resources_if_tagged";
      min: 0;
      max: 2;
      selectionOrdering: "ordered";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "trash_runner_resources";
      minimumRunsLastTurn: number;
      min: number;
      max: number;
      selectionOrdering: "unordered";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "grant_runner_run_quota";
      minimumRunnerTags: 1;
      minimumRunsLastTurn: 2;
      damageAmount: 1;
      removalClickCost: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "grant_runner_cyber_psychosis";
      minimumRunnerTags: 1;
      removalClickCost: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "trash_cybernetics_then_unpreventable_meat_damage";
      minimumRunnerTags: 2;
      maximumTargets: 2;
      damageAmount: 2;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "pay_to_add_partition_counters";
      maximum: 2;
      creditsPerCounter: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "installed_hardware_trash_by_counter";
      excludesSubtype: "cybernetics";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "runner_memory_limit_modifier_until_end_of_turn";
      operation: "reduce";
      amount: number;
      condition: "runner_tagged";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "shuffle_hq_into_rd_then_draw_same_count";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "move_installed_corp_card_to_hq";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "end_turn_tag_if_runner_received_tag";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "counter_prevention_replacement";
      cost: { kind: "credit"; amount: 1 };
      limit: "once_per_turn_per_source";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "run_start_tax";
      amount: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "run_start_lose_runner_credits_per_tag";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "corp_start_turn_tag_roll_per_runner_run_last_turn";
      dieFaces: 6;
      tagOn: number;
      optional: true;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "corp_draw_extra_then_bottom_one";
      extraDraw: 1;
      bottom: "one_drawn_card";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "run_start_liquid_counter_pool";
      amountPerRun: 1;
      counterType: Extract<CounterType, "ldl">;
      mayRezAtRunStart: true;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "recurring_liquid_counter_pool";
      counterType: Extract<CounterType, "quality">;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "recurring_trace_credit_pool";
      amount: 1;
      counterType: Extract<CounterType, "bit">;
      spendWindow: "trace";
      refresh: "start_of_corp_turn_after_use";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "advance_counter_temporary_install_rez_credits";
      amount: number;
      creditsPerCounter: number;
      cleanup: "end_of_turn";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "advance_counter_temporary_trace_credits";
      amount: number;
      creditsPerCounter: number;
      timing: "during_trace_attempt";
      cleanup: "trace_end";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "corp_run_hq_draw";
      cost: { kind: "credit"; amount: number };
      timing: "during_run_on_hq";
      amount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "same_fort_advancement_counters_to_run_credits";
      cost: { kind: "tap_source" };
      creditsPerCounter: number;
      timing: "during_run";
      cleanup: "run_end";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "x_future_actions_and_credit_forfeit";
      costMultiplier: 2;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "start_run_redirect_to_source_fort";
      cost: { credits: number };
      timing: "run_start";
      redirectTarget: "source_fort";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "fort_start_reorder_ice";
      cost: { kind: "credit"; amount: 0 };
      timing: "start_of_run";
      target: "source_fort";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "fort_start_runner_spend_cap";
      timing: "start_of_run";
      target: "source_fort";
      mayRezAtWindow: true;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "trash_own_rezzed_ice_gain_credits";
      gainCredits: number;
      target: "own_rezzed_ice";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "expose_prevention";
      cost: { kind: "credit"; amount: number };
      timing: "during_expose_attempt";
      mayRezAtWindow?: true;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "meat_damage_boost";
      cost: { kind: "advancement_counter"; amount: number };
      amount: number;
      timing: "successful_meat_damage";
      visibility: Extract<EventVisibilityClass, "public">;
    }
) &
  CardCorpUtilityPlayCostImplementation;

export type CardHiddenReplacementLongtailImplementation =
  | {
      kind: "successful_run_fort_ice_reorder";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "secret_spend_guess_then_targeted_bypass_run";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "conceal_and_reorder_installed_ice";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "delayed_install_with_counter_countdown";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "delayed_agenda_access_replacement";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "purge_replacement_with_runner_virus_counter_cleanup";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    };

export type CardCorpTrashInstalledRunnerSourceImplementation = {
  kind:
    | "corp_trash_installed_runner_resource"
    | "corp_return_installed_runner_resource";
  /** Only meaningful for a trash, never for returning to the Grip. */
  trashCannotBePrevented: boolean;
  timing: "corp_main";
  cost: { clicks: 1; credits: number };
  target: "source";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardRunnerUtilityLongtailImplementation =
  | (AddressableCapabilityContract & {
      kind: "central_stored_access_trash_and_grip_redraw";
      handSizeReduction: 2;
      activation: "once_per_own_turn";
      permittedServers: readonly ["hq", "rd"];
      trashOneStoredCard: true;
      includeNormallyUntrashable: true;
      redrawCost: { clicks: 1; credits: 2 };
      redrawCount: 2;
      visibility: "public";
    })
  | (AddressableCapabilityContract & {
      kind: "central_run_strength_marker_access_ice_install";
      penaltyCounters: 1;
      activation: "once_per_own_turn";
      permittedServers: readonly ["hq", "rd"];
      trashNegativeInstalledBreakers: true;
      visibility: "public";
    })
  | (AddressableCapabilityContract & {
      kind: "resource_sacrifice_remote_run_no_access_trash";
      cost: { kind: "trash_installed_resource"; amount: 1; allowsSource: true };
      activation: "once_per_own_turn";
      target: "subsidiary_fort";
      visibility: "public";
    })
  | (AddressableCapabilityContract & {
      kind: "pass_unrezzed_ice_bug_counter";
      visibility: "public";
    })
  | (AddressableCapabilityContract & {
      kind: "trash_accessed_unscorable_agenda";
      visibility: "public";
    })
  | (AddressableCapabilityContract & {
      kind: "strength_bound_stealth_trash";
      visibility: "public";
    })
  | (AddressableCapabilityContract & {
      kind: "strength_bound_stealth_bypass";
      passCost: number;
      strengthCost: number;
      strengthGain: number;
      visibility: "public";
    })
  | (AddressableCapabilityContract & {
      kind: "strength_bound_die_bypass";
      passCost: 2;
      strengthCost: 3;
      strengthGain: 1;
      passOnOrBelow: 4;
      failureCoreDamage: 1;
      visibility: "public";
    })
  | {
      kind: "replace_installed_program_trash_with_host_on_source";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | (AddressableCapabilityContract & {
      kind: "convert_just_passed_ice_subtype";
      timing: "after_passing_fully_broken_ice";
      from: readonly ["wall", "sentry"];
      to: "code_gate";
      credits: 3;
      trashSource: true;
      visibility: "public";
    })
  | {
      kind: "trash_fully_broken_passed_ice";
      timing: "after_passing_fully_broken_ice";
      target: "that_ice";
      costs: readonly [
        { kind: "trash_source"; amount: 1 },
        { kind: "target_rez_cost"; target: "that_ice" },
      ];
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "derez_fully_broken_passed_ice_and_end_run";
      cost: { kind: "credit"; amount: number };
      timing: "after_passing_fully_broken_ice";
      target: "that_ice";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "derez_fully_broken_passed_ice";
      cost:
        | { kind: "trash_source" }
        | { kind: "credit"; amount: number; enterMaintenance: true };
      timing: "after_passing_fully_broken_ice";
      target: "that_ice";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | (AddressableCapabilityContract & {
      kind: "add_counters_to_fully_broken_passed_ice";
      cost: { kind: "credit"; amount: number };
      timing: "after_passing_fully_broken_ice";
      target: "that_ice";
      limit:
        | "once_per_run_per_source"
        | "once_per_turn_per_definition_after_normal_maintenance";
      counterType: "strain";
      amount: number;
      counterEffect: {
        kind: "ice_strength";
        amountPerCounter: number;
        minimumStrength: 0;
      };
      visibility: Extract<EventVisibilityClass, "public">;
    })
  | {
      kind: "hq_access_expose_all_installed_corp_cards";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "rabbit_ice_trace_limit_reduction";
      amount: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "trace_link_end_run_after_encounter";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "successful_run_fort_counter_expose";
      timing: "immediately_after_successful_run_on_that_fort";
      cost: { kind: "trash_source" };
      counter: {
        type: "spy";
        amount: number;
        location: "attacked_data_fort";
        persistence: "until_fort_collapses";
      };
      exposure: {
        target: "all_cards_inside_or_on_fort";
        duration: "while_counter_present";
        threshold: number;
      };
      corpRemoveAbility: {
        clicks: number;
        credits: number;
        amount: number;
      };
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "field_reporter_end_turn_rezzed_ice_payout";
      amountPerRezzedIce: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "first_prep_credit_gain_bonus";
      amount: 1;
      limit: "once_per_prep";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "trace_attempts_auto_success_add_tag";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "base_memory_equals_grip_count";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "optional_extra_action_with_delayed_damage";
      extraActions: number;
      damageType: "core" | "net" | "meat";
      damageAmount: number;
      damageTiming: "end_of_turn";
      preventable: boolean;
      limit: "once_per_turn_per_source";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | (AddressableCapabilityContract & {
      kind: "hardware_trash_restricted_run";
      restriction: "cannot_break_nontrace_damage_subroutines";
      limit: "once_during_own_turn";
      visibility: "public";
    })
  | {
      kind: "end_turn_consecutive_run_pair";
      price: 2;
      runCount: 2;
      debtIfBothSuccessful: 1;
      debtOtherwise: 2;
      limit: "once_per_turn";
      visibility: "public";
    }
  | {
      kind: "end_turn_die_return_installed_program";
      dieFaces: 6;
      returnOn: 1;
      visibility: "public";
    }
  | {
      kind: "optional_start_turn_hardware_credit_roll";
      dieFaces: 6;
      amountByRoll: readonly [1, 1, 1, 2, 2, 3];
      expiry: "end_of_runner_turn";
      visibility: "public";
    }
  | {
      kind: "start_turn_random_effect_table";
      dieFaces: number;
      randomPurpose: "runner_start_turn_source";
      outcomes: Array<
        | {
            roll: number;
            kind: "trash_source_and_grant_persistent_extra_action";
            extraActions: number;
          }
        | {
            roll: number;
            kind: "unpreventable_damage";
            damageType: "core" | "net" | "meat";
            amount: number;
          }
      >;
      defaultOutcome: { kind: "no_effect" };
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "access_point_subroutine_modifier";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | (AddressableCapabilityContract & {
      kind: "reduce_runner_base_link_and_prohibit_trace_break";
      baseLinkReduction: 2;
      visibility: "public";
    })
  | (AddressableCapabilityContract & {
      kind: "hidden_resource_prevent_encountered_subroutine";
      creditCost: 2;
      visibility: "public";
    })
  | {
      kind: "hidden_resource_current_access_free_trash";
      cost: { kind: "credit_and_trash_source"; amount: number };
      target: "current_accessed_cards";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "hidden_resource_post_meat_damage_random_hq_discard";
      cost: { kind: "trash_source" };
      amount: number;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    };

export type CardAccessHookImplementation =
  | {
      kind: "recover_other_node_or_upgrade_trashed_by_runner_during_access";
      cost: { credits: number; enterMaintenance: true };
      destination: "hq";
      visibility: "public";
    }
  | {
      kind: "pre_access_rd_cut";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "post_access_private_look";
      afterAccessServer: Extract<ServerId, "hq">;
      lookZone: Extract<ServerId, "hq">;
      count: "all";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    };

export type CardAgendaAccessReplacementImplementation = {
  kind: "install_as_runner_program";
  memoryCost: number;
  scoreAsAgendaAction: true;
  removeFromGameOnLeavePlay: true;
  onDecline?: {
    kind: "score_if_still_installed_in_same_fort_at_runner_start";
  };
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardAccessEffectImplementation = {
  kind: "on_access";
  sourceZones: readonly CardAccessZone[];
  installedSourceActivation?:
    | "requires_rezzed"
    | "unrezzed_only"
    | "any_rez_state";
  ignoreIfAccessedFrom?: readonly CardAccessZone[];
  revealIfAccessedFrom?: readonly Extract<CardAccessZone, "rd">[];
  condition?:
    | CardConditionImplementation
    | {
        kind: "runner_has_installed_cards";
        target: "program" | "hardware" | "daemon";
      };
  cost?:
    | {
        kind: "corp_may_pay_credits";
        amount: number;
        repeat?: "per_damage_increment";
      }
    | { kind: "remove_all_source_advancement" }
    | { kind: "tap_source" }
    | { kind: "trash_source" };
  optional?: boolean;
  effects: readonly CardAccessEffectStepImplementation[];
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type CardAccessEffectStepImplementation =
  | CardEffectImplementation
  | { kind: "clear_corp_bad_publicity"; visibility: "public" }
  | {
      kind: "lose_runner_credits_per_removed_source_advancement";
      creditsPerCounter: number;
      visibility: "public";
    }
  | {
      kind: "damage_with_runner_prevention_surcharge";
      damageType: "core";
      amount: 1;
      preventionSurcharge: number;
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "allow_agenda_decline_for_credits";
      amount: number;
      visibility: "public";
    }
  | {
      kind: "choose_installed_runner_program_murphy_counter";
      amount: 1;
      visibility: "public";
    }
  | {
      kind: "choose_installed_icebreaker_counter";
      chooser: "corp";
      counterType: "rip";
      amount: 1;
      scaleBy?: "source_advancement_counters";
      visibility: "public";
    }
  | {
      kind: "lock_runs_to_accessed_fort_until_success";
      counterType: Extract<CounterType, "jar">;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "prohibit_accessed_fort_runs_until_turn_end";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "add_runner_counter";
      counterType: Extract<
        CounterType,
        | "crying"
        | "doppelganger"
        | "link_reduction_counter"
        | "yank"
        | "tangle"
        | "obsolescence"
      >;
      amount: number;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "trace";
      traceLimit: number;
      onSuccess: readonly CardTraceSuccessEffectImplementation[];
      limit: "once_per_run_on_this_fort_per_source";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "damage_from_source_advancement_counters";
      recipient: "runner";
      damageType: Extract<DamageType, "net" | "core">;
      amountPerCounter: number;
      minimumAmount: number;
      preventable: true;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "trash_installed_runner_cards";
      /** The Corp chooses unless this effect explicitly delegates to the Runner. */
      chooser?: "corp" | "runner";
      target: "program" | "hardware" | "daemon";
      /** Optional target qualification, independent of the number trashed. */
      requiredTargetCounter?: { counterType: "rip"; minimum: number };
      amount:
        | number
        | {
            kind: "source_advancement_counter_count";
          };
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "return_installed_runner_programs_to_grip";
      chooser: "corp";
      amount: {
        kind: "source_advancement_counter_count";
        multiplier: number;
      };
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "trash_installed_runner_hardware_and_programs";
      hardwareAmount: "all";
      programAmount: number;
      chooser: "corp";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "trash_other_corp_installed_cards_in_source_server_and_damage_runner";
      include: "root_and_ice";
      damageType: Extract<DamageType, "net">;
      amountPerTrashed: 1;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "reduce_current_access_queue";
      target: "remaining_stored_cards_in_this_fort";
      amount: 1;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    };

export type CardSuccessfulRunFollowupImplementation =
  | {
      kind: "corp_global_strain_ice_then_credit_loss_or_trace";
      timing: "after_successful_run_before_first_access";
      minimumIceStrength: number;
      strainCount: number;
      runnerCreditLoss: number;
      traceLimit: number;
      traceTags: number;
      visibility: "public";
    }
  | {
      kind: "corp_stored_access_limit";
      timing: "after_successful_run_before_first_access";
      target: "fort_contents";
      maximum: number;
      upgradeAccess: "source_only";
      visibility: "public";
    }
  | {
      kind: "runner_pay_or_take_tags";
      timing: "after_successful_run_before_first_access";
      creditCost: number;
      tags: number;
      visibility: "public";
    }
  | {
      kind: "optional_tags_for_credits";
      capabilityKey: CapabilityKey;
      timing: "first_successful_run_of_own_turn";
      tagAmount: number;
      creditAmount: number;
      visibility: "public";
    }
  | {
      kind: "corp_root_to_hq";
      timing: "after_successful_run_before_first_access";
      target: "other_own_agenda_or_node_in_source_root";
      amount: 1;
      costs: readonly [
        { kind: "enter_maintenance"; amount: 1 },
        { kind: "credit"; amount: number },
      ];
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "corp_hq_bottom_then_draw";
      timing: "after_successful_run_before_first_access";
      server: "hq";
      min: 0;
      max: 2;
      ordering: "chosen_order";
      cost: { kind: "enter_maintenance" };
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "optional_make_run_after_successful_run";
      limit: "once_per_turn_per_source";
      cost: "none";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "reverse_ice_on_successful_run_fort";
      timing: "immediately_after_successful_run";
      cost: "none";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "force_rez_ice_outermost_inward_after_successful_run";
      cost: { kind: "credit"; amount: number };
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "skip_rd_access_add_purgeable_runner_virus_counter";
      counterType: "doom";
      amount: 1;
      cost: "none";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "successful_run_before_access_effect";
      abilityKey?: string;
      timing: "immediately_after_successful_run_before_access";
      server: "hq";
      source: "installed_hidden_runner_resource";
      cost: { kind: "reveal_and_trash_source" };
      effect: { kind: "corp_lose_credits"; amount: number };
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "successful_run_before_access_effect";
      abilityKey?: string;
      timing: "immediately_after_successful_run_before_access";
      server: "remote";
      source: "installed_hidden_runner_resource";
      cost: { kind: "reveal_and_trash_source" };
      effect: { kind: "trash_remote_fort"; include: "root" };
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "corp_optional_shuffle_runner_grip_into_stack_then_draw_same_count";
      timing: "after_successful_run";
      cost: "none";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    };

export type CardFortRunWindowImplementation =
  | (AddressableCapabilityContract & {
      kind: "mark_used_icebreakers_after_encounter";
      counterType: CounterType;
      amount: number;
      visibility: "public";
    })
  | (AddressableCapabilityContract & {
      kind: "boost_other_fort_ice_at_run_start";
      timing: "run_start_before_first_approach";
      costs: readonly [
        Extract<CardAbilityCostImplementation, { kind: "enter_maintenance" }>,
      ];
      target: "all_other_ice_on_source_fort";
      minimumTargets: 0 | 1;
      followFort?: true;
      amount: number;
      duration: "run";
      visibility: Extract<EventVisibilityClass, "public">;
    })
  | (AddressableCapabilityContract & {
      kind: "expose_unrezzed_ice_at_run_start";
      timing: "run_start_before_first_approach";
      costs: readonly [
        Extract<CardAbilityCostImplementation, { kind: "credit" }>,
        Extract<CardAbilityCostImplementation, { kind: "enter_maintenance" }>,
      ];
      min: 1;
      max: 2;
      target: "unrezzed_ice_on_attacked_fort";
      visibility: Extract<EventVisibilityClass, "public">;
    })
  | (AddressableCapabilityContract & {
      kind: "derez_other_fort_ice_for_rez_discount";
      timing: "during_runner_run";
      target: "installed_own_ice";
      donor: "active_rezzed_own_ice_on_other_target_fort";
      maximumDiscount: number;
      cost: import("@netgrid/shared").MaintenanceEntryCostDefinition;
      visibility: Extract<EventVisibilityClass, "public">;
    })
  | (AddressableCapabilityContract & {
      kind: "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";
      timing: "run_start_before_first_approach";
      costs: readonly [
        Extract<CardAbilityCostImplementation, { kind: "credit" }>,
      ];
      target: "rezzed_ice_on_other_own_fort";
      visibility: Extract<EventVisibilityClass, "public">;
    })
  | (AddressableCapabilityContract & {
      kind: "move_source_ice_to_rezzed_wall_fort_at_run_start";
      timing: "run_start_before_first_approach";
      costs: readonly [{ kind: "credit"; amount: 1 }];
      target: "other_fort_with_rezzed_wall";
      revealSourceIfUnrezzed: true;
      visibility: "hidden_info_barrier";
    })
  | (AddressableCapabilityContract & {
      kind: "swap_rezzed_ice_between_forts_at_run_start";
      timing: "run_start_before_first_approach";
      costs: readonly [
        Extract<CardAbilityCostImplementation, { kind: "credit" }>,
      ];
      target: "rezzed_ice_pair_on_source_and_other_own_forts";
      visibility: Extract<EventVisibilityClass, "public">;
    })
  | (AddressableCapabilityContract & {
      kind: "move_rezzed_ice_from_other_fort_to_innermost";
      timing: "pass_last_ice_on_this_fort";
      costs: readonly [
        Extract<CardAbilityCostImplementation, { kind: "credit" }>,
        Extract<CardAbilityCostImplementation, { kind: "enter_maintenance" }>,
      ];
      target: "rezzed_non_maintenance_ice_on_other_own_fort";
      visibility: Extract<EventVisibilityClass, "public">;
    })
  | {
      kind: "install_grip_program_before_encounter";
      timing: "after_approach_rezzed_ice_before_encounter";
      cost: { kind: "enter_maintenance" };
      fromZone: "grip";
      cardType: "program";
      installCost: "normal";
      creditDiscount?: number;
      additionalActions: 0;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "discounted_rez_ice_on_this_fort";
      timing: "during_run_on_this_fort";
      discount: "half_rez_cost_rounded_down";
      target: "unrezzed_ice_on_this_fort";
      limit: "once_per_run_per_source";
      endOfRun: "derez_target";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "swap_unrezzed_fort_ice_with_hq_ice";
      timing: "during_run_on_this_fort";
      target: "unrezzed_ice_on_this_fort";
      hqCard: "ice";
      replacementEnters: "concealed_unrezzed";
      limit: "once_per_run_per_source";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "temporary_hq_ice_encounter_after_successful_run";
      timing: "before_successful_run_finalizes_on_this_fort";
      hqCard: "ice";
      cost: "half_rez_cost_rounded_down";
      limit: "once_per_run_per_source";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "install_hq_ice_innermost_after_successful_run";
      timing: "before_successful_run_finalizes_on_this_fort";
      hqCard: "ice";
      installCost: "one_per_existing_ice_on_fort";
      limit: "once_per_run_per_source";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "block_stealth_bits_during_runs_on_this_fort";
      timing: "during_run_on_this_fort";
      blocks: "runner_stealth_bit_payment_sources";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "aardvark_worm_lock_and_reaction";
      timing: "during_run_on_this_fort";
      blocks: "runner_worm_icebreaker_use";
      reaction: "rez_to_trash_worm_and_cancel_current_use";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "corp_trace_bits_during_runs_on_this_fort";
      timing: "during_run_on_this_fort";
      amount: number;
      counterType: Extract<CounterType, "bit">;
      refresh: "start_of_corp_turn_after_use";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "roll_die_on_pass_rezzed_ice_on_same_fort";
      timing: "pass_rezzed_ice_on_this_fort";
      dieFaces: 6;
      endRunOn: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "add_advancement_counters_after_passing_last_ice_on_this_fort";
      timing: "pass_last_ice_on_this_fort";
      cost: { kind: "credit"; amount: number };
      target: "installed_card_in_this_fort";
      amount: number;
      limit: "once_per_run_per_source";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "runner_pay_or_end_run_after_passing_ice_on_this_fort";
      timing: "pass_ice_on_this_fort";
      amount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | ({
      kind: "transfer_strength_counter_after_pass";
      timing: "after_runner_passes_this_ice";
      counterType: Extract<CounterType, "puzzle" | "acid" | "leech">;
      removeAmount: number;
      transferAmount: number;
      counterEffect: {
        kind: "ice_and_icebreaker_strength";
        amountPerCounter: number;
      };
      alternatives: { credits: number; forgoNextAction: true };
      onEmpty: "trash_unpreventably";
      visibility: Extract<EventVisibilityClass, "public">;
    } & AddressableCapabilityContract)
  | {
      kind: "corp_return_passed_ice_to_hq";
      timing: "after_runner_passes_this_ice";
      mode: "required_pay_or_return" | "optional_return_gain";
      paymentAmount?: number;
      gainCredits?: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "move_self_to_different_position_on_same_fort";
      timing: "start_of_run_on_this_fort";
      cost: { kind: "credit"; amount: number };
      target: "different_position_on_same_fort";
      revealIfUnrezzed: true;
      limit: "once_per_run_per_source";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "move_self_to_outermost_position_on_other_fort";
      timing: "start_of_run";
      cost: { kind: "credit"; amount: number };
      target: "outermost_position_on_other_data_fort";
      revealIfUnrezzed: true;
      limit?: "once_per_run_per_source";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | ({
      kind: "server_run_start_restriction";
      timing: "run_start_legal";
      target: "source_fort" | "selected_server";
      condition: "corp_installed_or_advanced_on_target_server_during_latest_corp_turn";
      visibility: Extract<EventVisibilityClass, "public">;
    } & ({ abilityKey: string } | AddressableCapabilityContract))
  | {
      kind: "gain_credits_after_unsuccessful_run_on_same_fort";
      timing: "after_unsuccessful_run_on_this_fort";
      amount: number;
      /** First local failure is recorded even without an active source. */
      limit?: "first_per_fort_per_runner_turn";
      visibility: Extract<EventVisibilityClass, "public">;
    };

export type CardRegionBaselineImplementation = {
  kind: "region_baseline";
  rezOnInstall: true;
  installOnlyIfRezAffordable: true;
  oneRegionPerFort: true;
  trashOlderRegions: true;
};

export type CardInstallCapabilityImplementation =
  | { kind: "expose_corp_root_on_install"; visibility: "public" }
  | {
      kind: "choose_position_on_normal_hq_install";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "rez_on_install";
      installOnlyIfRezAffordable: true;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "install_only_in_hq";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "install_only_inside_subsidiary_data_fort";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "one_per_fort";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "install_only_in_hq_or_rd";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "install_not_on_archives";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "runner_made_successful_run_on_server_this_turn";
      server: Extract<ServerId, "hq" | "rd"> | "any_data_fort";
      visibility: Extract<EventVisibilityClass, "public">;
    };

export type CardFortCapacityModifierImplementation = {
  kind: "additional_agenda_or_node_slot_inside_fort";
  amount: number;
  activeWhile: "installed";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardLeavePlayCleanupImplementation = {
  kind: "trash_agenda_or_node_if_fort_over_capacity";
  target: "agenda_or_node_inside_same_fort";
  selection: "corp_choice";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardVariableRezImplementation =
  | {
      kind: "x_strength";
      additionalCostPerValue: 1;
      minValue: 0;
      maxValue: number;
      traceLimitFromValue?: true;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "x_counters";
      additionalCostPerValue: number;
      minValue: number;
      counterType: "deus";
      visibility: "public";
    }
  | {
      kind: "paid_end_the_run_subroutines";
      additionalCostPerSubroutine: 2;
      minSubroutines: 0;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "alternate_subtype";
      additionalCost: number;
      baseSubtypes: readonly string[];
      alternateSubtypes: readonly string[];
      visibility: Extract<EventVisibilityClass, "public">;
    };

export type CardRelativeIceImplementation = {
  /** Present on canonical CardSpec projections; legacy declarations may omit it. */
  capabilityKey?: CapabilityKey;
  kind:
    | "rezzed_ice_outside_this_ice"
    | "faceup_runner_controlled_programs_above_threshold";
  threshold?: number;
  strengthBonusPerCount?: number;
  dynamicDamageSubroutine?: {
    subroutineCapabilityKey: CapabilityKey;
    amountPerCount: number;
    visibility: Extract<EventVisibilityClass, "public">;
  };
  dynamicTraceSubroutines?: {
    traceLimit: number;
    traceSuccessEffect: { type: "add_tag"; amount: number };
    visibility: Extract<EventVisibilityClass, "public">;
  };
};

export type CardRunEncounterInterventionImplementation =
  | {
      kind: "approach_ice_expose_then_jack_out_before_rez";
      timing: "approaching_unrezzed_ice";
      target: "approached_unrezzed_ice";
      limit: "once_per_run_per_source";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "jack_out_after_corp_rezzes_upgrade_or_node_before_effect";
      timing: "after_corp_rezzes_upgrade_or_node_before_effect";
      cost: { kind: "credit"; amount: 0 };
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "paid_break_prevention_trace";
      timing: "after_paid_icebreaker_break";
      traceStrengthMultiplier: number;
      retryAdditionalCreditCost: number;
      corpActionDebt: number;
      limit: "once_per_run_per_title";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    };

export type CardRunnerEventLongtailImplementation =
  | {
      kind: "install_grip_then_central_run";
      additionalClicks: 1;
      allowedTypes: readonly ["program", "hardware"];
      installPayment: "normal";
      allowedServers: readonly ["hq", "rd"];
      additionalAccesses: 2;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "draw_then_optional_grip_install";
      drawCount: number;
      allowedTypes: readonly Extract<CardType, "program" | "hardware">[];
      installPayment: "normal";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "random_dice_loop";
      dieFaces: 6;
      choiceOn: readonly [1, 2, 3];
      choice: {
        kind: "split_roll_between_credits_and_set_aside_dice";
        mode: "any_nonnegative_integer_split";
        creditRecipient: "runner";
      };
      setAsideDiceResolution: {
        kind: "roll_each";
        recursive: true;
      };
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "three_dice_gain_credits";
      dieFaces: 6;
      diceCount: 3;
      recipient: "runner";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "grip_install_program_or_hardware_with_temporary_credits";
      temporaryCredits: 3;
      allowedTypes: readonly Extract<CardType, "program" | "hardware">[];
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "search_stack_install_program_free_then_run_return_or_penalty";
      installCost: "free";
      shuffleAfterwards: true;
      penaltyBase: number;
      penaltyDamageType: Extract<DamageType, "meat">;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "trash_installed_runner_connections_then_add_bad_publicity";
      count: 2;
      badPublicity: 1;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "trash_grip_search_stack_to_grip_equal_count";
      shuffleAfterwards: true;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "runner_corruption_agenda_point_transfer";
      creditsPerAgendaPoint: 10;
      tagRunner: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "do_the_drine_unpreventable_core_damage_for_credits";
      creditsPerDamage: 4;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "library_search_run";
      accessBonus: 2;
      allowedServers: readonly Extract<ServerId, "hq" | "rd">[];
      condition: "no_noisy_icebreaker_or_trace";
      visibility: Extract<EventVisibilityClass, "public">;
    };

export type CardVirusCounterKindImplementation =
  | "virus"
  | "boardwalk"
  | "successful_hq_run_pair_credit"
  | "cockroach"
  | "cam"
  | "cascade"
  | "chaos"
  | "crumble"
  | "doom"
  | "garbage"
  | "highlighter"
  | "thought"
  | "fait"
  | "gremlin"
  | "incubate"
  | "pattel"
  | "pipe"
  | "pox"
  | "scaldan"
  | "skivviss"
  | "socket_archives"
  | "socket_hq"
  | "socket_rd"
  | "tax"
  | "vienna";

export type CardVirusCounterImplementation = {
  counterKind: CardVirusCounterKindImplementation;
  publicLabel?: string;
  /** A shared Corp pool owns this rule, independently of installed sources. */
  iceRezCost?: {
    kind: "pay_per_counter_group_then_remove_groups";
    counterSource: "corp_purgeable_runner_virus_counter";
    perCounters: number;
    creditsPerGroup: number;
    visibility: Extract<EventVisibilityClass, "public">;
  };
  onCorpInstall?: {
    kind: "roll_per_counter_trash_installed_card_and_remove_counter_on_success";
    counterSource: "corp_purgeable_runner_virus_counter";
    dieSize: 6;
    successDieValue: 6;
    removeCounterPerSuccess: 1;
    visibility: Extract<EventVisibilityClass, "public">;
  };
  accessTrash?: {
    kind: "free_trash_accessed_card_at_counter_threshold";
    server: "hq" | "rd";
    counterSource: "corp_purgeable_runner_virus_counter";
    threshold: 2;
    includeNormallyUntrashable: true;
    counterRemoval:
      | { timing: "none" }
      | { timing: "run_end_if_used"; amount: 2 };
    visibility: Extract<EventVisibilityClass, "public">;
  };
  addOnSuccessfulRun?: {
    timing?: "run_success";
    requiresPassedIce?: true;
    server:
      | "hq"
      | "rd"
      | "archives"
      | "central"
      | "any"
      | "subsidiary_data_fort";
    counterScope:
      | { kind: "source_card" }
      | { kind: "shared_corp_pool" }
      | { kind: "attacked_server" }
      | { kind: "chosen_fully_broken_ice" }
      | { kind: "attacked_central_server_pool" };
    amount: 1;
    visibility: Extract<EventVisibilityClass, "public">;
  };
  centralAccessCountModifier?: {
    source: "corp_purgeable_runner_virus_counter";
    counterKind: PurgeableRunnerVirusCounterType;
    server: "hq" | "rd";
    formula: "per_counter" | "per_counter_after_first";
    visibility: Extract<EventVisibilityClass, "public">;
  };
  startOfRunnerTurn?:
    | {
        kind: "random_reveal_hq_cards_per_two_counters";
        perCounters: 2;
        countPerGroup: 1;
        visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
      }
    | {
        kind: "gain_credits_per_two_counters";
        recipient: "runner";
        perCounters: 2;
        amountPerGroup: 1;
        visibility: Extract<EventVisibilityClass, "public">;
      }
    | {
        kind: "private_look_top_rd_at_threshold";
        threshold: 3;
        count: 1;
        visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
      }
    | {
        kind: "incubator_duplicate_virus_counter";
        rollPerCounter: true;
        successDieValue: 6;
        visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
      };
  startOfCorpTurn?:
    | {
        kind: "trash_top_rd_cards_faceup_per_two_counters";
        perCounters: 2;
        countPerGroup: 1;
        visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
      }
    | {
        kind: "draw_extra_cards_per_counter";
        amountPerCounter: 1;
        visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
      }
    | {
        kind: "roll_per_counter_add_bad_publicity";
        counterSource: "corp_purgeable_runner_virus_counter";
        dieSize: 6;
        successDieValues: readonly [5, 6];
        amountPerSuccess: 1;
        visibility: Extract<EventVisibilityClass, "public">;
      }
    | {
        kind: "lose_credits_per_counter_group";
        counterSource: "corp_purgeable_runner_virus_counter";
        perCounters: 2;
        amountPerGroup: 1;
        visibility: Extract<EventVisibilityClass, "public">;
      }
    | {
        kind: "forgo_actions_per_counter";
        counterSource: "corp_purgeable_runner_virus_counter";
        amountPerCounter: 1;
        visibility: Extract<EventVisibilityClass, "public">;
      };
  continuousEffect?:
    | {
        kind: "randomize_corp_hq_discards_at_threshold";
        threshold: 2;
        visibility: Extract<EventVisibilityClass, "public">;
      }
    | {
        kind: "reveal_corp_hq_discards_at_threshold";
        threshold: 3;
        visibility: Extract<EventVisibilityClass, "public">;
      }
    | {
        kind: "corp_hand_size_reduce_per_two_counters";
        perCounters: 2;
        amountPerGroup: 1;
        visibility: Extract<EventVisibilityClass, "public">;
      }
    | {
        kind: "agenda_difficulty_increase_per_two_fort_counters";
        perCounters: 2;
        amountPerGroup: 1;
        visibility: Extract<EventVisibilityClass, "public">;
      }
    | {
        kind: "ice_strength_reduce_per_counter";
        amountPerCounter: 1;
        visibility: Extract<EventVisibilityClass, "public">;
      }
    | {
        kind: "corp_install_cost_increase_per_two_fort_counters";
        perCounters: 2;
        amountPerGroup: 1;
        visibility: Extract<EventVisibilityClass, "public">;
      };
};

export type CardScoredAgendaImplementation =
  | (AddressableCapabilityContract & {
      kind: "paid_rd_search_with_persistent_hand_size_cost";
      alternativeClickCost: 1;
      alternativeCreditCost: 4;
      baseCreditCost: 2;
      agendaPointCost: 1;
      randomHqDiscardCount: number;
      handSizeReduction: 1;
      visibility: "hidden_info_barrier";
    })
  | {
      kind: "score_host_operations_per_excess_advancement";
      perExcessAdvancementCounters: number;
      sourceZones: readonly ["hq", "archives"];
      revealWhenHosted: true;
      playAsStoredInHq: true;
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "score_draw_or_install_hq_non_agenda";
      drawCount: number;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "optional_draw_on_score";
      maximum: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "gain_credits_on_score";
      recipient: "corp";
      amount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "gain_credits_per_scored_agenda_point_on_score";
      creditPerPoint: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "add_counters_on_score";
      counterType: Extract<CounterType, "boon" | "remap" | "rebuild">;
      amount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "purge_runner_virus_counters_and_prevent_next";
      preventCount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "score_credit_swing_if_corp_credit_threshold_met";
      threshold: number;
      gainAmount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "scored_agenda_credit_until_install_or_rez";
      counterType: Extract<CounterType, "mark">;
      gainAmount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "shuffle_hq_archives_into_rd_then_draw";
      drawCount: 5;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "first_runner_tag_each_turn_damage";
      damageType: "net";
      amount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "meat_damage_bonus";
      amount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "overadvance_bonus_agenda_points";
      perExcessAdvancementCounters: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "fixed_bonus_agenda_points_on_score";
      amount: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "overadvance_start_of_corp_turn_credits";
      perExcessAdvancementCounters: number;
      creditPerGroup: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "overadvance_start_of_corp_turn_actions";
      perExcessAdvancementCounters: number;
      actionPerGroup: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "corp_start_turn_random_restricted_optional_action";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "corp_start_turn_spend_counter_to_skip_base_draw";
      counterType: "franchise";
      countersOnScore: number;
      visibility: "public";
    }
  | {
      kind: "corp_start_turn_optional_draw";
      drawCount: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "corp_start_turn_mandatory_draw";
      drawCount: 1;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "corp_damage_replacement_pdca_action_counter";
      counterType: Extract<CounterType, "pdca">;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "tagged_runner_meat_damage_reduce_hand_size_on_success";
      damageAmount: number;
      handSizeReduction: number;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "choose_fort_ice_strength_bonus";
      amount: number;
      timing?: "paid_corp_end_of_turn_next_runner_turn";
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "reveal_installed_ice_subtype_for_credits";
      subtype: "code_gate" | "wall";
      creditPerRevealedOrRezzed: number;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "score_rez_installed_ice_at_no_cost";
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "select_rezzed_ice_mark_modifier";
      abilityKey?: string;
      target: "rezzed_installed_ice";
      counterType: Extract<CounterType, "mark">;
      counterAmount: 1;
      strengthBonusPerCounter: 1;
      duplicateEachSelfProvidedSubroutinePerCounter: true;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "shuffle_selected_hq_agendas_into_rd_gain_credits";
      creditPerAgendaPoint: number;
      shuffleSelectedIntoRnd: true;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "reveal_top_rd_install_and_rez_ice_trash_rest";
      count: 3;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "score_install_hq_ice_on_distinct_forts";
      sourceZone: "hq";
      maxCards: number;
      /** Snapshot of the own score area immediately before this score. */
      anyPositionIfPreviouslyScoredSubtype?: string;
      payNormalInstallCosts: true;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    }
  | {
      kind: "score_install_hq_cards_into_new_remote_then_rez";
      abilityKey?: string;
      sourceZone: "hq";
      targetServer: "new_remote";
      allowedCards: "corp_installable";
      maxCards: number;
      temporaryCredits: {
        amount: number;
        usableFor: "install_and_rez_cards_from_sequence";
        returnUnused: true;
      };
      optionalRez: true;
      visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
    };

export type HostedProgramCapacityImplementation = {
  capacityMu: number;
  allowedCardTypes: readonly ["program"];
  allowedProgramSubtypes?: readonly string[];
  maxHostedPrograms?: number;
  hostedProgramsAreInstalled: true;
  hostLeavesPlayTrashesHosted: true;
};

export type HostedProgramModifierImplementation = {
  appliesTo: "hosted_icebreakers";
  kind: "icebreaker_strength";
  operation: "reduce";
  amount: number;
};

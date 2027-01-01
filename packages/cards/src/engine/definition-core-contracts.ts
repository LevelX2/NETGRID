/**
 * Defines shared leaf contracts used across CardSpec ability families.
 *
 * This module is declarative only: it must not execute effects, query
 * GameState, or contain concrete card IDs.
 */
import type {
  CounterType,
  PurgeableRunnerVirusCounterType,
  EventVisibilityClass,
  ServerId,
  MaintenanceEntryCostDefinition,
} from "@netgrid/shared";

export type CardAccessZone = "installed" | "hq" | "rd" | "archives";

export type OnPlayCardAbilityCostImplementation =
  | "printed"
  | {
      kind: "printed";
      additionalClicks: 0 | 1;
      /** Runner damage paid after the played card leaves grip, before its effects. */
      additionalUnpreventableNetDamage?: number;
      /** A bound owned installed card, trashed before on-play effects. */
      additionalInstalledCardTrash?: { cardType: "hardware"; amount: 1 };
    };

export type CardConditionImplementation =
  | { kind: "source_fort_no_successful_run_last_runner_turn" }
  | { kind: "corp_installed_ice_last_turn" }
  | { kind: "corp_has_installed_unrezzed_ice" }
  | { kind: "corp_has_installed_ice_with_strain" }
  | { kind: "all_of"; conditions: readonly CardConditionImplementation[] }
  | { kind: "credit_pool_at_least"; side: "corp" | "runner"; amount: number }
  | { kind: "corp_general_credits_at_most"; amount: number }
  | { kind: "runner_is_tagged" }
  | { kind: "runner_tags_at_least"; amount: number }
  | { kind: "source_has_hosted_credits" }
  | { kind: "source_has_no_hosted_credits" }
  | { kind: "source_has_advancement_counters"; minimum: number }
  | { kind: "runner_attempted_run_last_turn"; minimumRuns: number }
  | { kind: "runner_attempted_run_this_game"; minimumRuns: number }
  | { kind: "runner_accessed_unscored_agenda_this_turn" }
  | { kind: "runner_trashed_node_last_turn" }
  | { kind: "runner_stole_agenda_last_turn" }
  | { kind: "runner_trashed_advertisement_this_turn" }
  | { kind: "runner_trashed_transactions_this_turn" }
  | { kind: "runner_installed_resource_last_turn" }
  /** Completed program/hardware installation from any origin during this turn. */
  | { kind: "runner_installed_program_or_hardware_this_turn" }
  | { kind: "runner_damaged_during_last_three_actions" }
  | {
      kind: "runner_liberated_agenda_subtype_this_turn";
      subtype: "research" | "gray_ops" | "black_ops";
    }
  | {
      kind: "corp_scored_agenda_subtype_last_turn";
      subtype: "asset" | "black_ops";
    }
  | {
      kind: "runner_made_successful_run_on_server_this_turn";
      server: Extract<ServerId, "hq" | "rd" | "archives"> | "any_data_fort";
    }
  | { kind: "runner_made_successful_hq_and_rd_runs_this_turn" }
  | { kind: "corp_rezzed_black_ice_this_turn" }
  | { kind: "current_encounter_ice" }
  | { kind: "current_encounter_start_for_source" }
  | {
      kind: "current_encounter_ice_subtype";
      subtype: "ap";
    }
  | {
      kind: "current_run_server";
      server: Extract<ServerId, "hq" | "rd" | "archives">;
      /** Access destination by default; successful-run identity for success triggers. */
      serverBasis?: "successful_run";
    };

export type CardAbilityLimitImplementation =
  | {
      kind: "once_per_turn_per_source";
      scope: "any_ability_on_source";
    }
  | {
      kind: "one_base_link_card_per_trace_attempt";
      scope: "trace_attempt";
    }
  | {
      kind: "once_per_trace_per_source";
      scope: "source";
    }
  | {
      kind: "once_per_run_per_source";
      scope: "source";
    };

export type CardAbilityCostImplementation =
  | {
      kind: "action";
      amount: number;
    }
  | {
      kind: "credit";
      amount: number;
    }
  | {
      kind: "advancement_counter";
      amount: number;
      source: "source";
    }
  | {
      kind: "source_counter";
      counterType: Extract<
        CounterType,
        "boon" | "remap" | "rebuild" | "quality" | "ldl"
      >;
      amount: number;
      source: "source";
    }
  | {
      /** One eligible installed card, bound to the exact approved instance. */
      kind: "trash_installed_card";
      amount: 1;
      scope: "source_fort" | "runner_rig_resource";
    }
  | {
      kind: "trash_source";
      amount: 1;
    }
  | {
      kind: "remove_source";
      amount: 1;
    }
  | {
      kind: "tap_source";
      amount: 1;
    }
  | MaintenanceEntryCostDefinition
  | {
      kind: "corp_random_discard_hq";
      amount: number;
    }
  | {
      kind: "trash_corp_rd_top";
      amount: 2;
    }
  | {
      kind: "corp_purgeable_runner_virus_counter";
      counterType: Extract<
        PurgeableRunnerVirusCounterType,
        "socket_archives" | "socket_hq" | "socket_rd"
      >;
      server: "archives" | "hq" | "rd";
      amount: 1;
    };

export type CardSubroutineImplementation =
  | {
      kind: "end_the_run";
      text: "*End the run.";
      visibility: EventVisibilityClass;
    }
  | {
      kind: "end_the_run_unless_runner_pays";
      amount: number;
      text: `*End the run unless Runner pays [${number}].`;
      visibility: EventVisibilityClass;
    };

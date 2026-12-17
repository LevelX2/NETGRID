export type Side = "corp" | "runner";

export type Phase =
  | "setup"
  | "corp_draw_phase"
  | "corp_action_phase"
  | "corp_discard_phase"
  | "runner_action_phase"
  | "runner_discard_phase"
  | "run"
  | "game_over";

export type TimingPointId =
  | "setup.mulligan.runner"
  | "setup.mulligan.corp"
  | "corp_draw.mandatory_draw"
  | "corp_action.main"
  | "corp_discard.select_cards"
  | "corp_discard.complete"
  | "runner_action.main"
  | "runner_discard.flatline_check"
  | "runner_discard.select_cards"
  | "runner_discard.complete"
  | "run.approach_ice"
  | "run.encounter_ice"
  | "run.jack_out_window"
  | "run.movement_rez_window"
  | "access.resolve_card"
  | "game.checkpoint";

export type ActionType =
  | "set_hosted_credit_reservation"
  | "enter_maintenance"
  | "decline_maintenance"
  | "repair_card"
  | "mandatory_draw"
  | "gain_credit"
  | "draw_card"
  | "activated_card_ability"
  | "install_card"
  | "play_event"
  | "play_operation"
  | "advance_card"
  | "score_agenda"
  | "start_run"
  | "jack_out"
  | "rez_ice"
  | "rez_card"
  | "decline_rez"
  | "pump_breaker"
  | "break_subroutine"
  | "continue_run"
  | "access_card"
  | "steal_agenda"
  | "trash_accessed_card"
  | "trash_resource"
  | "decline_trash"
  | "remove_tag"
  | "purge_virus_counters"
  | "purge_runner_virus_counters"
  | "forgo_action"
  | "move_to_set_aside"
  | "move_to_removed_from_game"
  | "return_from_set_aside"
  | "change_card_control"
  | "stop_restricted_action_sequence"
  | "resolve_choice"
  | "trigger_ability"
  | "end_turn";

export type CardType =
  | "identity"
  | "event"
  | "program"
  | "hardware"
  | "resource"
  | "agenda"
  | "operation"
  | "asset"
  | "upgrade"
  | "ice";

export type Winner = Side | "draw";

export type GameEndReason =
  | "agenda_points"
  | "obligation_debt_unpaid"
  | "bad_publicity_7"
  | "corp_deck_empty"
  | "flatline"
  | "nevinyrral_left_play"
  | "unknown";

export type DamageType = "net" | "meat" | "core";

export type CounterType =
  | "advancement"
  | "virus"
  | "boardwalk"
  | "successful_hq_run_pair_credit"
  | "cockroach"
  | "cascade"
  | "chaos"
  | "doom"
  | "crumble"
  | "garbage"
  | "highlighter"
  | "thought"
  | "gremlin"
  | "incubate"
  | "skivviss"
  | "scaldan"
  | "tax"
  | "vienna"
  | "socket_archives"
  | "socket_hq"
  | "socket_rd"
  | "pipe"
  | "spy"
  | "doppelganger"
  | "yank"
  | "tangle"
  | "obsolescence"
  | "partition"
  | "pattel"
  | "link_reduction_counter"
  | "breaker_strength_penalty"
  | "breaker_strength_bonus"
  | "hack"
  | "baskerville"
  | "cerberus"
  | "trace_tag_counter"
  | "mastiff"
  | "militech"
  | "power"
  | "agenda"
  | "recurring_credit"
  | "bad_publicity"
  | "install_cost_modifier"
  | "charge"
  | "mark"
  | "dividend"
  | "core_damage"
  | "shell"
  | "bit"
  | "crying"
  | "ablative"
  | "trauma"
  | "boon"
  | "rebuild"
  | "pdca"
  | "franchise"
  | "remap"
  | "deus"
  | "kludge"
  | "term"
  | "strain"
  | "rip"
  | "puzzle"
  | "acid"
  | "leech"
  | "drip"
  | "quality"
  | "ldl"
  | "bug";

/** Card-instance counter identities that the printed Virus purge removes. */
export const CARD_VIRUS_COUNTER_TYPES = [
  "virus",
  "pattel",
  "bug",
] as const satisfies readonly CounterType[];

export type TraceRulesProfile =
  | "modern_open"
  | "classic_blind"
  | "classic_blind_corp_ties";

export const DEFAULT_TRACE_RULES_PROFILE: TraceRulesProfile = "modern_open";

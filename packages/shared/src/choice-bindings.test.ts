import { describe, expect, it } from "vitest";
import {
  CHOICE_BINDING_KEYS,
  bindChoiceSource,
  isBoundChoiceSource,
  readChoiceBindings,
  readCompleteChoiceBindings,
  type ChoiceBindingKey,
  type ChoiceBindings,
} from "./choice-bindings";

/** Frozen notation. A changed text breaks stored matches and replays. */
const WIRE_FORMAT: {
  readonly [K in ChoiceBindingKey]: readonly [ChoiceBindings<K>, string];
} = {
  "broken_ice.virus_counter": [
    { stateVersion: 7 },
    "broken_ice.virus_counter:7",
  ],
  "card_implementation.active_ice_program_trash": [
    { sourceIceId: "ice_1", passedIceId: "ice_2", stateVersion: 7 },
    "card_implementation.active_ice_program_trash:ice_1:ice_2:7",
  ],
  "card_implementation.advancement_placement": [
    { stateVersion: 7 },
    "card_implementation.advancement_placement:7",
  ],
  "card_implementation.agenda_purge_install_targets": [
    { sourceCardId: "card_1", revealedCardIds: ["a", "b"], stateVersion: 7 },
    "card_implementation.agenda_purge_install_targets:card_1:a,b:7",
  ],
  "card_implementation.agenda_purge_runner_review": [
    { sourceCardId: "card_1", revealedCardIds: ["a", "b"], stateVersion: 7 },
    "card_implementation.agenda_purge_runner_review:card_1:a,b:7",
  ],
  "card_implementation.classic_deflector": [
    {
      runId: 4,
      sourceIceId: "ice 1",
      subroutineIndex: 1,
      sourceDefinitionId: 322,
      subroutineId: "a:1",
      target: "any_data_fort",
      cost: 2,
      autoBreakIfNoTarget: true,
    },
    "card_implementation.classic_deflector:4:ice%201:1:322:a%3A1:any_data_fort:2:1",
  ],
  "card_implementation.corp_choice_rez_or_trash_ice_decision": [
    { targetIceId: "ice_1", stateVersion: 7 },
    "card_implementation.corp_choice_rez_or_trash_ice_decision:ice_1:7",
  ],
  "card_implementation.corp_choice_rez_or_trash_ice_target": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "card_implementation.corp_choice_rez_or_trash_ice_target:card_1:7",
  ],
  "card_implementation.current_access_free_trash": [
    { runId: 4, sourceCardId: "card_1", sourceDefinitionId: 322 },
    "card_implementation.current_access_free_trash:4:card_1:322",
  ],
  "card_implementation.derez_last_rezzed_black_ice_or_bad_publicity": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      targetCardId: "ice_1",
      targetDefinitionId: 323,
      targetServerId: "archives",
      stateVersion: 7,
    },
    "card_implementation.derez_last_rezzed_black_ice_or_bad_publicity:card_1:322:ice_1:323:archives:7",
  ],
  "card_implementation.derez_rezzed_black_ice": [
    { sourceCardId: "card_1" },
    "card_implementation.derez_rezzed_black_ice:card_1",
  ],
  "card_implementation.fort_hq_replacement": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      serverId: "r2",
      count: 3,
      stateVersion: 7,
    },
    "card_implementation.fort_hq_replacement:card_1:322:r2:3:7",
  ],
  "card_implementation.hq_ice_swap": [
    {
      sourceCardId: "card_1",
      serverId: "r2",
      targetIceId: "ice_1",
      iceIndex: 0,
      runId: 4,
    },
    "card_implementation.hq_ice_swap:card_1:r2:ice_1:0:4",
  ],
  "card_implementation.multi_expose_installed_corp_cards": [
    { stateVersion: 7 },
    "card_implementation.multi_expose_installed_corp_cards:7",
  ],
  "card_implementation.paid_source_return_to_grip": [
    { sourceCardId: "card_1" },
    "card_implementation.paid_source_return_to_grip:card_1",
  ],
  "card_implementation.pay_rez_cost_trash_rezzed_ice": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "card_implementation.pay_rez_cost_trash_rezzed_ice:card_1:7",
  ],
  "card_implementation.pro018_grip_install_temporary_credits": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      temporaryCredits: 3,
      stateVersion: 7,
    },
    "card_implementation.pro018_grip_install_temporary_credits:card_1:322:3:7",
  ],
  "card_implementation.pro018_stack_install_run_cleanup": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      serverId: "hq",
      stateVersion: 7,
    },
    "card_implementation.pro018_stack_install_run_cleanup:card_1:322:hq:7",
  ],
  "card_implementation.random_dice_split": [
    {
      sourceCardId: "card_1",
      dieRoll: 3,
      remainingDice: 0,
      rollIndex: 1,
      creditGainOrdinal: 0,
      stateVersion: 7,
    },
    "card_implementation.random_dice_split:card_1:3:0:1:0:7",
  ],
  "card_implementation.runner_installed_connection_trash_bad_publicity": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      count: 2,
      stateVersion: 7,
    },
    "card_implementation.runner_installed_connection_trash_bad_publicity:card_1:322:2:7",
  ],
  "card_implementation.score_install_hq_ice_on_distinct_forts": [
    { sourceCardId: "card_1" },
    "card_implementation.score_install_hq_ice_on_distinct_forts:card_1",
  ],
  "card_implementation.scored_agenda_free_rez": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "card_implementation.scored_agenda_free_rez:card_1:7",
  ],
  "card_implementation.secret_spend_compare": [
    { runId: 4, sourceIceId: "ice_1", subroutineIndex: 0 },
    "card_implementation.secret_spend_compare:4:ice_1:0",
  ],
  "card_implementation.strategic_planning_group_draw": [
    { sourceCardId: "card_1", transactionId: 5 },
    "card_implementation.strategic_planning_group_draw:card_1:5",
  ],
  "card_implementation.trash_installed_program": [
    {
      continuationId: 4,
      sourceIceId: "ice_1",
      subroutineIndex: 0,
      sourceDefinitionId: 322,
      subroutineId: "1",
      subroutineType: "trash_installed_program",
      continuation: "encounter",
    },
    "card_implementation.trash_installed_program:4:ice_1:0:322:1:trash_installed_program:encounter",
  ],
  "card_implementation.trash_unrezzed_ice": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "card_implementation.trash_unrezzed_ice:card_1:7",
  ],
  "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez":
    [
      { sourceCardId: "card_1", stateVersion: 7 },
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez:card_1:7",
    ],
  "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez":
    [
      {
        sourceCardId: "card_1",
        serverId: "r2",
        targetCardId: "card_2",
        position: 1,
        stateVersion: 7,
      },
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez:card_1:r2:card_2:1:7",
    ],
  "card_implementation_primitive.select_rezzed_ice_mark_modifier": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "card_implementation_primitive.select_rezzed_ice_mark_modifier:card_1:7",
  ],
  "classic.corporate_shuffle_hq_to_rd": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "classic.corporate_shuffle_hq_to_rd:card_1:7",
  ],
  "classic.indiscriminate_response_team": [
    { sourceCardId: "card_1", runId: 4, stateVersion: 7 },
    "classic.indiscriminate_response_team:card_1:4:7",
  ],
  "classic.shock_treatment_programs": [
    {
      sourceCardId: "card_1",
      effectIndex: 0,
      accessZone: "rd",
      stateVersion: 7,
    },
    "classic.shock_treatment_programs:card_1:0:rd:7",
  ],
  "corp.archives_ice_host_rez": [
    { atApproach: true },
    "corp.archives_ice_host_rez:approach",
  ],
  "corp.expose_prevention": [
    {
      targetCardId: "card_2",
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      scope: "any_installed",
    },
    "corp.expose_prevention:card_2:card_1:322:any_installed",
  ],
  "corp.ice_redistribution": [{ stage: "rez" }, "corp.ice_redistribution:rez"],
  "corp.installed_archives_recovery": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "corp.installed_archives_recovery:card_1:7",
  ],
  "corp.start_of_run_redirect": [
    { runId: 4, serverId: "r2" },
    "corp.start_of_run_redirect:4:r2",
  ],
  "corp.start_of_run_redirect.herman_reorder": [
    { runId: 4, sourceCardId: "card_1", serverId: "hq" },
    "corp.start_of_run_redirect.herman_reorder:4:card_1:hq",
  ],
  "corp.start_of_run_redirect.runner_spend_cap": [
    { runId: 4, sourceCardId: "card_1", serverId: "hq" },
    "corp.start_of_run_redirect.runner_spend_cap:4:card_1:hq",
  ],
  "corp.start_of_run_self_ice_move": [
    { runId: 4, serverId: "r2" },
    "corp.start_of_run_self_ice_move:4:r2",
  ],
  "corp_hand_archive.access_recovery": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.access_recovery:card_1",
  ],
  "corp_hand_archive.archives_bottom": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.archives_bottom:card_1",
  ],
  "corp_hand_archive.discard_gain_draw": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.discard_gain_draw:card_1",
  ],
  "corp_hand_archive.draw_bottom": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.draw_bottom:card_1",
  ],
  "corp_hand_archive.draw_discard": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.draw_discard:card_1",
  ],
  "corp_hand_archive.hq_before_access": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.hq_before_access:card_1",
  ],
  "corp_hand_archive.rd_reorder_draw": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.rd_reorder_draw:card_1",
  ],
  "corp_installed_economy.credit_choice": [
    { stateVersion: 7 },
    "corp_installed_economy.credit_choice:7",
  ],
  "corp_start.order": [{ stateVersion: 7 }, "corp_start.order:7"],
  "corp_start.rez": [{ stateVersion: 7 }, "corp_start.rez:7"],
  damage_replacement: [
    { sourceCardId: "card_1", eventId: "imminent_damage_8_x" },
    "damage_replacement:card_1:imminent_damage_8_x",
  ],
  "hidden_resource.post_meat_damage": [
    { cardsTrashed: 2 },
    "hidden_resource.post_meat_damage:2",
  ],
  "hidden_zone.conceal_and_reorder_installed_ice": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "hidden_zone.conceal_and_reorder_installed_ice:card_1:7",
  ],
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess:card_1:7",
  ],
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide:card_1:7",
  ],
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target:card_1:7",
  ],
  "hidden_zone.successful_run_fort_ice_reorder": [
    { sourceCardId: "card_1", serverId: "r2", stateVersion: 7 },
    "hidden_zone.successful_run_fort_ice_reorder:card_1:r2:7",
  ],
  "investment_firm.credit_gain": [
    { stateVersion: 7 },
    "investment_firm.credit_gain:7",
  ],
  "murphy.access_mark": [
    { sourceCardId: "card_1", effectIndex: 0, stepIndex: 1, stateVersion: 7 },
    "murphy.access_mark:card_1:0:1:7",
  ],
  "p3_33.private_look": [
    {
      reason: "post_access",
      originId: "card_1",
      zone: "runner_stack",
      stateVersion: 7,
    },
    "p3_33.private_look:post_access:card_1:runner_stack:7",
  ],
  "p3_34.distribute_advancement": [
    { sourceDefinitionId: 322, sourceCardId: "card_1" },
    "p3_34.distribute_advancement:322:card_1",
  ],
  "p3_34.move_advancement": [
    {
      sourceDefinitionId: 322,
      sourceCardId: "card_1",
      sourceMode: "chosen_card",
      maxAmount: "all",
      minimumAmount: 0,
      stateVersion: 7,
    },
    "p3_34.move_advancement:322:card_1:chosen_card:all:0:7",
  ],
  "p3_35.access_activation": [
    {
      sourceCardId: "card_1",
      effectIndex: 0,
      accessZone: "rd",
      stateVersion: 7,
    },
    "p3_35.access_activation:card_1:0:rd:7",
  ],
  "p3_35.access_payment": [
    {
      sourceCardId: "card_1",
      effectIndex: 0,
      accessZone: "rd",
      stateVersion: 7,
    },
    "p3_35.access_payment:card_1:0:rd:7",
  ],
  "p3_36.expose_installed_card": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      scope: "inside_data_fort",
      stateVersion: 7,
    },
    "p3_36.expose_installed_card:card_1:322:inside_data_fort:7",
  ],
  "p3_36.expose_installed_card_review": [
    {
      targetCardId: "card_2",
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      scope: "any_installed",
      stateVersion: 7,
    },
    "p3_36.expose_installed_card_review:card_2:card_1:322:any_installed:7",
  ],
  "p3_36.expose_installed_cards": [
    { sourceCardId: "card_1", sourceDefinitionId: 322, stateVersion: 7 },
    "p3_36.expose_installed_cards:card_1:322:7",
  ],
  "p3_36.expose_installed_cards:single_data_fort": [
    {
      serverId: "r2",
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      stateVersion: 7,
    },
    "p3_36.expose_installed_cards:single_data_fort:r2:card_1:322:7",
  ],
  "p3_36.expose_installed_cards_fort_select": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      min: 0,
      max: 2,
      stateVersion: 7,
    },
    "p3_36.expose_installed_cards_fort_select:card_1:322:0:2:7",
  ],
  "p3_36.expose_installed_cards_review": [
    {
      targetCardIds: ["a", "b"],
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      stateVersion: 7,
    },
    "p3_36.expose_installed_cards_review:a|b:card_1:322:7",
  ],
  "p3_36.show_hq_agendas_for_credits": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      creditPerAgenda: 1,
      stateVersion: 7,
    },
    "p3_36.show_hq_agendas_for_credits:card_1:322:1:7",
  ],
  "p3_37.look_top_stack_order_remainder": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "p3_37.look_top_stack_order_remainder:card_1:7",
  ],
  "p3_37.look_top_stack_take_matching": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      count: 5,
      allowedTypes: ["program", "hardware"],
      costPerTaken: 0,
      reveal: "reveal",
      remainder: "bottom",
      stateVersion: 7,
    },
    "p3_37.look_top_stack_take_matching:card_1:322:5:program,hardware:0:reveal:bottom:7",
  ],
  "p3_37.runner_stack_top5_choose_one_arrange_rest": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "p3_37.runner_stack_top5_choose_one_arrange_rest:card_1:7",
  ],
  "p3_37.search_stack_to_grip": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      filter: "any_card",
      reveal: "private",
      shuffle: "shuffle",
      stateVersion: 7,
    },
    "p3_37.search_stack_to_grip:card_1:322:any_card:private:shuffle:7",
  ],
  "p3_37.search_trash_to_grip": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      filter: "resource",
      stateVersion: 7,
    },
    "p3_37.search_trash_to_grip:card_1:322:resource:7",
  ],
  "p3_38.look_top_stack_show_to_corp_then_install_matching": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      topCardIds: ["a", "b"],
      stateVersion: 7,
    },
    "p3_38.look_top_stack_show_to_corp_then_install_matching:card_1:322:a,b:7",
  ],
  "p3_38.revealed_stack_program_install_corp_review": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      topCardIds: [],
      stateVersion: 7,
    },
    "p3_38.revealed_stack_program_install_corp_review:card_1:322::7",
  ],
  "p3_38.search_stack_install": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      filter: "program",
      installCost: "free",
      shuffle: "shuffle",
      stateVersion: 7,
    },
    "p3_38.search_stack_install:card_1:322:program:free:shuffle:7",
  ],
  "p3_38.stack_or_trash_program_install": [
    { sourceDefinitionId: 322, sourceZone: "heap", stateVersion: 7 },
    "p3_38.stack_or_trash_program_install::322:heap:7",
  ],
  "p3_38.stack_or_trash_program_install_source": [
    { sourceCardId: "card_1", sourceDefinitionId: 322, stateVersion: 7 },
    "p3_38.stack_or_trash_program_install_source:card_1:322:7",
  ],
  "p3_47.runner_grip_trash_for_credits": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      max: 5,
      gainPerTrashed: 2,
      stateVersion: 7,
    },
    "p3_47.runner_grip_trash_for_credits:card_1:322:5:2:7",
  ],
  "p3_47.runner_installed_trash_for_credits": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      min: 0,
      gainPerTrashed: 2,
      stateVersion: 7,
    },
    "p3_47.runner_installed_trash_for_credits:card_1:322:0:2:7",
  ],
  "p3_54.delayed_success": [
    {
      sourceCardInstanceId: "card_1",
      kind: "install_hq_ice_innermost_after_successful_run",
      serverId: "r2",
      stateVersion: 7,
    },
    "p3_54.delayed_success:card_1:install_hq_ice_innermost_after_successful_run:r2:7",
  ],
  "p3_56.pass_ice_program_trash": [
    { sourceIceId: "ice_1", passedIceId: "ice_2", stateVersion: 7 },
    "p3_56.pass_ice_program_trash:ice_1:ice_2:7",
  ],
  "p3_61.crash_draw": [
    { sourceCardId: "card_1", drawnCardIds: ["a", "b"], stateVersion: 7 },
    "p3_61.crash_draw:card_1:a,b:7",
  ],
  "pre_access.top_rd_reorder": [
    { runId: 4, sourceCardId: "card_1", stateVersion: 7 },
    "pre_access.top_rd_reorder:4:card_1:7",
  ],
  "pre_access.top_rd_reorder_prefix": [
    { runId: 4, stateVersion: 7 },
    "pre_access.top_rd_reorder_prefix:4:7",
  ],
  "printed_subroutine.optional_draw": [
    { subroutineId: "1" },
    "printed_subroutine.optional_draw:1",
  ],
  "proteus.return_runner_programs": [
    {
      sourceCardId: "card_1",
      effectIndex: 0,
      accessZone: "rd",
      stateVersion: 7,
    },
    "proteus.return_runner_programs:card_1:0:rd:7",
  ],
  "rez_interrupt.jack_out": [
    { sourceCardId: "card_1", rezzedCardId: "card_2", stateVersion: 7 },
    "rez_interrupt.jack_out:card_1:card_2:7",
  ],
  "rip.access_mark": [
    {
      sourceCardId: "card_1",
      effectIndex: 0,
      stepIndex: 1,
      stateVersion: 7,
      amount: 2,
    },
    "rip.access_mark:card_1:0:1:7:2",
  ],
  "runner.checkpoint_memory_cleanup": [
    { deficit: 2, stateVersion: 7 },
    "runner.checkpoint_memory_cleanup:2:7",
  ],
  "runner.delayed_install_destination": [
    {
      sourceCardId: "card_1",
      targetCardId: "card_2",
      reason: "paid",
      stateVersion: 7,
    },
    "runner.delayed_install_destination:card_1:card_2:paid:7",
  ],
  "runner.installed_resource_trash_for_credits": [
    { sourceCardId: "card_1", creditGain: 2, stateVersion: 7 },
    "runner.installed_resource_trash_for_credits:card_1:2:7",
  ],
  "runner.program_free_memory": [
    { targetCardId: "card_2", sourceCardId: "card_1", stateVersion: 7 },
    "runner.program_free_memory:card_2:card_1:7",
  ],
  "runner.program_install_memory": [
    {
      kind: "nonsearch",
      targetCardId: "card_2",
      automaticFreedMemory: 1,
      originalChoiceId: "choice_7",
      originalChoiceSource: "v1911.aujourdoui_top5:card_1:6",
    },
    "runner.program_install_memory:nonsearch:card_2:1:choice_7:v1911.aujourdoui_top5%3Acard_1%3A6",
  ],
  "runner.stack_search_to_grip": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "runner.stack_search_to_grip:card_1:7",
  ],
  "runner.successful_hq_run_corp_pay_to_retain_hq": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "runner.successful_hq_run_corp_pay_to_retain_hq:card_1:7",
  ],
  "runner_draw.draw_tax": [
    { sequenceId: 7, sourceCardId: "card_1", sourceIndex: 0 },
    "runner_draw.draw_tax:7:card_1:0",
  ],
  "runner_draw.draw_tax_rez": [{ sequenceId: 7 }, "runner_draw.draw_tax_rez:7"],
  "runner_draw.resource_control_discard": [
    { sequenceId: 7, drawOrdinal: 1 },
    "runner_draw.resource_control_discard:7:1",
  ],
  "runner_license.archives_shuffle": [
    { resumeSide: "corp" },
    "runner_license.archives_shuffle:corp",
  ],
  "runner_license.corp_trash_breakers": [
    { resumeSide: "corp" },
    "runner_license.corp_trash_breakers:corp",
  ],
  "runner_license.free_hardware": [
    { resumeSide: "corp" },
    "runner_license.free_hardware:corp",
  ],
  runner_program_trash_before_install: [
    {
      sourceCardId: "card_1",
      stateVersion: 7,
      payment: { sourceIds: "a,b", sourceAmounts: "1,2" },
      valuPak: true,
    },
    "runner_program_trash_before_install:card_1:7:payment=ids=a,b;amounts=1,2:valu_pak",
  ],
  "corp_run_start.marker_order": [{ runId: 4 }, "corp_run_start.marker_order:4"],
  "runner_run_start.order": [{ runId: 4 }, "runner_run_start.order:4"],
  "runner_start.delayed_install": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "runner_start.delayed_install:card_1:7",
  ],
  "runner_start.order": [{ stateVersion: 7 }, "runner_start.order:7"],
  runner_virus_counter_purge_replacement: [
    { sourceCardIds: ["a", "b"], stateVersion: 7, poolOnly: true },
    "runner_virus_counter_purge_replacement:a,b:7:pool_only",
  ],
  "scored_agenda.draw_or_install": [
    { sourceCardId: "card_1" },
    "scored_agenda.draw_or_install:card_1",
  ],
  "scored_agenda.hq_agenda_shuffle_credits": [
    { sourceCardId: "card_1", creditPerAgendaPoint: 3, stateVersion: 7 },
    "scored_agenda.hq_agenda_shuffle_credits:card_1:3:7",
  ],
  "scored_agenda.rezzed_ice_mark_modifier": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "scored_agenda.rezzed_ice_mark_modifier:card_1:7",
  ],
  "scored_agenda.score_draw": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "scored_agenda.score_draw:card_1:7",
  ],
  "scored_agenda.start_draw_choice": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "scored_agenda.start_draw_choice:card_1:7",
  ],
  "scored_agenda.subtype_reveal": [
    {
      sourceCardId: "card_1",
      subtype: "code_gate",
      creditPerCountedIce: 2,
      stateVersion: 7,
    },
    "scored_agenda.subtype_reveal:card_1:code_gate:2:7",
  ],
  "subroutine.corp_burn_hosted_ice": [
    { runId: 4, subroutineIndex: 0 },
    "subroutine.corp_burn_hosted_ice:4:0",
  ],
  "subroutine.installed_breaker_strength_counter": [
    {
      runId: 4,
      sourceIceId: "ice_1",
      sourceDefinitionId: 322,
      subroutineIndex: 0,
      subroutineId: "a:1",
      amount: 1,
      counterType: "rip",
    },
    "subroutine.installed_breaker_strength_counter:4:ice_1:322:0:a%3A1:1:rip",
  ],
  "subroutine.runner_selected_trash": [
    {
      runId: 4,
      sourceIceId: "ice_1",
      subroutineIndex: 0,
      targetType: "hardware",
    },
    "subroutine.runner_selected_trash:4:ice_1:0:hardware",
  ],
  "successful_run.credit_gain_replacement": [
    { runId: 4, stateVersion: 7 },
    "successful_run.credit_gain_replacement:4:7",
  ],
  "successful_run.credit_loss_spend": [
    { runId: 4, stateVersion: 7 },
    "successful_run.credit_loss_spend:4:7",
  ],
  "successful_run.gypsy_rd_reveal": [
    { runId: 4, revealedCardIds: [], stateVersion: 7 },
    "successful_run.gypsy_rd_reveal:4::7",
  ],
  trace: [{ traceId: 3, corpPayment: true }, "trace:3:corp_payment"],
  trace_base_link: [{ traceId: 3 }, "trace_base_link:3"],
  trace_post_bid_link: [{ traceId: 3 }, "trace_post_bid_link:3"],
  trace_runner_bid_payment: [
    { traceId: 3, sourceCardId: "card_1" },
    "trace_runner_bid_payment:3:card_1",
  ],
  trace_start_boost: [{ traceId: 3 }, "trace_start_boost:3"],
  trace_start_reaction: [{ traceId: 3 }, "trace_start_reaction:3"],
  "trace_success.hardware_wrecker": [
    { traceId: 3 },
    "trace_success.hardware_wrecker:3",
  ],
  trace_success_cancel: [{ traceId: 3 }, "trace_success_cancel:3"],
  "v098.arrange_stack_top2": [{ stateVersion: 7 }, "v098.arrange_stack_top2:7"],
  "v098.search_stack": [{ stateVersion: 7 }, "v098.search_stack:7"],
  "v120.event_modification.trash_targets": [
    { windowId: 2, candidateId: "microtech_backup_drive_card_1" },
    "v120.event_modification.trash_targets:2:microtech_backup_drive_card_1",
  ],
  "v191.incubator_transform": [
    { stateVersion: 7 },
    "v191.incubator_transform:7",
  ],
  "v1911.arrange_stack_top2": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1911.arrange_stack_top2:card_1:7",
  ],
  "v1911.aujourdoui_top5": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1911.aujourdoui_top5:card_1:7",
  ],
  "v1911.corp_rd_arrange_top2": [
    { sourceIceId: "ice_1", subroutineIndex: 0, stateVersion: 7 },
    "v1911.corp_rd_arrange_top2:ice_1:0:7",
  ],
  "v1911.hidden_stack_program_install": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1911.hidden_stack_program_install:card_1:7",
  ],
  "v1911.search_stack": [{ stateVersion: 7 }, "v1911.search_stack:7"],
  "v1911.search_stack_card": [{ stateVersion: 7 }, "v1911.search_stack_card:7"],
  "v1911.temporary_program_install_heap_install": [
    { stateVersion: 7 },
    "v1911.temporary_program_install_heap_install:7",
  ],
  "v1911.temporary_program_install_stack_install": [
    { stateVersion: 7 },
    "v1911.temporary_program_install_stack_install:7",
  ],
  "v1912.delayed_install_memory": [
    {
      sourceCardId: "card_1",
      targetCardId: "card_2",
      reason: "start_turn",
      stateVersion: 7,
      selectedSubtype: "code gate",
    },
    "v1912.delayed_install_memory:card_1:card_2:start_turn:7::code gate",
  ],
  "v1912.search_stack": [{ stateVersion: 7 }, "v1912.search_stack:7"],
  "v1915.revealed_stack_program_install": [
    { sourceCardId: "card_1", topCardIds: ["a", "b"], stateVersion: 7 },
    "v1915.revealed_stack_program_install:card_1:a,b:7",
  ],
  "v1917.corp_hq_agenda_reveal": [
    { sourceCardIds: ["a", "b"], stateVersion: 7 },
    "v1917.corp_hq_agenda_reveal:a,b:7",
  ],
  "v1922.corp_archives_to_hq": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.corp_archives_to_hq:card_1:7",
  ],
  "v1922.corp_rd_arrange_top5": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.corp_rd_arrange_top5:card_1:7",
  ],
  "v1922.post_break_stealth_loss": [
    {
      sourceMode: "any_stealth_cards",
      requiredLoss: 2,
      breakerId: "card_2",
      stateVersion: 7,
    },
    "v1922.post_break_stealth_loss:any_stealth_cards:2:card_2:7",
  ],
  "v1922.runner_grip_trash_gain_credits": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.runner_grip_trash_gain_credits:card_1:7",
  ],
  "v1922.runner_installed_trash_gain_credits": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.runner_installed_trash_gain_credits:card_1:7",
  ],
  "v1922.runner_stack_top5_choose_one_arrange_rest": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.runner_stack_top5_choose_one_arrange_rest:card_1:7",
  ],
  "v199.aardvark": [
    {
      sourceCardId: "card_1",
      breakerId: "card_2",
      iceId: "ice_1",
      actionType: "break_subroutine",
      subroutineIndex: "none",
      cost: 1,
    },
    "v199.aardvark:card_1:card_2:ice_1:break_subroutine:none:1",
  ],
};

function check<K extends ChoiceBindingKey>(key: K): void {
  const [bindings, source] = WIRE_FORMAT[key];
  expect(bindChoiceSource(key, bindings)).toBe(source);
  expect(readCompleteChoiceBindings(source, key)).toEqual(bindings);
  expect(readChoiceBindings(source, key)).toEqual(bindings);
  expect(readCompleteChoiceBindings(`${source}:more`, key)).toBeUndefined();
}

describe("choice bindings", () => {
  it("writes and reads every layout in its stored notation", () => {
    for (const key of CHOICE_BINDING_KEYS) check(key);
  });

  it("leaves out absent markers and trailing optional bindings", () => {
    const install = "runner_program_trash_before_install";
    const base = { sourceCardId: "card_1", stateVersion: 7 };
    expect(bindChoiceSource(install, base)).toBe(`${install}:card_1:7`);
    expect(bindChoiceSource(install, { ...base, valuPak: true })).toBe(
      `${install}:card_1:7:valu_pak`,
    );
    expect(
      readCompleteChoiceBindings(`${install}:card_1:7:valu_pak`, install),
    ).toEqual({ ...base, valuPak: true });

    const memory = "v1912.delayed_install_memory";
    const delayed = {
      ...base,
      targetCardId: "card_2",
      reason: "paid",
      hostOnCardId: "card_3",
    } as const;
    expect(bindChoiceSource(memory, delayed)).toBe(
      `${memory}:card_1:card_2:paid:7:card_3`,
    );
    expect(bindChoiceSource("trace", { traceId: 3 })).toBe("trace:3");
  });

  it("tells layouts of the same kind apart", () => {
    const kind = "p3_36.expose_installed_cards";
    const single = `${kind}:single_data_fort:r2:card_1:322:7`;
    expect(readChoiceBindings(single, kind)).toBeUndefined();
    expect(
      readChoiceBindings(single, `${kind}:single_data_fort`)?.serverId,
    ).toBe("r2");
  });

  it("reads only the requested kind", () => {
    const source = "p3_38.stack_or_trash_program_install_source:card_1:322:7";
    expect(
      readChoiceBindings(source, "p3_38.stack_or_trash_program_install"),
    ).toBeUndefined();
    expect(
      readChoiceBindings(
        source,
        "p3_38.stack_or_trash_program_install",
        "p3_38.stack_or_trash_program_install_source",
      )?.sourceDefinitionId,
    ).toBe(322);
    expect(readChoiceBindings(undefined, "v098.search_stack")).toBeUndefined();
  });

  it("reports missing and malformed bindings one by one", () => {
    const key = "p3_47.runner_grip_trash_for_credits";
    for (const token of ["1.5", "-1", "01", "1e3", "NaN", "", " 1"]) {
      const source = `${key}:card_1:322:${token}:2:7`;
      expect(readChoiceBindings(source, key)).toEqual({
        sourceCardId: "card_1",
        sourceDefinitionId: 322,
        max: undefined,
        gainPerTrashed: 2,
        stateVersion: 7,
      });
      expect(readCompleteChoiceBindings(source, key)).toBeUndefined();
    }
    expect(readChoiceBindings(key, key)?.sourceCardId).toBeUndefined();
    expect(readCompleteChoiceBindings(`${key}:card_1`, key)).toBeUndefined();
  });

  it("compares a source with exactly one kind and its bindings", () => {
    const key = "corp.start_of_run_redirect";
    const source = `${key}:4:rd`;
    expect(isBoundChoiceSource(source, key, { runId: 4, serverId: "rd" })).toBe(
      true,
    );
    expect(isBoundChoiceSource(source, key, { runId: 4, serverId: "hq" })).toBe(
      false,
    );
    expect(
      isBoundChoiceSource(source, key, { runId: undefined, serverId: "rd" }),
    ).toBe(false);
    // The engine never writes this, so it is no error either.
    expect(
      isBoundChoiceSource(`${key}:0:rd`, key, { runId: 0, serverId: "rd" }),
    ).toBe(false);
    expect(isBoundChoiceSource(undefined, "trace", { traceId: 3 })).toBe(false);
    expect(isBoundChoiceSource("trace:3", "trace", { traceId: 3 })).toBe(true);
    expect(
      isBoundChoiceSource("trace:3:corp_payment", "trace", { traceId: 3 }),
    ).toBe(false);
    expect(
      isBoundChoiceSource("trace:3:corp_payment", "trace", {
        traceId: 3,
        corpPayment: true,
      }),
    ).toBe(true);
  });

  it("refuses to write bindings that could not be read back", () => {
    const write = (sourceCardId: string, stateVersion: number) => () =>
      bindChoiceSource("v1911.aujourdoui_top5", { sourceCardId, stateVersion });
    expect(write("card:1", 7)).toThrow("choice_binding_invalid");
    expect(write("", 7)).toThrow("choice_binding_invalid");
    expect(write("card_1", 1.5)).toThrow("choice_binding_invalid");
    expect(write("card_1", -1)).toThrow("choice_binding_invalid");
  });
});

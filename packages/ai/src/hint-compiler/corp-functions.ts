import { countedCreditEffect } from "@netgrid/cards/planning";
import { additionalClickAmount } from "./values";
import type { PlanningEntry } from "./types";
import type { AiCardHint } from "../ai-hint-contracts";

// A function describes potential, not an instruction to play this card.
// Keep cost, source zone and timing with the existing capability profiles.
export function corpFunctions(
  entry: PlanningEntry,
  capacity: AiCardHint["actionCapacityProfiles"],
) {
  if (entry.facts.side !== "corp") return [];
  const e = entry.planning.engine;
  const signals = new Set<string>();
  const add = (...ids: string[]) => {
    for (const id of ids) signals.add(id);
  };
  if (
    e.corpUtility?.kind === "corp_archives_to_hq" &&
    e.corpUtility.installedIceTrashProtection
  )
    add("defense.installed_card_trash_prevention", "corp.remote_protection");
  for (const p of capacity ?? []) {
    if (p.recipient !== "corp" || p.restriction !== "unrestricted") continue;
    if (p.class === "finite_bank") {
      add("action.corp_counter_to_extra_action");
      if (
        p.sourceResource === "advancement_counter" ||
        p.timing === "scored_activated"
      )
        add("score.banked_action_support");
    }
    if (
      p.class === "immediate_gain" &&
      p.timing === "immediate" &&
      p.amountKind === "fixed" &&
      entry.facts.type === "operation"
    ) {
      const onPlay = e.abilities?.find((a) => a.kind === "on_play");
      const spent = 1 + additionalClickAmount(onPlay?.costs);
      if (p.amount !== undefined && p.amount > spent)
        add("action.corp_extra_action_burst", "score.net_extra_action");
      if (p.amount === spent) add("action.corp_action_refund");
    }
    if (p.class === "recurring_gain") add("action.corp_recurring_extra_action");
    if (p.class === "future_recurring_gain")
      add("action.corp_future_extra_action");
  }
  for (const a of e.abilities ?? [])
    for (const f of a.effects) {
      switch (f.kind) {
        case "move_advancement_counters":
          add("score.transfer_existing_counters");
          break;
        case "distribute_advancement_counters":
          add("score.place_counters");
          break;
        case "gain_temporary_trace_credits":
          add("economy.trace_credit");
          break;
        case "runner_choose_public_virus_counter":
        case "remove_one_public_virus_counter":
          add("virus.corp_counter_clear");
          break;
        case "corp_install_hq_in_sequence":
          add(f.sameFortThenRoll ? "score.place_counters" : "tempo.corp_install_burst");
          break;
        case "remove_same_fort_advancement_counters_for_run_credits":
          add("economy.corp_run_temporary_credit");
          break;
        case "copy_same_fort_ice_subroutine_for_run":
          add("ice.repeat_subroutine");
          break;
        case "add_current_encounter_additional_subroutine":
          if (f.subroutine.kind === "end_the_run")
            add("corp_ice.conditional_end_run", "corp_ice.activated_end_run");
          break;
      }
    }
  if (
    e.printedSubroutines?.some(
      (s) => s.kind === "corp_optional_paid_same_fort_advancement",
    )
  )
    add("advance.corp_optional_paid_same_fort");
  if (e.corpUtility?.kind === "pay_for_same_title_hq_install_then_rez") add("corp.remote_protection");
  if (e.corpUtility?.kind === "swap_two_installed_ice_then_optional_rez")
    add("ice.swap_installed_and_optionally_rez");
  if (e.corpUtility?.kind === "pay_to_add_partition_counters")
    add("defense.conditional_asset_trash_prevention");
  if (
    e.abilities?.some((a) =>
      a.effects.some(
        (f) =>
          f.kind === "trade_bad_publicity" && f.mode === "corp_agenda_points",
      ),
    )
  )
    add("economy.corp_action_debt", "bad_publicity.trade_agenda_points");
  // A payoff at scoring has a specific partner and timing. It is not
  // general liquidity or a promise to execute the optional effect.
  switch (e.scoredAgenda?.kind) {
    case "corp_start_turn_spend_counter_to_skip_base_draw":
      add("draw.corp_skip_base_draw_for_counter");
      break;
    case "shuffle_selected_hq_agendas_into_rd_gain_credits":
      add("score.hq_agenda_conversion");
      break;
    case "score_rez_installed_ice_at_no_cost":
      add("score.rez_unrezzed_ice");
      break;
    case "select_rezzed_ice_mark_modifier":
      add("score.strengthen_rezzed_ice");
      break;
    case "choose_fort_ice_strength_bonus":
      add("score.strengthen_fort");
      break;
    case "reveal_installed_ice_subtype_for_credits":
      add("score.income_from_installed_subtype");
      break;
    case "scored_agenda_credit_until_install_or_rez":
      add("economy.lost_on_install_or_rez");
      break;
  }
  if (e.scoreRestriction?.kind === "not_installed_this_turn")
    add("score.requires_prior_install");
  if (
    e.runnerStartAdvancementDebit?.kind ===
    "lose_runner_credits_per_advancement"
  ) {
    add("tax.runner_credit");
    if (e.rezRestriction?.kind === "runner_tagged")
      add("tag.payoff", "risk.requires_tagged_runner");
  }
  for (const row of e.lifecycle?.start_of_corp_turn ?? []) {
    for (const f of row.effects)
      if (f.kind === "show_hq_agendas_for_credits")
        add("economy.agenda_reveal", "risk.reveal_hq_agenda");
  }
  if (
    e.lifecycle?.on_rez?.some(
      (x) => x.kind === "replace_source_fort_cards_from_hq",
    )
  )
    add("remote.content_swap");
  if (
    e.fortCapacityModifiers?.some(
      (x) => x.kind === "additional_agenda_or_node_slot_inside_fort",
    )
  )
    add("remote.capacity");
  if (e.hiddenReplacementLongtail?.kind === "conceal_and_reorder_installed_ice")
    add("ice.reorder", "ice.conceal");
  switch (e.remainingReplacementLongtail?.kind) {
    case "basic_credit_diversion_to_recurring_credits":
      add("economy.credit_diversion");
      break;
    case "obligation_debt":
      add("economy.debt", "risk.debt");
      break;
    case "trace_bit_counter_pool_asset":
      add("economy.trace_credit");
      break;
  }
  const departure = e.lifecycle?.on_corp_root_departure;
  if (departure && departure.drawPerAdvancementOnOverwrite > 0)
    add("draw.corp_draw_on_overwrite");
  if (departure && departure.discardPerAdvancementOnRunnerTrash > 0)
    add("risk.hq_discard_on_runner_trash");
  if (e.corpRunnerDrawDie)
    add("economy.corp_reacts_to_runner_draw", "tag.payoff", "tag.runner_grip_discard");
  if (e.corpProgramInstallMarker)
    add("rig.software_counter", "tag.payoff", "tag.runner_rig_trash");
  if (e.corpDamageControl?.preventRunnerIceTrashCredits)
    add("ice.corp_trash_prevention");
  if (e.corpDamageControl?.runnerTrashBadPublicityLimit)
    add("bad_publicity.corp_reduction_on_runner_trash");
  switch (e.corpUtility?.kind) {
    case "recall_runner_stack_definition":
      add(
        "tag.payoff",
        "risk.requires_tagged_runner",
        "tag.runner_rig_trash",
        "risk.bad_publicity",
      );
      break;
    case "trash_cybernetics_then_unpreventable_meat_damage":
      add(
        "tag.payoff",
        "risk.requires_tagged_runner",
        "tag.cybernetics_trash",
        "damage.payoff",
      );
      break;
    case "selective_virus_counter_removal":
      add("virus.corp_counter_prevention");
      break;
    case "return_installed_runner_title_copies":
    case "grant_runner_cyber_psychosis":
      add("tag.payoff", "risk.requires_tagged_runner");
      break;
    case "grant_runner_run_quota":
      add(
        "tag.payoff",
        "risk.requires_tagged_runner",
        "run.runner_quota",
        "damage.on_missed_run_quota",
      );
      break;
    case "gain_restricted_install_actions":
      add("tempo.corp_install_burst");
      break;
    case "install_hq_ice_innermost_without_install_costs":
      add("ice.install_from_hq", "setup.install_discount");
      break;
    case "trash_up_to_from_rd_gain_credits":
      add("economy.rd_liquidation", "risk.rd_depletion");
      break;
    case "recurring_trace_credit_pool":
      add("economy.trace_credit");
      break;
    case "fort_start_reorder_ice":
      add("ice.reorder");
      break;
    case "counter_prevention_replacement":
      add("virus.corp_counter_prevention");
      break;
    case "corp_rd_top_reorder":
      add("info.rnd_topdeck");
      break;
    case "draw_corp_cards_then_order_hq_on_rd":
      add(
        "draw.corp_draw",
        "setup.draw",
        "info.rnd_topdeck",
        "hq.corp_hand_filter",
      );
      break;
    case "shuffle_hq_into_rd_then_draw_same_count":
      add("rnd.corp_shuffle_hq_into_rnd", "hq.corp_hand_refresh");
      break;
    case "move_installed_corp_card_to_hq":
      add("hq.corp_card_recovery");
      break;
    case "run_start_tax":
      add("tax.runner_credit", "run.corp_pay_or_end_run");
      break;
    case "trash_runner_resources_if_tagged":
      add("tag.payoff", "tag.resource_trash");
      break;
    case "trash_open_runner_resource_or_look_grip":
      add("resource.trash");
      break;
    case "trash_unique_resource_or_remove_heap_then_bad_publicity":
      add("resource.trash", "risk.bad_publicity");
      break;
    case "end_turn_tag_if_runner_received_tag":
      add("tag.follow_up");
      break;
    case "encounter_tag":
      add("tag.source", "tag.after_agenda_theft");
      break;
    case "start_run_redirect_to_source_fort":
      add("run.corp_redirect", "remote.bait");
      break;
  }
  for (const x of e.fortRunWindows ?? []) {
    switch (x.kind) {
      case "mark_used_icebreakers_after_encounter":
        add("ice.mark_breaker");
        break;
      case "aardvark_worm_lock_and_reaction":
        add("run.worm_lock");
        break;
      case "swap_unrezzed_fort_ice_with_hq_ice":
        add("ice.swap_from_hq");
        break;
      case "roll_die_on_pass_rezzed_ice_on_same_fort":
        add("run.random_end", "risk.random_outcome");
        break;
      case "install_hq_ice_innermost_after_successful_run":
        add("ice.install_from_hq", "run.reactive_install");
        break;
      case "add_advancement_counters_after_passing_last_ice_on_this_fort":
        add("advance.access_window");
        break;
      case "gain_credits_after_unsuccessful_run_on_same_fort":
        add("economy.unsuccessful_run", "remote.bait");
        break;
    }
  }
  for (const a of e.accessEffects ?? [])
    for (const f of a.effects) {
      if (
        f.kind === "choose_installed_icebreaker_counter" ||
        f.kind === "add_counter_to_all_installed_runner_icebreakers"
      )
        add("ice.mark_breaker", "access.punish");
    }
  for (const m of e.modifiers ?? []) {
    if (m.kind === "scored_run_start_tag_toll" && m.creditsPerTag > 0)
      add("tax.runner_credit", "run.corp_pay_or_end_run", "tag.payoff");
    if (m.kind === "trash_cost" && m.operation === "increase")
      add("access.fort_trash_cost");
    if (
      m.kind === "additional_subroutine" &&
      m.subroutine.kind === "end_the_run" &&
      entry.facts.type === "ice"
    )
      add("corp_ice.conditional_end_run", "corp_ice.position_end_run");
  }
  if (
    e.iceEncounter?.kind === "installed_card_count_strength_and_subroutines" &&
    e.iceEncounter.subroutine.kind === "end_the_run"
  )
    add("corp_ice.conditional_end_run", "corp_ice.rig_scaling");
  for (const r of e.printedSubroutines ?? []) {
    switch (r.kind) {
      case "end_the_run_unless_runner_pays":
        add("corp_ice.conditional_end_run");
        break;
      case "end_the_run_and_runner_forgoes_next_action":
        add("corp_ice.end_run", "ice.etr");
        break;
      case "end_the_run_if_runner_icebreaker_counter":
        add("corp_ice.conditional_end_run", "corp_ice.breaker_counter_payoff");
        break;
      case "roll_below_runner_icebreaker_counter_to_end_run":
        add(
          "corp_ice.conditional_end_run",
          "corp_ice.breaker_counter_payoff",
          "risk.random_outcome",
        );
        break;
      case "secret_spend_compare_end_run_unless_corp_spent_at_least_runner":
        add("corp_ice.conditional_end_run", "corp_ice.secret_bid");
        break;
      case "run_duration_additional_subroutine":
        add("ice.future_pressure");
        if (r.subroutine.kind === "end_the_run") add("corp_ice.future_end_run");
        break;
      case "run_duration_ice_strength":
        add("ice.future_pressure", "ice.strength_modifier");
        break;
      case "run_duration_break_subroutine_cost":
        add("ice.future_pressure", "run.break_cost_penalty");
        break;
      case "run_duration_encounter_cost_or_end_run":
        add("ice.future_pressure", "corp_ice.encounter_tax");
        break;
      case "run_duration_jack_out_cost":
        add("tax.runner_credit", "ice.future_pressure");
        break;
      case "run_duration_trash_program_after_passing_rezzed_ice_unless_jack_out":
        add("ice.future_pressure", "corp_ice.future_program_trash");
        break;
      case "trash_program_unless_runner_pays":
        add("corp_ice.conditional_program_trash", "tax.runner_credit");
        break;
      case "run_duration_damage_per_unbroken_subroutine":
      case "next_encounter_unless_fully_break_damage":
        add("ice.future_pressure", "corp_ice.future_damage");
        break;
      case "corp_burn_hosted_ice_trash_program":
        add("ice.future_pressure", "corp_ice.conditional_program_trash");
        break;
      case "first_encounter_outermost_rewind":
        add("ice.future_pressure", "tax.ice");
        break;
      case "random_resume_from_rezzed_ice_back_or_jack_out":
        add("ice.future_pressure", "risk.random_outcome");
        break;
    }
  }
  if (e.corpStartIceConvoy)
    add("ice.corp_reorder", "ice.future_pressure");
  if (e.iceEncounter?.kind === "roll_die_set_ice_subtype")
    add("risk.random_outcome", "corp_ice.conditional_end_run");
  if (e.iceEncounter?.kind === "roll_die_strength_or_derez_auto_pass")
    add("risk.random_outcome", "corp_ice.conditional_end_run");
  if (e.iceEncounter?.kind === "roll_paid_rez_value_dice_to_end_run")
    add("risk.random_outcome", "corp_ice.conditional_end_run");
  if (e.variableRez?.kind === "paid_end_the_run_subroutines")
    add("corp_ice.conditional_end_run", "corp_ice.paid_end_run");
  if (
    e.lifecycle?.on_rez?.some(
      (f) =>
        f.kind === "gain_credits" &&
        (f.recipient === "corp" || f.recipient === "controller"),
    )
  )
    add("economy.rez_income");
  const asset = entry.facts.type === "asset";
  if (
    asset &&
    e.remainingReplacementLongtail?.kind ===
      "basic_credit_diversion_to_recurring_credits"
  )
    add("economy.asset_income", "economy.recurring");
  for (const a of e.abilities ?? []) {
    if (
      a.condition?.kind === "runner_is_tagged" &&
      a.effects.some((f) => f.kind === "add_tags")
    )
      add("tag.follow_up");
    for (const f of a.effects) {
      if (countedCreditEffect(f, "stolen_agenda_advancement_last_runner_turn"))
        add("economy.stolen_agenda_recovery");
      if (f.kind === "gain_credits" && f.recipient !== "runner") {
        if (a.kind === "on_play" && entry.facts.type === "operation")
          add(
            a.condition
              ? "economy.conditional_operation"
              : "economy.operation_income",
          );
        if (a.kind === "activated" && entry.facts.type === "agenda")
          add("economy.scored_action_income");
        if (a.kind === "activated" && asset) {
          add("economy.asset_income");
          if (a.costs.some((c) => c.kind === "advancement_counter"))
            add("economy.spend_advancement");
          else if (
            a.timing === "corp_main" &&
            !a.condition &&
            !a.costs.some((c) => c.kind === "trash_source")
          )
            add("economy.repeatable_action_income");
        }
      }
      if (countedCreditEffect(f, "source_advancement_counters") && asset)
        add("economy.asset_income");
      if (f.kind === "take_hosted_credits" && asset)
        add("economy.asset_income", "economy.hosted_action_payout");
      if (f.kind === "trash_own_rezzed_ice_for_credits" && asset)
        add("economy.asset_income");
    }
  }
  for (const row of e.lifecycle?.start_of_corp_turn ?? []) {
    for (const f of row.effects) {
      if (f.kind === "take_hosted_credits") {
        add("economy.hosted_turn_payout");
        if (asset) add("economy.asset_income");
      }
      if (f.kind === "show_hq_agendas_for_credits" && asset)
        add("economy.asset_income");
    }
  }
  return [...signals];
}

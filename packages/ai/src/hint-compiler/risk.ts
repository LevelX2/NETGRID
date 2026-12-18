import type {
  PlanningInterpretation,
  listPlanningCardsWithFacts,
} from "@netgrid/cards/planning";
import {
  isSimpleBreaker,
  isPlainRemoteValueUpgrade,
  isSimplePrintedIce,
  usesClosedExtendedMechanicalProfile,
} from "./mechanics";
import { additionalClickAmount } from "./values";

export function deriveRiskTags(
  annotations: readonly PlanningInterpretation[],
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): string[] {
  const risks = annotations.flatMap((annotation) =>
    annotation.kind === "risk_interpretation" ? [annotation.risk] : [],
  );
  if (
    entry.facts.type === "agenda" &&
    entry.planning.engine.scoredAgenda === undefined
  )
    risks.push("hidden_until_score_or_access");
  if (
    entry.planning.engine.abilities?.some((ability) =>
      ability.effects?.some((effect) => effect.kind === "make_run"),
    )
  )
    risks.push("run");
  if (
    entry.planning.engine.abilities?.some((ability) =>
      ability.effects?.some((effect) => effect.kind === "draw_cards"),
    )
  )
    risks.push("hidden_zone_change");
  for (const ability of entry.planning.engine.abilities ?? [])
    for (const effect of ability.effects ?? []) {
      if (effect.kind === "trash_cards_from_grip_for_credits")
        risks.push("grip_trash", "high_opportunity_cost");
      if (effect.kind === "trash_own_installed_cards_for_credits")
        risks.push("board_tradeoff", "high_opportunity_cost");
    }
  if (isSimpleBreaker(entry)) risks.push("encounter");
  if (entry.facts.type === "hardware") risks.push("install_runner");
  if (entry.planning.engine.orderedRunnerProgramHost)
    risks.push("ordered_program_rotation");
  if (entry.planning.engine.runnerDamageDeferral)
    risks.push("turn_end_damage_repayment");
  if (
    entry.planning.engine.corpRootRezCreditOutcome !== undefined ||
    isPlainRemoteValueUpgrade(entry)
  )
    risks.push("hidden_root");
  if (isSimplePrintedIce(entry)) risks.push("hidden_ice");
  if (
    entry.planning.engine.printedSubroutines?.some(
      (subroutine) => subroutine.kind === "give_runner_tag",
    ) ||
    entry.planning.engine.abilities?.some(
      (ability) => ability.condition?.kind === "runner_is_tagged",
    )
  )
    risks.push("tag");
  if (hasHiddenInfoBarrier(entry.planning.engine))
    risks.push("hidden_info_barrier");
  if (
    entry.facts.type === "resource" &&
    entry.facts.subtypes.includes("connection")
  )
    risks.push("resource_trash_if_tagged");
  if (
    entry.planning.engine.lifecycle?.on_install?.some(
      (effect) => effect.kind === "gain_credits",
    )
  )
    risks.push("credit_swing");
  if (
    entry.planning.engine.lifecycle?.on_leave_play?.some(
      (effect) => effect.kind === "pay_credits_or_lose_game",
    )
  )
    risks.push("leave_play_penalty");
  if (
    entry.planning.engine.scoredAgenda?.kind ===
    "score_credit_swing_if_corp_credit_threshold_met"
  )
    risks.push("credit_threshold", "credit_swing", "economy_crash_on_score");
  if (
    entry.planning.engine.uniqueDirectLongtail?.kind === "tagged_meat_damage" ||
    entry.planning.engine.uniqueDirectLongtail?.kind ===
      "tag_threshold_meat_damage_asset"
  )
    risks.push("tag", "damage_window", "flatline_pressure");
  if (
    entry.planning.engine.uniqueDirectLongtail?.kind ===
    "rezzed_leave_action_gain_asset"
  )
    risks.push("loss_condition");
  if (
    entry.planning.engine.lifecycle?.on_runner_run_start?.some((trigger) =>
      trigger.effects.some((effect) => effect.kind === "trash_source"),
    )
  )
    risks.push("run_ends_economy_source");
  if (
    entry.planning.engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "choose_stack_or_trash_program_install",
      ),
    )
  )
    risks.push("temporary_install");
  if ((entry.planning.engine.accessEffects?.length ?? 0) > 0)
    risks.push("access_window");
  if (
    entry.planning.engine.accessEffects?.some((access) =>
      access.effects.some(
        (effect) =>
          effect.kind === "damage" ||
          effect.kind === "damage_with_runner_prevention_surcharge" ||
          effect.kind === "damage_from_source_advancement_counters",
      ),
    )
  )
    risks.push("damage_window");
  if (
    entry.planning.engine.accessEffects?.some(
      (access) =>
        access.visibility === "hidden_info_barrier" ||
        access.effects.some(
          (effect) => effect.visibility === "hidden_info_barrier",
        ),
    )
  )
    risks.push("hidden_zone_barrier");
  if (usesClosedExtendedMechanicalProfile(entry))
    risks.push(...deriveClosedExtendedRiskTags(entry));
  return [...new Set(risks)];
}

function deriveClosedExtendedRiskTags(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): string[] {
  const engine = entry.planning.engine;
  const risks = new Set<string>();
  if (engine.scoredAgenda?.kind === "add_counters_on_score")
    for (const risk of ["public_counter", "scored_counter", "single_use"])
      risks.add(risk);
  if (
    engine.scoredAgenda?.kind === "purge_runner_virus_counters_and_prevent_next"
  )
    for (const risk of ["virus_meta", "temporary_prevention"]) risks.add(risk);
  if (engine.scoredAgenda?.kind === "corp_start_turn_mandatory_draw")
    risks.add("start_turn_trigger");
  if (engine.agendaAccessReplacement?.kind === "install_as_runner_program")
    for (const risk of [
      "access_replacement",
      "memory_pressure_for_runner",
      "remove_from_game",
      "runner_can_score_later",
    ])
      risks.add(risk);

  for (const subroutine of engine.printedSubroutines ?? []) {
    if (subroutine.kind === "damage" && subroutine.damageType === "net")
      risks.add("ap_damage");
    if (subroutine.kind === "trace") risks.add("trace");
    if (subroutine.kind === "prohibit_break_next_ice")
      risks.add("next_encounter_lock");
    if (subroutine.kind === "random_damage")
      for (const risk of [
        "deterministic_random",
        subroutine.damageType === "brain" ? "core_damage" : "ap_damage",
      ])
        risks.add(risk);
    if (subroutine.kind === "trash_program") risks.add("program_trash");
    if (subroutine.kind === "deflect_run") {
      risks.add("run_redirect");
      risks.add("target_fort_choice");
      if (subroutine.cost !== undefined) risks.add("corp_credit_cost");
    }
    if (subroutine.kind === "end_the_run_and_trash_source_at_end_of_turn")
      for (const risk of ["self_trash", "turn_end_delayed_effect"])
        risks.add(risk);
  }
  if (engine.selfRezCostModifiers !== undefined) risks.add("noisy_discount");
  if (engine.runnerCounterEffects !== undefined) risks.add("runner_counter");
  for (const install of engine.installCapabilities ?? []) {
    risks.add("install_restriction");
    if (install.kind === "install_not_on_archives")
      risks.add("archives_only_target");
    if (install.kind === "install_only_inside_subsidiary_data_fort")
      risks.add("subsidiary_target_only");
  }
  if (engine.selfRezAdditionalCosts !== undefined)
    risks.add("agenda_point_cost");
  for (const window of engine.fortRunWindows ?? []) {
    if (
      window.kind === "move_self_to_different_position_on_same_fort" ||
      window.kind === "move_self_to_outermost_position_on_other_fort" ||
      window.kind ===
        "move_rezzed_ice_from_other_fort_to_outermost_at_run_start" ||
      window.kind === "swap_rezzed_ice_between_forts_at_run_start"
    )
      risks.add("start_run_reposition");
    if (
      window.kind === "corp_return_passed_ice_to_hq" &&
      window.mode === "required_pay_or_return"
    )
      risks.add("self_bounce_or_maintenance_cost");
  }
  if (engine.iceEncounter?.kind === "roll_paid_rez_value_dice_to_end_run") {
    risks.add("deterministic_random");
    risks.add("installed_source_loss");
  }
  if (engine.iceEncounter?.kind === "roll_die_set_ice_subtype")
    risks.add("deterministic_random");
  if (engine.iceEncounter?.kind === "roll_die_strength_or_derez_auto_pass")
    for (const risk of [
      "deterministic_random",
      "self_derez",
      "automatic_pass_failure",
    ])
      risks.add(risk);

  const utility = engine.corpUtility?.kind;
  if (utility === "exchange_rezzed_upgrade_from_rd")
    for (const risk of [
      "hidden_zone",
      "installed_source_loss",
      "normal_install_cost",
    ])
      risks.add(risk);
  if (utility === "purge_virus_location_or_draw_then_bottom_hq")
    for (const risk of ["hq_card_selection", "hidden_zone"]) risks.add(risk);
  if (utility === "runner_memory_limit_modifier_until_end_of_turn")
    for (const risk of ["memory_pressure", "program_trash", "tag_condition"])
      risks.add(risk);
  if (utility === "draw_corp_cards_then_shuffle_hq_card_into_rd")
    for (const risk of ["hq_card_selection", "hidden_zone"]) risks.add(risk);
  if (engine.corpUtility?.playCost?.additionalClicks === 1)
    risks.add("double_action");
  if (engine.corpUtility?.kind === "corp_archives_to_hq") {
    risks.add("archives_dependency");
    if (engine.corpUtility.revealToRunner === true)
      risks.add("reveal_to_runner");
  }
  if (utility === "corp_start_turn_tag_roll_per_runner_run_last_turn")
    for (const risk of ["tag", "random_effect"]) risks.add(risk);
  if (utility === "corp_draw_extra_then_bottom_one")
    for (const risk of ["hidden_zone", "draw_replacement", "unique"])
      risks.add(risk);
  if (utility === "run_start_lose_runner_credits_per_tag")
    for (const risk of ["run_cost_modifier", "tag_synergy"]) risks.add(risk);
  for (const followup of engine.successfulRunFollowups ?? []) {
    risks.add("successful_run");
    if (followup.kind === "skip_rd_access_add_purgeable_runner_virus_counter")
      risks.add("access_replacement");
    if (followup.visibility === "hidden_info_barrier") risks.add("hidden_zone");
  }
  if (
    engine.virusCounter?.onCorpInstall?.kind ===
    "roll_per_counter_trash_installed_card_and_remove_counter_on_success"
  )
    for (const risk of ["deterministic_random", "random_effect"])
      risks.add(risk);
  if (engine.characteristics.subtypes.includes("region"))
    for (const risk of ["run_cost_modifier", "region"]) risks.add(risk);

  for (const access of engine.accessEffects ?? []) {
    risks.add("hidden_zone");
    if (
      access.effects.some(
        (effect) =>
          effect.kind ===
          "trash_other_corp_installed_cards_in_source_server_and_damage_runner",
      )
    )
      for (const risk of ["net_damage", "subsidiary_only"]) risks.add(risk);
    if (
      access.effects.some(
        (effect) =>
          effect.kind === "trash_installed_runner_hardware_and_programs",
      )
    )
      for (const risk of ["tag_threshold", "rig_trash"]) risks.add(risk);
  }
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind === "double_chosen_ice_strength_until_end_of_turn",
      ),
    )
  )
    for (const risk of ["targeted_ice", "temporary_modifier"]) risks.add(risk);

  const breaker = engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "break_subroutine",
  );
  const pump = engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "increase_strength",
  );
  if (
    breaker?.kind === "break_subroutine" &&
    breaker.special?.kind === "once_per_run_break_tag_and_all_stealth_loss"
  )
    for (const risk of ["noisy", "tag_risk", "stealth_loss"]) risks.add(risk);
  if (pump?.kind === "increase_strength" && pump.duration === "current_turn")
    risks.add("run_duration_strength");
  if (
    breaker?.kind === "break_subroutine" &&
    breaker.special?.kind === "run_end_trash_source_if_used"
  )
    risks.add("self_trash");
  if (
    breaker?.kind === "break_subroutine" &&
    breaker.special?.kind === "blink_random_break_or_net_damage"
  )
    for (const risk of ["random_outcome", "net_damage"]) risks.add(risk);
  if (
    breaker?.kind === "break_subroutine" &&
    breaker.onSuccessfulBreak?.some(
      (effect) => effect.kind === "lose_bits_from_stealth_sources",
    )
  )
    risks.add("stealth_loss");

  const runnerUtility = engine.runnerUtilityLongtail?.kind;
  if (runnerUtility === "trash_fully_broken_passed_ice")
    for (const risk of ["timing_window", "self_trash", "dynamic_rez_cost"])
      risks.add(risk);
  if (runnerUtility === "hq_access_expose_all_installed_corp_cards")
    risks.add("public_reveal");
  if (runnerUtility === "derez_fully_broken_passed_ice") {
    risks.add("timing_window");
    if (engine.runnerUtilityLongtail?.cost.kind === "trash_source")
      risks.add("tap_source");
  }
  if (runnerUtility === "base_memory_equals_grip_count")
    for (const risk of ["dynamic_memory", "grip_size_dependency"])
      risks.add(risk);
  if (runnerUtility === "trace_attempts_auto_success_add_tag")
    for (const risk of ["trace_liability", "tag_self"]) risks.add(risk);
  if (runnerUtility === "trace_link_end_run_after_encounter")
    risks.add("run_ends_after_encounter");
  if (runnerUtility === "first_prep_credit_gain_bonus")
    risks.add("prep_dependency");
  if (runnerUtility === "start_turn_random_effect_table")
    for (const risk of [
      "deterministic_random",
      "brain_damage",
      "unpreventable_damage",
    ])
      risks.add(risk);

  const runnerEvent = engine.runnerEventLongtail?.kind;
  if (runnerEvent === "trash_grip_search_stack_to_grip_equal_count")
    for (const risk of [
      "grip_trash",
      "hidden_zone_projection",
      "high_opportunity_cost",
    ])
      risks.add(risk);
  if (runnerEvent === "runner_corruption_agenda_point_transfer")
    for (const risk of [
      "agenda_transfer",
      "conditional_play",
      "tag_self",
      "high_opportunity_cost",
    ])
      risks.add(risk);
  if (runnerEvent === "do_the_drine_unpreventable_core_damage_for_credits")
    for (const risk of [
      "brain_damage",
      "unpreventable_damage",
      "high_opportunity_cost",
    ])
      risks.add(risk);
  if (runnerEvent === "three_dice_gain_credits")
    risks.add("deterministic_random");
  if (runnerEvent === "library_search_run")
    for (const risk of [
      "conditional_access",
      "run_success_dependency",
      "noisy_breaker_restriction",
    ])
      risks.add(risk);

  for (const ability of engine.abilities ?? []) {
    if (additionalClickAmount(ability.costs) === 1) risks.add("double_action");
    if (
      ability.kind === "on_play" &&
      ability.costs !== "printed" &&
      ability.costs.additionalInstalledCardTrash
    )
      risks.add("board_or_hand_sacrifice");
    for (const cost of Array.isArray(ability.costs) ? ability.costs : []) {
      if (cost.kind === "credit") risks.add("credit_cost");
      if (cost.kind === "tap_source" || cost.kind === "trash_source")
        risks.add("tap_source");
      if (cost.kind === "trash_installed_card")
        risks.add("board_or_hand_sacrifice");
    }
    for (const effect of ability.effects ?? []) {
      if (effect.kind === "make_run") risks.add("run_success_dependency");
      if (effect.kind === "make_run" && effect.successfulRunAccessReplacement) {
        risks.add("access_replacement");
        if (
          effect.successfulRunAccessReplacement === "private_look_top_rd" ||
          effect.successfulRunAccessReplacement ===
            "reveal_rd_until_agenda_store_in_hq"
        )
          for (const risk of ["hidden_zone", "rd_reveal"]) risks.add(risk);
      }
      if (effect.kind === "make_run" && effect.corpRezCostSurcharge)
        risks.add("run_cost_modifier");
      if (effect.kind === "remove_tags") risks.add("tag_clear_timing");
      if (effect.kind === "private_look") risks.add("hidden_zone");
    }
  }
  if (engine.unique !== undefined && entry.facts.type === "resource")
    risks.add("unique_resource");
  if (engine.hardwareDeck === true) risks.add("deck_unique");
  if (engine.restrictedHostedCreditSource !== undefined) {
    risks.add("restricted_credits");
    if (engine.restrictedHostedCreditSource.usableFor.includes("play_events"))
      risks.add("hosted_counters");
  }
  if (engine.damagePreventionSources !== undefined) risks.add("damage_window");
  for (const source of engine.tagPreventionSources ?? []) {
    risks.add("tag_prevention");
    if (source.cost.kind !== "trash_source" && source.cost.amount > 0)
      risks.add("credit_cost");
    if (source.cost.kind === "credit_and_forgo_next_action")
      risks.add("future_action_debt");
    if (
      source.cost.kind === "trash_source" ||
      source.cost.kind === "credit_and_trash_source"
    )
      risks.add("trash_source");
  }
  for (const effect of engine.lifecycle?.on_leave_play ?? []) {
    if (effect.kind === "lose_credits") risks.add("leave_play_credit_loss");
    if (effect.kind === "damage") risks.add("leave_play_damage");
  }
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "transfer_hosted_credits",
      ),
    )
  )
    for (const risk of ["runner_trash_value", "stored_credit_exposure"])
      risks.add(risk);
  return [...risks];
}

export function lifecycleHasCreditEffect(
  lifecycle: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"]["lifecycle"],
): boolean {
  if (lifecycle === undefined) return false;
  return (
    lifecycle.on_install?.some((effect) => effect.kind === "gain_credits") ===
      true ||
    lifecycle.start_of_runner_turn?.some((entry) =>
      entry.effects.some((effect) => effect.kind === "lose_credits"),
    ) === true ||
    lifecycle.on_leave_play?.some(
      (effect) => effect.kind === "pay_credits_or_lose_game",
    ) === true
  );
}

function hasHiddenInfoBarrier(
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
): boolean {
  return (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind === "choose_stack_or_trash_program_install" &&
          effect.visibility === "hidden_info_barrier",
      ),
    ) === true ||
    engine.accessEffects?.some(
      (access) =>
        access.visibility === "hidden_info_barrier" ||
        access.effects.some(
          (effect) => effect.visibility === "hidden_info_barrier",
        ),
    ) === true ||
    engine.scoredAgenda?.visibility === "hidden_info_barrier"
  );
}

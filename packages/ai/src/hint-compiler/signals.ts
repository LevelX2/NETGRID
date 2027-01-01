import { countedCreditEffect } from "@netgrid/cards/planning";
import {
  type listPlanningCardsWithFacts,
  KNOWN_PLANNING_TACTIC_SIGNALS,
} from "@netgrid/cards/planning";
import {
  accessDamageAmbushSignal,
  closedCurrentRunAdditionalAccess,
  hasScoredRunEndCounterConsumer,
  usesClosedExtendedMechanicalProfile,
  isSelfOnlyIceStrengthModifier,
} from "./mechanics";
import { breakerCoverageForSubtype } from "./breakers";
import { allPlanningAnnotations } from "./conditions";
import { closedPlanningValue } from "./values";
import { runnerRestrictedRunCreditProfileFromPlanningCard } from "../runtime/runner-canonical-card-facts";

export function derivedFunctionSignals(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): string[] {
  const engine = entry.planning.engine;
  const signals = new Set<string>();
  if (engine.orderedRunnerProgramHost) {
    signals.add("rig.ordered_runner_program_host");
    signals.add("risk.program_upkeep_rotation");
  }
  if (engine.runnerDamageDeferral) {
    signals.add("defense.damage_deferral");
    signals.add("risk.deferred_turn_end_damage");
  }
  if (
    engine.runEncounterInterventions?.some(
      (effect) => effect.kind === "paid_break_prevention_trace",
    )
  )
    signals.add("run.break_cost_penalty");
  if (engine.corpFortLastIceLoop) signals.add("ice.future_pressure");
  if (engine.corpEncounterRdExchange) signals.add("ice.future_pressure");
  if (engine.corpEncounterProfileCopy) signals.add("ice.future_pressure");
  if (engine.corpFortTrashProtection) signals.add("ice.future_pressure");
  if (engine.runnerCentralPileShunt)
    signals.add(
      engine.runnerCentralPileShunt.from === "rd" ? "run.rd" : "run.hq",
    );
  const relativeDynamicDamage = engine.relativeIce?.dynamicDamageSubroutine;
  if (engine.corpRootRezCreditOutcome !== undefined) {
    signals.add("economy.corp_credit_burst");
    signals.add("economy.generic");
  }
  for (const modifier of engine.modifiers ?? []) {
    if (modifier.kind === "rez_cost") signals.add("economy.rez_discount");
    if (modifier.kind === "ice_strength") signals.add("ice.strength_modifier");
  }
  for (const access of engine.accessEffects ?? []) {
    if (access.ignoreIfAccessedFrom?.includes("archives"))
      signals.add("access.archives_safe_exception");
    if (access.revealIfAccessedFrom?.includes("rd"))
      signals.add("access.rnd_reveal_requirement");
    for (const effect of access.effects)
      if (
        effect.kind === "damage" ||
        effect.kind === "damage_with_runner_prevention_surcharge" ||
        effect.kind === "damage_from_source_advancement_counters"
      ) {
        signals.add(accessDamageAmbushSignal(effect.damageType));
        if (effect.kind === "damage_from_source_advancement_counters")
          signals.add("advance.corp_counter_bank");
      }
  }
  for (const window of engine.fortRunWindows ?? []) {
    if (window.kind === "server_run_start_restriction") {
      signals.add("condition.corp_installed_or_advanced_this_fort_last_turn");
      signals.add("run.corp_server_lock");
      signals.add("tax.remote");
    }
    if (window.kind === "corp_trace_bits_during_runs_on_this_fort")
      signals.add("trace.corp_credit_support");
  }
  if (engine.variableRez !== undefined) {
    signals.add("corp_ice.rez_paid_scaling");
    signals.add("ice.strength_modifier");
  }
  for (const subroutine of engine.printedSubroutines ?? []) {
    if (subroutine.kind === "damage") {
      if (
        engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
        relativeDynamicDamage?.subroutineCapabilityKey ===
          subroutine.capabilityKey
      ) {
        signals.add("corp_ice.outer_ice_scaling");
        signals.add("damage.payoff");
      } else signals.add(`corp_ice.${subroutine.damageType}_damage`);
    }
    if (
      subroutine.kind === "end_the_run" ||
      (subroutine.kind === "damage" && subroutine.endRunAfterDamage === true)
    ) {
      signals.add("corp_ice.end_run");
      signals.add("ice.etr");
    }
    if (subroutine.kind === "corp_gain_credit") {
      signals.add("corp_ice.credit_gain");
      signals.add("economy.corp_credit_burst");
      signals.add("economy.generic");
    }
    if (subroutine.kind === "runner_lose_credits") {
      signals.add("corp_ice.credit_loss");
      signals.add("tax.runner_credit");
      signals.add("tax.ice");
    }
    if (subroutine.kind === "give_runner_tag") {
      signals.add("corp_ice.tag_source");
      signals.add("tag.source");
    }
  }
  for (const ability of engine.abilities ?? [])
    for (const effect of ability.effects ?? []) {
      if (countedCreditEffect(effect, "corp_agenda_points_scored_last_turn")) {
        signals.add("economy.runner_credit_burst");
        signals.add("condition.corp_scored_asset_agenda_last_turn");
      }
      if (
        effect.kind === "trade_bad_publicity" &&
        effect.mode === "runner_gain_credits"
      )
        signals.add("economy.runner_credit_burst");
      if (effect.kind === "uninstall_programs_search_stack_install") {
        signals.add("setup.search");
        signals.add("setup.program_search");
      }
      if (effect.kind === "install_temporary_stack_connection")
        signals.add("setup.search");
      if (
        effect.kind === "gain_credits" &&
        !countedCreditEffect(effect, "source_advancement_counters")
      ) {
        signals.add(`economy.${effect.recipient}_credit_burst`);
        signals.add("economy.generic");
      }
      if (effect.kind === "draw_cards")
        signals.add(`draw.${effect.recipient}_draw`);
      if (effect.kind === "shuffle_grip_trash_and_stack_then_draw") {
        signals.add("setup.draw");
        signals.add("zone.shuffle");
      }
      if (effect.kind === "add_current_run_access_count") {
        const additionalAccess = closedCurrentRunAdditionalAccess(entry);
        if (!additionalAccess)
          throw new Error(
            "card_spec_unknown_current_run_additional_access_shape",
          );
        const accessSignalServer =
          additionalAccess.server === "rd" ? "rnd" : additionalAccess.server;
        signals.add(`access.${accessSignalServer}_hidden_multiaccess`);
        signals.add(`access.${accessSignalServer}_multiaccess`);
      }
      if (
        effect.kind === "lose_credits" &&
        effect.recipient === "runner" &&
        ability.condition?.kind === "runner_is_tagged"
      ) {
        signals.add("risk.requires_tagged_runner");
        signals.add("tag.payoff");
      }
      if (
        effect.kind === "add_hosted_credits" ||
        effect.kind === "take_hosted_credits"
      ) {
        signals.add("economy.action");
        signals.add("economy.action_credit");
        signals.add("economy.counter");
        signals.add("economy.generic");
        signals.add("economy.temporary_resource_bank");
      }
      if (effect.kind === "choose_stack_or_trash_program_install")
        for (const signal of [
          "setup.end_of_turn_bounce",
          "setup.install_discount",
          "setup.program_install",
          "setup.program_search",
          "setup.search",
          "setup.temporary_program_install",
        ])
          signals.add(signal);
    }
  if (
    engine.abilities?.some(
      (ability) =>
        ability.condition?.kind === "current_run_server" &&
        ability.condition.server === "hq",
    )
  ) {
    signals.add("condition.during_hq_run");
  }
  if (
    engine.lifecycle?.on_install?.some(
      (effect) => effect.kind === "gain_credits",
    )
  )
    for (const signal of [
      "economy.counter",
      "economy.generic",
      "economy.high_risk_burst_credit",
    ])
      signals.add(signal);
  if (
    engine.lifecycle?.start_of_runner_turn?.some((entry) =>
      entry.effects.some((effect) => effect.kind === "gain_credits"),
    )
  )
    for (const signal of ["economy.generic", "economy.turn_start_credit"])
      signals.add(signal);
  if (
    engine.lifecycle?.on_leave_play?.some(
      (effect) => effect.kind === "pay_credits_or_lose_game",
    )
  )
    for (const signal of ["risk.debt_loss_condition", "risk.lose_game_debt"])
      signals.add(signal);
  const breakerSignalAbility = engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "break_subroutine",
  );
  if (breakerSignalAbility?.kind === "break_subroutine") {
    if (breakerSignalAbility.matches.kind === "ice_subtype")
      signals.add(
        `breaker.${breakerCoverageForSubtype(
          breakerSignalAbility.matches.subtype,
        )}`,
      );
    else signals.add("breaker.configurable_coverage");
  }
  if (engine.icebreakerSubtypeChange !== undefined)
    signals.add("breaker.reconfigurable_type");
  if (
    engine.icebreakerEncounterStrengthBonus?.kind ===
    "against_selected_installed_ice"
  ) {
    signals.add("breaker.strength_bonus_vs_chosen_ice");
    signals.add("breaker.targeted_ice_bonus");
  }
  if (
    entry.facts.type === "resource" &&
    entry.facts.subtypes.includes("connection")
  )
    signals.add("resource.connection");
  if (engine.scoredAgenda?.kind === "add_counters_on_score") {
    for (const signal of ["score.action_counter_bank", "score.agenda_action"])
      signals.add(signal);
    if (hasScoredRunEndCounterConsumer(engine))
      for (const signal of [
        "defense.corp_run_end_counter",
        "run.corp_end_run_counter",
        "score.run_end_counter_bank",
      ])
        signals.add(signal);
  }
  if (
    engine.scoredAgenda?.kind === "purge_runner_virus_counters_and_prevent_next"
  )
    for (const signal of [
      "defense.virus_counter_defense",
      "virus.corp_counter_clear",
      "virus.corp_counter_prevention",
    ])
      signals.add(signal);
  if (engine.scoredAgenda?.kind === "corp_start_turn_mandatory_draw")
    for (const signal of [
      "draw.corp_draw",
      "draw.corp_recurring",
      "score.recurring_draw",
    ])
      signals.add(signal);
  if (engine.agendaAccessReplacement?.kind === "install_as_runner_program")
    for (const signal of [
      "access.corp_agenda_steal_replacement",
      "access.corp_delayed_agenda_score",
      "access.corp_runner_agenda_program_install",
      "access.runner_program_bounce",
      "risk.fragile_delayed_score",
      "risk.program_removal_denies_score",
      "risk.runner_memory_burden",
      "score.agenda_action",
      "score.closeout_agenda",
    ])
      signals.add(signal);
  if (engine.selfRezCostModifiers !== undefined)
    for (const signal of ["corp_ice.rez_economy", "economy.rez_discount"])
      signals.add(signal);
  for (const subroutine of engine.printedSubroutines ?? []) {
    const traces =
      subroutine.kind === "trace"
        ? [subroutine]
        : subroutine.kind === "choose_mode"
          ? subroutine.modes.flatMap((mode) =>
              mode.subroutine.kind === "trace" ? [mode.subroutine] : [],
            )
          : [];
    for (const trace of traces) {
      signals.add("corp_ice.trace_source");
      signals.add("trace.source");
      for (const outcome of trace.onSuccess) {
        if (
          outcome.kind === "preventable_damage" ||
          outcome.kind === "unpreventable_meat_damage"
        ) {
          const damageType =
            outcome.kind === "preventable_damage" ? outcome.damageType : "meat";
          signals.add("corp_ice.damage_source");
          signals.add(`corp_ice.${damageType}_damage`);
          signals.add("damage.payoff");
        }
        if (
          outcome.kind === "add_tags" ||
          outcome.kind === "add_tags_by_trace_margin_over_runner_link"
        ) {
          signals.add("corp_ice.tag_source");
          signals.add("tag.source");
        }
        if (outcome.kind === "end_run") {
          signals.add("corp_ice.conditional_end_run");
          signals.add("ice.etr");
        }
        if (outcome.kind === "runner_run_lock_until_action_paid") {
          signals.add("corp_ice.run_lock");
          signals.add("run.lock");
        }
        if (outcome.kind === "add_counter")
          signals.add("tax.runner_persistent");
      }
    }
    if (subroutine.kind === "prohibit_break_next_ice")
      for (const signal of [
        "corp_ice.next_ice_break_lock",
        "ice.future_pressure",
      ])
        signals.add(signal);
    if (subroutine.kind === "random_damage")
      for (const signal of [
        subroutine.damageType === "brain"
          ? "corp_ice.brain_damage"
          : "corp_ice.net_damage",
        "corp_ice.random_or_guessing",
        "damage.payoff",
        "risk.random_outcome",
      ])
        signals.add(signal);
    if (subroutine.kind === "run_duration_cannot_jack_out") {
      signals.add("corp_ice.jack_out_lock");
      signals.add("run.lock");
    }
    if (subroutine.kind === "add_icebreaker_strength_penalty")
      signals.add("corp_ice.icebreaker_strength_penalty");
    if (subroutine.kind === "trash_program")
      signals.add("corp_ice.program_trash");
    if (subroutine.kind === "deflect_run") signals.add("run.corp_redirect");
    if (subroutine.kind === "corp_pay_to_end_run")
      signals.add("corp_ice.conditional_end_run");
    if (subroutine.kind === "corp_pay_to_redirect_or_jack_out")
      for (const signal of [
        "run.corp_redirect",
        "corp_ice.random_or_guessing",
        "risk.random_outcome",
      ])
        signals.add(signal);
    if (subroutine.kind === "end_the_run_and_trash_source_at_end_of_turn")
      for (const signal of [
        "corp_ice.end_run",
        "corp_ice.self_bounce_or_maintenance_drawback",
        "ice.etr",
      ])
        signals.add(signal);
  }
  if (
    (engine.printedSubroutines ?? []).filter(
      (subroutine) =>
        subroutine.kind === "end_the_run" ||
        subroutine.kind === "end_the_run_and_trash_source_at_end_of_turn",
    ).length > 1
  )
    signals.add("corp_ice.multi_end_run");
  if (
    (engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" ||
      engine.relativeIce?.kind ===
        "faceup_runner_controlled_programs_above_threshold") &&
    engine.relativeIce.strengthBonusPerCount !== undefined
  )
    signals.add("ice.strength_modifier");
  if (
    engine.runnerCounterEffects?.some(
      (counter) => counter.runStart?.kind === "damage",
    )
  )
    signals.add("damage.corp_persistent_damage_counter");
  for (const window of engine.fortRunWindows ?? []) {
    if (
      window.kind === "move_self_to_different_position_on_same_fort" ||
      window.kind === "move_self_to_outermost_position_on_other_fort"
    )
      signals.add("corp_ice.mobile_position_change");
    if (
      window.kind === "corp_return_passed_ice_to_hq" &&
      window.mode === "required_pay_or_return"
    )
      signals.add("corp_ice.self_bounce_or_maintenance_drawback");
    if (
      window.kind === "runner_pay_or_end_run_after_passing_ice_on_this_fort"
    ) {
      signals.add("run.corp_pay_or_end_run");
      signals.add("tax.runner_credit");
    }
    if (window.kind === "temporary_hq_ice_encounter_after_successful_run") {
      signals.add("ice.corp_fort_defense");
      signals.add("tax.ice");
    }
  }
  if (
    engine.corpUtility?.kind ===
    "runner_memory_limit_modifier_until_end_of_turn"
  )
    for (const signal of [
      "risk.program_cleanup_after_mu_loss",
      "risk.requires_tagged_runner",
      "tag.payoff",
    ])
      signals.add(signal);
  if (
    engine.corpUtility?.kind === "draw_corp_cards_then_shuffle_hq_card_into_rd"
  )
    for (const signal of [
      "draw.corp_draw",
      "hq.corp_hand_refresh",
      "rnd.corp_shuffle_hq_into_rnd",
    ])
      signals.add(signal);
  if (
    engine.corpUtility?.kind === "purge_virus_location_or_draw_then_bottom_hq"
  )
    signals.add("draw.corp_draw");
  if (engine.corpUtility?.playCost?.additionalClicks === 1)
    signals.add("risk.double_operation_action_cost");
  if (engine.corpUtility?.kind === "corp_archives_to_hq") {
    signals.add("archives.corp_recovery");
    if (engine.corpUtility.revealToRunner === true)
      signals.add("info.reveal_recovered_cards_to_runner");
  }
  if (
    engine.corpUtility?.kind ===
    "corp_start_turn_tag_roll_per_runner_run_last_turn"
  )
    for (const signal of [
      "condition.runner_attempted_run_last_turn",
      "risk.random_outcome",
      "tag.source",
    ])
      signals.add(signal);
  if (engine.corpUtility?.kind === "corp_draw_extra_then_bottom_one")
    for (const signal of ["draw.corp_draw", "hq.corp_hand_filter"])
      signals.add(signal);
  if (engine.corpUtility?.kind === "run_start_lose_runner_credits_per_tag")
    for (const signal of [
      "condition.runner_has_one_or_more_tags",
      "tag.payoff",
      "tag.runner_credit_loss_payoff",
      "tax.runner_persistent",
    ])
      signals.add(signal);
  for (const followup of engine.successfulRunFollowups ?? []) {
    if (followup.kind === "optional_make_run_after_successful_run")
      signals.add("run.make_run");
    if (
      followup.kind ===
      "corp_optional_shuffle_runner_grip_into_stack_then_draw_same_count"
    )
      signals.add("run.successful_run_grip_reset");
    if (followup.kind === "skip_rd_access_add_purgeable_runner_virus_counter")
      for (const signal of ["access.rnd_replacement", "virus.doom_counter"])
        signals.add(signal);
    if (followup.kind === "force_rez_ice_outermost_inward_after_successful_run")
      for (const signal of [
        "economy.corp_credit_denial",
        "ice.force_rez",
        "info.ice_recon",
      ])
        signals.add(signal);
  }
  if (
    engine.virusCounter?.onCorpInstall?.kind ===
    "roll_per_counter_trash_installed_card_and_remove_counter_on_success"
  )
    for (const signal of [
      "install.corp_random_trash",
      "risk.random_outcome",
      "virus.corp_purge_pressure",
    ])
      signals.add(signal);
  for (const access of engine.accessEffects ?? [])
    for (const effect of access.effects) {
      if (
        effect.kind ===
        "trash_other_corp_installed_cards_in_source_server_and_damage_runner"
      )
        for (const signal of [
          "access.corp_net_damage_ambush",
          "access.punish",
          "damage.payoff",
          "ice.corp_self_trash_cost",
          "remote.ambush",
          "risk.trash_own_installed_cards",
        ])
          signals.add(signal);
      if (effect.kind === "trash_installed_runner_hardware_and_programs")
        for (const signal of [
          "access.corp_hardware_trash",
          "access.corp_program_trash",
          "access.punish",
          "condition.runner_has_four_or_more_tags",
          "remote.ambush",
          "tag.payoff",
        ])
          signals.add(signal);
    }
  for (const ability of engine.abilities ?? [])
    for (const effect of ability.effects ?? []) {
      if (effect.kind === "double_chosen_ice_strength_until_end_of_turn")
        for (const signal of [
          "ice.corp_strength_support",
          "ice.corp_targeted_strength_boost",
          "ice.strength_modifier",
        ])
          signals.add(signal);
      if (effect.kind === "remove_tags") signals.add("tag.removal");
      if (effect.kind === "avoid_next_tag")
        signals.add("defense.next_tag_prevention");
    }
  const pumpAbility = engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "increase_strength",
  );
  if (
    breakerSignalAbility?.kind === "break_subroutine" &&
    breakerSignalAbility.special?.kind ===
      "once_per_run_break_tag_and_all_stealth_loss"
  )
    for (const signal of [
      "breaker.stealth_payment_loss",
      "economy.finite_pool",
    ])
      signals.add(signal);
  if (
    pumpAbility?.kind === "increase_strength" &&
    pumpAbility.duration === "current_turn"
  )
    signals.add("breaker.scaling_strength");
  if (
    breakerSignalAbility?.kind === "break_subroutine" &&
    breakerSignalAbility.matches.kind === "any"
  ) {
    signals.add("breaker.universal");
    if (breakerSignalAbility.onUse?.some((effect) => effect.kind === "end_run"))
      signals.add("breaker.emergency_coverage");
  }
  if (
    breakerSignalAbility?.kind === "break_subroutine" &&
    (breakerSignalAbility.special?.kind === "run_end_trash_source_if_used" ||
      breakerSignalAbility.special?.kind ===
        "bartmoss_post_encounter_self_trash_check")
  )
    signals.add("breaker.self_trash_risk");
  const runnerUtilityKind = engine.runnerUtilityLongtail?.kind;
  if (runnerUtilityKind === "hardware_trash_restricted_run")
    signals.add("run.break_cost_penalty");
  if (runnerUtilityKind === "end_turn_consecutive_run_pair") {
    signals.add("run.end_turn_pair");
    signals.add("risk.future_action_debt");
  }

  if (runnerUtilityKind === "hq_access_expose_all_installed_corp_cards")
    for (const signal of ["info.expose", "info.expose_installed_card"])
      signals.add(signal);
  if (
    runnerUtilityKind === "derez_fully_broken_passed_ice" ||
    runnerUtilityKind === "derez_fully_broken_passed_ice_and_end_run"
  )
    signals.add("ice.derez");
  if (runnerUtilityKind === "access_point_subroutine_modifier")
    for (const signal of [
      "defense.net_damage_prevention",
      "run.break_cost_penalty",
      "subroutine.ap_ignore_non_trace_or_net_damage",
    ])
      signals.add(signal);
  if (runnerUtilityKind === "base_memory_equals_grip_count")
    signals.add("setup.memory");
  const runnerEventKind = engine.runnerEventLongtail?.kind;
  if (runnerEventKind === "trash_grip_search_stack_to_grip_equal_count")
    signals.add("setup.search");
  if (runnerEventKind === "runner_corruption_agenda_point_transfer")
    signals.add("economy.generic");
  if (runnerEventKind === "do_the_drine_unpreventable_core_damage_for_credits")
    signals.add("economy.generic");
  if (runnerEventKind === "three_dice_gain_credits")
    signals.add("economy.generic");
  if (runnerEventKind === "library_search_run")
    for (const signal of [
      "access.hq_multiaccess",
      "access.rnd_multiaccess",
      "run.event_tempo",
    ])
      signals.add(signal);
  if (usesClosedExtendedMechanicalProfile(entry)) {
    if (
      engine.printedSubroutines?.some(
        (subroutine) =>
          subroutine.kind === "damage" || subroutine.kind === "random_damage",
      )
    )
      signals.add("damage.payoff");
    if (engine.fortRunWindows !== undefined) signals.add("ice.future_pressure");
    if (
      engine.modifiers?.some(
        (modifier) =>
          modifier.kind === "break_subroutine_cost" ||
          modifier.kind === "break_ability_use_cost",
      )
    )
      for (const signal of ["run.break_cost_penalty", "tax.runner_persistent"])
        signals.add(signal);
    if (
      pumpAbility?.kind === "increase_strength" &&
      pumpAbility.duration === "current_turn"
    )
      signals.add("breaker.scaling_strength");
    for (const ability of engine.abilities ?? [])
      for (const effect of ability.effects ?? []) {
        if (
          effect.kind !== "make_run" ||
          effect.successfulRunAccessReplacement === undefined
        )
          continue;
        signals.add("run.event_tempo");
        const replacement = effect.successfulRunAccessReplacement;
        if (
          replacement === "private_look_top_rd" ||
          replacement === "reveal_rd_until_agenda_store_in_hq"
        )
          signals.add("info.rnd_topdeck");
        if (
          replacement === "corp_lose_credits" ||
          replacement === "runner_spend_corp_lose_credits"
        )
          signals.add("economy.corp_credit_denial");
        if (replacement === "archives_faceup_to_rd")
          signals.add("archives.corp_recovery");
        if (replacement === "successful_run_counter_sabotage") {
          signals.add("ice.counter_denial");
          signals.add("advance.counter_disruption");
        }
        if (replacement === "trash_rezzed_ice_on_fort_and_tag_runner")
          signals.add("ice.trash_rezzed");
        if (replacement === "runner_gain_agenda_point")
          signals.add("score.conditional_agenda_point");
      }
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some(
          (effect) =>
            effect.kind === "make_run" &&
            effect.corpRezCostSurcharge !== undefined,
        ),
      )
    )
      signals.add("run.event_tempo");
    if (runnerEventKind === "library_search_run") signals.add("run.lock");
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some((effect) => effect.kind === "remove_tags"),
      )
    )
      signals.add("defense.tag_prevention");
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some((effect) => effect.kind === "draw_cards"),
      )
    )
      signals.add("setup.draw");
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some((effect) => effect.kind === "gain_credits"),
      )
    )
      signals.add("economy.burst_credit");
    if (
      engine.lifecycle?.start_of_runner_turn?.some((trigger) =>
        trigger.effects.some((effect) => effect.kind === "gain_credits"),
      )
    )
      for (const signal of ["economy.generic", "economy.turn_start_credit"])
        signals.add(signal);
    if (
      engine.lifecycle?.on_leave_play?.some(
        (effect) => effect.kind === "lose_credits",
      )
    )
      signals.add("risk.leaves_play_loss");
    if (runnerUtilityKind === "trace_attempts_auto_success_add_tag")
      signals.add("risk.self_tag");
    if (runnerUtilityKind === "first_prep_credit_gain_bonus")
      for (const signal of [
        "economy.conditional_burst_credit",
        "economy.generic",
      ])
        signals.add(signal);
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some(
          (effect) => effect.kind === "private_look" && effect.zone === "hq",
        ),
      )
    )
      signals.add("info.hq");
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some(
          (effect) => effect.kind === "private_look" && effect.zone === "rd",
        ),
      )
    )
      signals.add("info.rnd_topdeck");
    if (engine.hardwareDeck === true) signals.add("setup.deck_exclusive");
    if (engine.modifiers?.some((modifier) => modifier.kind === "memory_units"))
      signals.add("setup.memory");
    if (engine.hostedProgramCapacity !== undefined)
      signals.add("setup.program_host");
    if (
      engine.modifiers?.some(
        (modifier) =>
          modifier.kind === "hand_size" && modifier.operation !== "decrease",
      )
    )
      signals.add("setup.hand_size");
    if (engine.restrictedHostedCreditSource !== undefined) {
      if (
        engine.restrictedHostedCreditSource.refresh ||
        runnerRestrictedRunCreditProfileFromPlanningCard(entry.planning)
          ?.kind === "accumulating"
      )
        signals.add("economy.recurring");
      for (const use of engine.restrictedHostedCreditSource.usableFor) {
        if (use === "increase_link") {
          signals.add("economy.recurring_link_credit");
          signals.add("defense.trace_defense");
        }
        if (use === "using_icebreaker_during_run")
          signals.add("economy.recurring_breaker_credit");
      }
    }
    if (engine.damagePreventionSources !== undefined)
      for (const source of engine.damagePreventionSources)
        for (const damageType of source.damageTypes) {
          if (damageType === "net")
            signals.add("defense.net_damage_prevention");
          if (damageType === "meat")
            signals.add("defense.meat_damage_prevention");
          if (damageType === "core")
            signals.add("defense.brain_damage_prevention");
        }
    if (engine.automaticTagAvoidance !== undefined)
      signals.add("defense.tag_prevention");
    for (const source of engine.tagPreventionSources ?? []) {
      signals.add("defense.tag_prevention");
      if (source.cost.kind === "credit_and_forgo_next_action")
        signals.add("risk.action_loss");
    }
    if (runnerUtilityKind === "start_turn_random_effect_table")
      for (const signal of [
        "risk.brain_damage_self_inflicted",
        "risk.unpreventable_brain_damage",
      ])
        signals.add(signal);
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some(
          (effect) => effect.kind === "transfer_hosted_credits",
        ),
      )
    )
      for (const signal of [
        "economy.corp_action_charged_bank",
        "economy.corp_charge_bank",
        "economy.corp_counter_bank",
        "economy.finite_pool",
        "economy.generic",
        "remote.asset_economy",
      ])
        signals.add(signal);
  }
  return [...signals].sort();
}

export function derivedTacticSignals(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): string[] {
  const engine = entry.planning.engine;
  const signals = new Set<string>();
  const relativeDynamicDamage = engine.relativeIce?.dynamicDamageSubroutine;
  if (engine.relativeIce?.dynamicTraceSubroutines !== undefined)
    for (const signal of [
      "corp_ice.outer_ice_scaling",
      "corp_ice.position_scaling",
      "corp_ice.trace_source",
      "corp_ice.tag_source",
      "trace.source",
      "tag.source",
    ])
      signals.add(signal);
  const variableRunLockTrace = engine.printedSubroutines?.find(
    (subroutine) =>
      subroutine.kind === "trace" &&
      engine.variableRez?.kind === "x_strength" &&
      engine.variableRez.traceLimitFromValue === true &&
      subroutine.traceLimit === 0 &&
      subroutine.onSuccess.some((effect) => effect.kind === "end_run") &&
      subroutine.onSuccess.some(
        (effect) =>
          effect.kind === "runner_run_lock_until_action_paid" &&
          effect.amount === 2 &&
          effect.visibility === "public",
      ),
  );
  if (engine.corpRootRezCreditOutcome !== undefined)
    signals.add("economy.corp_credit_burst");
  for (const modifier of engine.modifiers ?? []) {
    if (modifier.kind === "rez_cost" && modifier.appliesTo.cardType === "ice")
      signals.add("ice.corp_rez_discount");
    if (
      modifier.kind === "ice_strength" &&
      entry.facts.side === "corp" &&
      !isSelfOnlyIceStrengthModifier(modifier)
    )
      signals.add("ice.corp_strength_support");
    if (modifier.kind === "ice_strength" && entry.facts.side === "corp")
      signals.add("tax.ice");
    if (modifier.kind === "access_count")
      signals.add(
        `access.${modifier.server === "rd" ? "rnd" : modifier.server}_multiaccess`,
      );
    if (modifier.kind === "agenda_difficulty") {
      const operation =
        modifier.operation === "reduce" ? "discount" : "increase";
      signals.add(`remote.agenda_difficulty_${operation}`);
      signals.add(`score.agenda_difficulty_${operation}`);
      if (modifier.appliesTo.subtype !== undefined)
        signals.add(
          `score.${modifier.appliesTo.subtype}_difficulty_${operation}`,
        );
    }
  }
  for (const access of engine.accessEffects ?? []) {
    if (access.ignoreIfAccessedFrom?.includes("archives"))
      signals.add("access.archives_safe_exception");
    if (access.revealIfAccessedFrom?.includes("rd"))
      signals.add("access.rnd_reveal_requirement");
    for (const effect of access.effects) {
      if (effect.kind === "add_tags") {
        signals.add("tag.source");
        signals.add("access.corp_tag_ambush");
      }
      if (
        effect.kind === "damage" ||
        effect.kind === "damage_with_runner_prevention_surcharge" ||
        effect.kind === "damage_from_source_advancement_counters"
      )
        signals.add(accessDamageAmbushSignal(effect.damageType));
      if (effect.kind === "damage_from_source_advancement_counters")
        signals.add("advance.corp_counter_bank");
    }
  }
  if (engine.variableRez?.kind === "x_strength")
    signals.add("corp_ice.rez_paid_scaling");
  for (const subroutine of engine.printedSubroutines ?? []) {
    if (subroutine.kind === "damage") {
      signals.add("corp_ice.damage_source");
      signals.add(`corp_ice.${subroutine.damageType}_damage`);
      if (
        engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
        relativeDynamicDamage?.subroutineCapabilityKey ===
          subroutine.capabilityKey
      )
        for (const signal of [
          "corp_ice.outer_ice_scaling",
          "corp_ice.position_scaling",
          "damage.payoff",
        ])
          signals.add(signal);
    }
    if (subroutine.kind === "end_the_run") signals.add("corp_ice.end_run");
    if (subroutine.kind === "corp_gain_credit")
      for (const signal of [
        "corp_ice.credit_gain",
        "economy.corp_credit_burst",
      ])
        signals.add(signal);
    if (subroutine.kind === "runner_lose_credits") {
      signals.add("economy.runner_credit_loss");
      signals.add("tax.runner_credit");
      signals.add("tax.ice");
    }
    if (subroutine.kind === "give_runner_tag") {
      signals.add("corp_ice.tag_source");
      signals.add("tag.source");
    }
  }
  for (const ability of engine.abilities ?? [])
    for (const effect of ability.effects ?? []) {
      if (
        effect.kind === "gain_credits" &&
        !countedCreditEffect(effect, "source_advancement_counters")
      )
        signals.add(`economy.${effect.recipient}_credit_burst`);
      if (effect.kind === "draw_cards")
        signals.add(`draw.${effect.recipient}_draw`);
      if (effect.kind === "distribute_advancement_counters")
        for (const signal of [
          "advance.corp_counter_placement",
          "advance.score_window_support",
        ])
          signals.add(signal);
      if (effect.kind === "move_advancement_counters")
        for (const signal of [
          "advance.corp_counter_transfer",
          "advance.score_window_support",
        ])
          signals.add(signal);
      if (
        effect.kind === "lose_credits" &&
        effect.recipient === "runner" &&
        ability.condition?.kind === "runner_is_tagged"
      ) {
        signals.add("risk.requires_tagged_runner");
        signals.add("tag.payoff");
      }
    }
  for (const ability of engine.abilities ?? [])
    if (
      ability.effects?.some(
        (effect) => effect.kind === "choose_stack_or_trash_program_install",
      )
    )
      signals.add("setup.search");
  for (const window of engine.fortRunWindows ?? [])
    if (window.kind === "server_run_start_restriction") {
      signals.add("run.corp_server_lock");
      signals.add("condition.corp_installed_or_advanced_this_fort_last_turn");
    }
  if (
    engine.scoredAgenda?.kind ===
    "score_install_hq_cards_into_new_remote_then_rez"
  ) {
    signals.add("score.remote_fort_creation");
    signals.add("score.remote_install_budget");
  }
  if (
    engine.scoredAgenda?.kind ===
    "score_credit_swing_if_corp_credit_threshold_met"
  ) {
    signals.add("risk.requires_corp_credit_threshold");
    signals.add("risk.economy_crash_on_score");
  }
  if (usesClosedExtendedMechanicalProfile(entry)) {
    const tacticFunctionSignals = new Set([
      "access.corp_agenda_steal_replacement",
      "access.corp_delayed_agenda_score",
      "access.corp_hardware_trash",
      "access.corp_brain_damage_ambush",
      "access.corp_meat_damage_ambush",
      "access.corp_net_damage_ambush",
      "access.corp_program_trash",
      "access.corp_runner_agenda_program_install",
      "archives.corp_recovery",
      "condition.runner_attempted_run_last_turn",
      "condition.runner_has_four_or_more_tags",
      "condition.runner_has_one_or_more_tags",
      "corp_ice.brain_damage",
      "corp_ice.end_run",
      "corp_ice.jack_out_lock",
      "corp_ice.mobile_position_change",
      "corp_ice.multi_end_run",
      "corp_ice.next_ice_break_lock",
      "corp_ice.program_trash",
      "corp_ice.random_or_guessing",
      "corp_ice.rez_economy",
      "corp_ice.self_bounce_or_maintenance_drawback",
      "corp_ice.trace_source",
      "damage.corp_persistent_damage_counter",
      "defense.corp_run_end_counter",
      "defense.virus_counter_defense",
      "draw.corp_draw",
      "draw.corp_recurring",
      "economy.corp_action_charged_bank",
      "economy.corp_counter_bank",
      "hq.corp_hand_filter",
      "hq.corp_hand_refresh",
      "ice.corp_strength_support",
      "ice.corp_targeted_strength_boost",
      "ice.etr",
      "info.reveal_recovered_cards_to_runner",
      "run.lock",
      "risk.action_loss",
      "risk.brain_damage_self_inflicted",
      "risk.double_operation_action_cost",
      "risk.fragile_delayed_score",
      "risk.leaves_play_loss",
      "risk.program_cleanup_after_mu_loss",
      "risk.program_removal_denies_score",
      "risk.random_outcome",
      "risk.requires_tagged_runner",
      "risk.runner_memory_burden",
      "risk.self_tag",
      "risk.trash_own_installed_cards",
      "risk.unpreventable_brain_damage",
      "rnd.corp_shuffle_hq_into_rd",
      "remote.asset_economy",
      "run.break_cost_penalty",
      "run.corp_end_run_counter",
      "run.corp_redirect",
      "run.successful_run_grip_reset",
      "score.recurring_draw",
      "score.run_end_counter_bank",
      "tag.payoff",
      "tag.runner_credit_loss_payoff",
      "tag.source",
      "tax.runner_persistent",
      "trace.source",
      "virus.corp_counter_clear",
      "virus.corp_counter_prevention",
    ]);
    for (const signal of derivedFunctionSignals(entry))
      if (
        tacticFunctionSignals.has(signal) &&
        !(variableRunLockTrace !== undefined && signal === "ice.etr")
      )
        signals.add(signal);
    if (variableRunLockTrace !== undefined)
      for (const signal of [
        "corp_ice.conditional_end_run",
        "corp_ice.run_lock",
        "corp_ice.trace_source",
        "trace.source",
      ])
        signals.add(signal);
    for (const subroutine of engine.printedSubroutines ?? []) {
      if (subroutine.kind === "damage") signals.add("corp_ice.damage_source");
      if (subroutine.kind === "random_damage")
        signals.add("corp_ice.damage_source");
      if (subroutine.kind === "deflect_run")
        signals.add("corp_ice.encounter_tax");
      if (subroutine.kind === "prohibit_break_next_ice")
        signals.add("corp_ice.run_lock");
    }
    if (
      engine.corpUtility?.kind === "corp_archives_to_hq" &&
      engine.corpUtility.filter?.cardType === "ice"
    )
      for (const signal of ["hq.corp_ice_recovery", "ice.corp_recovery"])
        signals.add(signal);
    if (
      engine.corpUtility?.kind ===
      "draw_corp_cards_then_shuffle_hq_card_into_rd"
    )
      signals.add("rnd.corp_shuffle_hq_into_rnd");
    if (engine.corpUtility?.kind === "corp_draw_extra_then_bottom_one")
      signals.add("draw.corp_recurring");
    if (
      engine.corpUtility?.kind ===
      "runner_memory_limit_modifier_until_end_of_turn"
    )
      for (const signal of [
        "runner.memory_reduction",
        "tag.runner_memory_pressure",
      ])
        signals.add(signal);
  }
  if (
    (engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" ||
      engine.relativeIce?.kind ===
        "faceup_runner_controlled_programs_above_threshold") &&
    engine.relativeIce.strengthBonusPerCount !== undefined
  )
    signals.add("ice.strength_modifier");
  for (const annotation of allPlanningAnnotations(entry))
    if (annotation.kind === "tactic_interpretation")
      signals.add(
        closedPlanningValue(
          annotation.signal,
          KNOWN_PLANNING_TACTIC_SIGNALS,
          "tactic_signal",
        ),
      );
  return [...signals].sort();
}

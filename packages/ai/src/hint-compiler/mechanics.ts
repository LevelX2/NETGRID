import type { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import {
  countedCreditEffect,
  stateDependentCreditEffect,
} from "@netgrid/cards/planning";
import type { PlanningEntry } from "./types";
import { additionalClickAmount } from "./values";
import { breakerCoverageForSubtype } from "./breakers";

/** Live self/position bonuses belong to Engine quotes, not board-support roles. */
export function isSelfOnlyIceStrengthModifier(
  modifier: NonNullable<
    ReturnType<
      typeof listPlanningCardsWithFacts
    >[number]["planning"]["engine"]["modifiers"]
  >[number],
): boolean {
  return (
    modifier.kind === "ice_strength" &&
    modifier.appliesTo.sourceCardOnly === true
  );
}

/** A scored bank is defensive only when its own counters pay a real Run-End ability. */
export function hasScoredRunEndCounterConsumer(
  engine: PlanningEntry["planning"]["engine"],
): boolean {
  const scored = engine.scoredAgenda;
  if (scored?.kind !== "add_counters_on_score") return false;
  return (engine.abilities ?? []).some(
    (ability) =>
      ability.kind === "activated" &&
      ability.timing === "corp_during_run" &&
      ability.effects.length === 1 &&
      ability.effects[0]?.kind === "end_run" &&
      ability.effects[0].successful === false &&
      ability.costs.some(
        (cost) =>
          cost.kind === "source_counter" &&
          cost.source === "source" &&
          cost.counterType === scored.counterType &&
          cost.amount > 0,
      ),
  );
}

export function deriveRequiredMechanics(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): string[] {
  if (
    entry.planning.engine.runnerUtilityLongtail?.kind ===
    "hardware_trash_restricted_run"
  )
    return [
      ...new Set([
        ...deriveExtendedRequiredMechanics(entry),
        "installed_hardware_trash_cost",
        "banked_run_action",
        "nontrace_damage_break_restriction",
        "ordered_departure_damage",
      ]),
    ].sort();
  if (
    entry.planning.engine.scoredAgenda?.kind ===
    "paid_rd_search_with_persistent_hand_size_cost"
  )
    return [
      ...new Set([
        ...deriveExtendedRequiredMechanics(entry),
        "paid_private_rd_search",
        "corp_agenda_point_cost",
        "random_hq_discard_cost",
        "persistent_corp_hand_size_cost",
      ]),
    ].sort();
  if (
    entry.planning.engine.corpUtility?.kind ===
    "pay_for_same_title_hq_install_then_rez"
  )
    return [
      ...new Set([
        ...deriveExtendedRequiredMechanics(entry),
        "same_title_hq_selection",
        "full_install_rez_prepayment_proof",
      ]),
    ].sort();
  if (entry.planning.engine.corpUtility?.kind === "corp_sysop_root_support")
    return [
      ...new Set([
        ...deriveExtendedRequiredMechanics(entry),
        "install_sysop_from_hq_then_rez",
        "start_of_run",
        "move_rezzed_sysop_to_other_fort",
        "optional_rez",
      ]),
    ].sort();
  if (usesClosedExtendedMechanicalProfile(entry))
    return deriveExtendedRequiredMechanics(entry);
  const mechanics = new Set(entry.facts.mechanics);
  const normalizeGenericMechanics = usesGenericCompatibilityMechanics(entry);
  if (normalizeGenericMechanics)
    for (const internal of [
      "abilities",
      "corpRootRezCreditOutcome",
      "on_play",
      "printedSubroutines",
    ])
      mechanics.delete(internal);
  if (isSimpleBreaker(entry))
    for (const internal of [
      "break_subroutine",
      "credit",
      "ice_subtype",
      "icebreakerAbilities",
      "increase_strength",
    ])
      mechanics.delete(internal);
  if (hasGenericOnPlayEffect(entry))
    for (const internal of [
      "chosen_server",
      "gain_credits",
      "runner_is_tagged",
    ])
      mechanics.delete(internal);
  if (entry.facts.type === "identity") mechanics.add("identity_setup");
  if (
    entry.facts.type === "agenda" &&
    entry.planning.engine.scoredAgenda === undefined
  ) {
    mechanics.delete("score_agenda");
    mechanics.add("score");
    mechanics.add("steal");
    mechanics.add("advancement_requirement");
    mechanics.add("agenda_points");
  }
  if (
    entry.planning.engine.characteristics.memoryLimitBonus !== undefined ||
    isSimpleBreaker(entry)
  )
    mechanics.add("memory");
  if (
    entry.planning.engine.corpRootRezCreditOutcome !== undefined ||
    (entry.facts.type === "upgrade" && normalizeGenericMechanics)
  )
    mechanics.add("trash_cost");
  if (isSimpleBreaker(entry) || isSimplePrintedIce(entry))
    for (const subtype of entry.facts.subtypes)
      mechanics.add(`subtype_${subtype}`);
  if (isSimplePrintedIce(entry))
    for (const subroutine of entry.planning.engine.printedSubroutines ?? [])
      mechanics.add(subroutine.kind);
  if (
    entry.facts.type === "resource" &&
    entry.facts.subtypes.includes("connection")
  )
    mechanics.add("resource_tag_interaction");
  for (const ability of entry.planning.engine.abilities ?? []) {
    if (
      Array.isArray(ability.costs) &&
      ability.costs.some((cost) => cost.kind === "action")
    )
      mechanics.add("take_click_ability");
    for (const effect of ability.effects ?? []) {
      if (
        (normalizeGenericMechanics && effect.kind === "gain_credits") ||
        (normalizeGenericMechanics && effect.kind === "draw_cards") ||
        (normalizeGenericMechanics && effect.kind === "make_run") ||
        (normalizeGenericMechanics && effect.kind === "lose_credits")
      )
        mechanics.delete(effect.kind);
      if (effect.kind === "add_hosted_credits") {
        mechanics.add("gain_credit");
        mechanics.add("bit_depot");
      }
      if (effect.kind === "take_hosted_credits") mechanics.add("bit_depot");
      if (
        effect.kind === "make_run" &&
        effect.badPublicityRunAftermath !== undefined
      )
        mechanics.add("subtype_bad_publicity");
      if (effect.kind === "make_run" && !normalizeGenericMechanics) {
        mechanics.add("start_run");
        if ((effect.successfulRunRunnerCreditGain ?? 0) > 0)
          mechanics.add("successful_run_credit_gain");
      }
    }
  }
  if (
    entry.planning.engine.variableRez?.kind === "alternate_subtype" &&
    entry.planning.engine.variableRez.alternateSubtypes.includes("wall")
  )
    mechanics.add("alternate_subtype_wall");
  return [...mechanics].sort();
}

export function usesClosedExtendedMechanicalProfile(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): boolean {
  const engine = entry.planning.engine;
  const simpleReviewedBreaker =
    isSimpleBreaker(entry) &&
    entry.planning.planningAnnotations?.card?.some(
      (annotation) =>
        annotation.kind === "tactic_interpretation" &&
        annotation.use === "coverage.breaker",
    ) === true;
  return (
    simpleReviewedBreaker ||
    engine.abilities?.some((ability) =>
      ability.effects.some(
        (effect) =>
          stateDependentCreditEffect(effect) !== undefined &&
          !countedCreditEffect(effect, "source_advancement_counters"),
      ),
    ) === true ||
    engine.corpIceReserve !== undefined ||
    engine.maintenance !== undefined ||
    closedCurrentRunAdditionalAccess(entry) !== null ||
    engine.agendaAccessReplacement?.kind === "install_as_runner_program" ||
    engine.corpUtility !== undefined ||
    engine.damagePreventionSources !== undefined ||
    engine.flatlineReplacementSources !== undefined ||
    engine.hardwareDeck === true ||
    engine.hostedProgramCapacity !== undefined ||
    engine.iceEncounter !== undefined ||
    engine.relativeIce !== undefined ||
    engine.restrictedHostedCreditSource !== undefined ||
    engine.runnerCounterEffects !== undefined ||
    engine.runnerEventLongtail !== undefined ||
    engine.runnerEventTargetedEffect !== undefined ||
    engine.runnerProgramReserve !== undefined ||
    engine.runnerSparePartMemory !== undefined ||
    engine.runnerReserveTrade !== undefined ||
    engine.runnerProgramSwap !== undefined ||
    engine.runnerRunStrengthBoost !== undefined ||
    engine.runnerUtilityLongtail !== undefined ||
    engine.selfRezAdditionalCosts !== undefined ||
    engine.selfRezCostModifiers !== undefined ||
    engine.selfStealCosts !== undefined ||
    engine.successfulRunFollowups !== undefined ||
    engine.tagPreventionSources !== undefined ||
    engine.trashPreventionSources !== undefined ||
    engine.uniqueDirectLongtail !== undefined ||
    engine.virusCounter !== undefined ||
    engine.scoredAgenda?.kind === "add_counters_on_score" ||
    engine.scoredAgenda?.kind ===
      "purge_runner_virus_counters_and_prevent_next" ||
    engine.scoredAgenda?.kind === "corp_start_turn_mandatory_draw" ||
    engine.modifiers?.some((modifier) =>
      [
        "break_subroutine_cost",
        "break_ability_use_cost",
        "hand_size",
        "memory_units",
      ].includes(modifier.kind),
    ) === true ||
    engine.printedSubroutines?.some((subroutine) =>
      [
        "random_damage",
        "trace",
        "next_encounter_unless_fully_break_damage",
        "prohibit_break_next_ice",
        "add_icebreaker_strength_penalty",
        "add_icebreaker_counter_if_runner_icebreaker_counter",
        "trash_program",
        "deflect_run",
        "end_the_run_and_trash_source_at_end_of_turn",
      ].includes(subroutine.kind),
    ) === true ||
    engine.abilities?.some(
      (ability) =>
        (Array.isArray(ability.costs) &&
          ability.costs.some(
            (cost) => cost.kind === "action" && cost.amount > 1,
          )) ||
        additionalClickAmount(ability.costs) === 1 ||
        ability.effects?.some((effect) =>
          [
            "double_chosen_ice_strength_until_end_of_turn",
            "private_look",
            "remove_tags",
            "transfer_hosted_credits",
          ].includes(effect.kind),
        ) ||
        ability.effects?.some(
          (effect) =>
            effect.kind === "make_run" &&
            (effect.successfulRunAccessReplacement !== undefined ||
              effect.corpRezCostSurcharge !== undefined),
        ),
    ) === true ||
    engine.accessEffects?.some((access) =>
      access.effects.some((effect) =>
        [
          "trash_other_corp_installed_cards_in_source_server_and_damage_runner",
          "trash_installed_runner_hardware_and_programs",
        ].includes(effect.kind),
      ),
    ) === true
  );
}

function deriveExtendedRequiredMechanics(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): string[] {
  const engine = entry.planning.engine;
  const mechanics = new Set<string>();
  const cardType = entry.facts.type;
  if (engine.maintenance !== undefined)
    for (const token of [
      "maintenance_state",
      "enter_maintenance",
      "decline_maintenance",
      "repair_card",
      "access_trash_contribution",
      "source_text_disable",
    ])
      mechanics.add(token);
  if (cardType === "agenda") mechanics.add("score_agenda");
  if (cardType === "asset") {
    mechanics.add("install_asset");
    mechanics.add("rez_card");
  }
  if (cardType === "event") mechanics.add("play_event");
  if (cardType === "hardware") mechanics.add("install_hardware");
  if (cardType === "ice") {
    mechanics.add("install_ice");
    mechanics.add("rez_ice");
    mechanics.add("encounter_ice");
  }
  if (cardType === "operation") mechanics.add("play_operation");
  if (cardType === "program") mechanics.add("install_program");
  if (cardType === "resource") mechanics.add("install_resource");
  if (cardType === "upgrade") mechanics.add("rez_card");
  if (
    (cardType === "asset" || cardType === "upgrade") &&
    engine.characteristics.numeric.trashCost !== null
  )
    mechanics.add("trash_on_access");

  if (engine.scoredAgenda?.kind === "add_counters_on_score")
    for (const token of ["scored_counter", "corp_during_run_paid_ability"])
      mechanics.add(token);
  if (
    engine.scoredAgenda?.kind === "purge_runner_virus_counters_and_prevent_next"
  )
    for (const token of [
      "purge_runner_virus_counters",
      "virus_counter_prevention",
    ])
      mechanics.add(token);
  if (engine.scoredAgenda?.kind === "corp_start_turn_mandatory_draw")
    for (const token of ["start_turn_trigger", "draw_cards"])
      mechanics.add(token);
  if (engine.agendaAccessReplacement?.kind === "install_as_runner_program")
    for (const token of [
      "agenda_access_replacement",
      "install_as_runner_program",
      "runner_score_action",
      "remove_from_game_on_leave_play",
    ])
      mechanics.add(token);

  for (const ability of engine.abilities ?? []) {
    if (ability.kind === "activated") mechanics.add("activated_ability");
    if (
      ability.kind === "on_play" &&
      ability.costs !== "printed" &&
      ability.costs.additionalInstalledCardTrash
    )
      mechanics.add("trash_installed_card_cost");
    if (
      Array.isArray(ability.costs) &&
      ability.costs.some((cost) => cost.kind === "action" && cost.amount > 1)
    )
      mechanics.add("double_action_cost");
    if (additionalClickAmount(ability.costs) === 1)
      mechanics.add("double_action_cost");
    for (const cost of Array.isArray(ability.costs) ? ability.costs : []) {
      if (cost.kind === "credit") mechanics.add("credit_cost");
      if (cost.kind === "tap_source")
        for (const token of ["paid_tap_ability", "tap_source"])
          mechanics.add(token);
      if (cost.kind === "trash_source") mechanics.add("trash_source");
      if (cost.kind === "trash_installed_card")
        for (const token of [
          "trash_installed_card_cost",
          "source_fort_cost",
          "trash_source",
        ])
          mechanics.add(token);
      if (cost.kind === "source_counter") mechanics.add("source_counter_cost");
    }
    for (const effect of ability.effects ?? []) {
      if (effect.kind === "draw_cards") mechanics.add("draw_cards");
      if (effect.kind === "gain_credits") mechanics.add("gain_credits");
      if (effect.kind === "make_run") mechanics.add("start_run");
      if (
        effect.kind === "make_run" &&
        effect.successfulRunAccessReplacement !== undefined
      ) {
        mechanics.add("successful_run_access_replacement");
        const replacement = effect.successfulRunAccessReplacement;
        if (replacement === "reveal_rd_until_agenda_store_in_hq")
          for (const token of ["reveal_cards_until_agenda", "move_card_to_hq"])
            mechanics.add(token);
        if (replacement === "corp_lose_credits")
          mechanics.add("corp_credit_loss");
        if (replacement === "runner_spend_corp_lose_credits")
          mechanics.add("runner_spend_corp_credit_loss");
        if (replacement === "private_look_top_rd")
          mechanics.add("private_rnd_top_look");
        if (replacement === "archives_faceup_to_rd")
          mechanics.add("archives_faceup_to_rd");
        if (replacement === "trash_rezzed_ice_on_fort_and_tag_runner")
          for (const token of ["trash_rezzed_ice", "add_tags"])
            mechanics.add(token);
        if (replacement === "runner_gain_agenda_point")
          mechanics.add("runner_gain_agenda_point");
      }
      if (
        effect.kind === "make_run" &&
        effect.corpRezCostSurcharge !== undefined
      )
        mechanics.add("run_duration_rez_cost_surcharge");
      if (effect.kind === "remove_tags") mechanics.add("remove_tags");
      if (effect.kind === "end_run") mechanics.add("end_run");
      if (effect.kind === "private_look") {
        mechanics.add(
          effect.zone === "hq" ? "private_hq_look" : "private_rnd_top_look",
        );
      }
      if (effect.kind === "double_chosen_ice_strength_until_end_of_turn")
        for (const token of ["target_rezzed_ice", "temporary_ice_strength"])
          mechanics.add(token);
      if (effect.kind === "score_source_as_agenda")
        mechanics.add("runner_score_action");
      if (effect.kind === "transfer_hosted_credits")
        mechanics.add("hosted_credit_transfer");
    }
  }

  for (const subroutine of engine.printedSubroutines ?? []) {
    if (subroutine.kind === "damage")
      mechanics.add("printed_subroutine_damage");
    if (subroutine.kind === "random_damage")
      for (const token of [
        "printed_random_damage",
        "random_die_resolution",
        ...(subroutine.damageType === "brain" ? ["core_damage"] : []),
      ])
        mechanics.add(token);
    if (subroutine.kind === "trace") mechanics.add("trace");
    if (subroutine.kind === "end_the_run") mechanics.add("end_the_run");
    if (subroutine.kind === "end_the_run_and_trash_source_at_end_of_turn")
      for (const token of ["end_the_run", "delayed_turn_end_trash"])
        mechanics.add(token);
    if (subroutine.kind === "add_icebreaker_strength_penalty")
      mechanics.add("installed_icebreaker_strength_counter");
    if (
      subroutine.kind === "trash_program" ||
      (subroutine.kind === "runner_select_installed_trash" &&
        subroutine.targetType === "program")
    )
      mechanics.add("trash_installed_program");
    if (
      subroutine.kind === "runner_select_installed_trash" &&
      subroutine.targetType === "hardware"
    )
      mechanics.add("trash_installed_hardware");
    if (subroutine.kind === "prohibit_break_next_ice")
      mechanics.add("next_encounter_no_break_subroutines");
    if (subroutine.kind === "deflect_run") {
      mechanics.add("deflect_run");
      mechanics.add("encounter_reposition");
      if (subroutine.cost !== undefined)
        mechanics.add("paid_subroutine_choice");
      if (subroutine.autoBreakIfNoTarget === true)
        mechanics.add("auto_break_without_target");
    }
  }
  for (const install of engine.installCapabilities ?? [])
    if (
      install.kind === "install_not_on_archives" ||
      install.kind === "install_only_in_hq_or_rd" ||
      install.kind === "install_only_inside_subsidiary_data_fort"
    )
      mechanics.add("install_restriction");
  if (engine.selfRezCostModifiers !== undefined)
    mechanics.add("sleepy_noisy_rez_discount");
  if (engine.selfRezAdditionalCosts !== undefined)
    mechanics.add("agenda_point_rez_cost");
  if (engine.selfRezWindows?.some((window) => window.kind === "trace_attempt"))
    mechanics.add("trace_window_self_rez");
  for (const window of engine.fortRunWindows ?? [])
    if (window.kind === "move_self_to_outermost_position_on_other_fort")
      mechanics.add("start_run_ice_move");
  if (engine.runnerCounterEffects !== undefined) {
    mechanics.add("runner_counter");
    mechanics.add("runner_counter_removal");
    if (
      engine.runnerCounterEffects.some(
        (counter) => counter.runStart?.kind === "damage",
      )
    )
      mechanics.add("run_start_counter_damage");
  }
  if (engine.characteristics.subtypes.includes("region"))
    mechanics.add("region_upgrade");
  for (const subtype of engine.characteristics.subtypes)
    mechanics.add(`subtype_${subtype}`);
  if (engine.unique !== undefined) mechanics.add("unique");
  for (const modifier of engine.modifiers ?? []) {
    if (modifier.kind === "break_subroutine_cost")
      mechanics.add("break_subroutine_cost_modifier");
    if (modifier.kind === "break_ability_use_cost")
      mechanics.add("break_ability_use_cost_modifier");
    if (modifier.kind === "hand_size") mechanics.add("hand_size_modifier");
    if (modifier.kind === "memory_units") mechanics.add("memory_modifier");
  }

  const utilityKind = engine.corpUtility?.kind;
  if (utilityKind === "exchange_rezzed_upgrade_from_rd")
    for (const token of [
      "search",
      "install_upgrade",
      "trash_own_upgrade",
      "shared_subtype",
      "shuffle_rd",
    ])
      mechanics.add(token);
  if (utilityKind === "purge_virus_location_or_draw_then_bottom_hq")
    for (const token of [
      "draw_cards",
      "bottom_hq_to_rd",
      "local_virus_purge",
      "exclusive_modes",
    ])
      mechanics.add(token);
  if (utilityKind === "runner_memory_limit_modifier_until_end_of_turn")
    for (const token of [
      "runner_is_tagged",
      "temporary_memory_limit_modifier",
      "trash_installed_program_if_over_memory",
    ])
      mechanics.add(token);
  if (utilityKind === "draw_corp_cards_then_shuffle_hq_card_into_rd")
    for (const token of ["draw_cards", "shuffle_hq_to_rd"])
      mechanics.add(token);
  if (engine.corpUtility?.playCost?.additionalClicks === 1)
    mechanics.add("double_action_cost");
  if (engine.corpUtility?.kind === "corp_archives_to_hq") {
    mechanics.add("archives_to_hq");
    if (engine.corpUtility.revealToRunner === true) mechanics.add("reveal");
  }
  if (utilityKind === "corp_start_turn_tag_roll_per_runner_run_last_turn")
    for (const token of [
      "corp_start_turn",
      "random_die_resolution",
      "add_tags",
      "run_attempt_count",
    ])
      mechanics.add(token);
  if (utilityKind === "corp_draw_extra_then_bottom_one")
    for (const token of ["corp_draw_replacement", "extra_draw", "bottom_rd"])
      mechanics.add(token);
  if (utilityKind === "run_start_lose_runner_credits_per_tag")
    for (const token of ["run_start_tax", "runner_tags", "same_fort"])
      mechanics.add(token);
  if (utilityKind === "start_run_redirect_to_source_fort")
    mechanics.add("start_run_redirect_to_source_fort");
  if (
    engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
    engine.relativeIce.dynamicDamageSubroutine !== undefined
  )
    mechanics.add("corp_ice.outer_ice_scaling");
  if (
    engine.variableRez?.kind === "alternate_subtype" &&
    engine.variableRez.alternateSubtypes.includes("wall")
  )
    mechanics.add("alternate_subtype_wall");
  if (engine.runnerRunStrengthBoost !== undefined)
    mechanics.add("temporary_strength_bonus");
  for (const ability of engine.abilities ?? [])
    for (const effect of ability.effects ?? []) {
      if (effect.kind === "make_run_each_data_fort_sequence")
        for (const token of [
          "make_run_each_data_fort_sequence",
          "forgo_next_action_on_failed_sequence",
        ])
          mechanics.add(token);
      if (
        effect.kind === "make_run" &&
        effect.badPublicityRunAftermath !== undefined
      )
        mechanics.add("subtype_bad_publicity");
    }
  if (
    engine.runnerEventLongtail?.kind ===
    "search_stack_install_program_free_then_run_return_or_penalty"
  )
    for (const token of [
      "search_stack_install",
      "temporary_program_install_run",
    ])
      mechanics.add(token);
  for (const followup of engine.successfulRunFollowups ?? []) {
    mechanics.add("successful_run_trigger");
    if (followup.kind === "corp_stored_access_limit") {
      mechanics.add("stored_access_limit");
      mechanics.add("protect_other_upgrades");
    }
    if (followup.kind === "optional_make_run_after_successful_run")
      mechanics.add("make_run");
    if (
      followup.kind ===
      "corp_optional_shuffle_runner_grip_into_stack_then_draw_same_count"
    )
      for (const token of ["shuffle_grip_into_stack", "draw_cards"])
        mechanics.add(token);
  }

  for (const access of engine.accessEffects ?? []) {
    mechanics.add("access_effect");
    if (access.condition?.kind === "runner_tags_at_least")
      mechanics.add("runner_tags_at_least");
    for (const effect of access.effects) {
      if (
        effect.kind ===
        "trash_other_corp_installed_cards_in_source_server_and_damage_runner"
      )
        for (const token of [
          "trash_installed_corp_cards",
          "net_damage",
          "tap_source",
        ])
          mechanics.add(token);
      if (effect.kind === "trash_installed_runner_hardware_and_programs")
        for (const token of ["trash_hardware", "trash_programs"])
          mechanics.add(token);
    }
  }

  const breakAbility = engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "break_subroutine",
  );
  const pumpAbility = engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "increase_strength",
  );
  if (breakAbility?.kind === "break_subroutine") {
    mechanics.add("pump_icebreaker_strength");
    if (breakAbility.matches.kind === "any")
      mechanics.add("break_any_subroutine");
    if (breakAbility.matches.kind === "ice_subtype")
      mechanics.add(
        `break_${breakerCoverageForSubtype(breakAbility.matches.subtype)}_subroutine`,
      );
    if (
      breakAbility.special?.kind ===
      "once_per_run_break_tag_and_all_stealth_loss"
    )
      for (const token of ["tag_self", "stealth_credit_loss"])
        mechanics.add(token);
    if (breakAbility.special?.kind === "run_end_trash_source_if_used")
      mechanics.add("run_end_self_trash");
    if (breakAbility.special?.kind === "run_start_random_strength_bonus")
      mechanics.add("run_start_random_strength_bonus");
  }
  if (
    pumpAbility?.kind === "increase_strength" &&
    pumpAbility.duration === "current_turn"
  )
    mechanics.add("run_duration_strength");

  const runnerUtilityKind = engine.runnerUtilityLongtail?.kind;
  if (runnerUtilityKind === "add_counters_to_fully_broken_passed_ice")
    mechanics.add("fully_break_ice_window");
  if (runnerUtilityKind === "trash_fully_broken_passed_ice")
    for (const token of [
      "fully_break_ice_window",
      "trash_ice",
      "target_rez_cost",
      "trash_source",
    ])
      mechanics.add(token);
  if (runnerUtilityKind === "hq_access_expose_all_installed_corp_cards")
    for (const token of ["hq_access_trigger", "expose_installed_corp_cards"])
      mechanics.add(token);
  if (
    runnerUtilityKind === "derez_fully_broken_passed_ice" ||
    runnerUtilityKind === "derez_fully_broken_passed_ice_and_end_run"
  ) {
    mechanics.add("fully_break_ice_window");
    mechanics.add("derez_ice");
    const utility = engine.runnerUtilityLongtail;
    if (
      utility?.kind !== "derez_fully_broken_passed_ice" ||
      utility.cost.kind === "trash_source"
    ) {
      mechanics.add("paid_tap_ability");
      mechanics.add("tap_source");
    }
  }
  if (runnerUtilityKind === "derez_fully_broken_passed_ice_and_end_run")
    mechanics.add("end_run");
  if (runnerUtilityKind === "base_memory_equals_grip_count")
    mechanics.add("memory_limit_from_grip_size");
  if (runnerUtilityKind === "trace_attempts_auto_success_add_tag")
    for (const token of ["trace_attempt_modifier", "take_tag"])
      mechanics.add(token);
  if (runnerUtilityKind === "start_turn_random_effect_table")
    mechanics.add("random_start_turn_damage");
  if (runnerUtilityKind === "optional_start_turn_hardware_credit_roll") {
    mechanics.add("random_start_turn_hardware_credit");
    mechanics.add("restricted_hardware_install_credit");
  }
  if (runnerUtilityKind === "first_prep_credit_gain_bonus")
    mechanics.add("prep_credit_gain_bonus");

  for (const trigger of engine.lifecycle?.start_of_runner_turn ?? [])
    if (trigger.effects.some((effect) => effect.kind === "gain_credits"))
      mechanics.add("start_of_turn_credit");
  for (const effect of engine.lifecycle?.on_leave_play ?? []) {
    if (effect.kind === "lose_credits") mechanics.add("leave_play_credit_loss");
    if (effect.kind === "damage") mechanics.add("leave_play_damage");
  }

  const runnerEventKind = engine.runnerEventLongtail?.kind;
  if (runnerEventKind === "trash_grip_search_stack_to_grip_equal_count")
    for (const token of ["trash_grip", "search_stack", "shuffle_stack"])
      mechanics.add(token);
  if (runnerEventKind === "runner_corruption_agenda_point_transfer")
    for (const token of [
      "recent_stolen_agenda_gate",
      "score_area_transfer",
      "gain_credits",
      "take_tag",
    ])
      mechanics.add(token);
  if (runnerEventKind === "do_the_drine_unpreventable_core_damage_for_credits")
    for (const token of ["runner_choice", "brain_damage", "gain_credits"])
      mechanics.add(token);
  if (runnerEventKind === "three_dice_gain_credits")
    for (const token of ["random_die_resolution", "gain_credits"])
      mechanics.add(token);
  if (runnerEventKind === "library_search_run")
    for (const token of [
      "start_run",
      "successful_run_bonus_access",
      "no_noisy_icebreaker_or_trace_condition",
    ])
      mechanics.add(token);

  if (engine.hardwareDeck === true) mechanics.add("deck_unique_replacement");
  if (engine.unique !== undefined && cardType === "resource")
    mechanics.add("unique_resource");
  if (engine.restrictedHostedCreditSource !== undefined) {
    for (const token of ["restricted_credit_pool", "hosted_counters"])
      mechanics.add(token);
    if (engine.restrictedHostedCreditSource.usableFor.includes("play_events"))
      mechanics.add("play_event_payment");
    if (engine.restrictedHostedCreditSource.usableFor.includes("increase_link"))
      mechanics.add("trace_link_payment");
  }
  if (engine.damagePreventionSources !== undefined)
    mechanics.add("damage_prevention_turn_limit");
  for (const source of engine.tagPreventionSources ?? []) {
    mechanics.add("prevent_tag");
    if (source.cost.kind !== "trash_source" && source.cost.amount > 0)
      mechanics.add("credit_cost");
    if (source.cost.kind === "credit_and_forgo_next_action")
      mechanics.add("future_action_debt");
    if (
      source.cost.kind === "trash_source" ||
      source.cost.kind === "credit_and_trash_source"
    )
      mechanics.add("trash_source");
  }
  return [...mechanics].sort();
}

export function hasGenericOnPlayEffect(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): boolean {
  return (
    entry.planning.engine.abilities?.some(
      (ability) =>
        ability.kind === "on_play" &&
        ability.effects?.some((effect) =>
          ["gain_credits", "draw_cards", "make_run", "lose_credits"].includes(
            effect.kind,
          ),
        ),
    ) === true
  );
}

export function isSimpleBreaker(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): boolean {
  return (
    entry.planning.engine.icebreakerAbilities !== undefined &&
    entry.planning.engine.installTargetBinding === undefined &&
    entry.planning.engine.icebreakerEncounterStrengthBonus === undefined &&
    entry.planning.engine.icebreakerSubtypeChange === undefined
  );
}

export function isSimplePrintedIce(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): boolean {
  return (
    entry.planning.engine.printedSubroutines !== undefined &&
    entry.planning.engine.variableRez === undefined
  );
}

export function isPlainRemoteValueUpgrade(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): boolean {
  return (
    entry.facts.type === "upgrade" &&
    entry.planning.engine.fortRunWindows === undefined &&
    (!usesClosedExtendedMechanicalProfile(entry) ||
      entry.planning.engine.accessEffects === undefined) &&
    entry.planning.planningAnnotations?.card?.some(
      (annotation) =>
        annotation.kind === "value_interpretation" &&
        annotation.axis === "remote_root_value",
    ) === true
  );
}

function usesGenericCompatibilityMechanics(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): boolean {
  return (
    entry.facts.type === "identity" ||
    (entry.facts.type === "agenda" &&
      entry.planning.engine.scoredAgenda === undefined) ||
    entry.planning.engine.characteristics.memoryLimitBonus !== undefined ||
    entry.planning.engine.corpRootRezCreditOutcome !== undefined ||
    isPlainRemoteValueUpgrade(entry) ||
    hasGenericOnPlayEffect(entry) ||
    isSimpleBreaker(entry) ||
    isSimplePrintedIce(entry)
  );
}

export function usesExtendedMechanicalSemantics(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): boolean {
  const engine = entry.planning.engine;
  return (
    engine.corpIceReserve !== undefined ||
    engine.agendaAccessReplacement !== undefined ||
    engine.corpUtility !== undefined ||
    engine.damagePreventionSources !== undefined ||
    engine.flatlineReplacementSources !== undefined ||
    engine.hardwareDeck !== undefined ||
    engine.hostedProgramCapacity !== undefined ||
    engine.iceEncounter !== undefined ||
    engine.relativeIce !== undefined ||
    engine.restrictedHostedCreditSource !== undefined ||
    engine.runnerCounterEffects !== undefined ||
    engine.runnerEventLongtail !== undefined ||
    engine.runnerEventTargetedEffect !== undefined ||
    engine.runnerProgramReserve !== undefined ||
    engine.runnerSparePartMemory !== undefined ||
    engine.runnerReserveTrade !== undefined ||
    engine.runnerProgramSwap !== undefined ||
    engine.runnerRunStrengthBoost !== undefined ||
    engine.runnerUtilityLongtail !== undefined ||
    engine.selfRezAdditionalCosts !== undefined ||
    engine.selfRezCostModifiers !== undefined ||
    engine.selfRezWindows !== undefined ||
    engine.selfStealCosts !== undefined ||
    engine.successfulRunFollowups !== undefined ||
    engine.tagPreventionSources !== undefined ||
    engine.trashPreventionSources !== undefined ||
    engine.unique !== undefined ||
    engine.uniqueDirectLongtail !== undefined ||
    engine.virusCounter !== undefined ||
    engine.characteristics.subtypes.includes("region") ||
    entry.planning.planningAnnotations?.card?.some(
      (annotation) =>
        annotation.kind === "tactic_interpretation" &&
        annotation.use === "coverage.breaker",
    ) === true ||
    engine.modifiers?.some((modifier) =>
      [
        "break_subroutine_cost",
        "break_ability_use_cost",
        "hand_size",
        "memory_units",
      ].includes(modifier.kind),
    ) === true ||
    engine.printedSubroutines?.some((subroutine) =>
      [
        "random_damage",
        "trace",
        "prohibit_break_next_ice",
        "add_icebreaker_strength_penalty",
        "add_icebreaker_counter_if_runner_icebreaker_counter",
        "trash_program",
        "deflect_run",
        "end_the_run_and_trash_source_at_end_of_turn",
      ].includes(subroutine.kind),
    ) === true ||
    engine.icebreakerAbilities?.some(
      (ability) =>
        (ability.kind === "break_subroutine" &&
          ability.special !== undefined) ||
        (ability.kind === "increase_strength" &&
          ability.duration === "current_turn"),
    ) === true ||
    engine.abilities?.some(
      (ability) =>
        (Array.isArray(ability.costs) &&
          ability.costs.some(
            (cost) => cost.kind === "action" && cost.amount > 1,
          )) ||
        ability.effects?.some(
          (effect) =>
            ![
              "gain_credits",
              "draw_cards",
              "make_run",
              "lose_credits",
            ].includes(effect.kind),
        ),
    ) === true
  );
}

export function hasExtendedHintFamily(
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
): boolean {
  return (
    engine.agendaAccessReplacement !== undefined ||
    engine.corpUtility !== undefined ||
    engine.damagePreventionSources !== undefined ||
    engine.hardwareDeck !== undefined ||
    engine.restrictedHostedCreditSource !== undefined ||
    engine.runnerCounterEffects !== undefined ||
    engine.runnerEventLongtail !== undefined ||
    engine.runnerUtilityLongtail !== undefined ||
    engine.selfRezAdditionalCosts !== undefined ||
    engine.selfRezCostModifiers !== undefined ||
    engine.successfulRunFollowups !== undefined ||
    engine.tagPreventionSources !== undefined ||
    engine.unique !== undefined
  );
}

export function hintDamageResource(
  damageType: "net" | "meat" | "core" | "brain",
): "net_damage" | "meat_damage" | "brain_damage" {
  if (damageType === "net") return "net_damage";
  if (damageType === "meat") return "meat_damage";
  if (damageType === "core" || damageType === "brain") return "brain_damage";
  throw new Error(`card_spec_unknown_damage_type: ${String(damageType)}`);
}

export function accessDamageAmbushSignal(
  damageType: "net" | "meat" | "core" | "brain",
):
  | "access.corp_net_damage_ambush"
  | "access.corp_meat_damage_ambush"
  | "access.corp_brain_damage_ambush" {
  if (damageType === "net") return "access.corp_net_damage_ambush";
  if (damageType === "meat") return "access.corp_meat_damage_ambush";
  if (damageType === "core" || damageType === "brain")
    return "access.corp_brain_damage_ambush";
  throw new Error(`card_spec_unknown_damage_type: ${String(damageType)}`);
}

export function closedCurrentRunAdditionalAccess(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): { server: "hq" | "rd"; amount: number } | null {
  const matches = (entry.planning.engine.abilities ?? []).flatMap((ability) =>
    (ability.effects ?? []).flatMap((effect) =>
      effect.kind === "add_current_run_access_count"
        ? [{ ability, effect }]
        : [],
    ),
  );
  if (matches.length === 0) return null;
  if (matches.length !== 1)
    throw new Error("card_spec_unknown_current_run_additional_access_shape");
  const { ability, effect } = matches[0]!;
  const condition = ability.condition;
  const server =
    condition?.kind === "current_run_server" ? condition.server : undefined;
  const costs = Array.isArray(ability.costs) ? ability.costs : [];
  const creditCost = costs.filter((cost) => cost.kind === "credit");
  const trashCost = costs.filter((cost) => cost.kind === "trash_source");
  if (
    ability.kind !== "activated" ||
    ability.timing !== "access_start" ||
    (server !== "hq" && server !== "rd") ||
    effect.server !== server ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount <= 0 ||
    effect.visibility !== "hidden_info_barrier" ||
    costs.length !== 2 ||
    creditCost.length !== 1 ||
    !Number.isSafeInteger(creditCost[0]?.amount) ||
    (creditCost[0]?.amount ?? 0) <= 0 ||
    trashCost.length !== 1 ||
    trashCost[0]?.amount !== 1
  )
    throw new Error("card_spec_unknown_current_run_additional_access_shape");
  return { server, amount: effect.amount };
}

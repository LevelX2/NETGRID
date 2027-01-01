import { countedCreditEffect } from "@netgrid/cards/planning";
import type { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import {
  usesExtendedMechanicalSemantics,
  isPlainRemoteValueUpgrade,
  closedCurrentRunAdditionalAccess,
  isSimpleBreaker,
  isSelfOnlyIceStrengthModifier,
  hasScoredRunEndCounterConsumer,
  hintDamageResource,
  usesClosedExtendedMechanicalProfile,
  hasExtendedHintFamily,
} from "./mechanics";
import { breakerCoverageForSubtype } from "./breakers";
import { lifecycleHasCreditEffect } from "./risk";

export function deriveRoles(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): string[] {
  const roles = new Set<string>();
  const engine = entry.planning.engine;
  const { unique, ...withoutUnique } = engine;
  const unconditionalRoleEngine = unique?.onlyInFormats
    ? withoutUnique
    : engine;
  const cardType = entry.facts.type;
  if (
    engine.iceEncounter?.kind ===
    "installed_card_count_strength_and_subroutines"
  )
    for (const role of ["ice", "etr_ice", "taxing_ice"]) roles.add(role);
  // Activated run tools retain the same declared central payoffs as events.
  for (const ability of engine.abilities ?? [])
    for (const effect of ability.effects) {
      if (
        ability.kind !== "activated" ||
        effect.kind !== "make_run" ||
        (effect.accessCount ?? 1) <= 1
      )
        continue;
      const servers =
        effect.target.kind === "central_server"
          ? [effect.target.server]
          : (effect.target.allowedServers ?? []);
      if (servers.includes("rd")) roles.add("multiaccess_rnd");
      if (servers.includes("hq")) roles.add("multiaccess_hq");
    }
  if (engine.relativeIce?.dynamicTraceSubroutines !== undefined)
    for (const role of ["ice", "tag_ice"]) roles.add(role);
  if (cardType === "identity") {
    roles.add(`${entry.facts.side}_identity`);
    roles.add("setup");
  }

  if (cardType === "agenda") {
    roles.add("agenda");
    roles.add("score_plan");
    if (entry.facts.agendaPoints !== undefined)
      roles.add(`agenda_${entry.facts.agendaPoints}pt`);
    if (
      Object.keys(engine).every(
        (key) => key === "schemaVersion" || key === "characteristics",
      )
    )
      roles.add("no_ability_agenda");
    if (engine.scoreRestriction?.kind === "not_installed_this_turn")
      roles.add("prior_install_agenda");
  }
  if (
    cardType === "hardware" &&
    engine.characteristics.memoryLimitBonus &&
    !usesExtendedMechanicalSemantics(entry)
  ) {
    roles.add("memory");
    roles.add("setup");
  }
  if (cardType === "upgrade" && isPlainRemoteValueUpgrade(entry)) {
    roles.add("remote_support");
    roles.add("upgrade");
  }
  if (engine.corpRootRezCreditOutcome !== undefined) {
    roles.add("asset_trash_target");
    roles.add("economy_asset");
  }
  if (
    engine.hiddenReplacementLongtail?.kind ===
    "delayed_install_with_counter_countdown"
  ) {
    if (engine.hiddenReplacementLongtail.visibility !== "hidden_info_barrier")
      throw new Error("card_spec_unknown_delayed_install_countdown_shape");
    roles.add("delayed_install");
  }
  for (const ability of engine.abilities ?? [])
    for (const effect of ability.effects ?? []) {
      if (
        effect.kind === "gain_credits" &&
        !countedCreditEffect(effect, "source_advancement_counters")
      ) {
        roles.add("economy");
        roles.add(cardType);
        if (cardType === "operation") roles.add("economy_operation");
      }
      if (effect.kind === "draw_cards") {
        roles.add("draw");
        roles.add(cardType);
        if (cardType === "operation") roles.add("draw_operation");
      }
      if (effect.kind === "make_run") {
        roles.add(cardType);
        roles.add("run_pressure");
        if (effect.successfulRunRdTopReorderCount !== undefined)
          for (const role of ["topdeck_info", "rd_pressure"]) roles.add(role);
        if ((effect.successfulRunRunnerCreditGain ?? 0) >= 3)
          roles.add("economy");
      }
      if (
        effect.kind === "lose_credits" &&
        ability.condition?.kind === "runner_is_tagged"
      )
        roles.add("tag_punishment");
      if (effect.kind === "add_current_run_access_count") {
        const additionalAccess = closedCurrentRunAdditionalAccess(entry);
        if (!additionalAccess)
          throw new Error(
            "card_spec_unknown_current_run_additional_access_shape",
          );
        roles.add("hidden_zone_tool");
        roles.add("resource");
        roles.add(
          additionalAccess.server === "rd" ? "rd_multiaccess" : "multiaccess",
        );
      }
    }
  if (entry.planning.engine.icebreakerAbilities !== undefined) {
    roles.add("icebreaker");
    roles.add("program");
  }
  const breaker = entry.planning.engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "break_subroutine",
  );
  if (breaker?.kind === "break_subroutine") {
    const coveredSubtypes =
      breaker.matches.kind === "ice_subtype"
        ? [breaker.matches.subtype]
        : breaker.matches.kind === "selected_ice_subtype"
          ? entry.planning.engine.installTargetBinding?.kind ===
            "choose_icebreaker_subtype_on_install"
            ? (entry.planning.engine.installTargetBinding.choices ?? [])
            : []
          : [];
    for (const subtype of coveredSubtypes) {
      const coverage = breakerCoverageForSubtype(subtype);
      if (coverage === "code_gate") roles.add("breaker_decoder");
      if (coverage === "sentry") roles.add("breaker_killer");
      if (coverage === "wall") roles.add("breaker_fracter");
    }
  }
  if (isSimpleBreaker(entry)) {
    const breakAbility = engine.icebreakerAbilities?.find(
      (ability) => ability.kind === "break_subroutine",
    );
    const pumpAbility = engine.icebreakerAbilities?.find(
      (ability) => ability.kind === "increase_strength",
    );
    if (
      breakAbility?.kind === "break_subroutine" &&
      pumpAbility?.kind === "increase_strength" &&
      breakAbility.cost.amount <= 1 &&
      pumpAbility.cost.amount <= 1 &&
      breakAbility.special === undefined
    )
      roles.add("efficient_breaker");
  }
  for (const modifier of entry.planning.engine.modifiers ?? [])
    if (
      (modifier.kind === "rez_cost" || modifier.kind === "ice_strength") &&
      !isSelfOnlyIceStrengthModifier(modifier)
    ) {
      roles.add("ice_modifier");
      if (entry.facts.side === "corp") {
        if (modifier.kind === "rez_cost" && modifier.operation === "reduce")
          roles.add("rez_discount");
        if (cardType === "asset" || cardType === "upgrade")
          roles.add("remote_support");
      } else if (entry.facts.type === "program") {
        roles.add("program");
      }
      if (
        entry.facts.side === "runner" &&
        modifier.kind === "ice_strength" &&
        modifier.operation === "reduce" &&
        modifier.amount > 0
      )
        roles.add("icebreaker_support");
    }
  if (
    entry.facts.side === "runner" &&
    (entry.planning.engine.runnerRunStrengthBoost !== undefined ||
      entry.planning.engine.virusCounter?.continuousEffect?.kind ===
        "ice_strength_reduce_per_counter")
  ) {
    roles.add("icebreaker_support");
    roles.add(entry.facts.type);
  }
  for (const access of entry.planning.engine.accessEffects ?? []) {
    for (const effect of access.effects)
      if (
        effect.kind === "damage" ||
        effect.kind === "damage_with_runner_prevention_surcharge" ||
        effect.kind === "damage_from_source_advancement_counters"
      ) {
        roles.add("ambush");
        roles.add(hintDamageResource(effect.damageType));
      }
    if (access.visibility === "hidden_info_barrier") roles.add("hidden_zone");
  }
  if (
    entry.planning.engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind === "add_hosted_credits" ||
          effect.kind === "take_hosted_credits",
      ),
    )
  )
    roles.add("economy");
  if (lifecycleHasCreditEffect(entry.planning.engine.lifecycle))
    for (const role of ["economy", "resource"]) roles.add(role);
  if (
    entry.planning.engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "choose_stack_or_trash_program_install",
      ),
    )
  ) {
    roles.add("hidden_zone_tool");
    roles.add("temporary_program_install");
  }
  for (const subroutine of entry.planning.engine.printedSubroutines ?? []) {
    roles.add("ice");
    if (subroutine.kind === "choose_mode") {
      roles.add("taxing_ice");
      if (
        subroutine.modes.some(
          (mode) =>
            mode.subroutine.kind === "end_the_run_unless_runner_pays" ||
            mode.subroutine.kind === "end_the_run",
        )
      )
        roles.add("etr_ice");
      if (
        subroutine.modes.some(
          (mode) =>
            mode.subroutine.kind === "trace" &&
            mode.subroutine.onSuccess.some(
              (effect) => effect.kind === "add_tags",
            ),
        )
      )
        roles.add("tag_ice");
    }
    if (subroutine.kind === "damage") roles.add("damage_ice");
    if (
      subroutine.kind === "end_the_run" ||
      (subroutine.kind === "damage" && subroutine.endRunAfterDamage === true)
    )
      roles.add("etr_ice");
    if (subroutine.kind === "give_runner_tag") roles.add("tag_ice");
    if (
      subroutine.kind === "runner_lose_credits" ||
      (subroutine.kind === "corp_gain_credit" && subroutine.amount >= 2)
    )
      roles.add("taxing_ice");
  }
  if (entry.facts.subtypes.includes("barrier")) roles.add("barrier_ice");
  if (
    entry.facts.subtypes.includes("code_gate") ||
    (cardType === "ice" && entry.facts.subtypes.includes("code gate"))
  )
    roles.add("code_gate_ice");
  if (cardType === "ice" && entry.facts.subtypes.includes("wall"))
    roles.add("wall_ice");
  if (cardType === "ice" && entry.facts.subtypes.includes("sentry"))
    roles.add("sentry_ice");
  if (
    (entry.planning.engine.printedSubroutines !== undefined ||
      engine.relativeIce?.dynamicTraceSubroutines !== undefined) &&
    entry.facts.subtypes.includes("sentry")
  )
    roles.add("sentry_ice");
  if (
    entry.planning.engine.scoredAgenda?.kind ===
    "score_install_hq_cards_into_new_remote_then_rez"
  )
    for (const role of ["corp", "agenda", "per_card_longtail"]) roles.add(role);
  if (
    entry.planning.engine.fortRunWindows?.some(
      (window) => window.kind === "server_run_start_restriction",
    ) === true
  )
    roles.add("run_defense");
  if (
    entry.planning.engine.fortRunWindows?.some(
      (window) => window.kind === "discounted_rez_ice_on_this_fort",
    ) === true
  )
    roles.add("run_defense");
  if (
    entry.planning.engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind === "add_hosted_credits" ||
          effect.kind === "take_hosted_credits",
      ),
    )
  )
    for (const role of ["economy", "resource"]) roles.add(role);
  if (usesClosedExtendedMechanicalProfile(entry)) {
    if (
      hasExtendedHintFamily(unconditionalRoleEngine) &&
      (cardType === "asset" ||
        cardType === "event" ||
        cardType === "operation" ||
        cardType === "hardware" ||
        cardType === "program" ||
        cardType === "resource")
    )
      roles.add(cardType);
  }
  if (usesClosedExtendedMechanicalProfile(entry)) {
    if (cardType === "agenda") roles.add("agenda");
    if (engine.scoredAgenda?.kind === "add_counters_on_score")
      for (const role of [
        "advanceable",
        "counter",
        ...(hasScoredRunEndCounterConsumer(engine) ? ["run_defense"] : []),
      ])
        roles.add(role);
    if (
      engine.scoredAgenda?.kind ===
      "purge_runner_virus_counters_and_prevent_next"
    )
      roles.add("virus");
    if (engine.scoredAgenda?.kind === "corp_start_turn_mandatory_draw")
      roles.add("draw");
    if (engine.agendaAccessReplacement?.kind === "install_as_runner_program")
      for (const role of ["access_replacement", "runner_program"])
        roles.add(role);
    if (
      engine.successfulRunFollowups?.some(
        (followup) =>
          followup.kind ===
          "corp_optional_shuffle_runner_grip_into_stack_then_draw_same_count",
      )
    )
      roles.add("remote_support");
    if (
      engine.successfulRunFollowups?.some(
        (followup) =>
          followup.kind === "optional_make_run_after_successful_run",
      )
    )
      roles.add("run_support");
    if (engine.corpUtility?.kind === "return_installed_runner_title_copies")
      roles.add("tag_punishment_operation");
    if (
      engine.corpUtility?.kind ===
      "runner_memory_limit_modifier_until_end_of_turn"
    )
      for (const role of [
        "memory_pressure",
        "program_trash",
        "tag_punishment_operation",
      ])
        roles.add(role);
    if (
      engine.corpUtility?.kind === "corp_archives_to_hq" &&
      engine.corpUtility.filter?.cardType === "ice"
    )
      roles.add("ice_recovery");
    if (
      engine.corpUtility?.kind ===
      "corp_start_turn_tag_roll_per_runner_run_last_turn"
    )
      roles.add("tag_punishment");
    if (engine.corpUtility?.kind === "run_start_lose_runner_credits_per_tag")
      roles.add("tag_punishment");
    if (
      engine.accessEffects?.some((access) =>
        access.effects.some(
          (effect) =>
            effect.kind ===
            "trash_other_corp_installed_cards_in_source_server_and_damage_runner",
        ),
      )
    )
      for (const role of ["ambush", "net_damage"]) roles.add(role);
    if (
      engine.accessEffects?.some((access) =>
        access.effects.some(
          (effect) =>
            effect.kind === "trash_installed_runner_hardware_and_programs",
        ),
      )
    )
      for (const role of ["ambush", "tag_punishment"]) roles.add(role);
    if (engine.hardwareDeck === true) roles.add("deck");
    if (
      engine.tagPreventionSources !== undefined ||
      engine.automaticTagAvoidance !== undefined
    )
      roles.add("tag_prevention");
    if (engine.damagePreventionSources !== undefined)
      roles.add("damage_prevention");
    for (const subroutine of engine.printedSubroutines ?? []) {
      if (
        subroutine.kind === "damage" ||
        subroutine.kind === "random_damage" ||
        (subroutine.kind === "trace" &&
          subroutine.onSuccess.some(
            (outcome) =>
              outcome.kind === "preventable_damage" ||
              outcome.kind === "unpreventable_meat_damage",
          ))
      )
        roles.add("damage");
      if (
        subroutine.kind === "random_damage" &&
        subroutine.damageType === "brain"
      )
        roles.add("core_damage_ice");
      if (subroutine.kind === "prohibit_break_next_ice")
        roles.add("run_lock_ice");
      if (subroutine.kind === "trash_program") roles.add("program_trash_ice");
      if (subroutine.kind === "deflect_run") roles.add("taxing_ice");
      if (subroutine.kind === "end_the_run_and_trash_source_at_end_of_turn") {
        roles.add("etr_ice");
        roles.add("taxing_ice");
      }
    }
    if (
      engine.printedSubroutines !== undefined &&
      entry.facts.subtypes.includes("ap")
    )
      roles.add("ap_ice");
    if (
      engine.printedSubroutines !== undefined &&
      entry.facts.subtypes.includes("wall")
    )
      roles.add("barrier_ice");
    if (
      (engine.printedSubroutines ?? []).filter(
        (subroutine) => subroutine.kind === "end_the_run",
      ).length > 1
    )
      roles.add("taxing_ice");
    const breakerRoleAbility = engine.icebreakerAbilities?.find(
      (ability) => ability.kind === "break_subroutine",
    );
    if (breakerRoleAbility?.kind === "break_subroutine") {
      if (breakerRoleAbility.matches.kind === "any") {
        roles.add("universal_breaker");
      }
      if (breakerRoleAbility.special?.kind === "run_end_trash_source_if_used")
        roles.add("self_trash");
      if (
        breakerRoleAbility.special?.kind ===
        "once_per_run_break_tag_and_all_stealth_loss"
      )
        roles.add("noisy");
    }
    if (
      engine.unique !== undefined &&
      engine.unique.onlyInFormats === undefined &&
      cardType !== "resource"
    )
      roles.add("unique");
    if (
      engine.scoredAgenda?.kind ===
      "purge_runner_virus_counters_and_prevent_next"
    )
      roles.add("virus");
    if (engine.scoredAgenda?.kind === "corp_start_turn_mandatory_draw")
      roles.add("draw");
    if (
      engine.corpUtility?.kind ===
      "draw_corp_cards_then_shuffle_hq_card_into_rd"
    )
      roles.add("draw_operation");
    if (engine.accessEffects?.some((access) => access.effects.length > 0))
      roles.add("ambush");
    if (
      engine.accessEffects?.some((access) =>
        access.effects.some(
          (effect) =>
            effect.kind ===
            "trash_other_corp_installed_cards_in_source_server_and_damage_runner",
        ),
      )
    )
      roles.add("net_damage");
    if (
      engine.accessEffects?.some((access) =>
        access.effects.some(
          (effect) =>
            effect.kind === "trash_installed_runner_hardware_and_programs",
        ),
      )
    )
      roles.add("tag_punishment");
    const runnerUtility = engine.runnerUtilityLongtail?.kind;
    if (runnerUtility === "hq_access_expose_all_installed_corp_cards")
      for (const role of ["expose", "hq_access"]) roles.add(role);
    if (runnerUtility === "derez_fully_broken_passed_ice")
      for (const role of ["derez", "fully_broken_ice"]) roles.add(role);
    if (runnerUtility === "base_memory_equals_grip_count")
      for (const role of ["memory", "setup"]) roles.add(role);
    if (runnerUtility === "trace_attempts_auto_success_add_tag")
      for (const role of ["economy", "tag_self", "trace"]) roles.add(role);
    if (runnerUtility === "first_prep_credit_gain_bonus") roles.add("economy");
    const runnerEvent = engine.runnerEventLongtail?.kind;
    if (runnerEvent === "trash_grip_search_stack_to_grip_equal_count")
      for (const role of ["stack_search", "setup"]) roles.add(role);
    if (runnerEvent === "runner_corruption_agenda_point_transfer")
      for (const role of [
        "agenda_steal_followup",
        "high_risk_economy",
        "tag_self",
      ])
        roles.add(role);
    if (runnerEvent === "do_the_drine_unpreventable_core_damage_for_credits")
      for (const role of [
        "brain_damage_economy",
        "high_risk_economy",
        "choice",
      ])
        roles.add(role);
    if (runnerEvent === "three_dice_gain_credits")
      for (const role of ["economy", "deterministic_random"]) roles.add(role);
    if (runnerEvent === "library_search_run")
      for (const role of [
        "multiaccess",
        "run_event",
        "hq_pressure",
        "rd_pressure",
      ])
        roles.add(role);
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some((effect) => effect.kind === "make_run"),
      )
    ) {
      for (const ability of engine.abilities)
        for (const effect of ability.effects ?? []) {
          if (
            effect.kind !== "make_run" ||
            effect.successfulRunAccessReplacement === undefined
          )
            continue;
          roles.add("access_replacement");
          if (effect.target.kind === "central_server")
            roles.add(
              effect.target.server === "rd"
                ? "rd_pressure"
                : `${effect.target.server}_pressure`,
            );
          const replacement = effect.successfulRunAccessReplacement;
          if (replacement === "reveal_rd_until_agenda_store_in_hq")
            for (const role of ["rd_access_replacement", "agenda_pressure"])
              roles.add(role);
          if (
            replacement === "corp_lose_credits" ||
            replacement === "runner_spend_corp_lose_credits"
          )
            roles.add("corp_credit_denial");
          if (replacement === "private_look_top_rd") roles.add("topdeck_info");
          if (replacement === "archives_faceup_to_rd")
            roles.add("archives_recovery");
          if (replacement === "trash_rezzed_ice_on_fort_and_tag_runner")
            roles.add("ice_trash");
          if (replacement === "runner_gain_agenda_point")
            roles.add("agenda_pressure");
        }
      if (
        engine.abilities.some((ability) =>
          ability.effects?.some(
            (effect) =>
              effect.kind === "make_run" &&
              effect.corpRezCostSurcharge !== undefined,
          ),
        )
      )
        for (const role of ["rez_tax", "run_event"]) roles.add(role);
      roles.delete("run_pressure");
    }
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some((effect) => effect.kind === "remove_tags"),
      )
    )
      roles.add("tag_removal");
    if (engine.hardwareDeck === true) roles.add("memory");
    if (
      engine.restrictedHostedCreditSource?.usableFor.includes(
        "using_icebreaker_during_run",
      )
    ) {
      roles.add("run_support");
      roles.add("recurring_credit");
    }
    if (
      engine.restrictedHostedCreditSource?.usableFor.length === 1 &&
      engine.restrictedHostedCreditSource.usableFor[0] === "increase_link"
    )
      for (const role of entry.facts.subtypes.includes("connection")
        ? ["connection", "economy", "link"]
        : ["link"])
        roles.add(role);
    if (
      engine.restrictedHostedCreditSource?.usableFor.includes("play_events")
    ) {
      roles.add("economy");
      roles.add("event_credit_host");
    }
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some((effect) => effect.kind === "private_look"),
      )
    )
      for (const role of [
        "resource",
        engine.abilities.some((ability) =>
          ability.effects?.some(
            (effect) => effect.kind === "private_look" && effect.zone === "hq",
          ),
        )
          ? "hq_access"
          : "rd_run_reward",
      ])
        roles.add(role);
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some(
          (effect) => effect.kind === "transfer_hosted_credits",
        ),
      )
    )
      for (const role of ["asset", "economy", "hosting"]) roles.add(role);
  }
  if (entry.facts.side === "corp" && cardType !== "identity")
    roles.add(cardType);
  if (
    cardType === "ice" &&
    engine.printedSubroutines?.some(
      (r) => r.kind === "end_the_run_and_runner_forgoes_next_action",
    )
  )
    roles.add("etr_ice");
  return [...roles];
}

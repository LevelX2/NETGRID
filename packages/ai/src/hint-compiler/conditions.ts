import {
  type listPlanningCardsWithFacts,
  KNOWN_PLANNING_TACTIC_USES,
  type PlanningInterpretation,
} from "@netgrid/cards/planning";
import type { AiCardHint } from "../ai-hint-contracts";
import { usesClosedExtendedMechanicalProfile } from "./mechanics";
import { additionalClickAmount, closedPlanningValue } from "./values";

export function deriveConditions(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): NonNullable<AiCardHint["conditions"]> {
  const engine = entry.planning.engine;
  const conditions: NonNullable<AiCardHint["conditions"]> = [];
  if (
    engine.runEncounterInterventions?.some(
      (effect) => effect.kind === "paid_break_prevention_trace",
    )
  )
    conditions.push(
      { kind: "requires_encounter" },
      { kind: "requires_trace_success" },
    );

  if (
    engine.abilities?.some(
      (ability) => ability.condition?.kind === "source_has_hosted_credits",
    )
  )
    conditions.push({ kind: "requires_installed_resource" });
  if (
    engine.abilities?.some(
      (ability) => ability.condition?.kind === "runner_is_tagged",
    )
  )
    conditions.push({ kind: "requires_runner_tagged" });
  if (
    engine.abilities?.some((ability) =>
      ability.effects.some(
        (effect) =>
          effect.kind === "gain_runner_credits_per_last_corp_score" &&
          effect.requiresSubtype === "asset",
      ),
    )
  )
    conditions.push({ kind: "requires_corp_scored_asset_agenda_last_turn" });
  if (engine.lifecycle?.start_of_runner_turn !== undefined)
    conditions.push({ kind: "requires_start_of_turn" });
  if (engine.corpUtility?.kind === "return_installed_runner_title_copies")
    conditions.push(
      { kind: "requires_multiple_runner_tags" },
      { kind: "requires_runner_attempted_multiple_runs_this_game" },
    );
  if (engine.scoredAgenda !== undefined)
    conditions.push(
      { kind: "requires_score_window" },
      { kind: "requires_scored_agenda" },
    );
  for (const access of engine.accessEffects ?? []) {
    conditions.push({ kind: "requires_accessed_card" });
    if (access.effects.some((effect) => effect.kind === "trace"))
      conditions.push({ kind: "requires_trace_success" });
    if (
      access.effects.some(
        (effect) =>
          effect.kind === "damage_from_source_advancement_counters" ||
          (effect.kind === "trash_installed_runner_cards" &&
            typeof effect.amount === "object" &&
            effect.amount.kind === "source_advancement_counter_count"),
      )
    )
      conditions.push({ kind: "requires_advancement_counter" });
    if (access.sourceZones.includes("rd"))
      conditions.push({ kind: "requires_rnd_top" });
  }
  if (
    engine.modifiers?.some((modifier) =>
      [
        "install_cost",
        "rez_cost",
        "ice_strength",
        "additional_subroutine",
        "break_subroutine_cost",
        "break_ability_use_cost",
      ].includes(modifier.kind),
    )
  )
    conditions.push({ kind: "requires_installed_ice" });
  if ((engine.printedSubroutines?.length ?? 0) > 0)
    conditions.push(
      { kind: "requires_encounter" },
      { kind: "requires_unbroken_subroutine" },
    );
  if (usesClosedExtendedMechanicalProfile(entry)) {
    if (
      engine.abilities?.some(
        (ability) =>
          ability.kind === "activated" && ability.timing === "corp_during_run",
      )
    )
      conditions.push({ kind: "requires_during_run" });
    if (engine.scoredAgenda?.kind === "corp_start_turn_mandatory_draw")
      conditions.push({ kind: "requires_start_of_turn" });
    if (engine.agendaAccessReplacement?.kind === "install_as_runner_program")
      conditions.push({ kind: "requires_accessed_card" });
    if (
      engine.printedSubroutines?.some(
        (subroutine) => subroutine.kind === "trace",
      )
    )
      conditions.push({ kind: "requires_trace_success" });
    if (
      engine.printedSubroutines?.some(
        (subroutine) => subroutine.kind === "prohibit_break_next_ice",
      )
    )
      conditions.push({ kind: "requires_remaining_ice" });
    if (
      engine.printedSubroutines?.some(
        (subroutine) => subroutine.kind === "trash_program",
      )
    )
      conditions.push({ kind: "requires_installed_program" });
    for (const subroutine of engine.printedSubroutines ?? [])
      if (subroutine.kind === "deflect_run") {
        conditions.push({ kind: "requires_rezzed_ice" });
        if (subroutine.cost !== undefined)
          conditions.push({ kind: "requires_corp_credits_threshold" });
        if (subroutine.target === "any_data_fort")
          conditions.push({ kind: "requires_remote_server" });
        if (subroutine.target === "subsidiary_data_fort")
          conditions.push({ kind: "requires_remote_server" });
      }
    if (engine.fortRunWindows !== undefined)
      conditions.push({ kind: "requires_installed_ice" });
    const corpUtilityKind = engine.corpUtility?.kind;
    if (corpUtilityKind === "runner_memory_limit_modifier_until_end_of_turn")
      conditions.push({ kind: "requires_runner_tagged" });
    if (corpUtilityKind === "corp_archives_to_hq")
      conditions.push({ kind: "requires_archives_card" });
    if (corpUtilityKind === "corp_start_turn_tag_roll_per_runner_run_last_turn")
      conditions.push({ kind: "requires_start_of_turn" });
    if (corpUtilityKind === "run_start_lose_runner_credits_per_tag")
      conditions.push(
        { kind: "requires_during_run" },
        { kind: "requires_runner_tagged" },
      );
    if (engine.successfulRunFollowups !== undefined)
      conditions.push({ kind: "requires_successful_run" });
    if (
      engine.modifiers?.some(
        (modifier) =>
          modifier.kind === "break_subroutine_cost" ||
          modifier.kind === "break_ability_use_cost",
      )
    )
      conditions.push({ kind: "requires_during_run" });
    if (
      engine.abilities?.some((ability) =>
        ability.effects?.some(
          (effect) =>
            effect.kind === "double_chosen_ice_strength_until_end_of_turn",
        ),
      )
    )
      conditions.push(
        { kind: "requires_installed_ice" },
        { kind: "requires_corp_credits_threshold" },
      );
    for (const access of engine.accessEffects ?? [])
      if (access.condition?.kind === "runner_tags_at_least")
        conditions.push({ kind: "requires_runner_tagged" });
      else if (
        access.effects.some(
          (effect) =>
            effect.kind === "trash_installed_runner_cards" &&
            typeof effect.amount === "object" &&
            effect.amount.kind === "source_advancement_counter_count",
        )
      )
        conditions.push({ kind: "requires_advancement_counter" });
      else if (
        access.effects.some(
          (effect) =>
            effect.kind ===
            "trash_other_corp_installed_cards_in_source_server_and_damage_runner",
        )
      )
        conditions.push({ kind: "requires_remote_server" });
    const breaker = engine.icebreakerAbilities?.find(
      (ability) => ability.kind === "break_subroutine",
    );
    if (
      breaker?.kind === "break_subroutine" &&
      (breaker.special !== undefined ||
        breaker.onUse?.some(
          (effect) => effect.kind === "reset_source_counter_on_fort_change",
        ) ||
        breaker.onSuccessfulBreak?.some(
          (effect) => effect.kind === "mark_run_end_source_counter_award",
        ))
    )
      conditions.push(
        { kind: "requires_during_run" },
        { kind: "requires_encounter" },
      );
    if (
      engine.icebreakerAbilities?.some(
        (ability) =>
          ability.kind === "increase_strength" &&
          ability.duration === "current_turn",
      )
    )
      conditions.push({ kind: "requires_during_run" });
    const runnerUtilityKind = engine.runnerUtilityLongtail?.kind;
    if (runnerUtilityKind === "hq_access_expose_all_installed_corp_cards")
      conditions.push(
        { kind: "requires_hq_pressure" },
        { kind: "requires_accessed_card" },
      );
    if (runnerUtilityKind === "derez_fully_broken_passed_ice")
      conditions.push(
        { kind: "requires_encounter" },
        { kind: "requires_rezzed_ice" },
      );
    if (runnerUtilityKind === "trace_attempts_auto_success_add_tag")
      conditions.push({ kind: "requires_trace_attempt" });
    if (runnerUtilityKind === "first_prep_credit_gain_bonus")
      conditions.push({ kind: "requires_runner_action" });
    if (runnerUtilityKind === "base_memory_equals_grip_count")
      conditions.push({ kind: "requires_runner_draw" });
    const runnerEventKind = engine.runnerEventLongtail?.kind;
    if (runnerEventKind === "trash_grip_search_stack_to_grip_equal_count")
      conditions.push(
        { kind: "requires_grip_card" },
        { kind: "requires_stack_search" },
      );
    if (runnerEventKind === "runner_corruption_agenda_point_transfer")
      conditions.push({ kind: "requires_stolen_agenda_last_turn" });
    if (
      runnerEventKind === "do_the_drine_unpreventable_core_damage_for_credits"
    )
      conditions.push(
        { kind: "requires_runner_action" },
        { kind: "requires_brain_damage" },
      );
    if (runnerEventKind === "three_dice_gain_credits")
      conditions.push({ kind: "requires_runner_action" });
    if (runnerEventKind === "library_search_run")
      conditions.push({ kind: "requires_successful_run" });
    if (
      engine.abilities?.some(
        (ability) => additionalClickAmount(ability.costs) === 1,
      )
    )
      conditions.push({ kind: "requires_runner_action" });
    for (const ability of engine.abilities ?? [])
      for (const effect of ability.effects ?? []) {
        if (
          effect.kind === "make_run" &&
          effect.successfulRunAccessReplacement
        ) {
          if (effect.target.kind === "central_server") {
            if (effect.target.server === "rd")
              conditions.push({ kind: "requires_rnd_pressure" });
            if (effect.target.server === "hq")
              conditions.push({ kind: "requires_hq_pressure" });
          }
          conditions.push({ kind: "requires_successful_run" });
        }
        if (effect.kind === "make_run" && effect.corpRezCostSurcharge)
          conditions.push({ kind: "requires_during_run" });
        if (effect.kind === "private_look") {
          conditions.push({ kind: "requires_runner_action" });
          if (effect.zone === "hq")
            conditions.push({ kind: "requires_hq_pressure" });
          if (effect.zone === "rd")
            conditions.push({ kind: "requires_rnd_pressure" });
        }
      }
    if (engine.damagePreventionSources !== undefined)
      conditions.push({ kind: "requires_damage" });
    if (engine.tagPreventionSources !== undefined)
      conditions.push({ kind: "requires_prevention_window" });
    if (
      engine.damagePreventionSources?.some(
        ({ cost }) => cost.kind === "trash_connection_and_tap_source",
      )
    )
      conditions.push({ kind: "requires_installed_connection" });
    if (
      engine.runnerUtilityLongtail?.kind === "start_turn_random_effect_table" ||
      engine.runnerUtilityLongtail?.kind ===
        "optional_start_turn_hardware_credit_roll"
    )
      conditions.push({ kind: "requires_start_of_turn" });
  }
  return uniqueConditions(conditions);
}

export function uniqueConditions(
  conditions: NonNullable<AiCardHint["conditions"]>,
): NonNullable<AiCardHint["conditions"]> {
  const seen = new Set<string>();
  return conditions.filter((condition) =>
    seen.has(condition.kind) ? false : (seen.add(condition.kind), true),
  );
}

export function deriveActionTacticSignals(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
  effects: NonNullable<AiCardHint["effects"]>,
): string[] {
  const signals = new Set<string>();
  for (const effect of effects) {
    signals.add(`effect:${effect.kind}`);
    signals.add(`effect_scope:${effect.scope}`);
    signals.add(`effect_timing:${effect.timing}`);
    if (effect.kind === "multiaccess")
      signals.add(
        effect.scope === "hq"
          ? "access.hq_multiaccess"
          : "access.rnd_multiaccess",
      );
    if (
      effect.kind === "scored_agenda_action" &&
      effect.target === "runner.agenda_point_conversion"
    )
      signals.add("runner.agenda_point_conversion");
    if (effect.kind === "scored_agenda_action" && effect.scope === "score_area")
      signals.add("corp.score_progress");
    if (
      effect.kind === "action_penalty" &&
      effect.target === "corp_ice.runner_action_loss"
    )
      signals.add("corp_ice.runner_action_loss");
  }
  if (usesClosedExtendedMechanicalProfile(entry)) {
    for (const effect of effects) {
      if (effect.kind === "scored_agenda_action")
        signals.add("corp.score_progress");
      if (
        effect.kind === "access_replacement" ||
        effect.kind === "access_punish" ||
        effect.kind === "ambush" ||
        effect.kind === "hq_info" ||
        effect.kind === "topdeck_info" ||
        effect.kind === "multiaccess" ||
        effect.timing === "on_access"
      )
        signals.add("access.payoff");
      if (effect.kind === "access_punish")
        signals.add("access.corp_access_punish");
      if (effect.kind === "ambush") signals.add("access.corp_ambush");
      if (effect.kind === "trace") signals.add("trace.source");
      if (effect.kind === "program_trash")
        signals.add("target.runner_program_trash");
      if (effect.kind === "hardware_trash")
        signals.add("target.runner_hardware_trash");
      if (effect.kind === "tag_source" || effect.kind === "tag")
        signals.add("tag.source");
      if (effect.kind === "multiaccess")
        signals.add(
          effect.scope === "hq"
            ? "access.hq_multiaccess"
            : "access.rnd_multiaccess",
        );
      if (effect.kind === "search") signals.add("setup.search");
      if (
        effect.kind === "tag_prevention" ||
        effect.kind === "net_damage_prevention" ||
        effect.kind === "brain_damage_prevention"
      )
        signals.add("survival.defense");
    }
    if (entry.planning.engine.printedSubroutines !== undefined)
      signals.add("corp.ice_protection");
  }
  for (const annotation of allPlanningAnnotations(entry)) {
    if (annotation.kind === "tactic_interpretation")
      signals.add(
        closedPlanningValue(
          annotation.use,
          KNOWN_PLANNING_TACTIC_USES,
          "tactic_use",
        ),
      );
    if (annotation.kind === "remote_role")
      signals.add(`remote_role:${annotation.role}`);
  }
  return [...signals].sort();
}

export function allPlanningAnnotations(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): PlanningInterpretation[] {
  return [
    ...(entry.planning.planningAnnotations?.card ?? []),
    ...(entry.planning.planningAnnotations?.capabilities ?? []).flatMap(
      (capability) => capability.annotations,
    ),
  ];
}

import type { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import type { AiCardHint } from "../ai-hint-contracts";
import {
  usesClosedExtendedMechanicalProfile,
  isSelfOnlyIceStrengthModifier,
  hintDamageResource,
  accessDamageAmbushSignal,
  closedCurrentRunAdditionalAccess,
} from "./mechanics";
import { requiredFiniteNumber } from "./values";
import type { PlanningEntry } from "./types";
import { creditGainHintAmount } from "./credit-gain";
import { runRezSurchargeHint } from "./run-rez-surcharge";
import { runnerRestrictedRunCreditProfileFromPlanningCard } from "../runtime/runner-canonical-card-facts";

type PrintedSubroutine = NonNullable<
  PlanningEntry["planning"]["engine"]["printedSubroutines"]
>[number];

function addCorpPaidRunSubroutineEffect(
  effects: NonNullable<AiCardHint["effects"]>,
  subroutine: PrintedSubroutine,
): void {
  if (
    subroutine.kind !== "corp_pay_to_end_run" &&
    subroutine.kind !== "corp_pay_to_redirect_or_jack_out"
  )
    return;
  const endRun = subroutine.kind === "corp_pay_to_end_run";
  effects.push({
    kind: endRun ? "etr" : "future_run_effect",
    scope: "run_path",
    timing: "encounter_resolution",
    target: endRun ? "corp_ice.conditional_end_run" : "run.corp_redirect",
    resource: "credits",
    amount: subroutine.amount,
    finite: true,
  });
}

function addBadPublicityDefenseEffect(
  effects: NonNullable<AiCardHint["effects"]>,
  engine: PlanningEntry["planning"]["engine"],
): void {
  if (!engine.corpBadPublicityDefense) return;
  effects.push({
    kind: "prevention_replacement",
    scope: "corp",
    timing: "persistent",
    target: "bad_publicity.prevent_runner_award",
    amount: engine.corpBadPublicityDefense.preventedPoints,
    repeatable: true,
  });
}

export function deriveHintEffects(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): NonNullable<AiCardHint["effects"]> {
  const engine = entry.planning.engine;
  if (
    engine.scoredAgenda?.kind ===
    "paid_rd_search_with_persistent_hand_size_cost"
  ) {
    const rule = engine.scoredAgenda;
    return [
      {
        kind: "search",
        scope: "rnd",
        timing: "payment_window",
        target: "paid_rd_search_to_hq",
        amount: 1,
      },
      {
        kind: "zone_shuffle",
        scope: "rnd",
        timing: "payment_window",
        target: "shuffle_rd_after_private_tutor",
      },
      {
        kind: "discard",
        scope: "hq",
        timing: "payment_window",
        target: "random_hq_discard_cost",
        amount: rule.randomHqDiscardCount,
      },
      {
        kind: "hand_size_modifier",
        scope: "corp",
        timing: "persistent",
        target: "persistent_hand_limit_cost",
        amount: -rule.handSizeReduction,
      },
      {
        kind: "scored_agenda_action",
        scope: "corp",
        timing: "action",
        target: "rd_search_click_alternative_credit_cost",
        resource: "credits",
        amount: rule.baseCreditCost,
      },
      {
        kind: "scored_agenda_action",
        scope: "corp",
        timing: "payment_window",
        target: "rd_search_all_credit_alternative_cost",
        resource: "credits",
        amount: rule.baseCreditCost + rule.alternativeCreditCost,
      },
      {
        kind: "scored_agenda_action",
        scope: "score_area",
        timing: "payment_window",
        target: "rd_search_agenda_point_cost",
        amount: rule.agendaPointCost,
      },
    ];
  }

  const countertraceEffects: NonNullable<AiCardHint["effects"]> = [];
  for (const effect of engine.runEncounterInterventions ?? []) {
    if (effect.kind !== "paid_break_prevention_trace") continue;
    countertraceEffects.push(
      {
        kind: "trace",
        scope: "runner",
        timing: "during_ice_encounter",
        amountKind: "dynamic",
        target: "paid_break_prevention_trace",
      },
      {
        kind: "run_tax",
        scope: "runner",
        timing: "trace_success",
        resource: "credits",
        amount: effect.retryAdditionalCreditCost,
        target: "prevented_subroutine_retry",
      },
      {
        kind: "ice_trash",
        scope: "ice",
        timing: "encounter_resolution",
        amount: 1,
        target: "trace_success_encountered_ice",
      },
      {
        kind: "action_penalty",
        scope: "corp",
        timing: "encounter_resolution",
        amount: effect.corpActionDebt,
        target: "trace_success_next_corp_action",
      },
    );
  }
  if (engine.runnerDamageDeferral) {
    const { damageType, incomingController, timing } =
      engine.runnerDamageDeferral;
    countertraceEffects.push(
      {
        kind: "global_modifier",
        scope: "runner",
        timing: "prevention_window",
        resource: hintDamageResource(damageType),
        amountKind: "dynamic",
        target: `defer_preventable_${incomingController}_damage_after_prevention`,
        repeatable: true,
      },
      {
        kind: "damage",
        scope: "runner",
        timing,
        resource: hintDamageResource(damageType),
        amountKind: "dynamic",
        target: "repay_accumulated_runner_damage_from_own_source",
      },
    );
  }
  if (engine.modifiers?.some((m) => m.kind === "runner_mandatory_run_action"))
    countertraceEffects.push({
      kind: "extra_action",
      scope: "runner",
      timing: "start_of_turn",
      resource: "actions",
      amount: 1,
      target: "mandatory_run_only_action",
      repeatable: true,
    });
  if (
    engine.modifiers?.some(
      (m) =>
        m.kind === "runner_corp_trash_prohibition" && m.accessOnly === true,
    )
  )
    countertraceEffects.push({
      kind: "global_modifier",
      scope: "runner",
      timing: "during_run",
      target: "cannot_trash_corp_cards_actually_accessed",
      repeatable: true,
    });
  if (engine.corpUtility?.kind === "selective_virus_counter_removal") {
    const rule = engine.corpUtility;
    countertraceEffects.push(
      {
        kind: "global_modifier",
        scope: "runner",
        timing: "action",
        resource: "counters",
        amount: rule.maximum,
        target: "remove_up_to_individual_virus_counters",
      },
      {
        kind: "global_modifier",
        scope: "corp",
        timing: "start_of_turn",
        resource: "credits",
        amount: rule.turnStartCredits,
        target: "optional_virus_removal_without_action",
      },
    );
  }
  if (engine.corpUtility?.kind === "return_installed_runner_title_copies")
    countertraceEffects.push({
      kind: "return_installed_cards_to_grip",
      scope: "runner",
      timing: "action",
      amountKind: "dynamic",
      target: "all_installed_copies_of_one_eligible_title_if_multiple",
      resource: "cards",
    });
  if (engine.orderedRunnerProgramHost) {
    const host = engine.orderedRunnerProgramHost;
    countertraceEffects.push(
      {
        kind: "global_modifier",
        scope: "runner",
        timing: "persistent",
        target: "ordered_non_icebreaker_programs_only_top_in_play",
        repeatable: true,
      },
      {
        kind: "global_modifier",
        scope: "runner",
        timing: "start_of_turn",
        resource: "credits",
        amount: host.upkeepCredits,
        target: "retain_top_or_rotate_hosted_program",
      },
      {
        kind: "global_modifier",
        scope: "runner",
        timing: "action",
        resource: "credits",
        amount: host.rotateCredits,
        target: "rotate_top_program_to_bottom",
      },
    );
  }
  if (usesClosedExtendedMechanicalProfile(entry))
    return [...countertraceEffects, ...deriveClosedExtendedHintEffects(entry)];
  const effects: NonNullable<AiCardHint["effects"]> = countertraceEffects;
  if (engine.corpRootRezCreditOutcome !== undefined)
    effects.push({
      kind: "economy",
      scope: "corp",
      timing: "on_rez",
      amount: engine.corpRootRezCreditOutcome.effect.amount,
    });
  for (const ability of engine.abilities ?? [])
    for (const effect of ability.effects ?? []) {
      if (effect.kind === "gain_runner_credits_per_last_corp_score")
        effects.push({
          kind: "economy",
          scope: "runner",
          timing: "action",
          resource: "credits",
          target: "economy.burst_credit",
          amountKind: "dynamic",
          finite: true,
        });
      if (
        effect.kind === "trade_bad_publicity" &&
        effect.mode === "runner_gain_credits"
      )
        effects.push({
          kind: "economy",
          scope: "runner",
          timing: "action",
          resource: "credits",
          target: "economy.burst_credit",
          amountKind: "dynamic",
          finite: true,
        });
      if (
        effect.kind === "uninstall_programs_search_stack_install" ||
        effect.kind === "install_temporary_stack_connection"
      )
        effects.push({
          kind: "search",
          scope: "stack",
          timing: "action",
          resource: "cards",
          target:
            effect.kind === "uninstall_programs_search_stack_install"
              ? "program"
              : "connection",
          finite: true,
        });
      if (effect.kind === "gain_credits")
        effects.push({
          kind: "economy",
          scope:
            effect.recipient === "controller"
              ? entry.facts.side
              : effect.recipient,
          timing: "action",
          ...creditGainHintAmount(effect),
          finite: true,
        });
      if (effect.kind === "draw_cards")
        effects.push({
          kind: "draw",
          scope:
            effect.recipient === "controller"
              ? entry.facts.side
              : effect.recipient,
          timing: "action",
          resource: "cards",
          amount: effect.amount,
          finite: true,
        });
      if (
        effect.kind === "lose_credits" &&
        effect.recipient === "runner" &&
        ability.condition?.kind === "runner_is_tagged"
      )
        effects.push({
          kind: "tag_punish_payoff",
          scope: "runner",
          timing: "action",
          ...(effect.amount === undefined ? {} : { amount: effect.amount }),
          finite: true,
        });
    }
  if (
    entry.facts.type === "resource" &&
    entry.facts.subtypes.includes("connection")
  )
    effects.push({
      kind: "global_modifier",
      scope: "runner",
      timing: "persistent",
      target: "resource.connection",
    });
  for (const modifier of engine.modifiers ?? []) {
    if (modifier.kind === "rez_cost" && modifier.appliesTo.cardType === "ice")
      effects.push({
        kind: "rez_discount",
        scope: "ice",
        timing: "persistent",
        amount: modifier.amount,
        resource: "credits",
        ...(modifier.appliesTo.selectedSubtypeAsSource
          ? {
              conditional: true,
              target: "ice.source_installation_selected_subtype",
            }
          : modifier.appliesTo.noRezzedIceWithSamePrintedName
            ? {
                conditional: true,
                target: "ice.no_rezzed_copy_with_same_printed_name",
              }
            : {}),
      });
    if (
      modifier.kind === "ice_strength" &&
      entry.facts.side === "corp" &&
      !isSelfOnlyIceStrengthModifier(modifier)
    )
      effects.push({
        kind: "remote_protection",
        scope: "ice",
        timing: "persistent",
        amount: modifier.amount,
        resource: "strength",
      });
  }
  if (engine.icebreakerAbilities !== undefined)
    effects.push({ kind: "breaker", scope: "runner", timing: "persistent" });
  for (const access of engine.accessEffects ?? []) {
    for (const effect of access.effects) {
      if (effect.kind === "trace") {
        effects.push({
          kind: "trace",
          scope: "runner",
          timing: "on_access",
          target: "trace.source",
          finite: true,
        });
        for (const successEffect of effect.onSuccess) {
          if (successEffect.kind !== "add_tags") continue;
          effects.push({
            kind: "tag_source",
            scope: "runner",
            timing: "trace_success",
            resource: "tags",
            target: "tag.source",
            amount: successEffect.amount,
            finite: true,
          });
        }
      }
      if (
        effect.kind === "damage" ||
        effect.kind === "damage_with_runner_prevention_surcharge" ||
        effect.kind === "damage_from_source_advancement_counters"
      )
        effects.push({
          kind: "damage",
          scope: "runner",
          timing: "on_access",
          resource: hintDamageResource(effect.damageType),
          amount:
            effect.kind === "damage_from_source_advancement_counters"
              ? effect.minimumAmount
              : effect.amount,
          target: accessDamageAmbushSignal(effect.damageType),
        });
    }
  }
  for (const window of engine.fortRunWindows ?? [])
    if (window.kind === "server_run_start_restriction")
      effects.push({
        kind: "remote_tax",
        scope: "remote",
        timing: "during_run",
        target: "run.corp_server_lock",
      });
  for (const subroutine of engine.printedSubroutines ?? []) {
    addCorpPaidRunSubroutineEffect(effects, subroutine);
    if (subroutine.kind === "damage")
      effects.push({
        kind: "damage",
        scope: "runner",
        timing: "encounter_resolution",
        resource: hintDamageResource(subroutine.damageType),
        ...(typeof subroutine.amount === "number" &&
        subroutine.damagePerRunnerIcebreakerCounter === undefined
          ? { amount: subroutine.amount }
          : { amountKind: "dynamic" as const }),
        finite: true,
        target: `corp_ice.${subroutine.damageType}_damage`,
      });
    if (
      subroutine.kind === "end_the_run" ||
      (subroutine.kind === "damage" && subroutine.endRunAfterDamage === true)
    )
      effects.push({
        kind: "etr",
        scope: "run_path",
        timing: "encounter_resolution",
        target: "corp_ice.end_run",
      });
    if (subroutine.kind === "reduce_next_inner_ice_rez_cost")
      effects.push({
        kind: "rez_discount",
        scope: "ice",
        timing: "during_run",
        resource: "credits",
        amount: subroutine.amount,
        finite: true,
        target: "ice.bound_inner_next_approach",
      });
    if (subroutine.kind === "corp_gain_credit")
      effects.push({
        kind: "economy",
        scope: "corp",
        timing: "encounter_resolution",
        resource: "credits",
        amount: subroutine.amount,
        finite: true,
        target: "corp_ice.credit_gain",
      });
    if (subroutine.kind === "runner_lose_credits")
      effects.push({
        kind: "run_tax",
        scope: "runner",
        timing: "encounter_resolution",
        resource: "credits",
        amount: subroutine.amount,
        finite: true,
        target: "corp_ice.credit_loss",
      });
    if (subroutine.kind === "give_runner_tag")
      effects.push({
        kind: "tag_source",
        scope: "runner",
        timing: "encounter_resolution",
        amount: subroutine.amount,
        finite: true,
        target: "corp_ice.tag_source",
      });
  }
  if (engine.variableRez?.kind === "x_strength")
    effects.push({
      kind: "global_modifier",
      scope: "ice",
      timing: "on_rez",
      resource: "strength",
      target: "corp_ice.rez_paid_scaling",
    });
  if (
    engine.scoredAgenda?.kind ===
    "score_install_hq_cards_into_new_remote_then_rez"
  )
    effects.push(
      {
        kind: "economy",
        scope: "corp",
        timing: "when_scored",
        resource: "credits",
        amount: engine.scoredAgenda.temporaryCredits.amount,
      },
      { kind: "install", scope: "remote", timing: "when_scored" },
      { kind: "remote_build", scope: "remote", timing: "when_scored" },
      { kind: "rez", scope: "remote", timing: "when_scored" },
    );
  for (const ability of engine.abilities ?? [])
    for (const effect of ability.effects ?? []) {
      if (effect.kind === "choose_stack_or_trash_program_install")
        effects.push(
          {
            kind: "search",
            scope: "runner",
            timing: "action",
            target: "program_search",
          },
          {
            kind: "install",
            scope: "installed_card",
            timing: "action",
            target: "program",
            installCost: effect.installCost,
          },
          {
            kind: "install_discount",
            scope: "installed_card",
            timing: "action",
            target: "temporary_program_install",
          },
          {
            kind: "delayed_penalty",
            scope: "runner",
            timing: "runner_turn",
            target: "end_of_turn_bounce",
          },
        );
    }
  for (const lifecycle of engine.lifecycle?.end_of_runner_turn ?? [])
    for (const effect of lifecycle.effects ?? [])
      if (effect.kind === "gain_credits_per_runner_run_this_turn")
        effects.push({
          kind: "recurring_economy",
          scope: "runner",
          timing: "end_of_turn",
          resource: "credits",
          target: "economy.credit_per_runner_run_this_turn",
          amountKind: "dynamic",
          repeatable: true,
        });
      else if (
        lifecycle.mandatory &&
        lifecycle.condition?.kind === "runner_is_tagged" &&
        effect.kind === "trash_source" &&
        effect.preventable === false
      )
        effects.push({
          kind: "delayed_penalty",
          scope: "runner",
          timing: "end_of_turn",
          target: "risk.tagged_unpreventable_source_trash",
          finite: true,
        });
  for (const effect of engine.lifecycle?.on_install ?? [])
    if (effect.kind === "make_run") {
      effects.push({
        kind: "future_run_effect",
        scope: "runner",
        timing: "action",
        target: "required_run_after_install",
      });
    } else if (effect.kind === "gain_credits") {
      effects.push({
        kind: "economy",
        scope: "runner",
        timing: "persistent",
        target: "economy.high_risk_burst_credit",
      });
      effects.push({
        kind: "economy",
        scope: "runner",
        timing: "action",
        resource: "credits",
        ...creditGainHintAmount(effect),
      });
      effects.push({
        kind: "counter_economy",
        scope: "runner",
        timing: "action",
        resource: "credits",
      });
    }
  for (const entry of engine.lifecycle?.start_of_runner_turn ?? [])
    for (const effect of entry.effects) {
      if (effect.kind === "gain_credits")
        effects.push({
          kind: "economy",
          scope: "runner",
          timing: "start_of_turn",
          resource: "credits",
          target: "economy.turn_start_credit",
          ...creditGainHintAmount(effect),
          repeatable: true,
        });
      if (effect.kind === "lose_credits" && effect.amount !== undefined) {
        effects.push({
          kind: "economy",
          scope: "runner",
          timing: "persistent",
          target: "economy.turn_start_credit",
        });
        effects.push({
          kind: "delayed_penalty",
          scope: "runner",
          timing: "start_of_turn",
          resource: "credits",
          amount: effect.amount,
        });
      }
    }
  for (const entry of engine.lifecycle?.on_runner_run_start ?? [])
    if (entry.effects.some((effect) => effect.kind === "trash_source"))
      effects.push({
        kind: "delayed_penalty",
        scope: "runner",
        timing: "start_of_run",
        target: "risk.ends_on_run",
        finite: true,
      });
  for (const effect of engine.lifecycle?.on_leave_play ?? [])
    if (effect.kind === "pay_credits_or_lose_game") {
      effects.push(
        {
          kind: "delayed_penalty",
          scope: "runner",
          timing: "persistent",
          target: "risk.debt_loss_condition",
        },
        {
          kind: "delayed_penalty",
          scope: "runner",
          timing: "persistent",
          target: "risk.lose_game_debt",
        },
      );
      effects.push({
        kind: "delayed_penalty",
        scope: "runner",
        timing: "on_leave_play",
        resource: "credits",
        amount: effect.amount,
      });
    }
  return effects;
}

function deriveClosedExtendedHintEffects(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): NonNullable<AiCardHint["effects"]> {
  const engine = entry.planning.engine;
  const effects: NonNullable<AiCardHint["effects"]> = [];
  addBadPublicityDefenseEffect(effects, engine);
  const relativeDynamicDamage = engine.relativeIce?.dynamicDamageSubroutine;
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
  if (
    relativeDynamicDamage !== undefined &&
    !engine.printedSubroutines?.some(
      (subroutine) =>
        subroutine.kind === "damage" &&
        subroutine.capabilityKey ===
          relativeDynamicDamage.subroutineCapabilityKey,
    )
  )
    throw new Error("card_spec_unknown_relative_ice_dynamic_damage_binding");

  if (engine.scoredAgenda?.kind === "add_counters_on_score") {
    effects.push(
      {
        kind: "scored_agenda_action",
        scope: "score_area",
        timing: "when_scored",
        target: "score.action_counter_bank",
        finite: true,
      },
      {
        kind: "persistent_counter_effect",
        scope: "score_area",
        timing: "when_scored",
        resource: "counters",
        target: "score.action_counter_bank",
        amount: engine.scoredAgenda.amount,
        finite: true,
      },
    );
  }
  if (
    engine.scoredAgenda?.kind === "purge_runner_virus_counters_and_prevent_next"
  )
    effects.push(
      {
        kind: "persistent_counter_effect",
        scope: "runner",
        timing: "when_scored",
        resource: "counters",
        target: "virus.corp_counter_prevention",
        finite: true,
      },
      {
        kind: "prevention_replacement",
        scope: "corp",
        timing: "persistent",
        resource: "counters",
        target: "virus.corp_counter_prevention",
        amount: engine.scoredAgenda.preventCount,
        finite: true,
      },
    );
  if (engine.scoredAgenda?.kind === "corp_start_turn_mandatory_draw")
    effects.push(
      {
        kind: "draw",
        scope: "corp",
        timing: "start_of_turn",
        resource: "cards",
        target: "score.recurring_draw",
        amount: engine.scoredAgenda.drawCount,
        repeatable: true,
      },
      {
        kind: "draw",
        scope: "corp",
        timing: "start_of_turn",
        resource: "cards",
        target: "draw.corp_draw",
        amount: engine.scoredAgenda.drawCount,
        repeatable: true,
      },
    );
  if (engine.agendaAccessReplacement?.kind === "install_as_runner_program")
    effects.push(
      {
        kind: "access_replacement",
        scope: "accessed_card",
        timing: "on_access",
        resource: "cards",
        target: "access.runner_program_bounce",
        finite: true,
      },
      {
        kind: "install",
        scope: "runner",
        timing: "on_access",
        resource: "memory",
        target: "runner_installs_agenda_as_program",
        amount: engine.agendaAccessReplacement.memoryCost,
        finite: true,
      },
    );

  for (const ability of engine.abilities ?? []) {
    for (const effect of ability.effects ?? []) {
      if (effect.kind === "add_current_run_access_count") {
        const additionalAccess = closedCurrentRunAdditionalAccess(entry);
        if (!additionalAccess)
          throw new Error(
            "card_spec_unknown_current_run_additional_access_shape",
          );
        const accessSignalServer =
          additionalAccess.server === "rd" ? "rnd" : additionalAccess.server;
        effects.push({
          kind: "multiaccess",
          scope: accessSignalServer,
          timing: "persistent",
          resource: "cards",
          target: `access.${accessSignalServer}_hidden_multiaccess`,
          amount: additionalAccess.amount,
          finite: true,
        });
      }
      if (effect.kind === "end_run")
        effects.push({
          kind: "etr",
          scope: "run_path",
          timing: "during_run",
          target: "remap_counter_end_run",
          finite: true,
        });
      if (effect.kind === "score_source_as_agenda")
        effects.push({
          kind: "scored_agenda_action",
          scope: "score_area",
          timing: "action",
          target: "score.closeout_agenda",
          finite: true,
        });
      if (effect.kind === "double_chosen_ice_strength_until_end_of_turn")
        effects.push(
          {
            kind: "global_modifier",
            scope: "ice",
            timing: "during_run",
            resource: "strength",
            target: "double_chosen_ice_strength_until_end_of_turn",
            finite: true,
          },
          {
            kind: "remote_protection",
            scope: "remote",
            timing: "during_run",
            target: "remote.scoring_protection",
            finite: true,
          },
        );
      if (effect.kind === "gain_credits")
        effects.push({
          kind: "economy",
          scope:
            effect.recipient === "controller"
              ? entry.facts.side
              : effect.recipient,
          timing: "action",
          resource: "credits",
          target: "burst_credit",
          ...creditGainHintAmount(effect),
          finite: true,
        });
      if (effect.kind === "draw_cards")
        effects.push({
          kind: "draw",
          scope:
            effect.recipient === "controller"
              ? entry.facts.side
              : effect.recipient,
          timing: "action",
          resource: "cards",
          target: "draw",
          amount: effect.amount,
          finite: true,
        });
      if (effect.kind === "remove_tags")
        effects.push({
          kind: "tag_prevention",
          scope: "runner",
          timing: "action",
          resource: "tags",
          target: "remove_tags",
          finite: true,
          ...(effect.mode === "all"
            ? {}
            : {
                amount: requiredFiniteNumber(
                  effect.amount,
                  "remove_tags.amount",
                ),
              }),
        });
      if (effect.kind === "avoid_next_tag")
        effects.push({
          kind: "tag_prevention",
          scope: "runner",
          timing: "persistent",
          resource: "tags",
          target: "avoid_next_tag",
          amount: effect.amount,
          finite: true,
        });
      if (effect.kind === "make_run") {
        effects.push({
          kind: "future_run_effect",
          scope:
            effect.target.kind === "central_server"
              ? effect.target.server === "rd"
                ? "rnd"
                : effect.target.server
              : "runner",
          timing: "action",
          target:
            effect.target.kind === "central_server"
              ? `make_${effect.target.server === "rd" ? "rnd" : effect.target.server}_run`
              : "make_chosen_server_run",
          finite: true,
        });
        if (effect.successfulRunAccessReplacement !== undefined) {
          const replacement = effect.successfulRunAccessReplacement;
          const replacementScope =
            effect.target.kind === "central_server"
              ? effect.target.server === "rd"
                ? "rnd"
                : effect.target.server
              : "server";
          effects.push({
            kind: "access_replacement",
            scope: replacementScope,
            timing: "successful_run",
            target: replacement,
            finite: true,
          });
          if (replacement === "successful_run_counter_sabotage")
            effects.push(
              {
                kind: "persistent_counter_effect",
                scope: "server",
                timing: "successful_run",
                resource: "counters",
                target: "paid_rezzed_ice_counter_removal",
                finite: true,
              },
              {
                kind: "persistent_counter_effect",
                scope: "server",
                timing: "successful_run",
                resource: "counters",
                target: "corp_chosen_advancement_movement_or_paid_removal",
                finite: true,
              },
            );
          if (replacement === "reveal_rd_until_agenda_store_in_hq")
            effects.push({
              kind: "topdeck_info",
              scope: "rnd",
              timing: "successful_run",
              resource: "cards",
              target: "reveal_until_agenda",
              finite: true,
            });
          if (replacement === "private_look_top_rd")
            effects.push({
              kind: "topdeck_info",
              scope: "rnd",
              timing: "successful_run",
              resource: "cards",
              target: "private_look_top_rd",
              amount: requiredFiniteNumber(
                effect.successfulRunPrivateLookCount,
                "successfulRunPrivateLookCount",
              ),
              finite: true,
            });
          if (replacement === "corp_lose_credits")
            effects.push({
              kind: "economy",
              scope: "corp",
              timing: "successful_run",
              resource: "credits",
              target: "economy.corp_credit_loss",
              amount: requiredFiniteNumber(
                effect.successfulRunCreditLoss,
                "successfulRunCreditLoss",
              ),
              finite: true,
            });
          if (replacement === "archives_faceup_to_rd")
            effects.push({
              kind: "card_recovery",
              scope: "archives",
              timing: "successful_run",
              resource: "cards",
              target: "archives_faceup_to_rd",
              amount: requiredFiniteNumber(
                effect.successfulRunArchivesMoveCount,
                "successfulRunArchivesMoveCount",
              ),
              finite: true,
            });
          if (replacement === "trash_rezzed_ice_on_fort_and_tag_runner")
            effects.push({
              kind: "ice_trash",
              scope: "fort",
              timing: "successful_run",
              target: "trash_rezzed_ice_on_fort",
              finite: true,
            });
          if (replacement === "runner_gain_agenda_point")
            effects.push({
              kind: "scored_agenda_action",
              scope: "runner",
              timing: "successful_run",
              resource: "agenda_points",
              target: "runner_gain_agenda_point",
              amount: 1,
              finite: true,
            });
        }
        if (effect.corpRezCostSurcharge !== undefined)
          effects.push(runRezSurchargeHint(effect.corpRezCostSurcharge));
      }
      if (effect.kind === "transfer_hosted_credits")
        effects.push({
          kind:
            effect.direction === "controller_to_source"
              ? "finite_economy_pool"
              : "economy",
          scope: "corp",
          timing: "action",
          target:
            effect.direction === "controller_to_source"
              ? "economy.corp_charge_bank"
              : "economy.corp_action_charged_bank",
        });
    }
  }

  if (engine.iceEncounter?.kind === "roll_paid_rez_value_dice_to_end_run")
    effects.push({
      kind: "etr",
      scope: "run_path",
      timing: "encounter",
      target: "corp_ice.random_encounter_end_run",
      amountKind: "dynamic",
    });
  if (
    engine.iceEncounter?.kind ===
    "installed_card_count_strength_and_subroutines"
  )
    effects.push({
      kind: "etr",
      scope: "run_path",
      timing: "encounter_resolution",
      target: "corp_ice.end_run",
      amountKind: "dynamic",
    });
  for (const subroutine of engine.printedSubroutines ?? []) {
    const isRelativeDynamicDamage =
      subroutine.kind === "damage" &&
      engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
      relativeDynamicDamage?.subroutineCapabilityKey ===
        subroutine.capabilityKey;
    if (subroutine.kind === "damage") {
      if (isRelativeDynamicDamage && relativeDynamicDamage !== undefined)
        if (relativeDynamicDamage.amountPerCount <= 0)
          throw new Error(
            "card_spec_unknown_relative_ice_dynamic_damage_shape",
          );
        else
          effects.push({
            kind: "damage",
            scope: "runner",
            timing: "encounter_resolution",
            resource: hintDamageResource(subroutine.damageType),
            target: "corp_ice.outer_ice_scaling",
            amount: relativeDynamicDamage.amountPerCount,
          });
      else {
        if (typeof subroutine.amount !== "number")
          throw new Error(
            "card_spec_unknown_relative_ice_dynamic_damage_binding",
          );
        effects.push({
          kind: "damage",
          scope: "runner",
          timing: "encounter",
          resource: "damage",
          target: `corp_ice.${subroutine.damageType}_damage`,
          amount: subroutine.amount,
          finite: true,
        });
      }
    }
    if (subroutine.kind === "next_encounter_unless_fully_break_damage")
      effects.push(
        {
          kind: "future_encounter_effect",
          scope: "runner",
          timing: "encounter",
          resource: hintDamageResource(subroutine.damageType),
          target: "next_encounter_unless_fully_break_damage",
          amount: subroutine.amount,
          finite: true,
        },
        {
          kind: "damage",
          scope: "runner",
          timing: "encounter",
          resource: hintDamageResource(subroutine.damageType),
          target: `damage.${subroutine.damageType}`,
          amount: subroutine.amount,
          finite: true,
        },
      );
    if (subroutine.kind === "random_damage")
      effects.push({
        kind: "damage",
        scope: "runner",
        timing: "encounter",
        resource:
          subroutine.damageType === "brain"
            ? "damage"
            : hintDamageResource(subroutine.damageType),
        target:
          subroutine.damageType === "brain"
            ? "corp_ice.brain_damage"
            : "damage.net",
        amount: subroutine.amount,
        finite: true,
      });
    if (subroutine.kind === "trace") {
      if (subroutine === variableRunLockTrace)
        effects.push(
          {
            kind: "trace",
            scope: "trace",
            timing: "encounter_resolution",
            target: "corp_ice.trace_source",
          },
          {
            kind: "etr",
            scope: "run_path",
            timing: "trace_success",
            target: "corp_ice.conditional_end_run",
          },
          {
            kind: "run_lock",
            scope: "runner",
            timing: "trace_success",
            resource: "actions",
            target: "corp_ice.run_lock",
          },
        );
      else
        effects.push({
          kind: "trace",
          scope: "runner",
          timing: "encounter",
          target: "trace.source",
          finite: true,
        });
    }
    if (subroutine.kind === "end_the_run")
      effects.push({
        kind: "etr",
        scope: "run_path",
        timing:
          engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
          relativeDynamicDamage !== undefined
            ? "encounter_resolution"
            : "encounter",
        target: "corp_ice.end_run",
        ...(relativeDynamicDamage === undefined ? { finite: true } : {}),
      });
    addCorpPaidRunSubroutineEffect(effects, subroutine);
    if (subroutine.kind === "prohibit_break_next_ice")
      effects.push({
        kind: "future_encounter_effect",
        scope: "run_path",
        timing: "encounter",
        target: "corp_ice.next_ice_break_lock",
        finite: true,
      });
    if (subroutine.kind === "run_duration_cannot_jack_out")
      effects.push({
        kind: "run_lock",
        scope: "run_path",
        timing: "encounter",
        target: "corp_ice.jack_out_lock",
        finite: true,
      });
    if (
      subroutine.kind === "add_icebreaker_counter_if_runner_icebreaker_counter"
    ) {
      effects.push({
        kind: "persistent_counter_effect",
        scope: "installed_program",
        timing: "encounter",
        resource: "counters",
        target: "corp_ice.icebreaker_rip_counter",
        amount: subroutine.amount,
        finite: true,
      });
    }
    if (subroutine.kind === "add_icebreaker_strength_penalty") {
      if (!Number.isSafeInteger(subroutine.amount) || subroutine.amount <= 0)
        throw Error("card_spec_invalid_icebreaker_strength_penalty_amount");
      effects.push({
        kind: "persistent_counter_effect",
        scope: "installed_program",
        timing: "encounter",
        resource: "strength",
        target: "corp_ice.icebreaker_strength_penalty",
        amount: subroutine.amount,
        finite: true,
      });
    }
    if (subroutine.kind === "trash_program")
      effects.push({
        kind: "program_trash",
        scope: "installed_program",
        timing: "encounter",
        target: "corp_ice.program_trash",
        finite: true,
      });
    if (subroutine.kind === "deflect_run")
      effects.push({
        kind: "run_lock",
        scope: "run_path",
        timing: "encounter",
        target: "run.corp_redirect",
        ...(subroutine.cost === undefined
          ? {}
          : { resource: "credits", amount: subroutine.cost.amount }),
        finite: true,
      });
    if (subroutine.kind === "end_the_run_and_trash_source_at_end_of_turn")
      effects.push(
        {
          kind: "etr",
          scope: "run_path",
          timing: "encounter",
          target: "corp_ice.end_run",
          finite: true,
        },
        {
          kind: "delayed_penalty",
          scope: "corp",
          timing: "end_of_turn",
          resource: "cards",
          target: "trash_source_at_end_of_turn",
          finite: true,
        },
      );
  }
  if (
    (engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" ||
      engine.relativeIce?.kind ===
        "faceup_runner_controlled_programs_above_threshold") &&
    engine.relativeIce.strengthBonusPerCount !== undefined
  ) {
    if (engine.relativeIce.strengthBonusPerCount <= 0)
      throw new Error("card_spec_unknown_relative_ice_strength_shape");
    effects.push({
      kind: "global_modifier",
      scope: "ice",
      timing: "persistent",
      resource: "strength",
      target: "ice.strength_modifier",
    });
  }
  if (engine.variableRez?.kind === "x_strength")
    effects.push({
      kind: "global_modifier",
      scope: "ice",
      timing: "on_rez",
      resource: "strength",
      target: "corp_ice.rez_paid_scaling",
    });
  if (
    (engine.printedSubroutines ?? []).filter(
      (subroutine) =>
        subroutine.kind === "end_the_run" ||
        subroutine.kind === "end_the_run_and_trash_source_at_end_of_turn",
    ).length > 1
  ) {
    for (let index = effects.length - 1; index >= 0; index -= 1)
      if (
        effects[index]?.kind === "etr" &&
        effects[index]?.target === "corp_ice.end_run"
      )
        effects.splice(index, 1);
    effects.unshift({
      kind: "etr",
      scope: "run_path",
      timing: "encounter",
      target: "corp_ice.end_run",
      finite: true,
    });
    effects.splice(1, 0, {
      kind: "etr",
      scope: "run_path",
      timing: "encounter",
      target: "corp_ice.multi_end_run",
      finite: true,
    });
  }

  if (engine.selfRezCostModifiers !== undefined) {
    const rezDiscount = engine.selfRezCostModifiers.reduce(
      (total, modifier) => total + modifier.amount,
      0,
    );
    if (rezDiscount <= 0)
      throw new Error("card_spec_unknown_self_rez_cost_modifier_shape");
    effects.push({
      kind: "rez_discount",
      scope: "corp",
      timing: "during_run",
      resource: "credits",
      target: "noisy_icebreaker_self_rez_discount",
      amount: rezDiscount,
      finite: true,
    });
  }
  if (engine.runnerCounterEffects !== undefined) {
    for (const counter of engine.runnerCounterEffects) {
      if (counter.runStart !== undefined) {
        const amountPerCounter = requiredFiniteNumber(
          counter.runStart.amountPerCounter,
          "runner_counter_effect.run_start.amount_per_counter",
        );
        effects.push({
          kind: "persistent_counter_effect",
          scope: "runner",
          timing: "start_of_run",
          resource:
            counter.runStart.damageType === "brain"
              ? "brain_damage"
              : "net_damage",
          target: `runner_counter_${counter.counterType}_run_start_${counter.runStart.damageType}_damage`,
          amount: amountPerCounter,
          repeatable: true,
        });
      }
      if (counter.startOfRunnerTurn !== undefined) {
        const amountPerCounter = requiredFiniteNumber(
          counter.startOfRunnerTurn.amountPerCounter,
          "runner_counter_effect.start_of_runner_turn.amount_per_counter",
        );
        const consequence =
          counter.startOfRunnerTurn.kind === "add_tags" ? "tags" : "credits";
        effects.push({
          kind: "persistent_counter_effect",
          scope: "runner",
          timing: "start_of_turn",
          resource: consequence,
          target: `runner_counter_${counter.counterType}_start_of_runner_turn_${consequence}`,
          amount: amountPerCounter,
          repeatable: true,
        });
      }
      if (counter.removeCost !== undefined)
        effects.push({
          kind: "persistent_counter_effect",
          scope: "runner",
          timing: "action",
          resource: "counters",
          target: `runner_counter_${counter.counterType}_remove_for_${requiredFiniteNumber(
            counter.removeCost,
            "runner_counter_effect.remove_cost",
          )}_credits`,
          counterRemoval: {
            counterType: counter.counterType,
            credits: requiredFiniteNumber(
              counter.removeCost,
              "runner_counter_effect.remove_cost",
            ),
            clicks: 1,
            amount: 1,
          },
          amount: 1,
          repeatable: true,
        });
    }
  }
  for (const window of engine.fortRunWindows ?? [])
    if (window.kind === "move_self_to_outermost_position_on_other_fort")
      effects.push({
        kind: "future_encounter_effect",
        scope: "run_path",
        timing: "start_of_run",
        target: "move_self_to_outermost_position_on_other_fort",
        finite: true,
      });

  appendClosedCorpUtilityEffects(effects, engine.corpUtility);
  appendClosedAccessEffects(effects, engine.accessEffects);
  appendClosedBreakerEffects(effects, engine);
  appendClosedRunnerLongtailEffects(effects, engine);
  appendClosedHardwareEffects(effects, entry.planning);
  const seen = new Set<string>();
  return effects.filter((effect) => {
    const fingerprint = JSON.stringify(effect);
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
}

function appendClosedCorpUtilityEffects(
  effects: NonNullable<AiCardHint["effects"]>,
  utility: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"]["corpUtility"],
): void {
  if (utility?.kind === "pay_for_same_title_hq_install_then_rez")
    effects.push(
      {
        kind: "install",
        scope: "hq",
        timing: "action",
        target: "same_title_hq_copies_with_bound_full_payment",
        amount: utility.maximumCopies,
        amountKind: "dynamic",
        installCost: "normal",
        finite: true,
      },
      {
        kind: "rez",
        scope: "fort",
        timing: "action",
        target: "installed_same_title_hq_copies_with_bound_full_payment",
        amount: utility.maximumCopies,
        amountKind: "dynamic",
        finite: true,
      },
    );
  if (utility?.kind === "corp_sysop_root_support")
    effects.push(
      {
        kind: "install",
        scope: "hq",
        timing: "action",
        target: `sysop_from_hq`,
        amount: 1,
        finite: true,
        installCost: "normal",
      },
      {
        kind: "install",
        scope: "hq",
        timing: "start_of_run",
        target: `sysop_from_hq`,
        amount: 1,
        finite: true,
        installCost: "normal",
      },
      {
        kind: "rez",
        scope: "fort",
        timing: "start_of_run",
        target: `installed_sysop_from_hq`,
        amount: 1,
        finite: true,
      },
      {
        kind: "remote_protection",
        scope: "fort",
        timing: "action",
        target: `move_other_rezzed_sysop_then_optional_rez`,
        amount: 1,
        repeatable: true,
      },
    );
  if (utility?.kind === "draw_corp_cards_then_order_hq_on_rd")
    effects.push({
      kind: "draw",
      scope: "corp",
      timing: "action",
      resource: "cards",
      target: "draw.corp_draw",
      amount: utility.drawCount,
      finite: true,
    });
  if (utility?.kind === "install_hq_ice_innermost_without_install_costs")
    effects.push({
      kind: "install",
      scope: "fort",
      timing: "action",
      target: "ice",
      amount: 1,
      finite: true,
    });
  if (utility?.kind === "runner_memory_limit_modifier_until_end_of_turn")
    effects.push(
      {
        kind: "global_modifier",
        scope: "runner",
        timing: "action",
        resource: "memory",
        target: "runner_memory_limit_modifier_until_end_of_turn",
        amount: -utility.amount,
        finite: true,
      },
      {
        kind: "program_trash",
        scope: "installed_program",
        timing: "action",
        target: "memory_pressure_program_trash",
        finite: true,
      },
      {
        kind: "tag_punish_payoff",
        scope: "runner",
        timing: "action",
        resource: "memory",
        target: "memory_pressure",
        amount: utility.amount,
        finite: true,
      },
    );
  if (utility?.kind === "draw_corp_cards_then_shuffle_hq_card_into_rd")
    effects.push(
      {
        kind: "draw",
        scope: "corp",
        timing: "action",
        resource: "cards",
        target: "draw.corp_draw",
        amount: utility.drawCount,
        finite: true,
      },
      {
        kind: "zone_shuffle",
        scope: "rnd",
        timing: "action",
        resource: "cards",
        target: "rnd.corp_shuffle_hq_into_rnd",
        amount: 1,
        finite: true,
      },
    );
  if (
    utility?.kind === "corp_archives_to_hq" &&
    utility.installedIceTrashProtection
  ) {
    effects.push({
      kind: "prevention_replacement",
      scope: "installed_card",
      timing: "prevention_window",
      resource: "cards",
      target: "defense.installed_card_trash_prevention",
      amount: 1,
      repeatable: true,
    });
  }
  if (utility?.kind === "corp_archives_to_hq")
    effects.push(
      {
        kind: "card_recovery",
        scope: "archives",
        timing: "action",
        resource: "cards",
        target: "archives.corp_recovery",
        finite: true,
      },
      {
        kind: "search",
        scope: "archives",
        timing: "action",
        resource: "cards",
        target:
          utility.filter?.cardType === "ice"
            ? "ice_recovery"
            : "archives.corp_recovery",
        finite: true,
      },
    );
  if (utility?.kind === "corp_start_turn_tag_roll_per_runner_run_last_turn")
    effects.push({
      kind: "tag_source",
      scope: "runner",
      timing: "start_of_turn",
      resource: "tags",
      target: "tag.source",
      amount: utility.tagOn,
      repeatable: true,
    });
  if (utility?.kind === "end_turn_tag_if_runner_received_tag")
    effects.push({
      kind: "tag_source",
      scope: "runner",
      timing: "end_of_turn",
      resource: "tags",
      target: "tag.additional_source",
      amount: 1,
      repeatable: true,
    });
  if (utility?.kind === "corp_draw_extra_then_bottom_one")
    effects.push(
      {
        kind: "draw",
        scope: "corp",
        timing: "persistent",
        resource: "cards",
        target: "draw.corp_draw",
        amount: utility.extraDraw,
        repeatable: true,
      },
      {
        kind: "zone_shuffle",
        scope: "rnd",
        timing: "persistent",
        resource: "cards",
        target: "bottom_one_drawn_card",
        amount: 1,
        repeatable: true,
      },
    );
  if (utility?.kind === "run_start_lose_runner_credits_per_tag")
    effects.push(
      {
        kind: "run_tax",
        scope: "runner",
        timing: "start_of_run",
        resource: "credits",
        target: "tax.runner_credit",
        repeatable: true,
      },
      {
        kind: "tag_punish_payoff",
        scope: "runner",
        timing: "start_of_run",
        resource: "credits",
        target: "tag.payoff",
        repeatable: true,
      },
    );
}

function appendClosedAccessEffects(
  effects: NonNullable<AiCardHint["effects"]>,
  accesses: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"]["accessEffects"],
): void {
  for (const access of accesses ?? []) {
    effects.push({
      kind: "ambush",
      scope: "accessed_card",
      timing: "on_access",
      target: "remote.ambush",
      finite: true,
    });
    for (const effect of access.effects) {
      if (effect.kind === "trace") {
        effects.push({
          kind: "trace",
          scope: "runner",
          timing: "on_access",
          target: "trace.source",
          finite: true,
        });
        for (const successEffect of effect.onSuccess) {
          if (successEffect.kind !== "add_tags") continue;
          effects.push({
            kind: "tag_source",
            scope: "runner",
            timing: "trace_success",
            resource: "tags",
            target: "tag.source",
            amount: successEffect.amount,
            finite: true,
          });
        }
      }
      if (
        effect.kind ===
        "trash_other_corp_installed_cards_in_source_server_and_damage_runner"
      )
        effects.push(
          {
            kind: "damage",
            scope: "runner",
            timing: "on_access",
            resource: "damage",
            target: "access.corp_net_damage_ambush",
            repeatable: true,
          },
          {
            kind: "ice_trash",
            scope: "server",
            timing: "on_access",
            target: "ice.corp_self_trash_cost",
            finite: true,
          },
        );
      if (effect.kind === "trash_installed_runner_hardware_and_programs")
        effects.push(
          {
            kind: "hardware_trash",
            scope: "runner",
            timing: "on_access",
            target: "access.corp_hardware_trash",
            finite: true,
          },
          {
            kind: "program_trash",
            scope: "installed_program",
            timing: "on_access",
            target: "access.corp_program_trash",
            amount: effect.programAmount,
            finite: true,
          },
          {
            kind: "tag_punish_payoff",
            scope: "runner",
            timing: "on_access",
            target: "tag.payoff",
            finite: true,
          },
        );
    }
  }
}

function appendClosedBreakerEffects(
  effects: NonNullable<AiCardHint["effects"]>,
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
): void {
  const breaker = engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "break_subroutine",
  );
  if (breaker?.kind !== "break_subroutine") return;
  effects.push({ kind: "breaker", scope: "runner", timing: "persistent" });
  if (breaker.special?.kind === "once_per_run_break_tag_and_all_stealth_loss")
    effects.push(
      {
        kind: "tag",
        scope: "runner",
        timing: "during_run",
        resource: "tags",
        target: "self_tag_after_first_sentry_break",
        amount: 1,
      },
      {
        kind: "finite_economy_pool",
        scope: "runner",
        timing: "during_run",
        resource: "credits",
        target: "stealth_credit_loss",
      },
    );
  if (breaker.special?.kind === "run_end_trash_source_if_used")
    effects.push({
      kind: "delayed_penalty",
      scope: "installed_program",
      timing: "on_leave_play",
      target: "run_end_self_trash",
    });
}

function appendClosedRunnerLongtailEffects(
  effects: NonNullable<AiCardHint["effects"]>,
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
): void {
  if (engine.runnerRunCounterBypass)
    effects.push({
      kind: "future_encounter_effect",
      scope: "run_path",
      timing: "during_run",
      target: "run.paid_virus_counter_bypass",
      amountKind: "dynamic",
      finite: true,
    });
  const award = engine.encounterCompletionIceCounters;
  if (award)
    effects.push({
      kind: "persistent_counter_effect",
      scope: "ice",
      timing: "encounter_resolution",
      resource: "strength",
      target:
        award.when === "all_subroutines_broken_by_source"
          ? "ice.same_breaker_full_break_strain"
          : "ice.all_subroutines_broken_strain",
      amountKind: "dynamic",
      finite: false,
    });
  if (award?.sourceStrain !== undefined)
    effects.push({
      kind: "persistent_counter_effect",
      scope: "installed_program",
      timing: "encounter_resolution",
      resource: "strength",
      target: "icebreaker.full_break_source_strain",
      amount: award.sourceStrain,
      finite: false,
    });
  const utility = engine.runnerUtilityLongtail;
  if (utility?.kind === "add_counters_to_fully_broken_passed_ice")
    effects.push({
      kind: "persistent_counter_effect",
      scope: "ice",
      timing: "encounter_resolution",
      resource: "strength",
      target: "ice.post_pass_strain_strength_penalty",
      amount: utility.amount * utility.counterEffect.amountPerCounter,
      finite: false,
    });
  if (utility?.kind === "hq_access_expose_all_installed_corp_cards")
    effects.push({
      kind: "expose_info",
      scope: "installed_card",
      timing: "on_access",
      resource: "cards",
      target: "installed_corp_cards",
    });
  if (
    utility?.kind === "derez_fully_broken_passed_ice" ||
    utility?.kind === "derez_fully_broken_passed_ice_and_end_run"
  )
    effects.push({
      kind: "rez",
      scope: "ice",
      timing: "encounter_resolution",
      target: "derez",
    });
  if (utility?.kind === "access_point_subroutine_modifier")
    effects.push(
      {
        kind: "damage_prevention",
        scope: "runner",
        timing: "encounter",
        resource: "net_damage",
        target: "ap_net_damage_reduction",
        repeatable: true,
      },
      {
        kind: "run_tax",
        scope: "runner",
        timing: "during_run",
        resource: "credits",
        target: "run.break_cost_penalty",
        amount: 1,
        repeatable: true,
      },
    );
  if (utility?.kind === "base_memory_equals_grip_count")
    effects.push({
      kind: "global_modifier",
      scope: "runner",
      timing: "persistent",
      resource: "memory",
      target: "base_memory_equals_grip_count",
    });
  if (utility?.kind === "trace_attempts_auto_success_add_tag")
    effects.push(
      {
        kind: "trace",
        scope: "trace",
        timing: "trace_window",
        target: "runner_trace_attempts_auto_success",
        repeatable: true,
      },
      {
        kind: "tag",
        scope: "runner",
        timing: "trace_success",
        resource: "tags",
        target: "self_tag_after_trace",
        amount: 1,
        repeatable: true,
      },
    );
  if (utility?.kind === "first_prep_credit_gain_bonus")
    effects.push({
      kind: "economy",
      scope: "runner",
      timing: "action",
      resource: "credits",
      target: "economy.conditional_burst_credit",
      amount: utility.amount,
      repeatable: true,
    });

  for (const followup of engine.successfulRunFollowups ?? []) {
    if (followup.kind === "optional_make_run_after_successful_run")
      effects.push({
        kind: "future_run_effect",
        scope: "runner",
        timing: "after_successful_run",
        target: "make_run",
        repeatable: true,
      });
    if (
      followup.kind ===
      "corp_optional_shuffle_runner_grip_into_stack_then_draw_same_count"
    )
      effects.push(
        {
          kind: "access_punish",
          scope: "runner",
          timing: "after_successful_run",
          resource: "cards",
          target: "runner_grip_shuffle_stack_redraw",
          repeatable: true,
        },
        {
          kind: "zone_shuffle",
          scope: "stack",
          timing: "after_successful_run",
          resource: "cards",
          target: "runner_grip_shuffle_stack_redraw",
          repeatable: true,
        },
        {
          kind: "draw",
          scope: "runner",
          timing: "after_successful_run",
          resource: "cards",
          target: "same_count_redraw",
          repeatable: true,
        },
      );
    if (followup.kind === "skip_rd_access_add_purgeable_runner_virus_counter")
      effects.push({
        kind: "access_replacement",
        scope: "rnd",
        timing: "successful_run",
        resource: "counters",
        target: "virus.doom_counter",
        amount: followup.amount,
        repeatable: true,
      });
    if (followup.kind === "force_rez_ice_outermost_inward_after_successful_run")
      effects.push({
        kind: "rez",
        scope: "ice",
        timing: "after_successful_run",
        target: "force_rez_bound_fort_ice_outermost_inward",
        repeatable: true,
      });
  }

  if (
    engine.virusCounter?.onCorpInstall?.kind ===
    "roll_per_counter_trash_installed_card_and_remove_counter_on_success"
  )
    effects.push({
      kind: "persistent_counter_effect",
      scope: "corp",
      timing: "install",
      resource: "counters",
      target: "install.corp_random_trash",
      repeatable: true,
    });

  const event = engine.runnerEventLongtail;
  if (event?.kind === "install_grip_then_central_run") {
    effects.push({
      kind: "future_run_effect",
      scope: "runner",
      timing: "action",
      target: "required_run_after_install",
      finite: true,
    }, {
      kind: "multiaccess",
      scope: "server",
      timing: "successful_run",
      resource: "cards",
      target: "actual_successful_fort",
      amount: event.additionalAccesses,
      finite: true,
    });
  }
  if (event?.kind === "trash_grip_search_stack_to_grip_equal_count")
    effects.push(
      {
        kind: "search",
        scope: "stack",
        timing: "action",
        resource: "cards",
        target: "stack_card_search",
        finite: true,
      },
      {
        kind: "zone_shuffle",
        scope: "stack",
        timing: "action",
        resource: "cards",
        target: "shuffle_after_search",
        finite: true,
      },
      {
        kind: "delayed_penalty",
        scope: "runner",
        timing: "action",
        resource: "cards",
        target: "trash_grip_as_search_cost",
        finite: true,
      },
    );
  if (event?.kind === "runner_corruption_agenda_point_transfer")
    effects.push(
      {
        kind: "economy",
        scope: "runner",
        timing: "action",
        resource: "credits",
        target: "credits_per_agenda_point_lost",
        amount: event.creditsPerAgendaPoint,
        finite: true,
      },
      {
        kind: "tag",
        scope: "runner",
        timing: "action",
        resource: "tags",
        target: "self_tag_after_agenda_transfer",
        amount: event.tagRunner,
        finite: true,
      },
      {
        kind: "run_tax",
        scope: "score_area",
        timing: "action",
        target: "agenda_points_given_to_corp",
        finite: true,
      },
    );
  if (event?.kind === "do_the_drine_unpreventable_core_damage_for_credits")
    effects.push(
      {
        kind: "economy",
        scope: "runner",
        timing: "action",
        resource: "credits",
        target: "credits_per_self_brain_damage",
        amount: event.creditsPerDamage,
        finite: true,
      },
      {
        kind: "damage",
        scope: "runner",
        timing: "action",
        resource: "brain_damage",
        target: "self_unpreventable_brain_damage",
        finite: true,
      },
    );
  if (event?.kind === "three_dice_gain_credits")
    effects.push({
      kind: "economy",
      scope: "runner",
      timing: "action",
      resource: "credits",
      target: "three_dice_credit_gain_expected_value",
      amount: Math.floor((event.diceCount * (event.dieFaces + 1)) / 2),
      finite: true,
    });
  if (event?.kind === "library_search_run")
    effects.push(
      {
        kind: "future_run_effect",
        scope: "runner",
        timing: "action",
        target: "make_hq_or_rnd_run",
        finite: true,
      },
      {
        kind: "multiaccess",
        scope: "hq",
        timing: "successful_run",
        resource: "cards",
        amount: event.accessBonus,
        finite: true,
      },
      {
        kind: "multiaccess",
        scope: "rnd",
        timing: "successful_run",
        resource: "cards",
        amount: event.accessBonus,
        finite: true,
      },
      {
        kind: "run_lock",
        scope: "run_path",
        timing: "during_run",
        target: "no_noisy_icebreaker_or_trace",
        finite: true,
      },
    );
}

function appendClosedHardwareEffects(
  effects: NonNullable<AiCardHint["effects"]>,
  card: PlanningEntry["planning"],
): void {
  const engine = card.engine;
  if (engine.hardwareDeck === true)
    effects.push({
      kind: "hardware_trait",
      scope: "hardware",
      timing: "persistent",
      target: "deck_exclusive",
    });
  for (const modifier of engine.modifiers ?? []) {
    if (modifier.kind === "memory_units")
      effects.push({
        kind: "global_modifier",
        scope: "runner",
        timing: "persistent",
        resource: "memory",
        amount: modifier.amount,
      });
    if (modifier.kind === "hand_size")
      effects.push({
        kind: "hand_size_modifier",
        scope: modifier.side,
        timing: "persistent",
        resource: "hand_size",
        amount:
          modifier.operation === "decrease"
            ? -modifier.amount
            : modifier.amount,
      });
    if (
      modifier.kind === "break_subroutine_cost" ||
      modifier.kind === "break_ability_use_cost"
    )
      effects.push({
        kind: "run_tax",
        scope: modifier.sameServerAsSource ? "fort" : "runner",
        timing: "during_run",
        resource: "credits",
        target: "run.break_cost_penalty",
        ...(modifier.kind === "break_subroutine_cost" &&
        modifier.repeat !== undefined
          ? {}
          : modifier.amount === undefined
            ? { amountKind: "dynamic" as const }
            : { amount: modifier.amount }),
        repeatable: true,
      });
  }
  const supply = runnerRestrictedRunCreditProfileFromPlanningCard(card);
  const source = engine.restrictedHostedCreditSource;
  if (source)
    for (const use of source.usableFor) {
      // Only the unconditional run-start gain recurs. The install balance
      // is a separate, finite pool and has no refresh capacity.
      if (
        supply?.kind === "accumulating" &&
        supply.uses.some((eligible) => eligible === use)
      ) {
        effects.push({
          kind: "recurring_economy",
          scope: "runner",
          timing: "start_of_run",
          resource: "credits",
          target: restrictedHostedCreditTarget(use),
          amount: supply.runStartCreditGain,
          economyMode: "restricted_credit",
          repeatable: true,
        });
        continue;
      }
      effects.push({
        kind: source.refresh ? "recurring_economy" : "economy",
        scope:
          source.refresh || source.availability === "runner_installed"
            ? "runner"
            : "corp",
        timing:
          source.refresh?.timing === "run_start"
            ? "start_of_run"
            : "persistent",
        resource: "credits",
        target: restrictedHostedCreditTarget(use),
        ...(source.refresh ? { amount: source.capacity } : { finite: true }),
        economyMode: "restricted_credit",
        repeatable: source.refresh !== undefined,
      });
    }
  for (const source of engine.tagPreventionSources ?? [])
    if (source.cost.kind === "credit_and_forgo_next_action")
      effects.push({
        kind: "action_penalty",
        scope: "runner",
        timing: "prevention_window",
        resource: "actions",
        target: "action_loss",
        amount: 1,
      });
  for (const trigger of engine.lifecycle?.start_of_runner_turn ?? [])
    for (const effect of trigger.effects)
      if (effect.kind === "gain_credits")
        effects.push({
          kind: "economy",
          scope: "runner",
          timing: "start_of_turn",
          resource: "credits",
          target: "economy.turn_start_credit",
          ...creditGainHintAmount(effect),
          repeatable: true,
        });
  for (const trigger of engine.lifecycle?.on_runner_run_start ?? [])
    if (trigger.effects.some((effect) => effect.kind === "trash_source"))
      effects.push({
        kind: "delayed_penalty",
        scope: "runner",
        timing: "start_of_run",
        target: "risk.ends_on_run",
        finite: true,
      });
  for (const effect of engine.lifecycle?.on_leave_play ?? []) {
    if (effect.kind === "lose_credits")
      effects.push({
        kind: "delayed_penalty",
        scope: "runner",
        timing: "on_leave_play",
        resource: "credits",
        target: "risk.leaves_play_loss",
        amount: requiredFiniteNumber(
          effect.amount,
          "lifecycle.on_leave_play.lose_credits.amount",
        ),
        finite: true,
      });
    if (effect.kind === "damage")
      effects.push({
        kind: "damage",
        scope: "runner",
        timing: "on_leave_play",
        resource: hintDamageResource(effect.damageType),
        target: "self_inflicted_brain_damage",
        amount: effect.amount,
        finite: true,
      });
  }
  if (engine.runnerUtilityLongtail?.kind === "start_turn_random_effect_table")
    for (const outcome of engine.runnerUtilityLongtail.outcomes)
      if (outcome.kind === "unpreventable_damage")
        effects.push({
          kind: "damage",
          scope: "runner",
          timing: "start_of_turn",
          resource: hintDamageResource(outcome.damageType),
          target: "self_inflicted_brain_damage",
          amount: outcome.amount,
          repeatable: true,
        });
}

function restrictedHostedCreditTarget(
  use: NonNullable<
    PlanningEntry["planning"]["engine"]["restrictedHostedCreditSource"]
  >["usableFor"][number],
): string {
  switch (use) {
    case "using_icebreaker_during_run":
      return "icebreaker";
    case "using_icebreaker_during_run_non_noisy":
      return "non_noisy_icebreaker";
    case "using_killer_during_run":
      return "killer";
    case "increase_link":
      return "link";
    case "trash_nodes":
      return "node_trash";
    case "trash_upgrades":
      return "upgrade_trash";
    case "install_programs":
      return "program_install";
    case "install_hardware":
      return "hardware_install";
    case "install_decks":
      return "deck_install";
    case "remove_tags":
      return "tag_clear";
    case "play_events":
      return "play_events";
    case "normal_maintenance":
      return "normal_maintenance";
    case "rez_ice":
      return "ice_rez";
  }
}

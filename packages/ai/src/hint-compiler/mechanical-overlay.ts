import { creditGainHintAmount } from "./credit-gain";
import {
  type listPlanningCardsWithFacts,
  canonicalCapabilityId,
} from "@netgrid/cards/planning";
import type { ClosedMechanicalHintOverlay } from "./types";
import { appendFixedBadPublicityHint } from "./typed-effects";
import type { AiCardHint } from "../ai-hint-contracts";
import {
  usesClosedExtendedMechanicalProfile,
  usesExtendedMechanicalSemantics,
} from "./mechanics";

export function deriveClosedMechanicalHintOverlay(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): ClosedMechanicalHintOverlay {
  const engine = entry.planning.engine;
  const overlay: ClosedMechanicalHintOverlay = {
    effects: [],
    conditions: [],
    functionSignals: [],
    tacticSignals: [],
    roles: [],
  };
  if (
    engine.hiddenReplacementLongtail?.kind ===
    "delayed_agenda_access_replacement"
  ) {
    overlay.effects.push({
      kind: "remote_protection",
      scope: "fort",
      timing: "on_access",
      target: "access.corp_delayed_agenda_score",
    });
    overlay.functionSignals.push("access.corp_delayed_agenda_score");
  }
  const corpUtility = engine.corpUtility;

  for (const ability of engine.abilities ?? []) {
    for (const effect of ability.effects ?? []) {
      if (effect.kind === "mark_next_agenda_access_credit_gain") {
        if (
          ability.kind !== "on_play" ||
          ability.costs !== "printed" ||
          !Number.isInteger(effect.amount) ||
          effect.amount <= 0 ||
          effect.visibility !== "public"
        )
          throw new Error("card_spec_unknown_next_agenda_access_credit_shape");
        overlay.effects.push(
          {
            kind: "economy",
            scope: "runner",
            timing: "on_access",
            resource: "credits",
            target: "next_agenda_credit",
            amount: effect.amount,
            finite: true,
          },
          {
            kind: "scored_agenda_action",
            scope: "runner",
            timing: "on_access",
            target: "next_agenda_credit",
            finite: true,
          },
        );
        overlay.functionSignals.push(
          "access.next_agenda_credit",
          "economy.generic",
        );
        overlay.roles.push("economy", "event");
      }
      if (effect.kind === "mark_next_agenda_access_agenda_point") {
        if (
          ability.kind !== "on_play" ||
          ability.costs !== "printed" ||
          !Number.isInteger(effect.amount) ||
          effect.amount <= 0 ||
          effect.visibility !== "public"
        )
          throw new Error("card_spec_unknown_next_agenda_access_point_shape");
        overlay.effects.push(
          {
            kind: "scored_agenda_action",
            scope: "runner",
            timing: "on_access",
            target: "bonus_agenda_point",
            amount: effect.amount,
            finite: true,
          },
          {
            kind: "access_replacement",
            scope: "runner",
            timing: "on_access",
            target: "next_agenda_bonus",
            amount: effect.amount,
            finite: true,
          },
        );
        overlay.functionSignals.push(
          "access.next_agenda_bonus",
          "score.bonus_agenda_point",
        );
        overlay.roles.push("event");
      }
      if (effect.kind === "free_rez_installed_ice_with_counters") {
        const temporaryShape =
          effect.target === "chosen_installed_ice" &&
          effect.counterType === "kludge" &&
          effect.amount.kind === "chosen_x_min_one" &&
          effect.lifecycle ===
            "remove_one_counter_start_corp_turn_trash_on_last";
        const installmentShape =
          effect.target === "chosen_installed_ice" &&
          effect.counterType === "term" &&
          effect.amount.kind === "target_rez_cost" &&
          effect.lifecycle === "rent_to_own_start_corp_turn";
        if (
          ability.kind !== "on_play" ||
          ability.costs !== "printed" ||
          effect.visibility !== "public" ||
          (!temporaryShape && !installmentShape)
        )
          throw new Error("card_spec_unknown_free_rez_ice_shape");
        overlay.effects.push(
          {
            kind: "rez",
            scope: "ice",
            timing: "action",
            target: "corp_ice.free_rez",
            finite: true,
          },
          {
            kind: "rez",
            scope: "ice",
            timing: "corp_turn",
            target: installmentShape
              ? "corp_ice.installment_rez"
              : "corp_ice.temporary_rez",
            finite: false,
          },
        );
        overlay.functionSignals.push("ice.corp_free_rez");
        overlay.tacticSignals.push("ice.corp_free_rez");
        if (installmentShape) {
          overlay.functionSignals.push(
            "ice.corp_installment_rez",
            "risk.deferred_rez_payment_liability",
            "risk.term_counter_payment_liability",
          );
          overlay.tacticSignals.push(
            "ice.corp_installment_rez",
            "risk.deferred_rez_payment_liability",
            "risk.term_counter_payment_liability",
          );
        } else {
          overlay.functionSignals.push(
            "ice.corp_temporary_rez",
            "risk.temporary_rez_liability",
          );
          overlay.tacticSignals.push(
            "ice.corp_temporary_rez",
            "risk.temporary_rez_liability",
          );
        }
        overlay.roles.push("operation");
      }
      if (effect.kind === "rez_installed_ice_with_credit_reduction") {
        if (
          ability.kind !== "on_play" ||
          ability.costs !== "printed" ||
          effect.target !== "chosen_own_unrezzed_installed_ice" ||
          effect.visibility !== "public" ||
          !Number.isSafeInteger(effect.reduction) ||
          effect.reduction < 0
        )
          throw new Error("card_spec_unknown_reduced_rez_ice_shape");
        overlay.effects.push({
          kind: "rez",
          scope: "ice",
          timing: "action",
          target: "corp_ice.discounted_rez",
          amount: effect.reduction,
          finite: true,
        });
        overlay.roles.push("operation");
      }
    }
  }

  for (const subroutine of engine.printedSubroutines ?? []) {
    if (subroutine.kind !== "end_the_run_unless_runner_pays") continue;
    if (!Number.isInteger(subroutine.amount) || subroutine.amount <= 0)
      throw new Error("card_spec_unknown_pay_or_end_run_shape");
    overlay.effects.push({
      kind: "etr",
      scope: "run_path",
      timing: "encounter_resolution",
      resource: "credits",
      target: "corp_ice.end_run_unless_runner_pays",
      amount: subroutine.amount,
      finite: true,
    });
    overlay.functionSignals.push(
      "corp_ice.end_run",
      "corp_ice.encounter_tax",
      "corp_ice.runner_pay_or_end_run",
      "ice.etr",
    );
    overlay.tacticSignals.push(
      "corp_ice.encounter_tax",
      "corp_ice.runner_pay_or_end_run",
    );
    overlay.roles.push("etr_ice");
  }

  for (const effect of engine.lifecycle?.on_rez ?? []) {
    if (effect.kind !== "gain_credits") continue;
    if (
      effect.recipient !== "corp" ||
      !Number.isInteger(effect.amount) ||
      effect.amount <= 0 ||
      effect.visibility !== "public"
    )
      throw new Error("card_spec_unknown_on_rez_credit_shape");
    overlay.effects.push({
      kind: "economy",
      scope: "corp",
      timing: "on_rez",
      resource: "credits",
      ...creditGainHintAmount(effect),
      finite: true,
    });
    overlay.functionSignals.push("corp_ice.rez_economy", "economy.generic");
    overlay.tacticSignals.push("corp_ice.rez_economy");
  }
  if (corpUtility?.kind === "trash_runner_resources") {
    if (
      !Number.isSafeInteger(corpUtility.minimumRunsLastTurn) ||
      corpUtility.minimumRunsLastTurn < 0 ||
      !Number.isSafeInteger(corpUtility.min) ||
      corpUtility.min < 0 ||
      !Number.isSafeInteger(corpUtility.max) ||
      corpUtility.max < 1 ||
      corpUtility.max < corpUtility.min ||
      corpUtility.selectionOrdering !== "unordered" ||
      corpUtility.visibility !== "public"
    )
      throw new Error("card_spec_unknown_resource_trash_after_runs_shape");
    overlay.effects.push({
      kind: "resource_trash",
      scope: "installed_card",
      timing: "action",
      target: "runner.resource",
      amount: corpUtility.max,
      finite: true,
    });
    overlay.functionSignals.push("target.runner_resource_trash");
  }
  if (corpUtility?.kind === "meat_damage_boost") {
    if (
      corpUtility.cost.kind !== "advancement_counter" ||
      corpUtility.cost.amount !== 1 ||
      corpUtility.amount !== 1 ||
      corpUtility.timing !== "successful_meat_damage" ||
      corpUtility.visibility !== "public"
    )
      throw new Error("card_spec_unknown_meat_damage_boost_shape");
    overlay.effects.push({
      kind: "global_modifier",
      scope: "damage",
      timing: "action",
    });
    overlay.conditions.push({ kind: "requires_advancement_counter" });
    overlay.functionSignals.push("advance.corp_counter_bank");
    overlay.tacticSignals.push(
      "advance.corp_counter_bank",
      "damage.corp_damage_amplifier",
    );
  }
  if (corpUtility?.kind === "expose_prevention") {
    if (
      corpUtility.cost.kind !== "credit" ||
      corpUtility.cost.amount !== 1 ||
      corpUtility.timing !== "during_expose_attempt" ||
      (corpUtility.mayRezAtWindow !== undefined &&
        corpUtility.mayRezAtWindow !== true) ||
      corpUtility.visibility !== "public"
    )
      throw new Error("card_spec_unknown_expose_prevention_shape");
    overlay.effects.push({
      kind: "prevention_replacement",
      scope: "installed_card",
      timing: "prevention_window",
    });
    overlay.functionSignals.push("expose.corp_prevention");
    overlay.tacticSignals.push("expose.corp_prevention");
  }
  if (corpUtility?.kind === "fort_start_runner_spend_cap") {
    if (
      corpUtility.timing !== "start_of_run" ||
      corpUtility.target !== "source_fort" ||
      corpUtility.mayRezAtWindow !== true ||
      corpUtility.visibility !== "public"
    )
      throw new Error("card_spec_unknown_fort_start_spend_cap_shape");
    overlay.effects.push({
      kind: "run_tax",
      resource: "credits",
      scope: "fort",
      target: "run.corp_spend_cap",
      timing: "during_run",
    });
    overlay.conditions.push({ kind: "requires_during_run" });
    overlay.functionSignals.push(
      "run.corp_spend_cap",
      "tax.remote",
      "tax.runner_credit",
    );
    overlay.tacticSignals.push("run.corp_spend_cap", "tax.runner_credit");
    overlay.remoteRole = {
      kind: "run_tax",
      threatLevel: "high",
      serverScope: "fort",
    };
  }
  if (corpUtility?.kind === "installed_hardware_trash_by_counter") {
    if (
      corpUtility.excludesSubtype !== "cybernetics" ||
      corpUtility.visibility !== "public"
    )
      throw new Error(
        "card_spec_unknown_installed_hardware_trash_by_counter_shape",
      );
    overlay.effects.push(
      {
        kind: "hardware_trash",
        scope: "runner",
        timing: "action",
        resource: "credits",
        target: "installed_runner_hardware_non_cybernetics",
        finite: true,
      },
      {
        kind: "tag_punish_payoff",
        scope: "runner",
        timing: "action",
        resource: "tags",
        target: "tagged_runner_hardware_trash",
        finite: true,
      },
    );
    overlay.conditions.push(
      { kind: "requires_runner_tagged" },
      { kind: "requires_installed_hardware" },
    );
    overlay.functionSignals.push("access.corp_hardware_trash", "tag.payoff");
    overlay.tacticSignals.push("punish.payoff", "tag.payoff");
  }

  for (const source of engine.flatlineReplacementSources ?? []) {
    if (source.kind === "flatline_replacement_from_grip") {
      if (
        source.replacement !== "flatline_tag_replacement" ||
        source.visibility !== "public"
      ) {
        throw new Error(
          "card_spec_unknown_flatline_replacement_from_grip_shape",
        );
      }
      overlay.effects.push({
        kind: "flatline_prevention",
        resource: "damage",
        scope: "runner",
        target: "flatline",
        timing: "prevention_window",
      });
      overlay.conditions.push({ kind: "requires_prevention_window" });
      overlay.functionSignals.push("defense.damage_prevention");
      continue;
    }
    if (source.kind !== "damage_replacement_from_grip") continue;
    if (
      source.replacement !== "prevent_meat_damage_add_bad_publicity" ||
      source.damageType !== "meat" ||
      source.activeOnlyDuring !== "corp_turn" ||
      source.badPublicity !== 2 ||
      source.visibility !== "public"
    )
      throw new Error("card_spec_unknown_flatline_replacement_shape");
    overlay.effects.push(
      {
        kind: "meat_damage_prevention",
        scope: "runner",
        target: "meat_damage",
        timing: "prevention_window",
      },
      {
        kind: "run_tax",
        scope: "corp",
        target: "bad_publicity_pressure",
        timing: "prevention_window",
      },
      {
        kind: "flatline_prevention",
        resource: "damage",
        scope: "runner",
        timing: "flatline_replacement",
      },
      {
        kind: "prevention_replacement",
        resource: "damage",
        scope: "runner",
        timing: "flatline_replacement",
      },
    );
    overlay.conditions.push(
      { kind: "requires_meat_damage" },
      { kind: "requires_prevention_window" },
    );
    overlay.functionSignals.push(
      "corp.bad_publicity_pressure",
      "defense.damage_prevention",
      "defense.meat_damage_prevention",
    );
  }

  if (engine.runnerReserveTrade) {
    // Alternatives at a later boundary are not current income.
    overlay.functionSignals.push("setup.install");
    overlay.roles.push("setup");
  }
  if (engine.runnerSparePartMemory) {
    overlay.functionSignals.push("setup.memory");
    overlay.roles.push("memory", "setup");
  }
  if (engine.corpIceReserve) {
    overlay.effects.push({
      kind: "card_recovery",
      scope: "archives",
      timing:
        engine.corpIceReserve.preparation === "on_score"
          ? "when_scored"
          : "action",
      target: "open_ice_reserve",
      amount: engine.corpIceReserve.capacity,
      resource: "cards",
      iceReserve: {
        capabilityId: canonicalCapabilityId(
          entry.facts.id,
          engine.corpIceReserve.capabilityKey,
        ),
        installDiscount: engine.corpIceReserve.installDiscount,
        prepareActions: engine.corpIceReserve.prepareActions,
        capacity: engine.corpIceReserve.capacity,
        availability: engine.corpIceReserve.availability,
        preparation: engine.corpIceReserve.preparation,
        installWindow: engine.corpIceReserve.installWindow,
      },
    });
    overlay.functionSignals.push("setup.recovery");
  }
  if (engine.runnerProgramReserve) {
    overlay.effects.push({
      kind: "card_recovery",
      scope: "heap",
      timing: "after_successful_run",
      target: "open_program_reserve",
      amount: 1,
      resource: "cards",
    });
    overlay.functionSignals.push("setup.recovery");
  }
  const targetedEffect =
    engine.runnerProgramSwap ?? engine.runnerEventTargetedEffect;
  if (targetedEffect?.kind === "temporarily_derez_rezzed_ice_by_title") {
    overlay.conditions.push(
      { kind: "requires_successful_hq_run" },
      { kind: "requires_rezzed_ice" },
    );
    overlay.effects.push(
      {
        kind: "global_modifier",
        scope: "ice",
        timing: "action",
        resource: "credits",
        target: "temporarily_derez_rezzed_ice_by_title",
      },
      {
        kind: "rez",
        scope: "corp",
        timing: "end_of_turn",
        resource: "credits",
        amount: 0,
        target: "temporary_named_ice_rez_optional",
      },
    );
  }
  if (targetedEffect?.kind === "return_and_reinstall_same_program") {
    overlay.effects.push({
      kind: "card_recovery",
      scope: "installed_program",
      timing: "action",
      target: "same_installed_program_then_tag",
      amount: 1,
      resource: "cards",
    });
    overlay.functionSignals.push("setup.recovery");
  }
  if (
    targetedEffect?.kind ===
    "return_installed_program_then_install_grip_program"
  ) {
    if (
      targetedEffect.timing !== "owner_main_outside_run" ||
      targetedEffect.additionalCost !== "return_installed_program_to_grip" ||
      targetedEffect.installCost !== "normal" ||
      targetedEffect.additionalActions !== 0 ||
      targetedEffect.visibility !== "hidden_info_barrier"
    )
      throw new Error("card_spec_unknown_program_swap_shape");
    overlay.effects.push({
      kind: "install",
      scope: "runner",
      timing: "action",
      target: "program",
      installCost: "normal",
    });
    overlay.conditions.push({ kind: "requires_installed_program" });
    overlay.functionSignals.push("setup.install");
  }
  if (targetedEffect?.kind === "add_strength_counter_to_installed_icebreaker") {
    const standard =
      targetedEffect.counterType === "power" && targetedEffect.amount === 1;
    const hack =
      targetedEffect.counterType === "hack" &&
      targetedEffect.amount === 3 &&
      targetedEffect.requireEmpty === true &&
      targetedEffect.decayAfterRun === 1;
    if ((!standard && !hack) || targetedEffect.visibility !== "public")
      throw new Error("card_spec_unknown_breaker_strength_counter_shape");
    overlay.effects.push(
      {
        kind: "global_modifier",
        amount: targetedEffect.amount,
        resource: "strength",
        scope: "installed_program",
        target: "icebreaker",
        timing: "action",
      },
      {
        kind: "breaker",
        scope: "installed_program",
        target: "strength_boost",
        timing: "action",
      },
    );
    overlay.conditions.push({ kind: "requires_installed_program" });
    overlay.functionSignals.push("breaker.support", "run.break_cost_support");
  }

  const runnerEvent = engine.runnerEventLongtail;
  if (runnerEvent?.kind === "draw_then_optional_grip_install") {
    if (
      entry.facts.side !== "runner" ||
      entry.facts.type !== "event" ||
      runnerEvent.installPayment !== "normal" ||
      !Number.isSafeInteger(runnerEvent.drawCount) ||
      runnerEvent.drawCount < 1 ||
      runnerEvent.visibility !== "hidden_info_barrier"
    )
      throw Error("card_spec_unknown_draw_optional_install_shape");
    // Only the draw is guaranteed. The current hand is evaluated after drawing.
    overlay.effects.push({
      kind: "draw",
      scope: "runner",
      timing: "action",
      resource: "cards",
      amount: runnerEvent.drawCount,
      finite: true,
    });
    overlay.functionSignals.push("setup.draw");
  }
  if (
    runnerEvent?.kind ===
    "search_stack_install_program_free_then_run_return_or_penalty"
  ) {
    if (
      entry.facts.side !== "runner" ||
      entry.facts.type !== "event" ||
      runnerEvent.installCost !== "free" ||
      runnerEvent.shuffleAfterwards !== true ||
      !Number.isSafeInteger(runnerEvent.penaltyBase) ||
      runnerEvent.penaltyBase < 0 ||
      runnerEvent.penaltyDamageType !== "meat" ||
      runnerEvent.visibility !== "hidden_info_barrier"
    )
      throw new Error("card_spec_unknown_search_install_run_shape");
    // This proves the source zone and searched type. The compound action's
    // existing target profile and Engine continuation retain install, run and
    // return-or-penalty ownership; this is no permanent-install projection.
    overlay.effects.push({
      kind: "search",
      scope: "stack",
      timing: "action",
      resource: "cards",
      target: "program",
      finite: true,
    });
    overlay.functionSignals.push("setup.program_search", "setup.search");
  }
  if (
    runnerEvent?.kind ===
    "trash_installed_runner_connections_then_add_bad_publicity"
  ) {
    if (
      entry.facts.side !== "runner" ||
      entry.facts.type !== "event" ||
      runnerEvent.count !== 2 ||
      runnerEvent.badPublicity !== 1 ||
      runnerEvent.visibility !== "hidden_info_barrier"
    )
      throw new Error(
        "card_spec_unknown_bad_publicity_connection_sacrifice_shape",
      );
    overlay.effects.push({
      kind: "resource_trash",
      scope: "installed_card",
      timing: "action",
      resource: "cards",
      target: "installed_card_trash_cost",
      amount: runnerEvent.count,
      finite: true,
    });
    overlay.functionSignals.push("risk.trash_own_installed_cards");
    appendFixedBadPublicityHint(overlay, "action", runnerEvent.badPublicity);
  }

  const runnerUtility = engine.runnerUtilityLongtail;
  if (runnerUtility?.kind === "trash_fully_broken_passed_ice") {
    if (
      entry.facts.side !== "runner" ||
      entry.facts.type !== "program" ||
      runnerUtility.timing !== "after_passing_fully_broken_ice" ||
      runnerUtility.target !== "that_ice" ||
      runnerUtility.visibility !== "public" ||
      !Array.isArray(runnerUtility.costs) ||
      runnerUtility.costs.length !== 2 ||
      runnerUtility.costs.filter(
        (cost) => cost?.kind === "trash_source" && cost.amount === 1,
      ).length !== 1 ||
      runnerUtility.costs.filter(
        (cost) =>
          cost?.kind === "target_rez_cost" && cost.target === "that_ice",
      ).length !== 1
    )
      throw new Error("card_spec_unknown_post_pass_trash_shape");
    overlay.effects.push(
      {
        kind: "ice_trash",
        scope: "ice",
        timing: "encounter_resolution",
        resource: "credits",
        target: "trash_fully_broken_passed_ice",
        finite: true,
      },
      {
        kind: "program_trash",
        scope: "installed_program",
        timing: "encounter_resolution",
        target: "source.trash",
        finite: true,
      },
    );
    overlay.conditions.push(
      { kind: "requires_encounter" },
      { kind: "requires_rezzed_ice" },
    );
    overlay.functionSignals.push(
      "ice.trash",
      "economy.dynamic_rez_cost",
      "risk.self_trash",
    );
    overlay.tacticSignals.push("ice.trash");
    overlay.roles.push("ice_trash", "fully_broken_ice");
  }
  if (runnerUtility?.kind === "derez_fully_broken_passed_ice_and_end_run") {
    if (
      runnerUtility.cost.kind !== "credit" ||
      !Number.isInteger(runnerUtility.cost.amount) ||
      runnerUtility.cost.amount < 0 ||
      runnerUtility.timing !== "after_passing_fully_broken_ice" ||
      runnerUtility.target !== "that_ice" ||
      runnerUtility.visibility !== "public"
    )
      throw new Error("card_spec_unknown_post_pass_derez_shape");
    overlay.effects.push({
      kind: "rez",
      scope: "ice",
      timing: "encounter_resolution",
      target: "derez",
      finite: true,
    });
    overlay.conditions.push(
      { kind: "requires_encounter" },
      { kind: "requires_rezzed_ice" },
    );
    overlay.functionSignals.push("ice.derez");
    overlay.tacticSignals.push("ice.derez");
    overlay.roles.push("derez", "fully_broken_ice");
    overlay.effects.push({
      kind: "future_run_effect",
      scope: "run_path",
      timing: "encounter_resolution",
      target: "ends_run_after_effect",
      finite: true,
    });
    overlay.functionSignals.push("run.ends_run_after_effect");
    overlay.tacticSignals.push("run.ends_run_after_effect");
    if (
      entry.facts.type === "event" &&
      engine.abilities?.some(
        (ability) =>
          ability.kind === "on_play" &&
          ability.effects?.some((effect) => effect.kind === "make_run"),
      )
    ) {
      overlay.functionSignals.push(
        "run.any_server",
        "run.event_tempo",
        "run.make_run",
      );
      overlay.tacticSignals.push(
        "run.make_run",
        "run.any_server",
        "run.event_tempo",
      );
      overlay.roles.push("run_event");
    }
  }
  if (
    runnerUtility?.kind === "hidden_resource_post_meat_damage_random_hq_discard"
  ) {
    if (
      runnerUtility.cost.kind !== "trash_source" ||
      runnerUtility.amount !== 2 ||
      runnerUtility.visibility !== "hidden_info_barrier"
    )
      throw new Error("card_spec_unknown_hidden_retaliation_shape");
    appendHiddenResourceEffects(overlay.effects);
    overlay.effects.push(
      {
        kind: "global_modifier",
        scope: "runner",
        target: "resource.connection",
        timing: "persistent",
      },
      {
        kind: "prevention_replacement",
        scope: "runner",
        target: "defense.damage_retaliation",
        timing: "persistent",
      },
      {
        kind: "persistent_counter_effect",
        amount: 2,
        finite: true,
        resource: "cards",
        scope: "hq",
        target: "random_discard",
        timing: "persistent",
      },
    );
    overlay.functionSignals.push(
      ...hiddenResourceFunctionSignals(),
      "corp.random_discard_pressure",
      "defense.damage_retaliation",
      "resource.connection",
    );
    overlay.roles.push(
      "connection",
      "hidden_zone_tool",
      "random_discard_pressure",
      "resource",
    );
  }

  if (
    runnerUtility?.kind ===
    "replace_installed_program_trash_with_host_on_source"
  ) {
    overlay.effects.push({
      kind: "program_trash_prevention",
      scope: "runner",
      timing: "prevention_window",
      resource: "cards",
      target: "installed_program",
      repeatable: true,
    });
    overlay.conditions.push({ kind: "requires_prevention_window" });
    overlay.functionSignals.push("defense.program_trash_prevention");
    overlay.roles.push("trash_prevention");
  }

  for (const source of engine.trashPreventionSources ?? []) {
    if (source.kind !== "prevent_installed_card_trash") continue;
    if (
      source.protectsCardTypes.length !== 1 ||
      source.protectsCardTypes[0] !== "resource" ||
      source.excludesSelf !== true ||
      source.activeOnlyDuring !== "corp_turn" ||
      source.mode !== "one_or_more_simultaneous" ||
      source.cost.kind !== "trash_source" ||
      source.priority !== 30 ||
      source.visibility !== "public"
    ) {
      overlay.effects.push({
        kind: "prevention_replacement",
        scope: "installed_card",
        target: "defense.installed_card_trash_prevention",
        timing: "prevention_window",
      });
      overlay.conditions.push({ kind: "requires_prevention_window" });
      overlay.functionSignals.push("defense.installed_card_trash_prevention");
      overlay.roles.push("trash_prevention");
      continue;
    }
    appendHiddenResourceEffects(overlay.effects);
    overlay.effects.push({
      kind: "prevention_replacement",
      scope: "runner",
      target: "defense.resource_trash_prevention",
      timing: "persistent",
    });
    overlay.conditions.push({ kind: "requires_prevention_window" });
    overlay.functionSignals.push(
      ...hiddenResourceFunctionSignals(),
      "defense.resource_trash_prevention",
    );
    overlay.roles.push("hidden_zone_tool", "resource", "trash_prevention");
  }
  return overlay;
}

function appendHiddenResourceEffects(
  effects: NonNullable<AiCardHint["effects"]>,
): void {
  effects.push(
    {
      kind: "global_modifier",
      scope: "runner",
      target: "resource.hidden",
      timing: "persistent",
    },
    {
      kind: "prevention_replacement",
      scope: "runner",
      target: "hidden.runner_resource",
      timing: "persistent",
    },
    {
      kind: "global_modifier",
      scope: "runner",
      target: "resource.hidden_one_shot",
      timing: "persistent",
    },
    {
      kind: "prevention_replacement",
      scope: "runner",
      target: "hidden.one_shot_resource",
      timing: "persistent",
    },
    {
      kind: "prevention_replacement",
      scope: "runner",
      target: "hidden.reveals_on_use",
      timing: "persistent",
    },
    {
      kind: "prevention_replacement",
      scope: "runner",
      target: "hidden.reveals_on_trash",
      timing: "persistent",
    },
  );
}

function hiddenResourceFunctionSignals(): string[] {
  return [
    "hidden.one_shot_resource",
    "hidden.reveals_on_trash",
    "hidden.reveals_on_use",
    "hidden.runner_resource",
    "resource.hidden",
    "resource.hidden_one_shot",
  ];
}

export function derivedMechanicalPlanRoles(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): string[] {
  const closedExtended = usesClosedExtendedMechanicalProfile(entry);
  if (!usesExtendedMechanicalSemantics(entry) && !closedExtended) return [];
  const engine = entry.planning.engine;
  const roles = new Set<string>();
  if (engine.successfulRunFollowups?.some((f) => f.kind === "corp_root_to_hq"))
    roles.add("protect_remote");
  if (
    closedExtended
      ? engine.scoredAgenda !== undefined ||
        engine.agendaAccessReplacement?.kind === "install_as_runner_program"
      : engine.scoredAgenda !== undefined
  )
    roles.add("score_agenda");
  if (
    engine.icebreakerAbilities !== undefined &&
    engine.installTargetBinding === undefined &&
    engine.icebreakerEncounterStrengthBonus === undefined &&
    engine.icebreakerSubtypeChange === undefined &&
    entry.planning.planningAnnotations?.card?.some(
      (annotation) =>
        annotation.kind === "tactic_interpretation" &&
        annotation.use === "coverage.breaker",
    ) === true
  )
    roles.add("break_ice");
  if (
    !closedExtended &&
    engine.abilities?.some((ability) =>
      ability.effects?.some((effect) => effect.kind === "draw_cards"),
    )
  )
    roles.add("draw");
  if (
    closedExtended &&
    (engine.corpUtility?.kind ===
      "draw_corp_cards_then_shuffle_hq_card_into_rd" ||
      engine.scoredAgenda?.kind === "corp_start_turn_mandatory_draw")
  )
    roles.add("draw");
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some((effect) => effect.kind === "remove_tags"),
    )
  )
    roles.add("recover_from_tags");
  if (
    engine.corpUtility?.kind === "purge_virus_location_or_draw_then_bottom_hq"
  )
    roles.add("draw");
  if (
    engine.hardwareDeck === true ||
    engine.runnerUtilityLongtail?.kind === "base_memory_equals_grip_count"
  )
    roles.add("runner_install_hardware");
  if (
    engine.restrictedHostedCreditSource?.usableFor.includes("increase_link") &&
    entry.facts.type === "resource"
  )
    roles.add("increase_link");
  return [...roles];
}

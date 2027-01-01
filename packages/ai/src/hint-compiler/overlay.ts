import { creditGainHintAmount } from "./credit-gain";
import type { PlanningEntry, GenericTypedHintOverlay } from "./types";
import { appendConditionalRuleHints } from "./conditional-rules";
import {
  canonicalCapabilityId,
  isCorpVirusRezCostRule,
  corpStartCreditProfile,
  runnerTrashCostReduction,
} from "@netgrid/cards/planning";
import { deriveMaintenanceHintOverlay } from "../card-spec-maintenance-hints";
import {
  appendTypedCondition,
  appendGenericAbilityCosts,
  appendGenericAbilityEffect,
  appendGenericTargetProfile,
  appendScoredAgendaActivatedAbilityMarker,
  appendTraceOutcome,
  virusCounterHintTarget,
  appendHostedCreditLifecycleEffect,
  appendStackInspectionEffects,
  controlledSide,
  appendScoredAgendaProjection,
} from "./typed-effects";
import { isSelfOnlyIceStrengthModifier } from "./mechanics";

/**
 * Projects only closed CardSpec unions. This deliberately does not consult
 * card ids, rules text, labels, or legacy hint payloads.
 */
export function deriveGenericTypedHintOverlay(
  entry: PlanningEntry,
): GenericTypedHintOverlay {
  const overlay: GenericTypedHintOverlay = {
    effects: [],
    conditions: [],
    functionSignals: [],
    targetProfiles: [],
  };
  const engine = entry.planning.engine;
  appendConditionalRuleHints(entry, overlay);
  const ownDeparture = engine.lifecycle?.on_own_runner_installation_departure_damage;
  if (ownDeparture)
    for (const [index, packet] of ownDeparture.packets.entries())
      overlay.effects.push({
        kind: "delayed_penalty",
        scope: "runner",
        timing: "on_leave_play",
        target: `ordered_departure_damage_packet:${index + 1}`,
        resource: packet.damageType === "core" ? "brain_damage"
          : packet.damageType === "meat" ? "meat_damage" : "net_damage",
        amount: packet.amount,
        finite: true,
      });
  if (engine.runnerCentralRunCreditBanks) {
    for (const server of ["hq", "rd", "archives"] as const) {
      const amount = engine.runnerCentralRunCreditBanks.credits[server];
      if (amount === undefined) continue;
      overlay.effects.push({
        kind: "economy",
        scope: server === "rd" ? "rnd" : server,
        timing: "after_successful_run",
        target: "run.central_success_credit_bank",
        resource: "credits",
        amount,
        finite: true,
      });
    }
    overlay.functionSignals.push("economy.successful_run_credit");
  }
  const programme = engine.runnerConnectionRunProgramme;
  if (programme) {
    overlay.effects.push(
      {
        kind: "extra_action",
        scope: "runner",
        timing: "action",
        resource: "actions",
        target: "run.three_distinct_forts",
        amount: programme.runActions,
        finite: true,
      },
      {
        kind: "tag",
        scope: "runner",
        timing: "start_of_turn",
        resource: "tags",
        target: "runner.connection_upkeep_or_tag",
        amount: programme.tagAmount,
      },
      {
        kind: "conditional_start_of_turn_economy",
        scope: "runner",
        timing: "start_of_turn",
        resource: "credits",
        target: "runner.installed_connections_after_upkeep",
        amountKind: "dynamic",
        incomeCondition: {
          kind: "runner_installed_connections_after_upkeep",
          connectionsPerCredit: programme.connectionsPerCredit,
        },
      },
    );
    overlay.functionSignals.push("run.future_payoff", "economy.generic");
  }

  for (const followup of engine.successfulRunFollowups ?? []) {
    if (followup.kind === "optional_tags_for_credits") {
      overlay.effects.push({
        kind: "economy",
        scope: "runner",
        timing: "after_successful_run",
        target: "run.tag_credit_exchange",
        resource: "credits",
        amount: followup.creditAmount,
        repeatable: true,
        tagCreditExchange: {
          capabilityId: canonicalCapabilityId(
            entry.facts.id,
            followup.capabilityKey,
          ),
          tagAmount: followup.tagAmount,
          creditAmount: followup.creditAmount,
          timing: followup.timing,
        },
      });
      overlay.functionSignals.push(
        "economy.successful_run_credit",
        "tag.self_tag_risk",
      );
      continue;
    }
    if (followup.kind === "runner_pay_or_take_tags") {
      if (
        !Number.isSafeInteger(followup.creditCost) ||
        followup.creditCost < 0 ||
        !Number.isSafeInteger(followup.tags) ||
        followup.tags <= 0
      )
        throw Error("card_spec_run_tag_toll_amount_invalid");
      overlay.effects.push({
        kind: "run_tax",
        scope: "fort",
        timing: "after_successful_run",
        target: "run.pay_or_take_tags",
        resource: "credits",
        amount: followup.creditCost,
        repeatable: true,
        payOrTakeTags: {
          capabilityId: canonicalCapabilityId(
            entry.facts.id,
            followup.capabilityKey,
          ),
          creditCost: followup.creditCost,
          tags: followup.tags,
        },
      });
      overlay.functionSignals.push("run.pay_or_take_tags", "tax.runner_credit");
      continue;
    }
    if (followup.kind === "corp_stored_access_limit") {
      if (!Number.isSafeInteger(followup.maximum) || followup.maximum < 1)
        throw Error("card_spec_stored_access_limit_invalid");
      overlay.effects.push({
        kind: "remote_protection",
        scope: "fort",
        timing: "after_successful_run",
        target: "access.corp_stored_access_limit",
        resource: "cards",
        amountKind: "dynamic",
        finite: false,
        storedAccessLimit: {
          capabilityId: canonicalCapabilityId(
            entry.facts.id,
            followup.capabilityKey,
          ),
          maximum: followup.maximum,
          upgradeAccess: followup.upgradeAccess,
        },
      });
      overlay.functionSignals.push("access.corp_stored_access_limit");
      continue;
    }
    if (followup.kind !== "corp_root_to_hq") continue;
    const creditCost = followup.costs.find((c) => c.kind === "credit");
    if (!creditCost) throw Error("card_spec_root_to_hq_credit_cost_missing");
    overlay.effects.push({
      kind: "remote_protection",
      scope: "fort",
      timing: "after_successful_run",
      target: "remote.root_to_hq_rescue",
      amount: followup.amount,
      repeatable: true,
      rootToHqRescue: {
        capabilityId: canonicalCapabilityId(
          entry.facts.id,
          followup.capabilityKey,
        ),
        activationCredits: creditCost.amount,
        entersMaintenance: true,
        target: followup.target,
      },
    });
    overlay.functionSignals.push("remote.root_to_hq_rescue");
  }
  const maintenance = deriveMaintenanceHintOverlay(entry);
  overlay.effects.push(...maintenance.effects);
  overlay.conditions.push(...maintenance.conditions);
  overlay.functionSignals.push(...maintenance.functionSignals);

  if (engine.creditLossRecovery) {
    overlay.effects.push({
      kind: "counter_economy",
      scope: "corp",
      timing: "persistent",
      resource: "credits",
      target: "economy.opponent_loss_reserve",
      amountKind: "dynamic",
      economyMode: "bank_load",
    });
    overlay.functionSignals.push("economy.hosted_credit_bank");
  }

  if (engine.normalAdvanceReward)
    overlay.functionSignals.push("score.fast_advance_support");

  for (const modifier of engine.modifiers ?? []) {
    const reduction = runnerTrashCostReduction(modifier);
    if (reduction) {
      overlay.effects.push({
        kind: "global_modifier",
        scope: "runner",
        timing: "persistent",
        resource: "credits",
        target: `access.${reduction.appliesTo.cardType}_trash_cost_reduction`,
        amount: reduction.amount,
      });
      overlay.functionSignals.push("access.trash_cost_reduction");
      continue;
    }
    if (
      modifier.kind !== "trash_cost" ||
      modifier.targetScope !== "stored_and_installed"
    )
      continue;
    overlay.effects.push({
      kind: "global_modifier",
      scope: "fort",
      timing: "persistent",
      resource: "credits",
      target: "access.fort_trash_cost",
      amount: modifier.amount,
      trashProtection: {
        cardType: modifier.appliesTo.cardType,
        targetScope: modifier.targetScope,
        includeSource: modifier.includeSource === true,
        persistsUntilRunEndIfSourceTrashed:
          modifier.persistsUntilRunEndIfSourceTrashed === true,
      },
    });
    overlay.functionSignals.push("access.fort_trash_cost");
  }

  const tagReceiptRemoval = engine.lifecycle?.on_runner_run_tag_receipt;
  if (tagReceiptRemoval?.effect === "trash_source_remove_one_tag") {
    overlay.effects.push({
      kind: "tag_prevention",
      scope: "runner",
      timing: "during_run",
      resource: "tags",
      target: "remove_tags_after_receipt",
      amount: 1,
      finite: true,
    });
    overlay.conditions.push({ kind: "requires_during_run" });
    overlay.functionSignals.push("tag.removal");
  }
  const maintenanceFollowup = engine.lifecycle?.on_runner_normal_maintenance;
  if (maintenanceFollowup) {
    overlay.conditions.push({ kind: "requires_normal_maintenance_completed" });
    if (maintenanceFollowup.kind === "optional_run_after_first") {
      overlay.effects.push({
        kind: "future_run_effect",
        scope: "runner",
        timing: "after_normal_maintenance",
        target: "first_normal_maintenance_immediate_click_free_run",
        amount: 1,
        repeatable: true,
      });
    } else {
      overlay.effects.push({
        kind: "persistent_counter_effect",
        scope: "ice",
        timing: "after_normal_maintenance",
        resource: "counters",
        target: "trash_source_add_wear_to_rezzed_ice",
        amount: 2,
        finite: true,
      });
      overlay.conditions.push({ kind: "requires_rezzed_ice" });
    }
  }

  const maintenanceReward = engine.normalMaintenanceReward;
  if (maintenanceReward !== undefined) {
    if (
      maintenanceReward.availability !== "runner_installed" ||
      maintenanceReward.trigger !== "first_own_normal_maintenance_completed" ||
      maintenanceReward.optional !== true ||
      maintenanceReward.effect.kind !== "draw_cards" ||
      !Number.isSafeInteger(maintenanceReward.effect.amount) ||
      maintenanceReward.effect.amount <= 0
    )
      throw Error("card_spec_unknown_normal_maintenance_reward_shape");
    overlay.effects.push({
      kind: "draw",
      scope: "runner",
      timing: "after_normal_maintenance",
      resource: "cards",
      target: "maintenance.first_completion_optional_draw",
      amount: maintenanceReward.effect.amount,
      repeatable: true,
    });
    overlay.conditions.push({ kind: "requires_normal_maintenance_completed" });
    overlay.functionSignals.push("draw.controller_draw", "setup.draw");
  }

  if (engine.runnerInstallationReward) {
    overlay.effects.push({
      kind: "draw",
      scope: "runner",
      timing: "after_reinstallation",
      resource: "cards",
      target: "installation.first_reinstallation_optional_draw",
      amount: engine.runnerInstallationReward.effect.amount,
      repeatable: true,
    });
    overlay.conditions.push({ kind: "requires_first_reinstallation" });
    overlay.functionSignals.push("draw.controller_draw", "setup.draw");
  }

  if (engine.firstDamageReward) {
    overlay.effects.push({
      kind: "draw",
      scope: "runner",
      timing: "after_first_damage",
      resource: "cards",
      target: "damage.first_suffered_optional_draw",
      amount: engine.firstDamageReward.effect.amount,
      repeatable: true,
    });
    overlay.conditions.push({ kind: "requires_first_damage_suffered" });
    overlay.functionSignals.push("draw.controller_draw", "setup.draw");
  }

  for (const access of engine.accessEffects ?? [])
    for (const effect of access.effects)
      if (effect.kind === "add_tags") {
        // Access tags are independent of a nested trace or damage outcome.
        // The access zone/payment contract remains owned by the engine.
        overlay.effects.push({
          kind: "tag_source",
          scope: "runner",
          timing: "on_access",
          resource: "tags",
          target: "tag.source",
          amount: effect.amount,
          finite: true,
        });
        overlay.functionSignals.push("tag.source", "access.corp_tag_ambush");
      }

  const relativeTrace = engine.relativeIce?.dynamicTraceSubroutines;
  if (relativeTrace !== undefined) {
    if (
      engine.relativeIce?.kind !== "rezzed_ice_outside_this_ice" ||
      relativeTrace.visibility !== "public" ||
      !Number.isSafeInteger(relativeTrace.traceLimit) ||
      relativeTrace.traceLimit < 0 ||
      relativeTrace.traceSuccessEffect.type !== "add_tag" ||
      !Number.isSafeInteger(relativeTrace.traceSuccessEffect.amount) ||
      relativeTrace.traceSuccessEffect.amount <= 0
    )
      throw new Error("card_spec_unknown_relative_ice_dynamic_trace_shape");
    overlay.effects.push(
      {
        kind: "trace",
        scope: "trace",
        timing: "encounter_resolution",
        target: "corp_ice.outer_ice_scaling",
        amountKind: "dynamic",
      },
      {
        kind: "tag_source",
        scope: "runner",
        timing: "trace_success",
        resource: "tags",
        target: "tag.source",
        amount: relativeTrace.traceSuccessEffect.amount,
        finite: true,
      },
    );
    overlay.functionSignals.push(
      "corp_ice.outer_ice_scaling",
      "corp_ice.trace_source",
      "corp_ice.tag_source",
      "trace.source",
      "tag.source",
    );
    overlay.conditions.push({ kind: "requires_trace_attempt" });
  }

  for (const ability of engine.abilities ?? []) {
    appendTypedCondition(overlay.conditions, ability.condition);
    appendGenericAbilityCosts(overlay, entry, ability);
    for (const effect of ability.effects ?? []) {
      appendGenericAbilityEffect(overlay, entry, ability, effect);
      appendGenericTargetProfile(overlay.targetProfiles, ability, effect);
    }
    appendScoredAgendaActivatedAbilityMarker(overlay, entry, ability);
  }

  for (const modifier of engine.modifiers ?? [])
    if (modifier.kind === "new_data_fort_creation_lock") {
      overlay.effects.push({
        kind: "global_modifier",
        scope: "corp",
        timing: "persistent",
        target: "remote.new_fort_creation_lock",
        repeatable: true,
      });
      overlay.functionSignals.push(
        "remote.new_fort_creation_lock",
        "tax.corp_remote_creation_removal",
      );
    }

  for (const subroutine of engine.printedSubroutines ?? []) {
    if (subroutine.kind === "choose_mode") {
      overlay.conditions.push({ kind: "requires_unbroken_subroutine" });
      overlay.targetProfiles.push({
        schemaVersion: "target-profile-v1",
        kind: "mode_choice",
        timing: "encounter_resolution",
        targetType: "mode_choice",
        purpose: "Choose one currently offered printed mode",
        hiddenInfoPolicy: "legal_options_only",
      });
      overlay.functionSignals.push("corp_ice.exclusive_mode_choice");
      for (const mode of subroutine.modes) {
        const effect = mode.subroutine;
        if (effect.kind === "trace") {
          // A possible exclusive trace is a source fact, not a guarantee that
          // this option will be selected or paid together with another mode.
          overlay.functionSignals.push("trace.source", "corp_ice.trace_source");
          overlay.effects.push({
            kind: "trace",
            scope: "trace",
            timing: "encounter_resolution",
            target: "corp_ice.optional_trace_mode",
            finite: true,
          });
          // Potential trace outcomes describe this option only; amounts from
          // alternative modes are never added into a guaranteed path cost.
          for (const success of effect.onSuccess)
            appendTraceOutcome(
              overlay,
              success,
              "encounter_resolution",
              "corp_ice.optional_mode",
            );
        } else if (effect.kind === "runner_lose_actions") {
          overlay.functionSignals.push(
            "corp_ice.runner_action_loss",
            "risk.action_loss",
          );
          overlay.effects.push({
            kind: "action_penalty",
            scope: "runner",
            timing: "encounter_resolution",
            resource: "actions",
            target: "corp_ice.optional_remaining_action_loss_mode",
            amountKind: "dynamic",
            finite: true,
          });
        } else if (effect.kind === "end_the_run") {
          overlay.functionSignals.push("corp_ice.end_run", "ice.etr");
          overlay.effects.push({
            kind: "etr",
            scope: "run_path",
            timing: "encounter_resolution",
            target: "corp_ice.optional_end_run_mode",
            finite: true,
          });
        } else if (effect.kind === "end_the_run_unless_runner_pays") {
          overlay.functionSignals.push(
            "corp_ice.end_run",
            "corp_ice.encounter_tax",
            "ice.etr",
          );
          if (
            !overlay.effects.some(
              (effect) =>
                effect.target === "corp_ice.exclusive_pay_or_end_run_modes",
            )
          )
            overlay.effects.push({
              kind: "etr",
              scope: "run_path",
              timing: "encounter_resolution",
              resource: "credits",
              target: "corp_ice.exclusive_pay_or_end_run_modes",
              amountKind: "dynamic",
              finite: true,
            });
        }
      }
    }
    if (subroutine.kind === "trace") {
      overlay.effects.push({
        kind: "trace",
        scope: "trace",
        timing: "encounter_resolution",
        target: "trace.source",
        finite: true,
      });
      overlay.functionSignals.push("corp_ice.trace_source", "trace.source");
      overlay.conditions.push({ kind: "requires_trace_attempt" });
      for (const success of subroutine.onSuccess)
        appendTraceOutcome(
          overlay,
          success,
          "encounter_resolution",
          "corp_ice",
        );
    }
    if (subroutine.kind === "prohibit_break_and_jack_out_next_ice") {
      overlay.effects.push(
        {
          kind: "future_encounter_effect",
          scope: "run_path",
          timing: "encounter_resolution",
          target: "corp_ice.next_ice_break_lock",
          finite: true,
        },
        {
          kind: "no_jack_out",
          scope: "run_path",
          timing: "encounter_resolution",
          target: "corp_ice.next_ice_jack_out_lock",
          finite: true,
        },
      );
      overlay.conditions.push({ kind: "requires_remaining_ice" });
      overlay.functionSignals.push(
        "corp_ice.next_ice_break_lock",
        "corp_ice.next_ice_jack_out_lock",
      );
    }
    if (subroutine.kind === "runner_run_lock_actions") {
      overlay.effects.push({
        kind: "run_lock",
        scope: "runner",
        timing: "encounter_resolution",
        resource: "actions",
        target: "corp_ice.run_lock",
        amount: subroutine.amount,
        finite: true,
      });
      overlay.functionSignals.push("corp_ice.run_lock", "run.lock");
    }
    if (
      subroutine.kind === "runner_forgoes_next_action" ||
      subroutine.kind === "end_the_run_and_runner_forgoes_next_action"
    ) {
      overlay.effects.push({
        kind: "action_penalty",
        scope: "runner",
        timing: "encounter_resolution",
        resource: "actions",
        target: "corp_ice.runner_action_loss",
        amount: 1,
        finite: true,
      });
      overlay.functionSignals.push(
        "corp_ice.runner_action_loss",
        "risk.action_loss",
      );
    }
  }

  if (
    engine.runnerUtilityLongtail?.kind ===
    "central_run_strength_marker_access_ice_install"
  ) {
    overlay.effects.push(
      {
        kind: "extra_action",
        scope: "runner",
        timing: "action",
        resource: "actions",
        target: "central_only_run_for_icebreaker_strength_counter",
        amount: 1,
      },
      {
        kind: "access_replacement",
        scope: "central",
        timing: "successful_run",
        target:
          "corp_outermost_free_install_rez_of_actually_accessed_ice_no_steal_no_trash",
        repeatable: false,
      },
    );
    overlay.functionSignals.push(
      "run.central_limited_extra_action",
      "risk.negative_breaker_trash",
      "access.accessed_ice_installation",
    );
  }
  if (
    engine.runnerUtilityLongtail?.kind ===
    "resource_sacrifice_remote_run_no_access_trash"
  ) {
    overlay.effects.push({
      kind: "extra_action",
      scope: "runner",
      timing: "action",
      resource: "actions",
      target: "subsidiary_only_run_for_installed_resource",
      amount: 1,
    });
    overlay.functionSignals.push(
      "run.subsidiary_limited_extra_action",
      "risk.installed_card_trash_cost",
      "access.trash_forbidden_keeps_steal",
    );
  }
  if (
    engine.runnerUtilityLongtail?.kind ===
    "central_stored_access_trash_and_grip_redraw"
  ) {
    overlay.effects.push(
      {
        kind: "extra_action",
        scope: "runner",
        timing: "action",
        resource: "actions",
        target: "central_only_run_for_permanent_hand_size_reduction",
        amount: 1,
      },
      {
        kind: "access_replacement",
        scope: "central",
        timing: "on_access",
        target:
          "one_current_stored_card_free_trash_absolute_prohibitions_apply",
        amount: 1,
        repeatable: false,
      },
      {
        kind: "draw",
        scope: "runner",
        timing: "action",
        resource: "cards",
        target: "shuffle_grip_into_stack_then_redraw",
        amount: 2,
      },
    );
    overlay.functionSignals.push(
      "run.central_limited_extra_action",
      "access.free_trash",
    );
  }
  const virus = engine.virusCounter;
  if (virus?.addOnSuccessfulRun !== undefined) {
    const successfulRunScope =
      virus.addOnSuccessfulRun.server === "rd"
        ? "rnd"
        : virus.addOnSuccessfulRun.server === "any"
          ? "server"
          : virus.addOnSuccessfulRun.server === "subsidiary_data_fort"
            ? "remote"
            : virus.addOnSuccessfulRun.server;
    overlay.effects.push({
      kind: "persistent_counter_effect",
      scope: successfulRunScope,
      timing: "successful_run",
      resource: "counters",
      target: `virus.${virusCounterHintTarget(
        virus.addOnSuccessfulRun.counterScope,
      )}`,
      amount: virus.addOnSuccessfulRun.amount,
      repeatable: true,
    });
    overlay.conditions.push({ kind: "requires_successful_run" });
    if (virus.addOnSuccessfulRun.requiresPassedIce)
      overlay.conditions.push({ kind: "requires_passed_ice" });
    overlay.functionSignals.push(
      "virus.counter_gain_on_successful_run",
      "virus.corp_purgeable_counter",
    );
  }
  if (
    virus?.continuousEffect?.kind === "reveal_corp_hq_discards_at_threshold"
  ) {
    overlay.effects.push({
      kind: "hq_info",
      scope: "hq",
      timing: "persistent",
      resource: "cards",
      target: "public_hq_discards_at_counter_threshold",
      amount: virus.continuousEffect.threshold,
      repeatable: true,
    });
    overlay.functionSignals.push("virus.public_hq_discard_information");
  }
  if (virus?.iceRezCost !== undefined) {
    const cost = virus.iceRezCost;
    if (
      !isCorpVirusRezCostRule(cost) ||
      virus.addOnSuccessfulRun?.counterScope.kind !== "shared_corp_pool"
    )
      throw new Error("card_spec_unknown_virus_rez_cost_shape");
    overlay.effects.push({
      kind: "run_tax",
      scope: "corp",
      timing: "on_rez",
      resource: "credits",
      target: "virus.ice_rez_cost_per_consumed_counter_group",
      amountKind: "dynamic",
      repeatable: true,
    });
    overlay.functionSignals.push("virus.ice_rez_cost_consumes_counter_groups");
  }
  if (virus?.centralAccessCountModifier !== undefined) {
    overlay.effects.push({
      kind: "multiaccess",
      scope: virus.centralAccessCountModifier.server === "rd" ? "rnd" : "hq",
      timing: "persistent",
      resource: "cards",
      target: "virus.central_access_per_counter",
      repeatable: true,
    });
    overlay.functionSignals.push("virus.central_access_per_counter");
  }
  if (virus?.accessTrash !== undefined) {
    overlay.effects.push({
      kind: "persistent_counter_effect",
      scope: virus.accessTrash.server === "rd" ? "rnd" : "hq",
      timing: "on_access",
      resource: "counters",
      target: "access_trash_pressure",
      amount: virus.accessTrash.threshold,
      repeatable: true,
    });
    overlay.functionSignals.push("access.free_trash", "virus.access_trash");
  }
  if (
    virus?.startOfRunnerTurn?.kind === "random_reveal_hq_cards_per_two_counters"
  ) {
    overlay.effects.push({
      kind: "hq_info",
      scope: "hq",
      timing: "start_of_turn",
      resource: "cards",
      target: "random_hq_reveal_per_counter_group",
      amount: virus.startOfRunnerTurn.countPerGroup,
      repeatable: true,
    });
    overlay.functionSignals.push("info.hq_reveal");
  }
  if (virus?.startOfRunnerTurn?.kind === "private_look_top_rd_at_threshold") {
    overlay.effects.push({
      kind: "topdeck_info",
      scope: "rnd",
      timing: "start_of_turn",
      resource: "cards",
      target: "top_cards",
      amount: virus.startOfRunnerTurn.count,
      repeatable: true,
    });
    overlay.functionSignals.push("info.rnd_top");
  }
  if (virus?.startOfCorpTurn?.kind === "draw_extra_cards_per_counter") {
    const start = virus.startOfCorpTurn;
    if (
      !Number.isSafeInteger(start.amountPerCounter) ||
      start.amountPerCounter <= 0 ||
      start.visibility !== "hidden_info_barrier"
    )
      throw new Error("card_spec_unknown_virus_forced_draw_shape");
    overlay.effects.push({
      kind: "persistent_counter_effect",
      scope: "corp",
      timing: "start_of_turn",
      resource: "cards",
      target: "virus.corp_forced_draw_per_counter",
      amount: start.amountPerCounter,
      amountKind: "dynamic",
      repeatable: true,
    });
    overlay.functionSignals.push("virus.corp_forced_draw_per_counter");
  }
  if (virus?.startOfCorpTurn?.kind === "roll_per_counter_add_bad_publicity") {
    const start = virus.startOfCorpTurn;
    if (
      start.counterSource !== "corp_purgeable_runner_virus_counter" ||
      start.dieSize !== 6 ||
      start.successDieValues.length !== 2 ||
      start.successDieValues[0] !== 5 ||
      start.successDieValues[1] !== 6 ||
      start.amountPerSuccess !== 1 ||
      start.visibility !== "public"
    )
      throw new Error("card_spec_unknown_virus_bad_publicity_roll_shape");
    overlay.effects.push({
      kind: "run_tax",
      scope: "corp",
      timing: "start_of_turn",
      target: "virus.bad_publicity_per_counter_roll",
      amountKind: "dynamic",
      repeatable: true,
    });
    overlay.functionSignals.push(
      "corp.bad_publicity_pressure",
      "risk.random_outcome",
    );
  }
  if (virus !== undefined) {
    overlay.effects.push({
      kind: "delayed_penalty",
      scope: "corp",
      timing: "action",
      resource: "actions",
      target: "virus_purge",
      amount: 3,
      repeatable: true,
    });
    overlay.functionSignals.push("virus.purge_tax");
  }

  for (const modifier of engine.modifiers ?? []) {
    if (modifier.kind === "runner_install_cost") {
      if (modifier.operation === "increase") {
        if (
          modifier.activeWhile !== "rezzed" ||
          modifier.sourceZone !== "corp_root" ||
          modifier.visibility !== "public" ||
          modifier.appliesTo.cardType !== "resource" ||
          modifier.appliesTo.runnerTagged !== true ||
          !Number.isSafeInteger(modifier.amount) ||
          modifier.amount < 1
        )
          throw Error("card_spec_unknown_runner_resource_install_surcharge");
        overlay.effects.push({
          kind: "global_modifier",
          scope: "runner",
          timing: "persistent",
          resource: "credits",
          target: "resource.tagged_install_surcharge",
          amount: modifier.amount,
          repeatable: true,
        });
        overlay.conditions.push(
          { kind: "requires_runner_tagged" },
          { kind: "requires_rezzed_card" },
        );
        overlay.functionSignals.push("tag.payoff");
        continue;
      }
      if (
        modifier.operation !== "reduce" ||
        modifier.activeWhile !== "installed" ||
        modifier.sourceZone !== "runner_installed" ||
        modifier.visibility !== "public" ||
        (modifier.appliesTo.cardType === "program"
          ? modifier.appliesTo.fromZone !== "grip"
          : !modifier.appliesTo.requiredSubtype ||
            (modifier.appliesTo.excludedSubtype !== undefined &&
              (!modifier.appliesTo.excludedSubtype ||
                modifier.appliesTo.excludedSubtype ===
                  modifier.appliesTo.requiredSubtype))) ||
        !Number.isSafeInteger(modifier.amount) ||
        modifier.amount < 0
      )
        throw new Error("card_spec_unknown_runner_install_cost_shape");
      overlay.effects.push({
        kind: "install_discount",
        scope: "runner",
        timing: "persistent",
        resource: "credits",
        target:
          modifier.appliesTo.cardType === "program"
            ? "program.install_from_grip_discount"
            : "hardware.filtered_install_discount",
        amount: modifier.amount,
        repeatable: true,
      });
      overlay.functionSignals.push("setup.install_discount");
    }
    if (
      modifier.kind === "break_ability_use_cost" &&
      modifier.appliesToRunner?.subtype === "noisy"
    )
      overlay.functionSignals.push("tax.noisy_breaker_ability");
    if (modifier.kind === "install_cost") {
      if (!Number.isInteger(modifier.amount) || modifier.amount <= 0)
        throw new Error("card_spec_unknown_install_cost_modifier_shape");
      const sameFort = modifier.appliesTo.sameServerAsSource === true;
      overlay.effects.push({
        kind: modifier.operation === "reduce" ? "install_discount" : "run_tax",
        scope: sameFort ? "fort" : "corp",
        timing: "persistent",
        resource: "credits",
        target:
          modifier.operation === "reduce"
            ? "ice.install_cost_discount"
            : "ice.install_cost_increase",
        amount: modifier.amount,
        repeatable: true,
      });
      overlay.functionSignals.push(
        modifier.operation === "reduce"
          ? "setup.install_discount"
          : "tax.corp_ice_install",
      );
      if (modifier.activeWhile === "rezzed")
        overlay.conditions.push({ kind: "requires_rezzed_card" });
    }
    if (modifier.kind === "access_count") {
      if (!Number.isInteger(modifier.amount) || modifier.amount <= 0)
        throw new Error("card_spec_unknown_access_count_modifier_shape");
      const server = modifier.server === "rd" ? "rnd" : modifier.server;
      overlay.effects.push({
        kind: "multiaccess",
        scope: server,
        timing: "persistent",
        resource: "cards",
        target: `access.${server}_multiaccess`,
        amount: modifier.amount,
        repeatable: true,
      });
      overlay.functionSignals.push(`access.${server}_multiaccess`);
    }
    if (modifier.kind === "agenda_difficulty") {
      if (!Number.isInteger(modifier.amount) || modifier.amount <= 0)
        throw new Error("card_spec_unknown_agenda_difficulty_modifier_shape");
      const operation =
        modifier.operation === "reduce" ? "discount" : "increase";
      overlay.effects.push({
        kind: "global_modifier",
        scope: modifier.appliesTo.corpScoredSameTitle ? "corp" : "remote",
        timing: "persistent",
        target: `score.${modifier.appliesTo.subtype ?? "agenda"}_difficulty_${operation}`,
        ...(modifier.appliesTo.corpScoredSameTitle
          ? {
              agendaDifficultyCondition: {
                kind: "corp_previously_scored_same_title" as const,
              },
            }
          : {}),
        amount: modifier.amount,
        repeatable: true,
      });
      overlay.functionSignals.push(
        `remote.agenda_difficulty_${operation}`,
        `score.agenda_difficulty_${operation}`,
        ...(modifier.appliesTo.subtype === undefined
          ? []
          : [`score.${modifier.appliesTo.subtype}_difficulty_${operation}`]),
      );
    }
    if (modifier.kind === "steal_cost") {
      const isSameFortAgendaStealTax =
        modifier.side === "corp" &&
        modifier.sourceZone === "corp_root" &&
        modifier.sameServerAsSource === true;
      overlay.effects.push(
        {
          kind: "run_tax",
          scope: "accessed_card",
          timing: "on_access",
          resource: "credits",
          target: "agenda_steal_cost",
          amount: modifier.amount,
          repeatable: true,
        },
        {
          kind: "remote_protection",
          scope: "fort",
          timing: "persistent",
          target: "remote.agenda_steal_tax",
          repeatable: true,
        },
      );
      overlay.functionSignals.push(
        "remote.agenda_steal_tax",
        "remote.scoring_protection",
        "tax.runner_credit",
        ...(isSameFortAgendaStealTax ? ["access.agenda_steal_tax"] : []),
      );
    }
    if (
      modifier.kind === "ice_strength" &&
      !isSelfOnlyIceStrengthModifier(modifier)
    ) {
      const runnerWeakensIce =
        entry.facts.side === "runner" && modifier.operation === "reduce";
      overlay.effects.push(
        runnerWeakensIce
          ? {
              kind: "global_modifier",
              scope: "ice",
              timing: "persistent",
              resource: "strength",
              target: "ice.strength_modifier",
              amount: modifier.amount,
              repeatable: true,
            }
          : {
              kind: "remote_protection",
              scope: "ice",
              timing: "persistent",
              resource: "strength",
              target: "ice.corp_strength_support",
              amount: modifier.amount,
              repeatable: true,
            },
      );
      overlay.functionSignals.push("ice.strength_modifier");
      if (!runnerWeakensIce)
        overlay.functionSignals.push("ice.corp_strength_support");
    }
    if (
      modifier.kind === "icebreaker_strength" &&
      modifier.operation === "increase" &&
      modifier.target === "own_active_installed_icebreakers" &&
      modifier.activeWhile === "installed" &&
      modifier.sourceZone === "runner_installed" &&
      modifier.visibility === "public" &&
      modifier.condition?.kind === "encountered_ice_counter_at_least"
    ) {
      overlay.effects.push({
        kind: "global_modifier",
        scope: "installed_card",
        timing: "during_run",
        resource: "strength",
        target: "icebreaker.strength_modifier",
        amount: modifier.amount,
        repeatable: true,
      });
      overlay.functionSignals.push("icebreaker.strength_modifier");
      overlay.conditions.push({ kind: "requires_encounter" });
    }
    if (
      modifier.kind === "additional_subroutine" &&
      modifier.subroutine.kind === "end_the_run_unless_runner_pays"
    ) {
      const scope = modifier.appliesTo.sameServerAsSource ? "fort" : "ice";
      overlay.effects.push(
        {
          kind: "run_tax",
          scope,
          timing: "during_run",
          resource: "credits",
          target: "run.corp_pay_or_end_run",
          amount: modifier.subroutine.amount,
          repeatable: true,
        },
        {
          kind: "remote_protection",
          scope,
          timing: "persistent",
          target: "remote.scoring_protection",
          repeatable: true,
        },
      );
      overlay.functionSignals.push(
        "run.corp_pay_or_end_run",
        "remote.scoring_protection",
        "tax.runner_credit",
      );
    }
  }
  for (const window of engine.fortRunWindows ?? []) {
    if (window.kind === "gain_credits_after_unsuccessful_run_on_same_fort") {
      overlay.effects.push({
        kind: "unsuccessful_run_economy",
        scope: "fort",
        timing: "after_unsuccessful_run",
        resource: "credits",
        amount: window.amount,
        unsuccessfulRunLimit: window.limit ?? "each",
        repeatable: true,
      });
    }
    if (window.kind === "expose_unrezzed_ice_at_run_start") {
      overlay.effects.push({
        kind: "expose_info",
        scope: "installed_card",
        timing: "during_run",
        target: "info.expose_installed_card",
        amount: window.max,
        finite: true,
      });
      overlay.functionSignals.push(
        "info.expose_installed_card",
        "maintenance.cost_disables_source",
      );
    }
    if (
      window.kind ===
        "move_rezzed_ice_from_other_fort_to_outermost_at_run_start" ||
      window.kind === "swap_rezzed_ice_between_forts_at_run_start"
    ) {
      overlay.effects.push({
        kind: "future_encounter_effect",
        scope: "run_path",
        timing: "during_run",
        target: "ice.corp_fort_defense",
        repeatable: true,
      });
      overlay.functionSignals.push(
        "ice.corp_fort_defense",
        "remote.scoring_protection",
      );
    }
    if (window.kind === "move_rezzed_ice_from_other_fort_to_innermost") {
      overlay.effects.push({
        kind: "future_encounter_effect",
        scope: "run_path",
        timing: "during_run",
        target: "ice.corp_relocate_after_last_ice",
        finite: true,
      });
      overlay.functionSignals.push(
        "ice.corp_fort_defense",
        "remote.scoring_protection",
      );
    }
    if (window.kind === "install_grip_program_before_encounter") {
      overlay.effects.push({
        kind: "install",
        scope: "runner",
        timing: "during_run",
        target: "program",
        installCost: "normal",
      });
      overlay.functionSignals.push(
        "runner.pre_encounter_grip_program_install",
        "maintenance.cost_disables_source",
      );
    }

    if (window.kind === "corp_trace_bits_during_runs_on_this_fort") {
      overlay.effects.push({
        kind: "trace_credit",
        scope: "fort",
        timing: "during_run",
        resource: "credits",
        target: "trace.corp_credit_support",
        amount: window.amount,
        repeatable: true,
      });
      overlay.functionSignals.push("trace.corp_credit_support");
    }
    if (window.kind === "block_stealth_bits_during_runs_on_this_fort") {
      overlay.effects.push({
        kind: "run_tax",
        scope: "fort",
        timing: "during_run",
        resource: "credits",
        target: "run.corp_stealth_credit_lockout",
        repeatable: true,
      });
      overlay.functionSignals.push(
        "run.corp_stealth_credit_lockout",
        "tax.runner_credit",
      );
    }
    if (window.kind === "discounted_rez_ice_on_this_fort") {
      overlay.effects.push({
        kind: "rez_discount",
        scope: "fort",
        timing: "during_run",
        resource: "credits",
        target: "ice.corp_rez_discount",
        repeatable: true,
      });
      overlay.functionSignals.push(
        "economy.rez_discount",
        "ice.corp_rez_discount",
        "remote.scoring_protection",
      );
    }
    if (window.kind === "temporary_hq_ice_encounter_after_successful_run") {
      overlay.effects.push({
        kind: "future_encounter_effect",
        scope: "run_path",
        timing: "successful_run",
        target: "ice.corp_hq_runpath_insert",
        finite: true,
      });
      overlay.functionSignals.push("ice.corp_fort_defense", "tax.ice");
    }
    if (
      window.kind === "runner_pay_or_end_run_after_passing_ice_on_this_fort"
    ) {
      overlay.effects.push(
        {
          kind: "run_tax",
          scope: "fort",
          timing: "during_run",
          resource: "credits",
          target: "run.corp_pay_or_end_run",
          amount: window.amount,
          repeatable: true,
        },
        {
          kind: "remote_protection",
          scope: "fort",
          timing: "persistent",
          target: "remote.scoring_protection",
          repeatable: true,
        },
      );
      overlay.functionSignals.push(
        "run.corp_pay_or_end_run",
        "tax.runner_credit",
      );
    }
  }

  for (const access of engine.accessEffects ?? []) {
    appendTypedCondition(overlay.conditions, access.condition);
    const punishingAccess = access.effects.some((effect) =>
      [
        "add_runner_counter",
        "prohibit_accessed_fort_runs_until_turn_end",
        "lock_runs_to_accessed_fort_until_success",
        "damage",
        "damage_from_source_advancement_counters",
        "trace",
        "trash_installed_runner_cards",
        "trash_installed_runner_hardware_and_programs",
      ].includes(effect.kind),
    );
    if (punishingAccess) {
      overlay.effects.push({
        kind: "ambush",
        scope: "accessed_card",
        timing: "on_access",
        target: "remote.ambush",
        finite: true,
      });
      overlay.functionSignals.push("access.punish", "remote.ambush");
    }
    for (const effect of access.effects) {
      if (effect.kind === "lock_runs_to_accessed_fort_until_success") {
        overlay.effects.push({
          kind: "remote_protection",
          scope: "fort",
          timing: "on_access",
          target: "run.lock_to_accessed_fort",
          finite: true,
          sameServerAsSource: true,
          runDestinationLock: {
            counterType: effect.counterType,
            activation: "installed_access_only",
            limit: "one_global_counter",
            expiresOn: "successful_run_on_marked_fort",
          },
        });
      }
      if (effect.kind === "reduce_current_access_queue") {
        overlay.effects.push({
          kind: "remote_protection",
          scope: "central",
          timing: "on_access",
          resource: "cards",
          target: "access.corp_central_access_reduction",
          amount: effect.amount,
          repeatable: true,
        });
        overlay.functionSignals.push("access.corp_central_access_reduction");
      }
      if (effect.kind !== "trash_installed_runner_cards") continue;
      overlay.effects.push({
        kind: effect.target === "hardware" ? "hardware_trash" : "program_trash",
        scope: effect.target === "hardware" ? "hardware" : "installed_program",
        timing: "on_access",
        target:
          effect.target === "hardware"
            ? "access.corp_hardware_trash"
            : "access.corp_program_trash",
        ...(typeof effect.amount === "number"
          ? { amount: effect.amount }
          : { amountKind: "dynamic" as const }),
        finite: true,
      });
      overlay.functionSignals.push(
        effect.target === "hardware"
          ? "access.hardware_trash"
          : "access.program_trash",
      );
    }
  }

  const remaining = engine.remainingReplacementLongtail;
  if (remaining?.kind === "runner_draw_tax_tag") {
    overlay.effects.push({
      kind: "tag_source",
      scope: "runner",
      timing: "persistent",
      resource: "tags",
      target: "runner_draw_tax_tag",
      amount: 1,
      repeatable: true,
    });
    overlay.conditions.push(
      { kind: "requires_runner_draw" },
      { kind: "requires_runner_pay_or_take_tag" },
    );
    overlay.functionSignals.push("draw.runner_tax", "tag.source");
  }
  if (remaining?.kind === "trace_bit_counter_pool_asset") {
    if (
      remaining.counterType !== "bit" ||
      !Number.isInteger(remaining.addAfterTrace) ||
      remaining.addAfterTrace <= 0 ||
      !Number.isInteger(remaining.traceValueAndLimitPerBit) ||
      remaining.traceValueAndLimitPerBit <= 0 ||
      remaining.visibility !== "public"
    )
      throw new Error("card_spec_unknown_trace_counter_pool_shape");
    overlay.effects.push(
      {
        kind: "persistent_counter_effect",
        scope: "corp",
        timing: "trace_window",
        resource: "counters",
        target: "trace.counter_pool_after_attempt",
        amount: remaining.addAfterTrace,
        repeatable: true,
      },
      {
        kind: "trace_credit",
        scope: "trace",
        timing: "trace_window",
        resource: "credits",
        target: "trace.value_and_limit_per_counter",
        amount: remaining.traceValueAndLimitPerBit,
        repeatable: true,
      },
    );
    overlay.functionSignals.push(
      "trace.counter_pool",
      "trace.value_support",
      "trace.limit_support",
    );
  }

  const hiddenReplacement = engine.hiddenReplacementLongtail;
  if (hiddenReplacement?.kind === "delayed_install_with_counter_countdown") {
    if (hiddenReplacement.visibility !== "hidden_info_barrier")
      throw new Error("card_spec_unknown_delayed_install_countdown_shape");
    overlay.effects.push({
      kind: "install",
      scope: "runner",
      timing: "persistent",
      resource: "cards",
      target: "setup.install_countdown",
      repeatable: true,
    });
    overlay.functionSignals.push(
      "setup.delayed_install",
      "setup.install_countdown",
    );
  }
  if (
    hiddenReplacement?.kind === "secret_spend_guess_then_targeted_bypass_run"
  ) {
    if (hiddenReplacement.visibility !== "hidden_info_barrier")
      throw new Error("card_spec_unknown_targeted_bypass_run_shape");
    overlay.effects.push(
      {
        kind: "future_run_effect",
        scope: "server",
        timing: "action",
        target: "make_run",
        finite: true,
      },
      {
        kind: "future_encounter_effect",
        scope: "ice",
        timing: "during_run",
        target: "bypass_chosen_ice",
        finite: true,
      },
    );
    overlay.functionSignals.push("run.make_run", "run.bypass_chosen_ice");
  }

  const uniqueDirect = engine.uniqueDirectLongtail;
  if (uniqueDirect?.kind === "successful_run_end_credit_resource") {
    if (
      !Number.isSafeInteger(uniqueDirect.amount) ||
      uniqueDirect.amount <= 0 ||
      uniqueDirect.visibility !== "public"
    )
      throw new Error("card_spec_unknown_successful_run_credit_shape");
    overlay.effects.push({
      kind: "economy",
      scope: "runner",
      timing: "after_successful_run",
      resource: "credits",
      target: "run.successful_run_credit_gain",
      amount: uniqueDirect.amount,
      repeatable: true,
    });
    overlay.conditions.push({ kind: "requires_successful_run" });
    overlay.functionSignals.push("economy.successful_run_credits");
  }
  if (uniqueDirect?.kind === "tagged_meat_damage") {
    if (
      uniqueDirect.requiredRunnerTags <= 0 ||
      uniqueDirect.damageType !== "meat" ||
      uniqueDirect.damageAmount <= 0 ||
      uniqueDirect.visibility !== "public"
    )
      throw new Error("card_spec_unknown_tagged_meat_damage_shape");
    overlay.effects.push(
      {
        kind: "damage",
        scope: "runner",
        timing: "action",
        resource: "meat_damage",
        target: "tagged_runner_meat_damage",
        amount: uniqueDirect.damageAmount,
        finite: true,
      },
      {
        kind: "tag_punish_payoff",
        scope: "runner",
        timing: "action",
        resource: "tags",
        target: "tagged_runner_meat_damage",
        amount: uniqueDirect.requiredRunnerTags,
        finite: true,
      },
    );
    overlay.conditions.push({ kind: "requires_runner_tagged" });
    overlay.functionSignals.push("damage.payoff", "tag.payoff");
  }
  if (uniqueDirect?.kind === "tag_threshold_meat_damage_asset") {
    if (
      uniqueDirect.damageType !== "meat" ||
      uniqueDirect.damageAmount <= 0 ||
      uniqueDirect.visibility !== "public"
    )
      throw new Error("card_spec_unknown_tag_threshold_meat_damage_shape");
    overlay.effects.push(
      {
        kind: "damage",
        scope: "runner",
        timing: "action",
        resource: "meat_damage",
        target: "tag_threshold_meat_damage",
        amount: uniqueDirect.damageAmount,
        finite: true,
      },
      {
        kind: "tag_punish_payoff",
        scope: "runner",
        timing: "action",
        resource: "tags",
        target: "tag_threshold_meat_damage",
        finite: true,
      },
    );
    overlay.conditions.push({ kind: "requires_runner_tagged" });
    overlay.functionSignals.push("damage.payoff", "tag.payoff");
  }
  if (uniqueDirect?.kind === "rezzed_leave_action_gain_asset") {
    overlay.effects.push(
      {
        kind: "extra_action",
        scope: "corp",
        timing: "start_of_turn",
        resource: "actions",
        target: "corp.recurring_extra_action",
        amount: uniqueDirect.actionGain,
        repeatable: true,
      },
      {
        kind: "delayed_penalty",
        scope: "corp",
        timing: "on_leave_play",
        target: "risk.loss_condition",
      },
    );
    overlay.functionSignals.push(
      "action.corp_repeatable_extra_action",
      "risk.loss_condition",
    );
  }

  for (const followup of engine.successfulRunFollowups ?? [])
    if (
      followup.kind === "successful_run_before_access_effect" &&
      followup.effect.kind === "trash_remote_fort"
    ) {
      overlay.effects.push({
        kind: "access_replacement",
        scope: "remote",
        timing: "after_successful_run",
        target: "remote.root_wipe",
        finite: true,
      });
      overlay.conditions.push({ kind: "requires_successful_run" });
      overlay.functionSignals.push(
        "access.remote_root_wipe",
        "run.remote_sabotage",
      );
    }

  if (
    engine.runnerUtilityLongtail?.kind === "trace_link_end_run_after_encounter"
  ) {
    overlay.effects.push({
      kind: "delayed_penalty",
      scope: "run_path",
      timing: "encounter_resolution",
      target: "run.ends_after_current_encounter",
      finite: true,
    });
    overlay.functionSignals.push(
      "run.ends_run_after_effect",
      "trace.ends_run_after_encounter",
    );
  }

  for (const source of engine.damagePreventionSources ?? []) {
    if (source.damageTypes.length === 0)
      throw new Error("card_spec_unknown_damage_prevention_shape");
    overlay.effects.push({
      kind: "damage_prevention",
      scope: "runner",
      timing: "prevention_window",
      resource: "damage",
      target: `prevent.${[...source.damageTypes].sort().join("_and_")}_damage`,
      ...(typeof source.amount === "number" ? { amount: source.amount } : {}),
      repeatable: source.limit?.kind === "per_turn",
    });
    overlay.functionSignals.push("defense.damage_prevention");
    if (source.leaveFirstDamagePointEachTurn) {
      // The shield can protect a packet containing the first point, but that
      // point itself still goes through. The per-turn limit is not per packet.
      overlay.functionSignals.push(
        "defense.leaves_first_damage_point_each_turn",
      );
    }
  }
  if (engine.runnerDeckHost) {
    overlay.effects.push(
      {
        kind: "global_modifier",
        scope: "runner",
        timing: "persistent",
        target: "deck_host.maximum_slots",
        amount: engine.runnerDeckHost.capacity,
      },
      {
        kind: "global_modifier",
        scope: "runner",
        timing: "persistent",
        target: "deck_host.one_active_deck",
        amount: 1,
      },
    );
    overlay.functionSignals.push("setup.deck_host");
  }
  if (engine.automaticTagAvoidance) {
    overlay.effects.push({
      kind: "tag_prevention",
      scope: "runner",
      timing: "prevention_window",
      resource: "tags",
      target: "avoid_tags_unless_corp_pays",
      repeatable: true,
    });
    overlay.effects.push({
      kind: "global_modifier",
      scope: "corp",
      timing: "prevention_window",
      resource: "credits",
      target: "bypass_automatic_avoidance_per_tag",
      amount: engine.automaticTagAvoidance.corpCostPerTag,
      repeatable: true,
    });
    overlay.functionSignals.push("defense.tag_prevention");
  }
  for (const source of engine.tagPreventionSources ?? []) {
    if (source.kind !== "avoid_tag" || source.amount !== 1)
      throw new Error(
        source.cost.kind === "credit_and_forgo_next_action"
          ? "card_spec_unknown_action_debt_tag_prevention_shape"
          : "card_spec_unknown_tag_prevention_shape",
      );
    overlay.effects.push({
      kind: "tag_prevention",
      scope: "runner",
      timing: "prevention_window",
      resource: "tags",
      target: "avoid_tag",
      amount: source.amount,
      ...(source.cost.kind === "trash_source" ||
      source.cost.kind === "credit_and_trash_source"
        ? { finite: true }
        : { repeatable: true }),
    });
    overlay.functionSignals.push("defense.tag_prevention");
    if (source.onAvoid?.kind === "end_run") {
      if (source.cost.kind !== "trash_source" || source.activeOnlyDuring !== "during_run")
        throw Error("card_spec_run_end_tag_prevention_shape_invalid");
      overlay.conditions.push({ kind: "requires_during_run" });
      overlay.effects.push({
        kind: "future_run_effect",
        scope: "runner",
        timing: "prevention_window",
        target: "end_run_when_avoiding_tag",
        finite: true,
      });
    }
  }

  for (const effect of engine.lifecycle?.on_install ?? []) {
    appendHostedCreditLifecycleEffect(
      overlay,
      entry.facts.side,
      effect,
      "install",
      (engine.restrictedHostedCreditSource?.usableFor.length ?? 0) > 0,
    );
    appendStackInspectionEffects(overlay, effect, "install");
  }
  for (const effect of engine.lifecycle?.on_score ?? []) {
    appendHostedCreditLifecycleEffect(
      overlay,
      entry.facts.side,
      effect,
      "when_scored",
      (engine.restrictedHostedCreditSource?.usableFor.length ?? 0) > 0,
    );
    if (effect.kind === "gain_credits") {
      if (
        !Number.isSafeInteger(effect.amount) ||
        effect.amount <= 0 ||
        effect.visibility !== "public"
      )
        throw new Error("card_spec_unknown_score_credit_gain_shape");
      const scope = controlledSide(entry, effect.recipient);
      overlay.effects.push({
        kind: "economy",
        scope,
        timing: "when_scored",
        resource: "credits",
        target: "score.credit_gain",
        ...creditGainHintAmount(effect),
        finite: true,
      });
      overlay.functionSignals.push("economy.burst_credit", "score.credit_gain");
    }
  }
  for (const effect of engine.lifecycle?.on_rez ?? [])
    appendHostedCreditLifecycleEffect(
      overlay,
      entry.facts.side,
      effect,
      "on_rez",
      (engine.restrictedHostedCreditSource?.usableFor.length ?? 0) > 0,
    );
  const fortIncomeBank = engine.lifecycle?.on_runner_start_corp_fort_income_bank;
  if (fortIncomeBank) {
    if (
      entry.facts.side !== "corp" || fortIncomeBank.visibility !== "public" ||
      fortIncomeBank.clearOn !== "successful_run_on_source_fort" ||
      !Number.isSafeInteger(fortIncomeBank.amount) || fortIncomeBank.amount < 1
    ) throw Error("card_spec_corp_fort_income_bank_invalid");
    overlay.effects.push(
      {
        kind: "counter_economy", scope: "corp", timing: "start_of_turn", resource: "credits",
        target: "economy.corp_fort_income_bank", amount: fortIncomeBank.amount,
        amountKind: "fixed", repeatable: true,
      },
      {
        kind: "counter_economy", scope: "corp", timing: "successful_run", resource: "credits",
        target: "economy.clear_corp_fort_income_bank", amountKind: "all_available", repeatable: true,
      },
    );
    overlay.functionSignals.push("economy.hosted_credit_bank", "economy.temporary_resource_bank");
  }
  for (const trigger of engine.lifecycle?.start_of_corp_turn ?? []) {
    appendTypedCondition(overlay.conditions, trigger.condition);
    for (const effect of trigger.effects) {
      appendHostedCreditLifecycleEffect(
        overlay,
        entry.facts.side,
        effect,
        "start_of_turn",
        (engine.restrictedHostedCreditSource?.usableFor.length ?? 0) > 0,
      );
    }
  }
  for (const term of (entry.facts.side === "corp"
    ? corpStartCreditProfile(engine)
    : undefined) ?? []) {
    overlay.effects.push({
      kind:
        term.condition === "always"
          ? "start_of_turn_economy"
          : "conditional_start_of_turn_economy",
      scope: "corp",
      timing: "start_of_turn",
      resource: "credits",
      target: "economy.turn_start_credit",
      amount: term.credits,
      ...(term.condition !== "always"
        ? { incomeCondition: { kind: term.condition } }
        : {}),
      repeatable: true,
    });
    overlay.functionSignals.push("economy.turn_start_credit");
  }
  for (const trigger of engine.lifecycle?.start_of_runner_turn ?? []) {
    appendTypedCondition(overlay.conditions, trigger.condition);
    for (const effect of trigger.effects) {
      if (effect.kind !== "take_hosted_credits") continue;
      const amount = effect.amount;
      if (
        effect.source !== "source" ||
        effect.recipient !== "controller" ||
        effect.mode !== "up_to_amount_if_available" ||
        !Number.isInteger(amount) ||
        amount === undefined ||
        amount <= 0
      )
        throw new Error("card_spec_unknown_installment_credit_shape");
      const fundedByCurrentSource =
        trigger.condition?.kind === "source_has_hosted_credits" &&
        engine.lifecycle?.on_runner_run_start?.some(
          (entry) =>
            entry.condition?.kind === "source_has_no_hosted_credits" &&
            entry.effects.some(
              (add) =>
                add.kind === "add_hosted_credits" &&
                add.target === "source" &&
                add.amount === amount,
            ),
        );
      if (fundedByCurrentSource) {
        // This replenishes a real public bank at run start. A future payout
        // is not unconditional income and must not be added to the pool quote.
        overlay.effects.push({
          kind: "counter_economy",
          scope: "runner",
          timing: "start_of_turn",
          resource: "credits",
          target: "economy.installment_credit",
          amount,
          economyMode: "bank_cashout",
          repeatable: true,
        });
        overlay.functionSignals.push("economy.installment_credit");
        continue;
      }

      overlay.effects.push(
        {
          kind: "counter_economy",
          scope: "runner",
          timing: "start_of_turn",
          resource: "credits",
          target: "economy.installment_credit",
          amount,
          economyMode: "bank_cashout",
          repeatable: true,
        },
        {
          kind: "economy",
          scope: "runner",
          timing: "start_of_turn",
          resource: "credits",
          target: "economy.turn_start_credit",
          amount,
          repeatable: true,
        },
      );
      overlay.functionSignals.push(
        "economy.installment_credit",
        "economy.turn_start_credit",
      );
    }
  }

  const breaker = engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "break_subroutine",
  );
  if (breaker?.kind === "break_subroutine") {
    if (breaker.special?.kind === "blink_random_break_or_net_damage") {
      overlay.effects.push({
        kind: "damage",
        scope: "runner",
        timing: "during_ice_encounter",
        resource: "net_damage",
        target: "breaker.random_failure_damage",
        repeatable: true,
      });
      overlay.functionSignals.push(
        "breaker.random_failure",
        "risk.random_outcome",
        "risk.runner_net_damage",
      );
    }
    if (
      breaker.onSuccessfulBreak?.some(
        (effect) => effect.kind === "lose_bits_from_stealth_sources",
      )
    )
      overlay.functionSignals.push("breaker.stealth_payment_loss");
    if (
      breaker.special?.kind ===
      "set_next_sentry_free_break_after_fully_breaking_wall"
    ) {
      overlay.effects.push({
        kind: "future_encounter_effect",
        scope: "run_path",
        timing: "during_ice_encounter",
        target: "breaker.next_sentry_free_break",
        amount: 1,
        finite: true,
      });
      overlay.functionSignals.push("breaker.next_sentry_free_break");
    }
  }

  appendScoredAgendaProjection(overlay, entry);
  return overlay;
}

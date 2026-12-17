import type { GenericTypedHintOverlay, PlanningEntry } from "./types";

/**
 * Describe conditional card rules without guessing hidden cards, treating random
 * outcomes as guarantees, or assigning a value to an offer before it is accepted.
 * Providers remain responsible for legal, state-specific actions and choices.
 */
export function appendConditionalRuleHints(
  entry: PlanningEntry,
  overlay: GenericTypedHintOverlay,
): void {
  const { engine } = entry.planning;
  if (engine.corpEncounterRdExchange) {
    overlay.functionSignals.push(
      "ice.public_rd_reveal_on_encounter",
      "ice.conditional_free_replacement",
    );
    overlay.effects.push({
      kind: "future_encounter_effect",
      timing: "encounter",
      scope: "ice",
      target: "reveal_rd_top_and_replace_if_ice",
      amountKind: "dynamic",
    });
  }
  if (engine.corpEncounterProfileCopy) {
    overlay.functionSignals.push("ice.copy_rezzed_profile");
    overlay.conditions.push(
      { kind: "requires_encounter" },
      { kind: "requires_rezzed_ice" },
    );
    overlay.effects.push({
      kind: "future_encounter_effect",
      timing: "encounter",
      scope: "ice",
      target: "optional_copy_rezzed_ice_profile_at_half_rez_cost",
      amountKind: "dynamic",
    });
  }
  if (engine.corpFortLastIceLoop) {
    overlay.functionSignals.push("run.random_loop_after_last_ice");
    overlay.effects.push(
      {
        kind: "future_run_effect",
        timing: "during_run",
        scope: "fort",
        target: "random_return_to_first_ice",
      },
      {
        kind: "run_tax",
        timing: "during_run",
        scope: "fort",
        target: "jack_out_cost_after_last_ice_loop",
        resource: "credits",
        amount: engine.corpFortLastIceLoop.extraJackOutCredits,
      },
    );
  }
  if (engine.corpFortTrashProtection) {
    overlay.functionSignals.push("corp.fort_other_cards_trash_protection");
    overlay.effects.push(
      {
        kind: "remote_protection",
        timing: "persistent",
        scope: "fort",
        target: "protect_other_cards_through_source_trash_run",
      },
      {
        kind: "card_recovery",
        timing: "on_leave_play",
        scope: "hq",
        target: "return_advanced_root_cards_if_runner_trashes_source",
        amountKind: "dynamic",
      },
    );
  }
  if (engine.runnerCentralPileShunt) {
    const { from, to } = engine.runnerCentralPileShunt;
    overlay.effects.push({
      kind: "access_replacement",
      // Run-path projection already switches the accessed pile. This is not
      // an extra access or a second on-access payoff.
      timing: "after_successful_run",
      scope: from === "rd" ? "rnd" : "hq",
      target: to === "rd" ? "shunt_access_to_rnd" : "shunt_access_to_hq",
    });
    overlay.functionSignals.push(
      to === "rd" ? "access.shunt_to_rnd" : "access.shunt_to_hq",
    );
  }
  if (engine.corpRunnerDrawDie) {
    overlay.functionSignals.push("economy.random_credit_on_runner_draw");
    overlay.effects.push(
      {
        kind: "economy",
        timing: "persistent",
        scope: "corp",
        resource: "credits",
        target: "random_credit_on_runner_draw",
        amountKind: "dynamic",
      },
      {
        kind: "discard",
        timing: "persistent",
        scope: "runner",
        target: "random_discard_on_runner_draw_if_tagged",
        amountKind: "dynamic",
      },
    );
  }
  if (engine.corpUtility?.kind === "grant_runner_cyber_psychosis") {
    overlay.functionSignals.push("run.random_redirect_or_jack_out");
    overlay.effects.push({
      kind: "future_run_effect",
      timing: "start_of_run",
      scope: "run_path",
      target: "random_redirect_or_jack_out",
    });
  }
  for (const access of engine.accessEffects ?? []) {
    if (
      access.effects.some(
        (effect) =>
          effect.kind === "choose_installed_runner_program_murphy_counter",
      )
    ) {
      overlay.functionSignals.push(
        "access.installed_program_counter",
        "risk.marked_program_trash_on_paid_use",
      );
      overlay.conditions.push({ kind: "requires_installed_program" });
      overlay.effects.push({
        kind: "persistent_counter_effect",
        timing: "on_access",
        scope: "installed_program",
        resource: "counters",
        target: "mark_program_for_random_trash_on_paid_use",
        amount: 1,
      });
    }
  }
  const utility = engine.runnerUtilityLongtail;
  if (utility?.kind === "strength_bound_die_bypass") {
    overlay.functionSignals.push(
      "run.random_strength_bound_bypass",
      "risk.failed_bypass_brain_damage",
      "risk.lose_stealth_credits",
    );
    overlay.conditions.push({ kind: "requires_encounter" });
    overlay.effects.push(
      {
        kind: "future_encounter_effect",
        timing: "during_ice_encounter",
        scope: "run_path",
        target: "strength_bound_die_bypass",
      },
      {
        kind: "damage",
        timing: "encounter_resolution",
        scope: "runner",
        resource: "brain_damage",
        target: "failed_strength_bound_die_bypass",
        amount: utility.failureCoreDamage,
      },
    );
  }
  if (utility?.kind === "hidden_resource_prevent_encountered_subroutine") {
    overlay.functionSignals.push("defense.prevent_encountered_subroutine");
    overlay.conditions.push(
      { kind: "requires_encounter" },
      { kind: "requires_unbroken_subroutine" },
    );
    overlay.effects.push({
      kind: "prevention_replacement",
      timing: "during_ice_encounter",
      scope: "ice",
      resource: "subroutines",
      target: "prevent_one_encountered_subroutine",
      amount: 1,
      finite: true,
    });
  }
  if (utility?.kind === "reduce_runner_base_link_and_prohibit_trace_break") {
    overlay.functionSignals.push("risk.prohibits_breaking_trace_subroutines");
    overlay.effects.push(
      {
        kind: "link_penalty",
        timing: "persistent",
        scope: "runner",
        resource: "link",
        target: "reduce_base_link",
        amount: -utility.baseLinkReduction,
      },
      {
        kind: "global_modifier",
        timing: "persistent",
        scope: "runner",
        target: "cannot_break_trace_subroutines",
      },
    );
  }
  if (engine.runnerProgramRipCounterSink) {
    overlay.functionSignals.push(
      "rig.redirect_rip_counters",
      "risk.rip_counter_threshold_trashes_source",
    );
    overlay.effects.push(
      {
        kind: "persistent_counter_effect",
        timing: "persistent",
        scope: "runner",
        resource: "counters",
        target: "redirect_program_rip_counters_to_source",
      },
      {
        kind: "global_modifier",
        timing: "persistent",
        scope: "installed_program",
        target: "trash_source_at_run_end_if_rip_threshold_met",
      },
    );
  }
  if (engine.runnerInstalledCorpTrashProhibition) {
    const hardware =
      engine.runnerInstalledCorpTrashProhibition.kind ===
      "protect_installed_runner_hardware";
    overlay.functionSignals.push(
      hardware
        ? "defense.hardware_trash_prevention"
        : "defense.resource_trash_prevention",
    );
    overlay.effects.push({
      kind: hardware
        ? "hardware_trash_prevention"
        : "resource_trash_prevention",
      timing: "persistent",
      scope: hardware ? "hardware" : "resource",
      target: hardware
        ? "prevent_corp_trashing_installed_hardware"
        : "prevent_corp_trashing_other_installed_resources",
    });
  }
  if (engine.runnerHardwareTrashReplacement) {
    overlay.functionSignals.push(
      "defense.return_hardware_to_grip_instead_of_trash",
    );
    overlay.effects.push({
      kind: "prevention_replacement",
      timing: "persistent",
      scope: "hardware",
      target: "return_hardware_to_grip_instead_of_trash",
    });
  }
  if (
    engine.runnerLicenseCorpTrash?.kind ===
    "runner_may_install_hardware_from_grip_free"
  ) {
    overlay.functionSignals.push(
      "setup.free_hardware_install_if_corp_trashes_source",
    );
    overlay.effects.push({
      kind: "install",
      timing: "on_leave_play",
      scope: "hardware",
      target: "optional_free_install_from_grip_if_corp_trashes_source",
      amount: 1,
    });
  }
  if (engine.runnerScoreBonusInterrupt) {
    overlay.functionSignals.push("score.prevent_corp_bonus_not_printed_points");
    overlay.conditions.push({ kind: "requires_score_window" });
    overlay.effects.push({
      kind: "prevention_replacement",
      timing: "when_scored",
      scope: "score_area",
      target: "prevent_just_scored_corp_bonus_only",
      finite: true,
    });
  }
  if (engine.runnerAgendaScoreLicense) {
    overlay.functionSignals.push(
      "score.bad_publicity_on_runner_score",
      "risk.blocks_runner_agenda_win",
    );
    overlay.effects.push(
      {
        kind: "scored_agenda_action",
        timing: "when_scored",
        scope: "corp",
        target: "gain_bad_publicity_when_runner_scores",
        amount: engine.runnerAgendaScoreLicense.scoreBadPublicity,
      },
      {
        kind: "global_modifier",
        timing: "persistent",
        scope: "runner",
        target: "cannot_win_by_agenda_points_while_installed",
      },
    );
  }
  if (engine.runnerPlayTopOfHeap) {
    overlay.functionSignals.push(
      "setup.play_top_heap_card",
      "risk.exile_prep_played_from_heap",
    );
    overlay.effects.push({
      kind: "card_recovery",
      timing: "action",
      scope: "heap",
      target: "play_top_as_from_grip_exile_prep",
      amount: 1,
      repeatable: true,
    });
  }
  for (const ability of engine.abilities ?? []) {
    for (const effect of ability.effects) {
      if (
        effect.kind === "corp_install_hq_in_sequence" &&
        effect.sameFortThenRoll
      ) {
        overlay.functionSignals.push(
          "score.random_optional_advance_after_install",
          "risk.random_source_trash_after_install",
        );
        overlay.effects.push({
          kind: "advance",
          timing: "action",
          scope: "fort",
          target: "random_optional_advance_eligible_installed_card",
          amountKind: "dynamic",
        });
      }
      if (effect.kind !== "negotiated_exchange") continue;
      // The action refund is separate: only the counterparty's acceptance
      // grants the consideration. Do not mark the offer as generic income.
      overlay.functionSignals.push(
        "negotiation.requires_counterparty_acceptance",
      );
      switch (effect.transfer) {
        case "bank_credits_per_exposure_to_initiator":
        case "counterparty_credits_to_initiator":
          overlay.effects.push({
            kind: "economy",
            timing: "action",
            scope: entry.facts.side,
            resource: "credits",
            amountKind: "dynamic",
            finite: true,
            target: `accepted_offer.${effect.consideration}`,
          });
          break;
        case "initiator_credits_to_responder":
        case "initiator_agenda_point_to_responder":
          overlay.functionSignals.push(
            "negotiation.trades_own_value_for_non_agenda_removal",
          );
          break;
        case "initiator_scored_points_to_responder":
          overlay.functionSignals.push(
            "negotiation.trades_own_points_for_facedown_rd_trash",
          );
          break;
      }
    }
  }
}

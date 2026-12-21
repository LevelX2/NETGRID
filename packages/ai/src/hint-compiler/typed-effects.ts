import type {
  PlanningVirusCounterScope,
  GenericTypedHintOverlay,
  PlanningEntry,
  PlanningAbility,
  PlanningEffect,
} from "./types";
import type { AiCardHint } from "../ai-hint-contracts";
import {
  hintDamageResource,
  hasScoredRunEndCounterConsumer,
} from "./mechanics";
import { canonicalCapabilityId } from "@netgrid/cards/planning";
import { creditGainHintAmount } from "./credit-gain";
import { runRezSurchargeHint } from "./run-rez-surcharge";

export function virusCounterHintTarget(
  scope: PlanningVirusCounterScope,
): string {
  switch (scope.kind) {
    case "source_card":
      return "source";
    case "shared_corp_pool":
      return "corp_purgeable_runner_virus_counter";
    case "attacked_server":
      return "successful_run_server";
    case "chosen_fully_broken_ice":
      return "chosen_fully_broken_ice";
    case "attacked_central_server_pool":
      return "central_server_socket_counters";
    default: {
      const exhaustive: never = scope;
      return exhaustive;
    }
  }
}

export function appendScoredAgendaActivatedAbilityMarker(
  overlay: GenericTypedHintOverlay,
  entry: PlanningEntry,
  ability: PlanningAbility,
): void {
  if (
    entry.facts.type !== "agenda" ||
    ability.kind !== "activated" ||
    (ability.effects?.length ?? 0) === 0
  )
    return;
  overlay.effects.push({
    kind: "scored_agenda_action",
    scope: "score_area",
    timing: "scored_activated",
    target: "score.scored_agenda_ability",
    finite: false,
  });
  overlay.functionSignals.push("score.scored_agenda_action");
}

export function appendHostedCreditLifecycleEffect(
  overlay: GenericTypedHintOverlay,
  side: "runner" | "corp",
  effect: PlanningEffect,
  timing: NonNullable<AiCardHint["effects"]>[number]["timing"],
  restricted: boolean,
): void {
  if (effect.kind === "alternate_hosted_credit_at_turn_start") {
    overlay.effects.push({
      kind: "economy",
      scope: side,
      timing,
      resource: "credits",
      target: "economy.alternating_hosted_credit",
      amountKind: "dynamic",
      withdrawalMaximum: 1,
      economyMode: "bank_cashout",
    });
    overlay.functionSignals.push("economy.hosted_credit_cashout");
    return;
  }
  if (effect.kind === "add_hosted_credits") {
    if (
      effect.target !== "source" ||
      !Number.isInteger(effect.amount) ||
      effect.amount <= 0
    )
      throw new Error("card_spec_unknown_hosted_credit_bank_load_shape");
    overlay.effects.push({
      kind: "finite_economy_pool",
      scope: side,
      timing,
      resource: "credits",
      target: "economy.hosted_credit_bank",
      ...(effect.perControllerCredits === undefined
        ? { amount: effect.amount, amountKind: "fixed" as const }
        : {
            amountKind: "dynamic" as const,
            creditPoolGroups: {
              creditsPerGroup: effect.perControllerCredits,
              creditsPerGroupGained: effect.amount,
            },
          }),
      economyMode: restricted ? "restricted_credit" : "fixed_pool",
      finite: true,
    });
    overlay.functionSignals.push(
      "economy.finite_pool",
      "economy.hosted_credit_bank",
      "economy.temporary_resource_bank",
    );
  }
  if (effect.kind === "take_hosted_credits") {
    overlay.effects.push({
      kind: "economy",
      scope: side,
      timing,
      resource: "credits",
      target: "economy.hosted_credit_cashout",
      amountKind: effect.mode === "all" ? "all_available" : "dynamic",
      ...(effect.amount === undefined
        ? {}
        : { withdrawalMaximum: effect.amount }),
      economyMode: "bank_cashout",
    });
    overlay.functionSignals.push("economy.hosted_credit_cashout");
  }
}

function typedEffectTiming(
  ability: PlanningAbility,
): NonNullable<AiCardHint["effects"]>[number]["timing"] {
  if (ability.kind === "on_play") return "action";
  if (ability.timing === "access_start") return "on_access";
  if (ability.timing === "corp_start_run_window") return "start_of_run";
  if (ability.timing === "corp_encounter") return "during_ice_encounter";
  if (ability.timing === "runner_cost_penalty_support") return "payment_window";
  if (ability.timing === "during_run" || ability.timing === "corp_during_run")
    return "during_run";
  if (ability.timing === "trace_success_cancel_window") return "trace_success";
  if (
    ability.timing === "corp_trace_window" ||
    ability.timing === "trace_base_link_window" ||
    ability.timing === "trace_post_bid_link_window"
  )
    return "trace_window";
  return "action";
}

export function controlledSide(
  entry: PlanningEntry,
  recipient: "controller" | "runner" | "corp",
): "runner" | "corp" {
  return recipient === "controller" ? entry.facts.side : recipient;
}

export function appendGenericAbilityCosts(
  overlay: GenericTypedHintOverlay,
  entry: PlanningEntry,
  ability: PlanningAbility,
): void {
  if (
    ability.kind === "on_play" &&
    ability.costs !== "printed" &&
    ability.costs.additionalInstalledCardTrash
  ) {
    const cost = ability.costs.additionalInstalledCardTrash;
    overlay.effects.push({
      kind: "hardware_trash",
      scope: "hardware",
      timing: "action",
      resource: "cards",
      target: "installed_card_trash_cost",
      amount: cost.amount,
      finite: true,
    });
    overlay.functionSignals.push("risk.trash_own_installed_cards");
  }
  if (Array.isArray(ability.costs))
    for (const cost of ability.costs) {
      if (cost.kind !== "corp_random_discard_hq") continue;
      if (
        entry.facts.side !== "corp" ||
        !Number.isInteger(cost.amount) ||
        cost.amount <= 0
      )
        throw new Error("card_spec_unknown_corp_random_discard_cost_shape");
      overlay.effects.push({
        kind: "random_discard",
        scope: "hq",
        timing: typedEffectTiming(ability),
        resource: "cards",
        target: "cost.corp_random_discard_hq",
        amount: cost.amount,
        finite: true,
      });
      overlay.functionSignals.push("risk.random_outcome");
    }
  if (
    Array.isArray(ability.costs) &&
    ability.costs.some((cost) => cost.kind === "remove_source")
  ) {
    overlay.effects.push({
      kind: "delayed_penalty",
      scope: "installed_card",
      timing: typedEffectTiming(ability),
      target: "source.remove_from_game",
      amount: 1,
      finite: true,
    });
  }
  if (
    entry.facts.side !== "runner" ||
    !Array.isArray(ability.costs) ||
    !ability.costs.some((cost) => cost.kind === "trash_source")
  )
    return;
  const timing =
    entry.facts.type === "agenda" && ability.kind === "activated"
      ? ("scored_activated" as const)
      : typedEffectTiming(ability);
  overlay.effects.push({
    kind:
      entry.facts.type === "program"
        ? "program_trash"
        : entry.facts.type === "hardware"
          ? "hardware_trash"
          : "resource_trash",
    scope:
      entry.facts.type === "program"
        ? "installed_program"
        : entry.facts.type === "hardware"
          ? "hardware"
          : "installed_card",
    timing,
    target: "source.trash",
    finite: true,
  });
  overlay.functionSignals.push("risk.self_trash");
}

export function appendFixedBadPublicityHint(
  overlay: Pick<GenericTypedHintOverlay, "effects" | "functionSignals">,
  timing: ReturnType<typeof typedEffectTiming>,
  amount: number,
): void {
  overlay.effects.push({
    kind: "run_tax",
    scope: "corp",
    timing,
    target: "bad_publicity_pressure",
    amount,
    finite: true,
  });
  overlay.functionSignals.push("corp.bad_publicity_pressure");
}

export function appendStackInspectionEffects(
  overlay: GenericTypedHintOverlay,
  effect: PlanningEffect,
  timing: NonNullable<NonNullable<AiCardHint["effects"]>[number]["timing"]>,
): void {
  if (effect.kind !== "look_top_stack_take_matching") return;
  overlay.effects.push(
    {
      kind: "topdeck_info",
      scope: "stack",
      timing,
      resource: "cards",
      target: "look_top_stack",
      amount: effect.count,
      finite: true,
    },
    {
      kind: "search",
      scope: "stack",
      timing,
      resource: "cards",
      target:
        effect.allowedTypes.length === 1
          ? effect.allowedTypes[0]!
          : "take_matching_cards",
      ...(effect.maxTaken === undefined ? {} : { amount: effect.maxTaken }),
      finite: true,
    },
  );
  overlay.functionSignals.push("setup.search", "info.stack_top");
}

export function appendGenericAbilityEffect(
  overlay: GenericTypedHintOverlay,
  entry: PlanningEntry,
  ability: PlanningAbility,
  effect: PlanningEffect,
): void {
  const timing =
    entry.facts.type === "agenda" && ability.kind === "activated"
      ? ("scored_activated" as const)
      : typedEffectTiming(ability);
  if (effect.kind === "ignore_runner_ice_strength_reductions") {
    overlay.effects.push({
      kind: "global_modifier",
      scope: "ice",
      timing,
      resource: "strength",
      target: "ice.current_encounter_runner_reduction_protection",
      finite: true,
    });
    overlay.conditions.push(
      { kind: "requires_encounter" },
      { kind: "requires_rezzed_ice" },
    );
    overlay.functionSignals.push(
      "ice.strength_modifier",
      "ice.corp_strength_support",
    );
    if (
      ability.kind === "activated" &&
      ability.costs.some((c) => c.kind === "trash_source")
    )
      overlay.functionSignals.push("risk.self_trash");
  }
  if (effect.kind === "add_current_encounter_ice_strength") {
    const runnerChange =
      entry.facts.side === "runner" &&
      ability.kind === "activated" &&
      ability.timing === "during_run" &&
      effect.target === "encountered_ice" &&
      effect.amount < 0;
    if (
      (!runnerChange && entry.facts.side !== "corp") ||
      ability.kind !== "activated" ||
      (!runnerChange && ability.timing !== "corp_encounter") ||
      ability.effects.length !== 1 ||
      (!runnerChange && effect.target !== "encountered_ice_on_source_fort") ||
      effect.expires !== "encounter_end" ||
      effect.visibility !== "public" ||
      !Number.isSafeInteger(effect.amount) ||
      (!runnerChange && effect.amount <= 0) ||
      Object.keys(effect).some(
        (key) =>
          ![
            "kind",
            "target",
            "amount",
            "expires",
            "visibility",
            "encounterEndCounter",
          ].includes(key),
      )
    )
      throw new Error("card_spec_unknown_current_encounter_strength_shape");
    if (effect.encounterEndCounter) {
      const delayed = effect.encounterEndCounter;
      if (
        runnerChange ||
        delayed.counterType !== "strain" ||
        !Number.isSafeInteger(delayed.amount) ||
        delayed.amount <= 0 ||
        delayed.counterEffect.kind !== "ice_strength" ||
        delayed.counterEffect.minimumStrength !== 0 ||
        !Number.isSafeInteger(delayed.counterEffect.amountPerCounter) ||
        delayed.counterEffect.amountPerCounter >= 0 ||
        Object.keys(delayed).some(
          (key) => !["counterType", "amount", "counterEffect"].includes(key),
        ) ||
        Object.keys(delayed.counterEffect).some(
          (key) =>
            !["kind", "amountPerCounter", "minimumStrength"].includes(key),
        )
      )
        throw Error("card_spec_unknown_encounter_end_ice_counter_shape");
      overlay.effects.push({
        kind: "persistent_counter_effect",
        scope: "ice",
        timing: "persistent",
        resource: "strength",
        target: "ice.encounter_end_strain_strength_penalty",
        amountKind: "dynamic",
        finite: false,
      });
    }
    overlay.effects.push({
      kind: "global_modifier",
      scope: "ice",
      timing,
      resource: "strength",
      target: "ice.current_encounter_strength_bonus",
      amount: effect.amount,
      finite: true,
    });
    overlay.conditions.push(
      { kind: "requires_encounter" },
      { kind: "requires_rezzed_ice" },
    );
    overlay.functionSignals.push("ice.strength_modifier");
    if (!runnerChange)
      overlay.functionSignals.push("ice.corp_strength_support");
    if (ability.costs.some((cost) => cost.kind === "trash_source"))
      overlay.functionSignals.push("risk.self_trash");
  }
  if (effect.kind === "redistribute_installed_corp_ice") {
    overlay.functionSignals.push("ice.corp_reorder", "defense.corp_hidden_ice");
  }
  if (
    effect.kind === "remove_all_counters_from_own_same_fort_ice" ||
      effect.kind ==="remove_all_counters_from_source_ice" ||
    effect.kind === "remove_all_counters_from_own_ice"
  ) {
    if (
      entry.facts.side !== "corp" ||
      ability.kind !== "activated" ||
      ability.timing !== "corp_main" ||
      ability.effects.length !== 1 ||
      effect.counterType !== "strain" ||
      effect.visibility !== "public" ||
      Object.keys(effect).some(
        (key) =>
          !["kind", "counterType", "visibility", "maxTargets"].includes(key),
      )
    )
      throw Error("card_spec_unknown_local_ice_counter_removal_shape");
    overlay.effects.push({
      kind: "global_modifier",
      scope: "ice",
      timing,
      resource: "strength",
      target:
        effect.kind === "remove_all_counters_from_own_same_fort_ice"
          ? "ice.same_fort_strain_counter_removal"
          : "ice.own_strain_counter_removal",
      amountKind: "dynamic",
      repeatable: true,
    });
  }
  if (effect.kind === "shuffle_runner_pile") {
    overlay.effects.push({
      kind: "zone_shuffle",
      scope: effect.pile,
      target: "runner_pile_shuffle",
      timing,
      repeatable: true,
    });
    overlay.functionSignals.push("zone.shuffle");
  }
  if (effect.kind === "private_look") {
    if (effect.insteadOfAccess) {
      overlay.effects.push({
        kind: "access_replacement",
        scope:
          ability.condition?.kind === "current_run_server"
            ? ability.condition.server === "rd"
              ? "rnd"
              : ability.condition.server
            : "server",
        timing: "successful_run",
        target: "private_look",
        repeatable: true,
      });
    }
    const consumed =
      ability.kind === "on_play" ||
      ability.costs?.some((cost) => cost.kind === "trash_source") === true;
    overlay.effects.push({
      kind: effect.zone === "hq" ? "hq_info" : "topdeck_info",
      scope:
        effect.zone === "runner_stack"
          ? "stack"
          : effect.zone === "rd"
            ? "rnd"
            : "hq",
      timing,
      resource: "cards",
      target: effect.count === "all" ? "full_reveal" : "top_cards",
      ...(typeof effect.count === "number" ? { amount: effect.count } : {}),
      ...(consumed ? { finite: true } : { repeatable: true }),
    });
  }
  if (effect.kind === "add_current_run_access_count") {
    overlay.effects.push({
      kind: "multiaccess",
      scope: effect.server === "rd" ? "rnd" : "hq",
      timing: "persistent",
      resource: "cards",
      target:
        effect.server === "rd"
          ? "access.rnd_hidden_multiaccess"
          : "access.hq_hidden_multiaccess",
      amount: effect.amount,
      finite: true,
    });
    overlay.functionSignals.push(
      effect.server === "rd"
        ? "access.rnd_multiaccess"
        : "access.hq_multiaccess",
    );
  }
  if (
    effect.kind === "trash_cards_from_grip_for_credits" ||
    effect.kind === "trash_own_installed_cards_for_credits"
  ) {
    if (
      !Number.isSafeInteger(effect.gainPerTrashed) ||
      effect.gainPerTrashed < 0
    )
      throw Error("card_spec_unknown_material_credit_exchange_shape");
    if (effect.gainPerTrashed > 0) {
      // This describes a function, not a quoted available payout. The source
      // material and the actually retained parent path stay Engine/owner facts.
      overlay.effects.push({
        kind: "economy",
        scope: "runner",
        timing,
        resource: "credits",
        target:
          effect.kind === "trash_cards_from_grip_for_credits"
            ? "economy.grip_sacrifice_credits"
            : "economy.installed_card_sacrifice_credits",
        amountKind: "dynamic",
        finite: true,
      });
      overlay.functionSignals.push("economy.burst_credit", "economy.generic");
    }
  }
  if (effect.kind === "gain_credits") {
    overlay.effects.push({
      kind: ability.kind === "activated" ? "action_economy" : "economy",
      scope: controlledSide(entry, effect.recipient),
      timing,
      resource: "credits",
      target: "economy.burst_credit",
      ...creditGainHintAmount(effect),
      ...(ability.kind === "activated"
        ? { economyMode: "liquid_payout" as const }
        : {}),
      finite: true,
    });
    overlay.functionSignals.push("economy.burst_credit", "economy.generic");
  }
  if (effect.kind === "gain_credits_per_advancement_counter_on_source") {
    overlay.effects.push(
      {
        kind: "economy",
        scope: controlledSide(entry, effect.recipient),
        timing,
        resource: "credits",
        target: "economy.corp_counter_cashout",
        amount: effect.amountPerCounter,
        finite: true,
      },
      {
        kind: "advanceable_economy",
        scope: "remote",
        timing,
        resource: "advancement_counters",
        target: "advance.corp_counter_bank",
        repeatable: true,
      },
      {
        kind: "advanceable_economy",
        scope: "remote",
        timing,
        resource: "credits",
        target: "economy.corp_counter_cashout",
        amount: effect.amountPerCounter,
        repeatable: true,
      },
    );
    overlay.conditions.push({ kind: "requires_advancement_counter" });
    overlay.functionSignals.push(
      "advance.corp_counter_bank",
      "economy.corp_counter_cashout",
    );
  }
  if (effect.kind === "gain_temporary_corp_credits") {
    overlay.effects.push({
      kind: "finite_economy_pool",
      scope: "corp",
      timing,
      resource: "credits",
      target: "economy.corp_install_rez_credit",
      amount: effect.amount,
      economyMode: "restricted_credit",
      finite: true,
    });
    overlay.functionSignals.push(
      "economy.corp_install_rez_credit",
      "risk.temporary_credit_drawback",
    );
  }
  if (effect.kind === "gain_temporary_corp_run_credits") {
    if (
      entry.facts.side !== "corp" ||
      effect.recipient !== "corp" ||
      !Number.isInteger(effect.amount) ||
      effect.amount <= 0 ||
      effect.usableFor !== "corp_costs_during_this_run" ||
      effect.cleanup !== "run_end" ||
      effect.visibility !== "public"
    )
      throw new Error("card_spec_unknown_temporary_corp_run_credit_shape");
    overlay.effects.push({
      kind: "finite_economy_pool",
      scope: "corp",
      timing,
      resource: "credits",
      target: "economy.corp_run_temporary_credit",
      amount: effect.amount,
      economyMode: "restricted_credit",
      finite: true,
    });
    overlay.conditions.push({ kind: "requires_during_run" });
    overlay.functionSignals.push(
      "economy.corp_run_temporary_credit",
      "risk.temporary_credit_drawback",
    );
  }
  if (effect.kind === "trash_own_rezzed_ice_for_credits") {
    if (
      entry.facts.side !== "corp" ||
      effect.target !== "chosen_own_rezzed_ice" ||
      !Number.isInteger(effect.gainCredits) ||
      effect.gainCredits <= 0 ||
      effect.visibility !== "public"
    )
      throw new Error("card_spec_unknown_own_ice_liquidation_shape");
    overlay.effects.push(
      {
        kind: "action_economy",
        scope: "corp",
        timing,
        resource: "credits",
        target: "economy.own_rezzed_ice_liquidation",
        amount: effect.gainCredits,
        economyMode: "liquid_payout",
        finite: true,
      },
      {
        kind: "ice_trash",
        scope: "ice",
        timing,
        target: "chosen_own_rezzed_ice",
        finite: true,
      },
    );
    overlay.conditions.push({ kind: "requires_rezzed_ice" });
    overlay.functionSignals.push(
      "economy.generic",
      "economy.own_rezzed_ice_liquidation",
      "ice.trash",
    );
  }
  if (effect.kind === "draw_cards") {
    overlay.effects.push({
      kind: "draw",
      scope: controlledSide(entry, effect.recipient),
      timing,
      resource: "cards",
      target: "setup.draw",
      ...(effect.condition
        ? { amountKind: "dynamic" as const }
        : { amount: effect.amount }),
      finite: true,
    });
    overlay.functionSignals.push("setup.draw");
  }
  if (effect.kind === "discard_from_grip") {
    overlay.effects.push({
      kind: "discard",
      scope: "runner",
      timing,
      resource: "cards",
      target: "runner.grip",
      amount: effect.amount,
      finite: true,
    });
  }
  if (effect.kind === "corp_discard_then_gain_draw") {
    overlay.effects.push({
      kind: "discard",
      scope: "hq",
      timing,
      resource: "cards",
      target: "corp.hq",
      amount: 1,
      finite: true,
    });
    overlay.functionSignals.push("economy.generic");
    if (effect.drawCount > 0) overlay.functionSignals.push("setup.draw");
  }
  if (effect.kind === "corp_random_discard_from_hq") {
    overlay.effects.push({
      kind: "random_discard",
      scope: "hq",
      timing,
      resource: "cards",
      target: "corp.random_discard_from_hq",
      amount: effect.count,
      finite: true,
    });
    overlay.functionSignals.push("corp.random_discard_pressure");
  }
  if (
    effect.kind === "gain_runner_event_agenda_point" ||
    effect.kind === "gain_runner_event_agenda_point_if_liberated_agenda_subtype"
  ) {
    if (
      effect.kind ===
      "gain_runner_event_agenda_point_if_liberated_agenda_subtype"
    ) {
      if (effect.subtype !== "black_ops" || effect.amount !== 1)
        throw new Error(
          "card_spec_unknown_conditional_runner_agenda_point_shape",
        );
      overlay.conditions.push({ kind: "requires_liberated_black_ops_agenda" });
    }
    overlay.effects.push({
      kind: "scored_agenda_action",
      scope: "runner",
      timing,
      resource: "agenda_points",
      target: "runner.agenda_point_conversion",
      amount: effect.amount,
      finite: true,
    });
    overlay.functionSignals.push("runner.agenda_point_conversion");
  }
  if (effect.kind === "add_bad_publicity") {
    if (
      !Number.isSafeInteger(effect.amount) ||
      effect.amount <= 0 ||
      effect.visibility !== "public"
    )
      throw new Error("card_spec_unknown_bad_publicity_gain_shape");
    appendFixedBadPublicityHint(overlay, timing, effect.amount);
  }
  if (effect.kind === "damage") {
    overlay.effects.push({
      kind: "damage",
      scope: "runner",
      timing,
      resource: hintDamageResource(effect.damageType),
      target: `damage.${effect.damageType}`,
      amount: effect.amount,
      finite: true,
    });
    overlay.functionSignals.push("damage.payoff");
    if (
      effect.recipient === "runner" &&
      ability.condition?.kind === "runner_is_tagged"
    ) {
      overlay.effects.push({
        kind: "tag_punish_payoff",
        scope: "runner",
        timing,
        resource: "tags",
        target: "tagged_runner_damage",
        amount: effect.amount,
        finite: true,
      });
      overlay.functionSignals.push("tag.payoff");
    }
  }
  if (effect.kind === "add_tags") {
    overlay.effects.push({
      kind: "tag_source",
      scope: "runner",
      timing,
      resource: "tags",
      target: "tag.source",
      amount: effect.amount,
      finite: true,
    });
    overlay.functionSignals.push("tag.source");
  }
  if (effect.kind === "remove_tags") {
    overlay.effects.push({
      kind: "tag_prevention",
      scope: "runner",
      timing,
      resource: "tags",
      target: "remove_tags",
      ...(effect.mode === "all" ? {} : { amount: effect.amount }),
      finite: true,
    });
    overlay.functionSignals.push("tag.removal");
  }
  if (effect.kind === "avoid_next_tag") {
    overlay.effects.push({
      kind: "tag_prevention",
      scope: "runner",
      timing,
      resource: "tags",
      target: "avoid_next_tag",
      amount: effect.amount,
      finite: true,
    });
    overlay.functionSignals.push("defense.next_tag_prevention");
  }
  if (effect.kind === "trash_source") {
    overlay.effects.push({
      kind:
        entry.facts.type === "program"
          ? "program_trash"
          : entry.facts.type === "hardware"
            ? "hardware_trash"
            : "resource_trash",
      scope:
        entry.facts.type === "program"
          ? "installed_program"
          : entry.facts.type === "hardware"
            ? "hardware"
            : "installed_card",
      timing,
      target: "source.trash",
      finite: true,
    });
    overlay.functionSignals.push("risk.self_trash");
  }
  if (effect.kind === "trace") {
    overlay.effects.push({
      kind: "trace",
      scope: "trace",
      timing,
      target: "trace.source",
      finite: true,
    });
    overlay.functionSignals.push("trace.source");
    overlay.conditions.push({ kind: "requires_trace_attempt" });
    for (const success of effect.onSuccess)
      appendTraceOutcome(overlay, success, timing, "trace");
  }
  if (effect.kind === "make_run") appendMakeRunProjection(overlay, effect);
  if (effect.kind === "move_top_trash_to_grip") {
    if (
      effect.recipient !== "runner" ||
      effect.visibility !== "hidden_info_barrier"
    )
      throw new Error("card_spec_unknown_top_trash_recovery_shape");
    overlay.effects.push({
      kind: "card_recovery",
      scope: "heap",
      timing,
      resource: "cards",
      target: "move_top_trash_to_grip",
      amount: 1,
      finite: true,
    });
    overlay.effects.push({
      kind: "search",
      scope: "heap",
      timing,
      resource: "cards",
      target: "top_trash_card",
      amount: 1,
      finite: true,
    });
    overlay.functionSignals.push(
      "setup.recovery",
      "setup.search",
      "setup.top_trash_recovery",
    );
  }
  if (effect.kind === "install_faceup_heap_program") {
    overlay.effects.push({
      kind: "card_recovery",
      scope: "heap",
      timing,
      resource: "cards",
      target: "install_faceup_heap_program",
      amount: 1,
      finite: true,
    });
    overlay.functionSignals.push("setup.recovery");
  }
  if (effect.kind === "search_trash_to_grip") {
    if (
      entry.facts.side !== "runner" ||
      !["program", "faceup_program", "any_card"].includes(effect.filter) ||
      effect.visibility !== "hidden_info_barrier"
    )
      throw new Error("card_spec_unknown_heap_search_to_grip_shape");
    overlay.effects.push(
      {
        kind: "card_recovery",
        scope: "heap",
        timing,
        resource: "cards",
        target: "search_trash_to_grip",
        amount: 1,
        finite: true,
      },
      {
        kind: "search",
        scope: "heap",
        timing,
        resource: "cards",
        target: effect.filter,
        amount: 1,
        finite: true,
      },
    );
    overlay.functionSignals.push("setup.recovery", "setup.search");
  }
  if (effect.kind === "search_stack_to_grip") {
    if (
      ![
        "program",
        "non_icebreaker_program",
        "hardware",
        "cyberpunk_resource",
        "resource",
        "any_card",
      ].includes(effect.filter) ||
      effect.shuffleAfterwards !== true ||
      effect.visibility !== "hidden_info_barrier"
    )
      throw new Error("card_spec_unknown_stack_search_to_grip_shape");
    overlay.effects.push({
      kind: "search",
      scope: "stack",
      timing,
      resource: "cards",
      target: effect.filter,
      ...(effect.selectionCount === undefined
        ? {}
        : { amount: effect.selectionCount }),
      searchToGrip: {
        optional: effect.optional === true,
        revealToCorp: effect.revealToCorp,
        shuffleAfterwards: effect.shuffleAfterwards,
        installFoundCard: effect.installFoundCard === true,
        ...(effect.distinctTitleLimit === undefined
          ? {}
          : { distinctTitleLimit: effect.distinctTitleLimit }),
      },
      finite: true,
    });
    overlay.functionSignals.push("setup.search");
  }
  if (effect.kind === "search_stack_install") {
    overlay.effects.push(
      {
        kind: "search",
        scope: "stack",
        timing,
        resource: "cards",
        target: effect.filter,
        finite: true,
      },
      {
        kind: "install",
        scope: "installed_card",
        timing,
        target: effect.filter,
        installCost: effect.installCost,
        finite: true,
      },
    );
    overlay.functionSignals.push(
      "setup.program_install",
      "setup.program_search",
      "setup.search",
    );
  }
  if (effect.kind === "look_top_stack_show_to_corp_then_install_matching") {
    overlay.effects.push(
      {
        kind: "topdeck_info",
        scope: "stack",
        timing,
        resource: "cards",
        target: "look_top_stack",
        amount: effect.count,
        finite: true,
      },
      {
        kind: "search",
        scope: "stack",
        timing,
        resource: "cards",
        target: "top_stack_matching_card",
        amount: effect.count,
        finite: true,
      },
      {
        kind: "install",
        scope: "installed_card",
        timing,
        target:
          effect.allowedTypes.length === 1
            ? effect.allowedTypes[0]!
            : "matching_card",
        amount: 1,
        finite: true,
      },
    );
    overlay.functionSignals.push(
      "info.stack_top",
      "setup.program_install",
      "setup.search",
    );
  }
  if (effect.kind === "prepare_ice_encounter_strength") {
    overlay.effects.push({
      kind: "global_modifier",
      scope: "ice",
      timing: "encounter",
      resource: "strength",
      target: "ice.first_target_encounter_next_run",
      amount: effect.amount,
      finite: true,
    });
    overlay.functionSignals.push("ice.strength_modifier");
  }
  if (
    effect.kind === "expose_installed_card" ||
    (effect.kind === "prepare_ice_encounter_strength" && effect.exposeUnrezzed)
  ) {
    if (
      effect.visibility !== "public" ||
      (effect.kind === "expose_installed_card" &&
        (effect.target !== "chosen_installed_corp_card" ||
          !["inside_data_fort", "any_installed"].includes(effect.scope) ||
          (effect.cardType !== undefined && effect.cardType !== "ice")))
    )
      throw new Error("card_spec_unknown_expose_installed_card_shape");
    overlay.effects.push({
      kind: "expose_info",
      scope:
        effect.kind === "prepare_ice_encounter_strength" ||
        effect.cardType === "ice"
          ? "ice"
          : "installed_card",
      timing,
      resource: "cards",
      target: "info.expose_installed_card",
      finite: true,
    });
    overlay.functionSignals.push("info.expose_installed_card");
  }
  if (effect.kind === "pay_rez_cost_to_trash_rezzed_ice") {
    if (effect.target !== "chosen_rezzed_ice" || effect.visibility !== "public")
      throw new Error("card_spec_unknown_pay_rez_cost_trash_ice_shape");
    overlay.effects.push({
      kind: "ice_trash",
      scope: "ice",
      timing,
      resource: "credits",
      target: "pay_rez_cost_to_trash_rezzed_ice",
      finite: true,
    });
    overlay.functionSignals.push("ice.trash", "economy.dynamic_rez_cost");
  }
  if (effect.kind === "corp_choice_rez_or_trash_ice") {
    if (
      effect.target !== "chosen_installed_ice" ||
      effect.visibility !== "public"
    )
      throw new Error("card_spec_unknown_corp_rez_or_trash_ice_shape");
    overlay.effects.push(
      {
        kind: "rez",
        scope: "ice",
        timing,
        target: "corp_choice_rez_or_trash_ice",
        finite: true,
      },
      {
        kind: "ice_trash",
        scope: "ice",
        timing,
        target: "corp_choice_rez_or_trash_ice",
        finite: true,
      },
    );
    overlay.functionSignals.push("ice.corp_rez_choice", "ice.trash");
  }
  if (effect.kind === "distribute_advancement_counters") {
    if (
      effect.target !== "installed_advanceable_cards" ||
      !Number.isInteger(effect.amount) ||
      effect.amount <= 0
    )
      throw new Error("card_spec_unknown_distribute_advancement_shape");
    overlay.effects.push({
      kind: "advance_burst",
      scope: "installed_card",
      timing,
      resource: "advancement_counters",
      target: `advance.${effect.distribution}`,
      ...(effect.sameServerAsSource
        ? { sameServerAsSource: true as const }
        : {}),
      ...(ability.kind === "activated" &&
      ability.costs.some((c) => c.kind === "trash_installed_card")
        ? {
            installedCardSacrifice: {
              amount: 1 as const,
              scope: "source_fort" as const,
            },
          }
        : {}),
      amount: effect.amount,
      finite: true,
    });
    overlay.functionSignals.push(
      "advance.counter_manipulation",
      "score.fast_advance_support",
    );
  }
  if (effect.kind === "move_advancement_counters") {
    if (
      effect.target !== "chosen_installed_advanceable_card" ||
      !["chosen_card", "source_card"].includes(effect.source) ||
      (effect.maxAmount !== "all" &&
        (!Number.isInteger(effect.maxAmount) || effect.maxAmount <= 0))
    )
      throw new Error("card_spec_unknown_move_advancement_shape");
    overlay.effects.push({
      kind: "advance",
      scope: "installed_card",
      timing,
      resource: "advancement_counters",
      target: "advance.counter_transfer",
      ...(effect.maxAmount === "all"
        ? { amountKind: "all_available" as const }
        : { amount: effect.maxAmount }),
      finite: true,
    });
    overlay.functionSignals.push(
      "advance.counter_manipulation",
      "score.fast_advance_support",
    );
  }
  appendStackInspectionEffects(overlay, effect, timing);
  if (
    effect.kind === "cancel_successful_trace_effect" ||
    effect.kind === "finish_trace_unsuccessfully"
  ) {
    overlay.functionSignals.push("defense.trace_defense");
    overlay.effects.push({
      kind: "trace_defense",
      scope: "trace",
      timing:
        effect.kind === "finish_trace_unsuccessfully"
          ? "trace_window"
          : "trace_success",
      target:
        effect.kind === "finish_trace_unsuccessfully"
          ? "trace.final_unsuccessful"
          : "trace.success_effect_cancel",
      finite: true,
    });
  }
  if (effect.kind === "use_base_link") {
    overlay.effects.push({
      kind: "base_link",
      scope: "runner",
      timing: "trace_window",
      resource: "link",
      target: "trace.base_link",
      amount: effect.baseLink,
      finite: true,
    });
    overlay.functionSignals.push("defense.trace_defense", "trace.base_link");
  }
  if (effect.kind === "increase_trace_base_strength") {
    overlay.effects.push({
      kind: "global_modifier",
      scope: "trace",
      timing: "trace_window",
      target: "trace.base_strength",
      amount: effect.amount,
      finite: true,
    });
    overlay.conditions.push({ kind: "requires_trace_attempt" });
  }
  if (effect.kind === "increase_trace_link") {
    overlay.effects.push({
      kind: "link",
      scope: "runner",
      timing: "trace_window",
      resource: "link",
      target: "trace.link_boost",
      amount: effect.amount,
      finite: true,
    });
    overlay.functionSignals.push("defense.trace_defense", "trace.link_boost");
  }
  if (effect.kind === "add_hosted_credits") {
    overlay.effects.push({
      kind: "counter_economy",
      scope: entry.facts.side,
      timing,
      resource: "credits",
      target: "economy.bank_load",
      ...(effect.perControllerCredits === undefined
        ? { amount: effect.amount, amountKind: "fixed" as const }
        : {
            amountKind: "dynamic" as const,
            creditPoolGroups: {
              creditsPerGroup: effect.perControllerCredits,
              creditsPerGroupGained: effect.amount,
            },
          }),
      economyMode: "bank_load",
    });
    overlay.functionSignals.push(
      "economy.counter",
      "economy.hosted_credit_bank",
    );
  }
  if (effect.kind === "take_hosted_credits") {
    overlay.effects.push({
      kind: "action_economy",
      scope: entry.facts.side,
      timing,
      resource: "credits",
      target:
        effect.mode === "all"
          ? "economy.bank_cashout_all"
          : "economy.hosted_credit_cashout",
      ...(effect.mode === "all"
        ? { amountKind: "all_available" as const }
        : effect.mode === "chosen_up_to_amount" || effect.amount === undefined
          ? { amountKind: "dynamic" as const }
          : { amount: effect.amount, amountKind: "fixed" as const }),
      ...(effect.mode === "chosen_up_to_amount"
        ? { withdrawalMaximum: effect.amount }
        : {}),
      economyMode: effect.mode === "all" ? "bank_cashout" : "liquid_payout",
      finite: true,
    });
    overlay.functionSignals.push("economy.hosted_credit_cashout");
  }
  if (effect.kind === "add_corp_purgeable_runner_virus_counter") {
    overlay.effects.push({
      kind: "persistent_counter_effect",
      scope: "corp",
      timing,
      resource: "actions",
      target: "virus.corp_action_denial",
      amount: effect.amount,
      finite: true,
    });
    overlay.functionSignals.push("virus.corp_action_denial");
  }
}

export function appendTraceOutcome(
  overlay: GenericTypedHintOverlay,
  outcome: Extract<PlanningEffect, { kind: "trace" }>["onSuccess"][number],
  sourceTiming: NonNullable<AiCardHint["effects"]>[number]["timing"],
  targetPrefix: string,
): void {
  const timing =
    sourceTiming === "encounter_resolution" ? "trace_success" : sourceTiming;
  if (
    outcome.kind === "add_tags" ||
    outcome.kind === "add_tags_by_trace_margin_over_runner_link"
  ) {
    overlay.effects.push({
      kind: "tag_source",
      scope: "runner",
      timing,
      resource: "tags",
      target: `${targetPrefix}.trace_tag`,
      ...(outcome.kind === "add_tags"
        ? { amount: outcome.amount }
        : { amountKind: "dynamic" }),
      finite: true,
    });
    overlay.functionSignals.push("tag.source");
  }
  if (outcome.kind === "end_run") {
    overlay.effects.push({
      kind: "etr",
      scope: "run_path",
      timing,
      target: `${targetPrefix}.conditional_end_run`,
      finite: true,
    });
    overlay.functionSignals.push("ice.etr");
  }
  if (outcome.kind === "runner_run_lock_until_action_paid") {
    overlay.effects.push({
      kind: "run_lock",
      scope: "runner",
      timing,
      resource: "actions",
      target: `${targetPrefix}.run_lock`,
      amount: outcome.amount,
      finite: true,
    });
    overlay.functionSignals.push("run.lock");
  }
  if (
    outcome.kind === "unpreventable_meat_damage" ||
    outcome.kind === "preventable_damage"
  ) {
    const damageType =
      outcome.kind === "unpreventable_meat_damage"
        ? "meat"
        : outcome.damageType;
    overlay.effects.push({
      kind: "damage",
      scope: "runner",
      timing,
      resource: hintDamageResource(damageType),
      target: `${targetPrefix}.${damageType}_damage`,
      amount: outcome.amount,
      finite: true,
    });
    overlay.functionSignals.push("damage.payoff");
  }
  if (outcome.kind === "add_counter") {
    overlay.effects.push({
      kind: "persistent_counter_effect",
      scope: "runner",
      timing,
      resource: "counters",
      target: `${targetPrefix}.${outcome.counterType}_counter`,
      amount: outcome.amount,
      finite: true,
    });
    overlay.functionSignals.push("trace.counter");
  }
  if (outcome.kind === "trash_hardware" || outcome.kind === "trash_program") {
    overlay.effects.push({
      kind:
        outcome.kind === "trash_hardware" ? "hardware_trash" : "program_trash",
      scope:
        outcome.kind === "trash_hardware" ? "hardware" : "installed_program",
      timing,
      target: `${targetPrefix}.${outcome.kind}`,
      finite: true,
    });
    overlay.functionSignals.push(
      outcome.kind === "trash_hardware"
        ? "access.corp_hardware_trash"
        : "access.corp_program_trash",
    );
  }
  overlay.conditions.push({ kind: "requires_trace_success" });
}

function appendMakeRunProjection(
  overlay: GenericTypedHintOverlay,
  effect: Extract<PlanningEffect, { kind: "make_run" }>,
): void {
  const remoteOnly =
    effect.target.kind === "chosen_server" && effect.target.remoteOnly === true;
  const server =
    effect.target.kind === "central_server"
      ? effect.target.server === "rd"
        ? "rnd"
        : effect.target.server
      : "runner";
  const runScopes: NonNullable<AiCardHint["effects"]>[number]["scope"][] =
    remoteOnly
      ? ["remote"]
      : effect.target.kind === "chosen_server" && effect.target.allowedServers
        ? effect.target.allowedServers.map((s) => (s === "rd" ? "rnd" : s))
        : [server];
  for (const scope of runScopes)
    overlay.effects.push({
      kind: "future_run_effect",
      scope,
      timing: "action",
      target: "make_run",
      finite: true,
    });
  if (effect.corpRezCostSurcharge?.kind === "fixed")
    overlay.effects.push(runRezSurchargeHint(effect.corpRezCostSurcharge));
  if (effect.conditionalAccessBonus !== undefined) {
    const bonus = effect.conditionalAccessBonus;
    if (
      bonus.kind !== "runner_overloaded_before_success" ||
      !Number.isSafeInteger(bonus.amount) ||
      bonus.amount <= 0
    )
      throw Error("card_spec_unknown_conditional_run_access_bonus_shape");
    for (const scope of runScopes)
      overlay.effects.push({
        kind: "multiaccess",
        scope,
        timing: "successful_run",
        resource: "cards",
        target: "run.additional_access_if_runner_overloaded_before_success",
        amount: bonus.amount,
        finite: true,
      });
    overlay.conditions.push(
      { kind: "requires_successful_run" },
      { kind: "requires_runner_overloaded_before_run_success" },
    );
  }
  if (remoteOnly) overlay.conditions.push({ kind: "requires_remote_server" });
  if (effect.crewOccurrencePayout !== undefined) {
    for (const [timing, target] of [
      ["encounter", "economy.credit_on_ap_ice_encounter_per_eligible_crew"],
      ["on_access", "economy.credit_on_ambush_access_per_eligible_crew"],
    ] as const)
      overlay.effects.push({
        kind: "economy",
        scope: "runner",
        timing,
        resource: "credits",
        target,
        amountKind: "dynamic",
        repeatable: true,
      });
  }
  overlay.functionSignals.push(
    "run.make_run",
    ...(effect.target.kind === "central_server"
      ? [`run.${effect.target.server === "rd" ? "rnd" : effect.target.server}`]
      : remoteOnly
        ? []
        : effect.target.allowedServers
          ? effect.target.allowedServers.map(
              (server) => `run.${server === "rd" ? "rnd" : server}`,
            )
          : ["run.any_server"]),
  );
  if (effect.successfulRunRdTopReorderCount !== undefined) {
    if (
      !Number.isSafeInteger(effect.successfulRunRdTopReorderCount) ||
      effect.successfulRunRdTopReorderCount < 1
    )
      throw Error("card_spec_invalid_run_rd_reorder_count");
    overlay.effects.push({
      kind: "topdeck_info",
      scope: "rnd",
      timing: "successful_run",
      resource: "cards",
      target: "private_reorder_top_rd_before_access",
      amount: effect.successfulRunRdTopReorderCount,
      finite: true,
    });
    overlay.functionSignals.push("access.rnd_topdeck_info");
  }
  if (effect.setEncounterIceBaseStrengthToZeroForChosenSubtype) {
    overlay.effects.push({
      kind: "future_encounter_effect",
      scope: "ice",
      timing: "during_run",
      target: "run.encounter_ice_base_strength_zero_for_subtype",
      amount: 0,
      finite: true,
    });
    overlay.functionSignals.push("ice.strength_modifier");
  }
  if (effect.encounterIceStrengthDelta !== undefined) {
    if (
      !Number.isSafeInteger(effect.encounterIceStrengthDelta) ||
      effect.encounterIceStrengthDelta === 0
    )
      throw new Error("card_spec_invalid_run_encounter_strength_delta");
    overlay.effects.push({
      kind: "future_encounter_effect",
      scope: "ice",
      timing: "during_run",
      target: "run.encounter_ice_strength_delta",
      amount: effect.encounterIceStrengthDelta,
      finite: true,
    });
    overlay.functionSignals.push("ice.strength_modifier");
  }
  if (effect.eventApproachIceExposeBeforeRez === true) {
    overlay.effects.push({
      kind: "expose_info",
      scope: "ice",
      timing: "during_run",
      target: "run.expose_approached_ice_before_rez",
      finite: true,
    });
    overlay.functionSignals.push("info.expose");
  }
  if (effect.damagePreventionPool !== undefined) {
    overlay.effects.push({
      kind: "damage_prevention",
      scope: "runner",
      timing: "during_run",
      resource: "damage",
      target: "run.damage_prevention_pool",
      amount: effect.damagePreventionPool,
      finite: true,
    });
    overlay.functionSignals.push("defense.run_damage_prevention");
  }
  if (
    effect.target.kind === "central_server" &&
    effect.accessServerOverride !== undefined &&
    effect.accessServerOverride !== effect.target.server
  ) {
    const accessServer =
      effect.accessServerOverride === "rd"
        ? "rnd"
        : effect.accessServerOverride;
    overlay.functionSignals.push(
      `access.${effect.accessServerOverride}_via_${effect.target.server}`,
    );
    overlay.effects.push({
      kind: "access_replacement",
      scope: accessServer,
      timing: "successful_run",
      target: `${effect.accessServerOverride}_via_${effect.target.server}`,
      finite: true,
    });
  }
  if ((effect.freeTrashAccessZones?.length ?? 0) > 0) {
    overlay.effects.push({
      kind: "trash_credit",
      scope: server,
      timing: "successful_run",
      resource: "trash_credits",
      target: "access.free_trash",
      finite: true,
    });
    overlay.functionSignals.push("economy.trash_credit");
  }
  if ((effect.accessCount ?? 1) > 1)
    for (const scope of runScopes)
      overlay.effects.push({
        kind: "multiaccess",
        scope,
        timing: "successful_run",
        resource: "cards",
        target: "run.additional_access",
        amount: (effect.accessCount ?? 1) - 1,
        finite: true,
      });
  if (effect.bypassFirstIce === true) {
    overlay.effects.push({
      kind: "future_encounter_effect",
      scope: "run_path",
      timing: "during_run",
      target: "bypass_first_ice",
      finite: true,
    });
    overlay.functionSignals.push("run.bypass_first_ice");
  }
  if (effect.runTemporaryCredits !== undefined) {
    overlay.effects.push({
      kind: "finite_economy_pool",
      scope: "runner",
      timing: "during_run",
      resource: "credits",
      target: "run.temporary_credits",
      amount: effect.runTemporaryCredits.amount,
      finite: true,
    });
    overlay.functionSignals.push("economy.run_credits");
  }
  if (effect.successfulRunArchiveService) {
    overlay.effects.push(
      {kind:"tag",scope:"runner",timing:"successful_run",resource:"tags",
        target:"run.archive_service_empty_archives",amount:effect.successfulRunArchiveService.runnerTagAmount},
      {kind:"economy",scope:"runner",timing:"persistent",resource:"credits",
        target:"archives.corp_trash_service_counter",amount:effect.successfulRunArchiveService.runnerCreditsPerCorpTrash,finite:false},
    );
    overlay.functionSignals.push("economy.generic");
  }
  if (effect.successfulRunBeforeAccessCreditGain !== undefined) {
    overlay.effects.push({
      kind: "economy",
      scope: "runner",
      timing: "successful_run",
      resource: "credits",
      target: "run.before_access_credit_gain",
      amount: effect.successfulRunBeforeAccessCreditGain,
      finite: true,
    });
    overlay.functionSignals.push("economy.burst_credit");
  }
  if (effect.successfulRunRunnerCreditGain !== undefined) {
    overlay.effects.push({
      kind: "economy",
      scope: "runner",
      timing: "successful_run",
      resource: "credits",
      target: "run.successful_run_credit_gain",
      amount: effect.successfulRunRunnerCreditGain,
      finite: true,
    });
    overlay.functionSignals.push("economy.burst_credit");
  }
  if (effect.successfulRunRunnerTagGain !== undefined) {
    overlay.effects.push({
      kind: "tag",
      scope: "runner",
      timing: "successful_run",
      resource: "tags",
      target: "run.successful_run_self_tag",
      amount: effect.successfulRunRunnerTagGain,
      finite: true,
    });
    overlay.functionSignals.push("risk.self_tag");
  }
  if (effect.afterRunCompletedUnpreventableCoreDamage !== undefined) {
    overlay.effects.push({
      kind: "damage",
      scope: "runner",
      timing: "during_run",
      resource: "brain_damage",
      target: "run.after_completed_self_damage",
      amount: effect.afterRunCompletedUnpreventableCoreDamage,
      finite: true,
    });
    overlay.functionSignals.push("risk.self_damage");
  }
  if (effect.runTraceLinkBonus !== undefined) {
    overlay.effects.push({
      kind: "link",
      scope: "runner",
      timing: "during_run",
      resource: "link",
      target: "run.trace_link_bonus",
      amount: effect.runTraceLinkBonus,
      finite: true,
    });
    overlay.functionSignals.push("defense.trace_defense");
  }
}

export function appendGenericTargetProfile(
  profiles: NonNullable<AiCardHint["targetProfiles"]>,
  ability: PlanningAbility,
  effect: PlanningEffect,
): void {
  const timing =
    ability.kind === "on_play"
      ? ("on_play" as const)
      : effect.kind === "make_run"
        ? ("activated_ability" as const)
        : ("activated_ability" as const);
  const purpose = `${effect.kind}:${ability.capabilityKey}`;
  if (effect.kind === "rez_installed_ice_with_credit_reduction")
    profiles.push({
      schemaVersion: "target-profile-v1",
      kind: "use_target",
      timing: "on_play",
      targetType: "installed_ice",
      purpose,
      hiddenInfoPolicy: "public_or_controller_known_only",
    });
  if (effect.kind === "make_run" && effect.target.kind === "chosen_server")
    profiles.push({
      schemaVersion: "target-profile-v1",
      kind: "use_target",
      timing,
      targetType: "server",
      purpose,
      hiddenInfoPolicy: "legal_targets_only",
    });
  if (effect.kind === "search_stack_install")
    profiles.push({
      schemaVersion: "target-profile-v1",
      kind: "search_install_target",
      timing,
      targetType: "program",
      purpose,
      hiddenInfoPolicy: "public_or_controller_known_only",
    });
  if (effect.kind === "look_top_stack_take_matching")
    profiles.push({
      zone: "stack_top",
      ...(effect.allowedTypes.length === 1
        ? { targetCardType: effect.allowedTypes[0] }
        : {}),
      lookCount: effect.count,
      costPerTaken: effect.costPerTaken,
      showToOpponent: effect.revealTakenToCorp,
      shuffleAfter: effect.shuffleRemainder,
    });
  if (effect.kind === "look_top_stack_show_to_corp_then_install_matching")
    profiles.push({
      zone: "stack_top",
      ...(effect.allowedTypes.length === 1
        ? { targetCardType: effect.allowedTypes[0] }
        : {}),
      lookCount: effect.count,
      showToOpponent: true,
      shuffleAfter: effect.shuffleAfterwards,
    });
  if (effect.kind === "choose_stack_or_trash_program_install")
    profiles.push({
      schemaVersion: "target-profile-v1",
      kind: "search_install_target",
      timing,
      targetType: "program",
      purpose,
      hiddenInfoPolicy: "public_or_controller_known_only",
    });
  if (
    effect.kind === "expose_installed_card" ||
    effect.kind === "prepare_ice_encounter_strength"
  )
    profiles.push({
      schemaVersion: "target-profile-v1",
      kind: "use_target",
      timing,
      targetType: "card",
      purpose,
      hiddenInfoPolicy: "legal_targets_only",
    });
  if (
    effect.kind === "pay_rez_cost_to_trash_rezzed_ice" ||
    effect.kind === "corp_choice_rez_or_trash_ice"
  )
    profiles.push({
      schemaVersion: "target-profile-v1",
      kind: "use_target",
      timing,
      targetType: "installed_ice",
      purpose,
      hiddenInfoPolicy: "legal_targets_only",
    });
  if (effect.kind === "move_advancement_counters")
    profiles.push({
      schemaVersion: "target-profile-v1",
      kind: "use_target",
      timing,
      targetType: "card",
      purpose,
      hiddenInfoPolicy: "legal_targets_only",
    });
}

export function appendTypedCondition(
  conditions: NonNullable<AiCardHint["conditions"]>,
  condition:
    | PlanningAbility["condition"]
    | NonNullable<
        PlanningEntry["planning"]["engine"]["accessEffects"]
      >[number]["condition"],
): void {
  if (condition === undefined) return;
  if (condition.kind === "all_of") {
    for (const entry of condition.conditions)
      appendTypedCondition(conditions, entry);
    return;
  }
  if (
    condition.kind === "runner_is_tagged" ||
    condition.kind === "runner_tags_at_least"
  )
    conditions.push({ kind: "requires_runner_tagged" });
  if (condition.kind === "runner_has_installed_cards")
    conditions.push({
      kind:
        condition.target === "hardware"
          ? "requires_installed_hardware"
          : "requires_installed_program",
    });
  if (condition.kind === "source_has_hosted_credits")
    conditions.push({ kind: "requires_credit_pool" });
  if (condition.kind === "source_has_advancement_counters")
    conditions.push({ kind: "requires_advancement_counter" });
  if (condition.kind === "runner_attempted_run_last_turn")
    conditions.push(
      condition.minimumRuns > 1
        ? { kind: "requires_runner_attempted_multiple_runs_last_turn" }
        : { kind: "requires_runner_attempted_run_last_turn" },
    );
  if (condition.kind === "runner_attempted_run_this_game")
    conditions.push({ kind: "requires_runner_attempted_run_this_game" });
  if (condition.kind === "runner_trashed_node_last_turn")
    conditions.push({ kind: "requires_runner_trashed_node_last_turn" });
  if (condition.kind === "runner_installed_resource_last_turn")
    conditions.push({ kind: "requires_runner_installed_resource_last_turn" });
  if (condition.kind === "runner_liberated_agenda_subtype_this_turn")
    conditions.push({
      kind:
        condition.subtype === "black_ops"
          ? "requires_liberated_black_ops_agenda"
          : condition.subtype === "gray_ops"
            ? "requires_liberated_gray_ops_agenda"
            : "requires_liberated_agenda_this_turn",
    });
  if (
    condition.kind === "corp_scored_agenda_subtype_last_turn" &&
    condition.subtype === "black_ops"
  )
    conditions.push({
      kind: "requires_corp_scored_black_ops_agenda_last_turn",
    });
  if (condition.kind === "runner_made_successful_hq_and_rd_runs_this_turn")
    conditions.push({ kind: "requires_successful_run" });
  if (condition.kind === "runner_made_successful_run_on_server_this_turn")
    conditions.push({
      kind:
        condition.server === "hq"
          ? "requires_successful_hq_run"
          : "requires_successful_run",
    });
  if (
    condition.kind === "current_encounter_ice" ||
    condition.kind === "current_encounter_ice_subtype"
  )
    conditions.push({ kind: "requires_encounter" });
  if (condition.kind === "current_run_server")
    conditions.push({ kind: "requires_during_run" });
}

export function appendScoredAgendaProjection(
  overlay: GenericTypedHintOverlay,
  entry: PlanningEntry,
): void {
  const engine = entry.planning.engine;
  const scored = engine.scoredAgenda;
  if (scored === undefined) return;
  if (scored.kind === "score_host_operations_per_excess_advancement") {
    overlay.effects.push({
      kind: "card_recovery",
      scope: "score_area",
      timing: "when_scored",
      resource: "cards",
      target: "corp.score_host_operations_from_hq_or_archives",
      finite: true,
      amountKind: "dynamic",
    });
    overlay.functionSignals.push("corp.score_host_operations");
  }
  if (scored.kind === "first_runner_tag_each_turn_damage") {
    if (!Number.isSafeInteger(scored.amount) || scored.amount <= 0)
      throw Error("card_spec_tag_receipt_damage_amount_invalid");
    overlay.effects.push({
      kind: "tag_punish_payoff",
      scope: "runner",
      timing: "persistent",
      resource: "damage",
      target: "tag.first_receipt_each_turn_damage",
      amount: scored.amount,
      repeatable: true,
      firstTagReceiptDamage: {
        capabilityId: canonicalCapabilityId(
          entry.facts.id,
          scored.capabilityKey,
        ),
        damageType: scored.damageType,
      },
    });
    overlay.functionSignals.push("tag.first_receipt_each_turn_damage");
  }
  if (scored.kind === "add_counters_on_score") {
    overlay.functionSignals.push("score.action_counter_bank");
    if (hasScoredRunEndCounterConsumer(engine))
      overlay.functionSignals.push("score.run_end_counter_bank");
  }
  if (scored.kind === "purge_runner_virus_counters_and_prevent_next")
    overlay.functionSignals.push(
      "virus.corp_counter_clear",
      "virus.corp_counter_prevention",
    );
  if (scored.kind === "gain_credits_on_score") {
    overlay.effects.push({
      kind: "economy",
      scope: "corp",
      timing: "when_scored",
      resource: "credits",
      target: "score.credit_gain",
      amount: scored.amount,
      finite: true,
    });
    overlay.functionSignals.push("economy.burst_credit", "score.credit_gain");
  }
  if (scored.kind === "gain_credits_per_scored_agenda_point_on_score") {
    if (
      !Number.isSafeInteger(scored.creditPerPoint) ||
      scored.creditPerPoint < 0
    )
      throw new Error("card_spec_invalid_score_credit_per_point");
    overlay.effects.push({
      kind: "economy",
      scope: "corp",
      timing: "when_scored",
      resource: "credits",
      target: "score.credit_gain_per_scored_agenda_point",
      finite: true,
    });
    overlay.functionSignals.push("economy.burst_credit", "score.credit_gain");
  }
  if (scored.kind === "score_credit_swing_if_corp_credit_threshold_met") {
    if (
      !Number.isInteger(scored.threshold) ||
      scored.threshold <= 0 ||
      !Number.isInteger(scored.gainAmount) ||
      scored.gainAmount <= 0
    )
      throw new Error("card_spec_unknown_score_credit_threshold_shape");
    overlay.effects.push(
      {
        kind: "economy",
        scope: "corp",
        timing: "when_scored",
        resource: "credits",
        target: "score.credit_threshold_swing",
        amount: scored.threshold,
        finite: true,
      },
      {
        kind: "delayed_penalty",
        scope: "corp",
        timing: "when_scored",
        resource: "credits",
        target: "score.lose_all_credits_below_threshold",
        amountKind: "all_available",
        finite: true,
      },
    );
    overlay.conditions.push({ kind: "requires_corp_credits_threshold" });
    overlay.functionSignals.push(
      "economy.burst_credit",
      "score.credit_threshold_swing",
      "risk.economy_crash_on_score",
    );
  }
  if (scored.kind === "scored_agenda_credit_until_install_or_rez") {
    overlay.effects.push({
      kind: "action_economy",
      scope: "corp",
      timing: "scored_activated",
      resource: "credits",
      target: "score.install_or_rez_credit",
      amount: scored.gainAmount,
      amountKind: "fixed",
      economyMode: "liquid_payout",
      repeatable: true,
      finite: false,
    });
    overlay.functionSignals.push(
      "economy.action",
      "economy.corp_install_rez_budget",
    );
  }
  if (scored.kind === "shuffle_hq_archives_into_rd_then_draw") {
    overlay.effects.push(
      {
        kind: "zone_shuffle",
        scope: "rnd",
        timing: "scored_activated",
        resource: "cards",
        target: "score.shuffle_hq_archives_into_rnd",
        repeatable: true,
        finite: false,
      },
      {
        kind: "draw",
        scope: "corp",
        timing: "scored_activated",
        resource: "cards",
        target: "score.draw",
        amount: scored.drawCount,
        repeatable: true,
        finite: false,
      },
      {
        kind: "scored_agenda_action",
        scope: "score_area",
        timing: "scored_activated",
        target: "score.scored_agenda_ability",
        repeatable: true,
        finite: false,
      },
    );
    overlay.functionSignals.push(
      "setup.draw",
      "zone.shuffle",
      "score.scored_agenda_action",
    );
  }
  if (scored.kind === "meat_damage_bonus") {
    overlay.effects.push({
      kind: "global_modifier",
      scope: "damage",
      timing: "persistent",
      resource: "meat_damage",
      target: "score.meat_damage_bonus",
      amount: scored.amount,
    });
    overlay.functionSignals.push("damage.corp_damage_amplifier");
  }
  if (
    scored.kind === "overadvance_bonus_agenda_points" ||
    scored.kind === "fixed_bonus_agenda_points_on_score"
  ) {
    overlay.effects.push({
      kind: "score_acceleration",
      scope: "score_area",
      timing: "when_scored",
      target: "score.bonus_agenda_points",
      ...(scored.kind === "fixed_bonus_agenda_points_on_score"
        ? { amount: scored.amount }
        : {}),
      finite: true,
    });
    overlay.functionSignals.push("score.bonus_agenda_point");
    if (scored.kind === "overadvance_bonus_agenda_points")
      overlay.functionSignals.push(
        "advance.overadvance_payoff",
        "score.overadvance_bonus",
        "score.overadvance_scaling",
      );
  }
  if (scored.kind === "overadvance_start_of_corp_turn_credits") {
    overlay.effects.push({
      kind: "start_of_turn_economy",
      scope: "corp",
      timing: "start_of_turn",
      resource: "credits",
      target: "score.overadvance_credit",
      amount: scored.creditPerGroup,
      repeatable: true,
    });
    overlay.functionSignals.push("economy.turn_start_credit");
  }
  if (scored.kind === "overadvance_start_of_corp_turn_actions")
    overlay.functionSignals.push("economy.action", "score.overadvance_action");
  if (scored.kind === "corp_start_turn_random_restricted_optional_action")
    overlay.functionSignals.push("economy.action", "risk.random_outcome");
  if (scored.kind === "corp_damage_replacement_pdca_action_counter")
    overlay.functionSignals.push(
      "damage.corp_damage_replacement",
      "score.action_counter_bank",
    );
  if (
    scored.kind === "corp_start_turn_optional_draw" ||
    scored.kind === "corp_start_turn_mandatory_draw"
  ) {
    overlay.effects.push({
      kind: "draw",
      scope: "corp",
      timing: "start_of_turn",
      resource: "cards",
      target: "score.recurring_draw",
      amount: scored.drawCount,
      repeatable: true,
    });
    overlay.functionSignals.push("setup.draw", "draw.corp_recurring");
  }
  if (scored.kind === "tagged_runner_meat_damage_reduce_hand_size_on_success") {
    overlay.effects.push(
      {
        kind: "damage",
        scope: "runner",
        timing: "scored_activated",
        resource: "meat_damage",
        target: "score.tagged_runner_meat_damage",
        amount: scored.damageAmount,
        finite: true,
      },
      {
        kind: "hand_size_modifier",
        scope: "runner",
        timing: "persistent",
        resource: "hand_size",
        target: "score.damage_hand_size_reduction",
        amount: -scored.handSizeReduction,
      },
    );
    overlay.conditions.push({ kind: "requires_runner_tagged" });
    overlay.functionSignals.push("damage.payoff", "tag.payoff");
  }
  if (
    scored.kind === "choose_fort_ice_strength_bonus" ||
    scored.kind === "select_rezzed_ice_mark_modifier"
  ) {
    overlay.effects.push({
      kind: "global_modifier",
      scope: "ice",
      timing: "scored_activated",
      resource: "strength",
      target:
        scored.kind === "choose_fort_ice_strength_bonus"
          ? scored.timing === "paid_corp_end_of_turn_next_runner_turn"
            ? "score.paid_fort_ice_strength_next_runner_turn"
            : "score.fort_ice_strength_modifier"
          : "score.selected_ice_strength_modifier",
      amount:
        scored.kind === "choose_fort_ice_strength_bonus"
          ? scored.amount
          : scored.strengthBonusPerCounter,
    });
    overlay.functionSignals.push("ice.corp_strength_support");
  }
  if (
    scored.kind === "score_rez_installed_ice_at_no_cost" ||
    scored.kind === "reveal_top_rd_install_and_rez_ice_trash_rest"
  ) {
    overlay.effects.push({
      kind: "rez",
      scope: "ice",
      timing: "when_scored",
      target: "score.free_rez_ice",
      finite: true,
    });
    overlay.functionSignals.push("ice.corp_free_rez");
  }
  if (scored.kind === "reveal_installed_ice_subtype_for_credits")
    overlay.functionSignals.push(
      "economy.burst_credit",
      "info.expose_installed_card",
    );
  if (scored.kind === "optional_draw_on_score") {
    if (
      !Number.isSafeInteger(scored.maximum) ||
      scored.maximum < 0 ||
      scored.visibility !== "public"
    )
      throw new Error("card_spec_unknown_on_score_draw_shape");
    overlay.effects.push({
      kind: "draw",
      scope: "corp",
      timing: "when_scored",
      resource: "cards",
      target: "score.optional_draw",
      amount: scored.maximum,
      amountKind: "dynamic",
      finite: true,
    });
    overlay.functionSignals.push("draw.burst");
  }
  if (scored.kind === "shuffle_selected_hq_agendas_into_rd_gain_credits")
    overlay.functionSignals.push("economy.burst_credit", "zone.shuffle");
  if (scored.kind === "score_install_hq_cards_into_new_remote_then_rez")
    overlay.functionSignals.push(
      "economy.corp_install_rez_budget",
      "install.corp_new_remote_fort_from_hq",
      "score.remote_fort_creation",
      "score.remote_install_budget",
    );
}

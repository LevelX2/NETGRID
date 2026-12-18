import {
  type listPlanningCardsWithFacts,
  type PlanningInterpretation,
  corpStartCreditProfile,
  runnerTrashCostReduction,
} from "@netgrid/cards/planning";
import { addressableEngineNode, isRecord } from "./values";
import type { KnownHintStrategySupportPairRole } from "../hint-ontology";
import {
  hasScoredRunEndCounterConsumer,
  isSelfOnlyIceStrengthModifier,
  accessDamageAmbushSignal,
} from "./mechanics";

export function derivedActionStrategyEvidence(
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
  capabilityKey: string,
  strategyId: string,
  role: string,
  roleDetail: string,
  evidenceAnchor: Extract<
    PlanningInterpretation,
    { kind: "strategy_support" }
  >["evidenceAnchor"],
): string[] {
  const node = addressableEngineNode(engine, capabilityKey);
  if (node === undefined)
    throw new Error(
      `card_spec_action_strategy_capability_missing: ${capabilityKey}`,
    );
  const kind = node.kind;
  let expectedAnchor:
    | NonNullable<
        Extract<
          PlanningInterpretation,
          { kind: "strategy_support" }
        >["evidenceAnchor"]
      >
    | undefined;
  let expectedRole: "anchor_evidence" | "payoff_anchor" | "enabler" | undefined;
  let expectedStrategies: ReadonlySet<string> | undefined;
  const nodeEffects = Array.isArray(node.effects)
    ? node.effects.filter(isRecord)
    : [];
  const nodeCondition = isRecord(node.condition) ? node.condition : undefined;
  const makeRun = nodeEffects.find((effect) => effect.kind === "make_run");
  const trace = nodeEffects.find((effect) => effect.kind === "trace");
  const traceSuccessEffects =
    trace !== undefined && Array.isArray(trace.onSuccess)
      ? trace.onSuccess.filter(isRecord)
      : kind === "trace" && Array.isArray(node.onSuccess)
        ? node.onSuccess.filter(isRecord)
        : [];
  const traceAddsTag = traceSuccessEffects.some(
    (effect) =>
      effect.kind === "add_tags" ||
      effect.kind === "add_tags_by_trace_margin_over_runner_link" ||
      effect.kind === "trash_runner_resource_and_add_tag",
  );
  const addTags = nodeEffects.find((effect) => effect.kind === "add_tags");
  const taggedRunReplacement = nodeEffects.find(
    (effect) =>
      effect.kind === "make_run" &&
      effect.successfulRunAccessReplacement ===
        "trash_rezzed_ice_on_fort_and_tag_runner",
  );
  const taggedFortTrash = nodeEffects.find(
    (effect) =>
      effect.kind ===
      "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags",
  );
  const taggedPayoffEffect = nodeEffects.some((effect) =>
    ["add_tags", "damage", "lose_credits"].includes(String(effect.kind)),
  );
  if (kind === "tagged_runner_meat_damage_reduce_hand_size_on_success") {
    expectedAnchor = "damage.corp_tagged_meat_payoff";
    expectedRole = "payoff_anchor";
    expectedStrategies = new Set(["corp.damage_kill", "corp.tag_trace_punish"]);
  } else if (
    kind === "on_access" &&
    nodeEffects.some((effect) => effect.kind === "add_tags")
  ) {
    expectedAnchor = "tag.source";
    expectedRole = "anchor_evidence";
    expectedStrategies = new Set(["corp.tag_trace_punish"]);
  } else if (
    (kind === "on_play" || kind === "activated" || kind === "on_access") &&
    trace !== undefined
  ) {
    if (evidenceAnchor === "trace.source") expectedAnchor = evidenceAnchor;
    else if (evidenceAnchor === "tag.source" && traceAddsTag)
      expectedAnchor = evidenceAnchor;
    expectedRole = "anchor_evidence";
    expectedStrategies = new Set(["corp.tag_trace_punish"]);
  } else if (
    (kind === "on_play" || kind === "activated" || kind === "on_access") &&
    nodeCondition?.kind === "runner_is_tagged" &&
    taggedPayoffEffect
  ) {
    if (evidenceAnchor === "tag.payoff") {
      expectedAnchor = evidenceAnchor;
      expectedRole = "payoff_anchor";
    } else if (
      evidenceAnchor === "tag.additional_source" &&
      addTags !== undefined
    ) {
      expectedAnchor = evidenceAnchor;
      expectedRole = "enabler";
    } else if (evidenceAnchor === "tag.source" && addTags !== undefined) {
      expectedAnchor = evidenceAnchor;
      expectedRole = "anchor_evidence";
    }
    expectedStrategies = new Set(["corp.tag_trace_punish"]);
  } else if (
    kind === "on_play" &&
    (addTags !== undefined ||
      taggedRunReplacement !== undefined ||
      taggedFortTrash !== undefined ||
      makeRun?.successfulRunRunnerTagGain !== undefined ||
      (isRecord(makeRun?.badPublicityRunAftermath) &&
        makeRun.badPublicityRunAftermath.kind ===
          "successful_run_counted_subtypes"))
  ) {
    expectedAnchor = "tag.source";
    expectedRole = "anchor_evidence";
    expectedStrategies = new Set(["corp.tag_trace_punish"]);
  } else if (kind === "on_play" && makeRun !== undefined) {
    const target = isRecord(makeRun.target) ? makeRun.target : undefined;
    const server = target?.server;
    if (server === "hq") expectedAnchor = "access.hq_multiaccess";
    else if (server === "rd") expectedAnchor = "access.rnd_multiaccess";
    expectedRole = "payoff_anchor";
    expectedStrategies =
      server === "hq"
        ? new Set(["runner.hq_pressure", "runner.interface_closeout"])
        : server === "rd"
          ? new Set(["runner.interface_closeout", "runner.rnd_pressure"])
          : undefined;
  } else if (
    kind === "activated" &&
    node.timing === "trace_success_cancel_window"
  ) {
    expectedAnchor = "tag.payoff";
    expectedRole = "payoff_anchor";
    expectedStrategies = new Set(["corp.tag_trace_punish"]);
  } else if (
    kind === "activated" &&
    node.timing === "access_start" &&
    nodeEffects.some((effect) => effect.kind === "add_current_run_access_count")
  ) {
    const condition = isRecord(node.condition) ? node.condition : undefined;
    const server = condition?.server;
    if (server === "hq") expectedAnchor = "access.hq_multiaccess";
    else if (server === "rd") expectedAnchor = "access.rnd_multiaccess";
    expectedRole = "payoff_anchor";
    expectedStrategies =
      server === "hq"
        ? new Set(["runner.hq_pressure", "runner.interface_closeout"])
        : server === "rd"
          ? new Set(["runner.interface_closeout", "runner.rnd_pressure"])
          : undefined;
  } else if (
    typeof node.counterKind === "string" &&
    isRecord(node.addOnSuccessfulRun)
  ) {
    const server = node.addOnSuccessfulRun.server;
    if (server === "hq") expectedAnchor = "access.hq_multiaccess";
    else if (server === "rd") expectedAnchor = "access.rnd_multiaccess";
    expectedRole = "payoff_anchor";
    expectedStrategies =
      server === "hq"
        ? new Set(["runner.hq_pressure", "runner.interface_closeout"])
        : server === "rd"
          ? new Set(["runner.interface_closeout", "runner.rnd_pressure"])
          : undefined;
  }
  if (
    kind === "corp_start_turn_tag_roll_per_runner_run_last_turn" ||
    kind === "runner_corruption_agenda_point_transfer" ||
    kind === "trace_attempts_auto_success_add_tag" ||
    (kind === "break_subroutine" &&
      isRecord(node.special) &&
      node.special.kind === "once_per_run_break_tag_and_all_stealth_loss")
  ) {
    expectedAnchor = "tag.source";
    expectedRole = "anchor_evidence";
  } else if (kind === "end_turn_tag_if_runner_received_tag") {
    expectedAnchor = "tag.additional_source";
    expectedRole = "enabler";
    expectedStrategies = new Set(["corp.tag_trace_punish"]);
  } else if (kind === "encounter_tag" || kind === "runner_draw_tax_tag") {
    expectedAnchor = "tag.source";
    expectedRole = "anchor_evidence";
    expectedStrategies = new Set(["corp.tag_trace_punish"]);
  } else if (
    kind === "runner_memory_limit_modifier_until_end_of_turn" ||
    kind === "run_start_lose_runner_credits_per_tag" ||
    kind === "run_start_tax" ||
    (kind === "on_access" &&
      isRecord(node.condition) &&
      node.condition.kind === "runner_tags_at_least")
  ) {
    expectedAnchor = "tag.payoff";
    expectedRole = "payoff_anchor";
  } else if (
    kind === "trash_runner_resources_if_tagged" ||
    kind === "installed_hardware_trash_by_counter" ||
    kind === "tagged_meat_damage" ||
    kind === "tag_threshold_meat_damage_asset"
  ) {
    expectedAnchor = "tag.payoff";
    expectedRole = "payoff_anchor";
    expectedStrategies = new Set(["corp.tag_trace_punish"]);
  } else if (
    kind === "runner_forgoes_next_action" ||
    kind === "end_the_run_and_runner_forgoes_next_action"
  ) {
    expectedAnchor = "corp_ice.runner_action_loss";
    expectedRole = "anchor_evidence";
    expectedStrategies = new Set(["corp.ice_tax_glacier"]);
  } else if (kind === "trace") {
    if (evidenceAnchor === "trace.source") expectedAnchor = evidenceAnchor;
    else if (evidenceAnchor === "tag.source" && traceAddsTag)
      expectedAnchor = evidenceAnchor;
    expectedRole = "anchor_evidence";
    expectedStrategies = new Set(["corp.tag_trace_punish"]);
  } else if (kind === "library_search_run") {
    expectedRole = "payoff_anchor";
    if (strategyId === "runner.hq_pressure")
      expectedAnchor = "access.hq_multiaccess";
    else if (strategyId === "runner.rnd_pressure")
      expectedAnchor = "access.rnd_multiaccess";
    else if (
      strategyId === "runner.interface_closeout" &&
      (evidenceAnchor === "access.hq_multiaccess" ||
        evidenceAnchor === "access.rnd_multiaccess")
    )
      expectedAnchor = evidenceAnchor;
  }
  const expectedStrategy =
    expectedStrategies ??
    (kind === "library_search_run"
      ? new Set([
          "runner.hq_pressure",
          "runner.interface_closeout",
          "runner.rnd_pressure",
        ])
      : new Set(["corp.tag_trace_punish"]));
  const expectedRoleDetail =
    expectedAnchor === undefined || expectedRole === undefined
      ? undefined
      : `${expectedRole}_${expectedAnchor.replaceAll(".", "_")}`;
  if (
    !expectedStrategy.has(strategyId) ||
    evidenceAnchor !== expectedAnchor ||
    role !== expectedRole ||
    roleDetail !== expectedRoleDetail
  )
    throw new Error(
      `card_spec_action_strategy_binding_mismatch: ${capabilityKey}:${strategyId}`,
    );
  return [`tactic_signal_anchor:${expectedAnchor}`];
}

type CardStrategyEvidenceProfile = NonNullable<
  Extract<
    PlanningInterpretation,
    { kind: "strategy_support" }
  >["evidenceProfile"]
>;

export function derivedCardStrategyEvidence(
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
  strategyId: string,
  role: KnownHintStrategySupportPairRole,
  roleDetail: string,
  profile: CardStrategyEvidenceProfile,
): string[] {
  const accessEffects = engine.accessEffects ?? [];
  const abilities = engine.abilities ?? [];
  const printedSubroutines = engine.printedSubroutines ?? [];
  const modifiers = engine.modifiers ?? [];
  const fortRunWindows = engine.fortRunWindows ?? [];
  const relativeDynamicDamageSubroutine =
    engine.relativeIce?.dynamicDamageSubroutine === undefined
      ? undefined
      : printedSubroutines.find(
          (subroutine) =>
            subroutine.capabilityKey ===
            engine.relativeIce?.dynamicDamageSubroutine
              ?.subroutineCapabilityKey,
        );
  const checked = (
    expectedStrategyId: string,
    expectedRole: KnownHintStrategySupportPairRole,
    expectedRoleDetail: string,
    mechanicalWitness: boolean,
    evidence: readonly string[],
  ): string[] => {
    if (
      strategyId !== expectedStrategyId ||
      role !== expectedRole ||
      roleDetail !== expectedRoleDetail ||
      !mechanicalWitness
    )
      throw new Error(
        `card_spec_invalid_card_strategy_evidence_profile: ${profile}`,
      );
    return [...evidence];
  };
  switch (profile) {
    case "random_recurring_action_mode":
      return checked(
        "corp.action_tempo",
        "utility",
        profile,
        engine.scoredAgenda?.kind ===
          "corp_start_turn_random_restricted_optional_action",
        [
          "action.corp_random_recurring_extra_action",
          "action.corp_install_only_action",
          "economy.corp_credit_action",
          "draw.corp_draw_action",
        ],
      );
    case "tagged_meat_hand_size_pressure":
      return checked(
        "corp.damage_kill",
        "engine_anchor",
        profile,
        engine.scoredAgenda?.kind ===
          "tagged_runner_meat_damage_reduce_hand_size_on_success",
        [
          "damage.corp_tagged_meat_payoff",
          "damage.corp_meat_damage_source",
          "damage.corp_hand_size_pressure_on_successful_damage",
        ],
      );
    case "tagged_runner_punish_payoff":
      return checked(
        "corp.tag_trace_punish",
        "punish_payoff",
        profile,
        engine.scoredAgenda?.kind ===
          "tagged_runner_meat_damage_reduce_hand_size_on_success",
        ["tag.corp_tagged_runner_payoff", "condition.requires_tagged_runner"],
      );
    case "net_damage_steal_tax":
      return checked(
        "corp.damage_kill",
        "punish_payoff",
        profile,
        engine.selfStealCosts?.some(
          (cost) => cost.kind === "current_access_self_steal_cost",
        ) === true &&
          accessEffects.some((access) =>
            access.effects.some(
              (effect) =>
                effect.kind === "damage" && effect.damageType === "net",
            ),
          ),
        [
          "access.corp_net_damage_ambush",
          "damage.corp_net_damage_access_punish",
        ],
      );
    case "agenda_net_damage_ambush":
      return checked(
        "corp.ambush_bluff",
        "punish_payoff",
        profile,
        engine.selfStealCosts?.some(
          (cost) => cost.kind === "current_access_self_steal_cost",
        ) === true &&
          accessEffects.some((access) =>
            access.effects.some(
              (effect) =>
                effect.kind === "damage" && effect.damageType === "net",
            ),
          ),
        [
          "access.corp_net_damage_ambush",
          "access.corp_agenda_steal_tax",
          "access.archives_safe_exception",
          "access.rnd_reveal_requirement",
        ],
      );
    case "access_tag_source":
      return checked(
        "corp.tag_trace_punish",
        "enabler",
        profile,
        accessEffects.some((access) =>
          access.effects.some((effect) => effect.kind === "add_tags"),
        ),
        ["access.corp_tag_ambush", "tag.corp_access_tag_source"],
      );
    case "access_tag_ambush":
      return checked(
        "corp.ambush_bluff",
        "punish_payoff",
        profile,
        accessEffects.some(
          (access) =>
            access.revealIfAccessedFrom?.includes("rd") === true &&
            access.effects.some((effect) => effect.kind === "add_tags"),
        ),
        ["access.corp_tag_ambush", "access.rnd_reveal_requirement"],
      );
    case "damage_conversion_extra_action_bank":
      return checked(
        "corp.action_tempo",
        "enabler",
        profile,
        engine.scoredAgenda?.kind ===
          "corp_damage_replacement_pdca_action_counter",
        [
          "action.corp_damage_conversion_counter_bank",
          "action.corp_counter_to_extra_action",
          "limit.once_per_turn",
        ],
      );
    case "overadvance_extra_action_payoff":
      return checked(
        "corp.overadvance_value",
        "win_condition",
        profile,
        engine.scoredAgenda?.kind === "overadvance_start_of_corp_turn_actions",
        [
          "advance.overadvance_payoff",
          "score.overadvance_bonus",
          "score.overadvance_scaling",
          "action.corp_recurring_extra_action",
        ],
      );
    case "recurring_extra_action_payoff":
      return checked(
        "corp.action_tempo",
        "payoff_anchor",
        profile,
        engine.scoredAgenda?.kind === "overadvance_start_of_corp_turn_actions",
        ["action.corp_recurring_extra_action"],
      );
    case "overadvance_recurring_credit_payoff":
      return checked(
        "corp.overadvance_value",
        "payoff_anchor",
        profile,
        engine.scoredAgenda?.kind === "overadvance_start_of_corp_turn_credits",
        [
          "advance.overadvance_payoff",
          "score.overadvance_bonus",
          "score.overadvance_scaling",
          "economy.corp_recurring_credit",
        ],
      );
    case "program_bounce_ambush":
      return checked(
        "corp.ambush_bluff",
        "punish_payoff",
        profile,
        engine.lifecycle?.on_score?.some(
          (effect) =>
            effect.kind === "trash_corp_installed_cards_in_source_server",
        ) === true &&
          accessEffects.some((access) =>
            access.effects.some(
              (effect) =>
                effect.kind === "return_installed_runner_programs_to_grip",
            ),
          ),
        [
          "access.corp_runner_program_bounce",
          "access.corp_program_disruption",
          "access.agenda_ambush",
          "score.own_fort_trash_on_score",
          "risk.trash_own_fort_on_score",
        ],
      );
    case "one_card_score_closeout":
      return checked(
        "corp.remote_scoring",
        "win_condition",
        profile,
        engine.scoredAgenda?.kind === "fixed_bonus_agenda_points_on_score",
        ["score.bonus_agenda_points", "score.closeout_agenda"],
      );
    case "brain_damage_ice": {
      const fixedBrainDamage = printedSubroutines.some(
        (subroutine) =>
          subroutine.kind === "damage" && subroutine.damageType === "brain",
      );
      const relativeDamage =
        engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
        relativeDynamicDamageSubroutine?.kind === "damage" &&
        relativeDynamicDamageSubroutine.damageType === "brain";
      return checked(
        "corp.damage_kill",
        "punish_payoff",
        profile,
        fixedBrainDamage || relativeDamage,
        [
          "corp_ice.brain_damage",
          "corp_ice.damage_source",
          ...(relativeDamage ? ["corp_ice.outer_ice_scaling"] : []),
          "damage.payoff",
        ],
      );
    }
    case "position_scaling_net_damage_ice":
      return checked(
        "corp.damage_kill",
        "punish_payoff",
        profile,
        engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
          relativeDynamicDamageSubroutine?.kind === "damage" &&
          relativeDynamicDamageSubroutine.damageType === "net",
        [
          "corp_ice.damage_source",
          "corp_ice.net_damage",
          "corp_ice.outer_ice_scaling",
          "damage.payoff",
        ],
      );
    case "deep_server_damage_payoff_ice":
      return checked(
        "corp.ice_tax_glacier",
        "payoff_anchor",
        profile,
        engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
          relativeDynamicDamageSubroutine?.kind === "damage" &&
          relativeDynamicDamageSubroutine.damageType === "net",
        [
          "corp_ice.outer_ice_scaling",
          "corp_ice.position_scaling",
          "corp_ice.net_damage",
        ],
      );
    case "multi_program_trash_tax_ice":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        printedSubroutines.filter(
          (subroutine) => subroutine.kind === "trash_program",
        ).length >= 3 &&
          printedSubroutines.filter(
            (subroutine) => subroutine.kind === "end_the_run",
          ).length >= 2,
        [
          "corp_ice.multi_program_trash",
          "corp_ice.program_trash",
          "corp_ice.multi_end_run",
        ],
      );
    case "future_strength_tax_ice":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        printedSubroutines.some(
          (subroutine) => subroutine.kind === "run_duration_ice_strength",
        ),
        ["corp_ice.future_strength_buff"],
      );
    case "position_scaling_strength_tax_ice":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        (engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" ||
          engine.relativeIce?.kind ===
            "faceup_runner_controlled_programs_above_threshold") &&
          engine.relativeIce.strengthBonusPerCount !== undefined,
        [
          "corp_ice.outer_ice_scaling",
          "corp_ice.position_scaling",
          "ice.strength_modifier",
        ],
      );
    case "rez_paid_scaling_ice":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        engine.variableRez?.kind === "paid_end_the_run_subroutines",
        ["corp_ice.rez_paid_scaling"],
      );
    case "x_strength_trace_ice":
      const runLockTrace = printedSubroutines.find(
        (subroutine) =>
          subroutine.kind === "trace" &&
          subroutine.onSuccess.some((effect) => effect.kind === "end_run") &&
          subroutine.onSuccess.some(
            (effect) =>
              effect.kind === "runner_run_lock_until_action_paid" &&
              effect.amount === 2 &&
              effect.visibility === "public",
          ),
      );
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        engine.variableRez?.kind === "x_strength" &&
          engine.variableRez.traceLimitFromValue === true &&
          runLockTrace?.kind === "trace" &&
          runLockTrace.traceLimit === 0,
        ["corp_ice.rez_paid_scaling", "corp_ice.run_lock"],
      );
    case "position_scaling_trace_tag_tax_ice":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
          engine.relativeIce.dynamicTraceSubroutines?.traceSuccessEffect
            .type === "add_tag",
        [
          "corp_ice.outer_ice_scaling",
          "corp_ice.position_scaling",
          "corp_ice.trace_source",
        ],
      );
    case "position_scaling_trace_tag_source":
      return checked(
        "corp.tag_trace_punish",
        "enabler",
        profile,
        engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" &&
          engine.relativeIce.dynamicTraceSubroutines?.traceSuccessEffect
            .type === "add_tag",
        [
          "corp_ice.tag_source",
          "corp_ice.trace_source",
          "tag.source",
          "trace.source",
          "corp_ice.outer_ice_scaling",
        ],
      );
    case "paid_end_run_subroutine_ice":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        abilities.some(
          (ability) =>
            ability.kind === "activated" &&
            ability.timing === "corp_encounter" &&
            Array.isArray(ability.costs) &&
            ability.costs.length === 1 &&
            ability.costs[0]?.kind === "credit" &&
            ability.costs[0].amount === 2 &&
            ability.effects?.some(
              (effect) =>
                effect.kind === "add_current_encounter_additional_subroutine" &&
                effect.subroutine.kind === "end_the_run",
            ),
        ),
        ["corp_ice.encounter_paid_subroutine_add"],
      );
    case "position_scaling_tax_ice":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        (engine.relativeIce?.kind === "rezzed_ice_outside_this_ice" ||
          engine.relativeIce?.kind ===
            "faceup_runner_controlled_programs_above_threshold") &&
          engine.relativeIce.strengthBonusPerCount !== undefined,
        [
          "corp_ice.outer_ice_scaling",
          "corp_ice.position_scaling",
          "ice.strength_modifier",
        ],
      );
    case "position_scaling_etr_ice":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        modifiers.some(
          (modifier) =>
            modifier.kind === "additional_subroutine" &&
            modifier.subroutine.kind === "end_the_run",
        ),
        [
          "corp_ice.outer_ice_scaling",
          "corp_ice.position_scaling",
          "corp_ice.end_run",
        ],
      );
    case "pay_or_end_run_ice":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        printedSubroutines.some(
          (subroutine) => subroutine.kind === "end_the_run_unless_runner_pays",
        ),
        ["corp_ice.encounter_tax", "corp_ice.runner_pay_or_end_run"],
      );
    case "retaliatory_node_trash_tag_source":
      return checked(
        "corp.tag_trace_punish",
        "enabler",
        profile,
        abilities.some(
          (ability) =>
            ability.kind === "on_play" &&
            ability.condition?.kind === "runner_trashed_node_last_turn" &&
            ability.effects?.some((effect) => effect.kind === "add_tags"),
        ),
        ["tag.source"],
      );
    case "temporary_free_rez_ice":
      return checked(
        "corp.ice_tax_glacier",
        "enabler",
        profile,
        abilities.some((ability) =>
          ability.effects?.some(
            (effect) => effect.kind === "free_rez_installed_ice_with_counters",
          ),
        ),
        ["ice.corp_free_rez", "ice.corp_temporary_rez"],
      );
    case "scaling_trace_margin_tag_source":
      return checked(
        "corp.tag_trace_punish",
        "enabler",
        profile,
        abilities.some((ability) =>
          ability.effects?.some(
            (effect) =>
              effect.kind === "trace" &&
              effect.onSuccess?.some(
                (success) =>
                  success.kind === "add_tags_by_trace_margin_over_runner_link",
              ),
          ),
        ),
        ["trace.source", "tag.source", "tag.scaling_trace_margin_source"],
      );
    case "installment_free_rez_ice":
      return checked(
        "corp.ice_tax_glacier",
        "enabler",
        profile,
        abilities.some((ability) =>
          ability.effects?.some(
            (effect) =>
              effect.kind === "free_rez_installed_ice_with_counters" &&
              effect.lifecycle === "rent_to_own_start_corp_turn",
          ),
        ),
        ["ice.corp_free_rez", "ice.corp_installment_rez"],
      );
    case "paid_trace_tag_source":
      return checked(
        "corp.tag_trace_punish",
        "enabler",
        profile,
        abilities.some(
          (ability) =>
            ability.kind === "on_play" &&
            ability.effects?.some(
              (effect) =>
                effect.kind === "trace" &&
                effect.additionalPlayCostPerTraceLimitPointAboveZero === 1 &&
                effect.onSuccess?.some(
                  (success) => success.kind === "add_tags",
                ),
            ),
        ),
        ["trace.source", "tag.source"],
      );
    case "resource_install_retaliatory_trace_tag_source":
    case "trace_success_recent_resource_trash": {
      const supportRole =
        profile === "resource_install_retaliatory_trace_tag_source"
          ? "enabler"
          : "support_tool";
      return checked(
        "corp.tag_trace_punish",
        supportRole,
        profile,
        abilities.some(
          (ability) =>
            ability.kind === "on_play" &&
            ability.condition?.kind === "runner_installed_resource_last_turn" &&
            ability.effects?.some(
              (effect) =>
                effect.kind === "trace" &&
                effect.onSuccess?.some(
                  (success) =>
                    success.kind === "trash_runner_resource_and_add_tag",
                ),
            ),
        ),
        [
          "trace.source",
          "tag.source",
          "target.runner_resource_trash",
          "resource.runner_recent_install_trash",
        ],
      );
    }
    case "access_net_damage_payoff_rnd":
      return checked(
        "corp.ambush_bluff",
        "punish_payoff",
        "access_net_damage_payoff",
        accessEffects.some(
          (access) =>
            access.sourceZones.length === 1 &&
            access.sourceZones[0] === "rd" &&
            access.effects.some(
              (effect) =>
                effect.kind === "damage" && effect.damageType === "net",
            ),
        ),
        ["access.corp_rnd_net_damage_ambush", "access.punish"],
      );
    case "access_net_damage_payoff_archives":
      return checked(
        "corp.ambush_bluff",
        "punish_payoff",
        "access_net_damage_payoff",
        accessEffects.some(
          (access) =>
            access.sourceZones.length === 1 &&
            access.sourceZones[0] === "archives" &&
            access.effects.some(
              (effect) =>
                effect.kind === "damage" && effect.damageType === "net",
            ),
        ),
        ["access.corp_archives_net_damage_ambush", "access.punish"],
      );
    case "damage_amplifier":
      return checked(
        "corp.damage_kill",
        "enabler",
        profile,
        engine.corpUtility?.kind === "meat_damage_boost",
        ["damage.corp_damage_amplifier"],
      );
    case "access_counter_credit_loss":
      return checked(
        "corp.ambush_bluff",
        "punish_payoff",
        profile,
        accessEffects.some((access) =>
          access.effects.some(
            (effect) =>
              effect.kind === "add_runner_counter" &&
              effect.counterType === "doppelganger",
          ),
        ) &&
          engine.runnerCounterEffects?.some(
            (counter) => counter.startOfRunnerTurn?.kind === "lose_credits",
          ) === true,
        ["access.corp_credit_loss_counter", "access.punish"],
      );
    case "install_rez_reserve_temporary":
      return checked(
        "corp.economy_rez_reserve",
        "engine_anchor",
        "install_rez_reserve",
        abilities.some((ability) =>
          ability.effects?.some(
            (effect) => effect.kind === "gain_temporary_corp_run_credits",
          ),
        ),
        ["economy.corp_run_temporary_credit"],
      );
    case "install_rez_reserve_counter":
      return checked(
        "corp.economy_rez_reserve",
        "engine_anchor",
        "install_rez_reserve",
        abilities.some((ability) =>
          ability.effects?.some(
            (effect) => effect.kind === "gain_temporary_corp_credits",
          ),
        ),
        ["economy.corp_install_rez_credit", "economy.corp_counter_cashout"],
      );
    case "ice_order_control":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        engine.corpUtility?.kind === "fort_start_reorder_ice",
        ["ice.corp_reorder_fort"],
      );
    case "trace_credit_enabler":
      return checked(
        "corp.tag_trace_punish",
        "enabler",
        profile,
        abilities.some((ability) =>
          ability.effects?.some(
            (effect) => effect.kind === "gain_temporary_trace_credits",
          ),
        ),
        ["trace.corp_credit_support"],
      );
    case "access_window_advancement_enabler":
      return checked(
        "corp.ambush_bluff",
        "enabler",
        profile,
        fortRunWindows.some(
          (window) =>
            window.kind ===
            "add_advancement_counters_after_passing_last_ice_on_this_fort",
        ),
        [
          "advance.corp_counter_placement",
          "advance.access_window_counter_support",
        ],
      );
    case "ice_subroutine_repeat_support":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        abilities.some((ability) =>
          ability.effects?.some(
            (effect) => effect.kind === "copy_same_fort_ice_subroutine_for_run",
          ),
        ),
        ["ice.corp_subroutine_repeat"],
      );
    case "gray_ops_agenda_difficulty_discount":
    case "research_agenda_difficulty_discount":
    case "black_ops_agenda_difficulty_discount": {
      const subtype =
        profile === "gray_ops_agenda_difficulty_discount"
          ? "gray_ops"
          : profile === "research_agenda_difficulty_discount"
            ? "research"
            : "black_ops";
      return checked(
        "corp.remote_scoring",
        "scoring_tool",
        profile,
        modifiers.some(
          (modifier) =>
            modifier.kind === "agenda_difficulty" &&
            modifier.appliesTo.subtype === subtype,
        ),
        [
          "remote.agenda_difficulty_discount",
          `score.${subtype}_difficulty_discount`,
        ],
      );
    }
    case "run_spend_cap_tax":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        engine.corpUtility?.kind === "fort_start_runner_spend_cap",
        ["run.corp_spend_cap", "tax.runner_credit"],
      );
    case "access_counter_icebreaker_strength":
      return checked(
        "corp.ambush_bluff",
        "punish_payoff",
        profile,
        accessEffects.some((access) =>
          access.effects.some(
            (effect) =>
              effect.kind === "add_counter_to_all_installed_runner_icebreakers",
          ),
        ),
        ["access.corp_icebreaker_strength_counter", "access.punish"],
      );
    case "remote_content_swap_defense":
      return checked(
        "corp.remote_scoring",
        "defensive_tool",
        profile,
        engine.lifecycle?.on_rez?.some(
          (effect) => effect.kind === "replace_source_fort_cards_from_hq",
        ) === true,
        [
          "hq.corp_installed_card_bounce",
          "install.corp_uninstall_to_hq",
          "remote.content_swap_defense",
        ],
      );
    case "pass_ice_pay_or_end_tax":
      return checked(
        "corp.ice_tax_glacier",
        "tax_tool",
        profile,
        fortRunWindows.some(
          (window) =>
            window.kind ===
            "runner_pay_or_end_run_after_passing_ice_on_this_fort",
        ),
        ["run.corp_pay_or_end_run", "tax.runner_credit"],
      );
    case "pass_ice_pay_or_end_remote_protection":
      return checked(
        "corp.remote_scoring",
        "defensive_tool",
        profile,
        fortRunWindows.some(
          (window) =>
            window.kind ===
            "runner_pay_or_end_run_after_passing_ice_on_this_fort",
        ),
        ["run.corp_pay_or_end_run", "remote.scoring_protection"],
      );
    case "run_temporary_credit_reserve":
      return checked(
        "corp.economy_rez_reserve",
        "support_tool",
        profile,
        abilities.some((ability) =>
          ability.effects?.some(
            (effect) =>
              effect.kind ===
              "remove_same_fort_advancement_counters_for_run_credits",
          ),
        ),
        [
          "economy.corp_run_temporary_credit",
          "economy.corp_counter_cashout",
          "risk.temporary_credit_drawback",
        ],
      );
    case "central_multiaccess_reduction":
      return checked(
        "corp.central_stabilize",
        "defensive_tool",
        profile,
        accessEffects.some((access) =>
          access.effects.some(
            (effect) => effect.kind === "reduce_current_access_queue",
          ),
        ),
        ["access.corp_central_access_reduction"],
      );
    case "remote_run_control":
      return checked(
        "corp.remote_scoring",
        "defensive_tool",
        profile,
        engine.corpUtility?.kind === "start_run_redirect_to_source_fort",
        ["run.corp_redirect", "remote.scoring_protection"],
      );
    default:
      throw new Error(
        `card_spec_invalid_card_strategy_evidence_profile: ${profile as string}`,
      );
  }
}

export function derivedStrategyEvidence(
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
  strategyId?: string,
): string[] {
  const printed = engine.printedSubroutines ?? [];
  const traces = printed.filter((subroutine) => subroutine.kind === "trace");
  const traceDamageTypes = new Set(
    traces.flatMap((trace) =>
      trace.onSuccess.flatMap((outcome) =>
        outcome.kind === "preventable_damage"
          ? [outcome.damageType]
          : outcome.kind === "unpreventable_meat_damage"
            ? ["meat" as const]
            : [],
      ),
    ),
  );
  const hasTraceEndRun = traces.some((trace) =>
    trace.onSuccess.some((outcome) => outcome.kind === "end_run"),
  );
  const hasTraceRunLock = traces.some((trace) =>
    trace.onSuccess.some(
      (outcome) => outcome.kind === "runner_run_lock_until_action_paid",
    ),
  );
  const hasBreakLock = printed.some(
    (subroutine) => subroutine.kind === "prohibit_break_next_ice",
  );
  const hasDeflect = printed.some(
    (subroutine) => subroutine.kind === "deflect_run",
  );
  const hasRunDurationJackOutLock = printed.some(
    (subroutine) => subroutine.kind === "run_duration_cannot_jack_out",
  );
  if (strategyId === "corp.damage_kill" && traceDamageTypes.size > 0)
    return [
      "corp_ice.damage_source",
      ...[...traceDamageTypes].map(
        (damageType) => `corp_ice.${damageType}_damage`,
      ),
      "damage.payoff",
    ];
  if (
    strategyId === "corp.ice_tax_glacier" &&
    (hasTraceEndRun || hasTraceRunLock)
  )
    return [
      "corp_ice.trace_source",
      ...(hasTraceEndRun ? ["corp_ice.conditional_end_run", "ice.etr"] : []),
      ...(hasTraceRunLock ? ["corp_ice.run_lock", "run.lock"] : []),
      "trace.source",
    ];
  if (strategyId === "corp.ice_tax_glacier" && hasBreakLock)
    return ["corp_ice.next_ice_break_lock", "corp_ice.run_lock"];
  if (strategyId === "corp.ice_tax_glacier" && hasRunDurationJackOutLock)
    return ["corp_ice.jack_out_lock", "run.lock"];
  if (hasDeflect) {
    if (strategyId === "corp.ice_tax_glacier")
      return ["corp_ice.encounter_tax", "run.corp_redirect"];
    if (
      strategyId === "corp.remote_scoring" ||
      strategyId === "corp.central_stabilize"
    )
      return ["run.corp_redirect"];
  }
  if (
    strategyId === "corp.ice_tax_glacier" &&
    engine.fortRunWindows?.some(
      (window) =>
        window.kind === "move_self_to_outermost_position_on_other_fort",
    )
  )
    return [
      "corp_ice.mobile_position_change",
      "corp_ice.multi_end_run",
      "corp_ice.end_run",
    ];
  const destructiveAccess = engine.accessEffects?.flatMap(
    (access) => access.effects,
  );
  if (
    destructiveAccess?.some(
      (effect) =>
        effect.kind ===
        "trash_other_corp_installed_cards_in_source_server_and_damage_runner",
    )
  )
    return strategyId === "corp.ambush_bluff"
      ? ["remote.ambush", "access.corp_net_damage_ambush", "access.punish"]
      : ["access.corp_net_damage_ambush", "damage.payoff"];
  if (
    destructiveAccess?.some(
      (effect) =>
        effect.kind === "trash_installed_runner_hardware_and_programs",
    )
  )
    return strategyId === "corp.ambush_bluff"
      ? [
          "remote.ambush",
          "access.corp_hardware_trash",
          "access.corp_program_trash",
          "access.punish",
        ]
      : [
          "condition.runner_has_four_or_more_tags",
          "tag.payoff",
          "access.corp_hardware_trash",
          "access.corp_program_trash",
        ];
  const evidence = new Set<string>();
  const add = (...signals: string[]) =>
    signals.forEach((signal) => evidence.add(signal));
  const abilityEffects = (engine.abilities ?? []).flatMap(
    (ability) => ability.effects ?? [],
  );
  const accessEffects = (engine.accessEffects ?? []).flatMap(
    (access) => access.effects,
  );
  const printedKinds = new Set<string>(
    printed.map((subroutine) => subroutine.kind),
  );
  const scoredKind = engine.scoredAgenda?.kind;
  if (
    strategyId === "corp.deck_recycle_engine" &&
    scoredKind === "shuffle_hq_archives_into_rd_then_draw"
  )
    add("deck.corp_recycle", "draw.corp_action", "archives.corp_recycle");
  if (
    strategyId === "corp.central_stabilize" &&
    scoredKind === "shuffle_selected_hq_agendas_into_rd_gain_credits"
  )
    add("hq.corp_agenda_flood_control", "rnd.corp_agenda_recycle");
  if (
    strategyId === "corp.draw_engine" &&
    scoredKind === "corp_start_turn_optional_draw" &&
    abilityEffects.some((effect) => effect.kind === "draw_cards")
  )
    add("draw.corp_recurring", "score.recurring_draw");
  if (
    strategyId === "corp.overadvance_value" &&
    scoredKind === "overadvance_bonus_agenda_points"
  )
    add("score.overadvance_bonus", "score.agenda_point_payoff");
  if (
    strategyId === "corp.action_tempo" &&
    engine.lifecycle?.start_of_corp_turn?.some((entry) =>
      entry.effects.some(
        (effect) =>
          effect.kind === "gain_actions" && effect.recipient === "controller",
      ),
    )
  )
    add("action.corp_recurring", "score.extra_action_engine");
  if (strategyId === "corp.action_tempo") {
    const scored = engine.scoredAgenda;
    if (
      scored?.kind === "add_counters_on_score" &&
      engine.abilities?.some((ability) => {
        if (
          ability.kind !== "activated" ||
          ability.timing !== "corp_main" ||
          !ability.costs.some(
            (cost) =>
              cost.kind === "source_counter" &&
              cost.source === "source" &&
              cost.counterType === scored.counterType &&
              cost.amount > 0,
          )
        )
          return false;
        const actionsPaid = ability.costs.reduce(
          (sum, cost) => sum + (cost.kind === "action" ? cost.amount : 0),
          0,
        );
        return ability.effects.some(
          (effect) =>
            effect.kind === "gain_actions" &&
            ["corp", "controller"].includes(effect.recipient) &&
            Number.isSafeInteger(effect.amount) &&
            effect.amount > actionsPaid,
        );
      })
    )
      add("action.corp_burst", "score.extra_action_engine");
  }
  if (strategyId === "corp.damage_kill") {
    if (scoredKind === "meat_damage_bonus") add("damage.corp_meat_amplifier");
    if (
      (engine.abilities ?? []).some(
        (ability) =>
          ability.condition?.kind === "runner_is_tagged" &&
          ability.effects.some((effect) => effect.kind === "damage"),
      )
    )
      add("condition.runner_tagged", "damage.corp_tagged_payoff");
    if (
      printed.some(
        (subroutine) =>
          subroutine.kind === "damage" ||
          subroutine.kind === "random_damage" ||
          subroutine.kind === "next_encounter_unless_fully_break_damage",
      )
    )
      add("corp_ice.damage_source", "damage.payoff");
    if (
      engine.uniqueDirectLongtail?.kind === "tagged_meat_damage" ||
      engine.uniqueDirectLongtail?.kind === "tag_threshold_meat_damage_asset"
    )
      add("condition.runner_tagged", "damage.corp_tagged_meat_payoff");
    if (
      accessEffects.some(
        (effect) =>
          effect.kind === "damage" ||
          effect.kind === "damage_with_runner_prevention_surcharge" ||
          effect.kind === "damage_from_source_advancement_counters",
      )
    )
      add("access.corp_damage_ambush", "damage.payoff");
  }
  if (strategyId === "corp.ice_tax_glacier") {
    if (
      [
        "select_rezzed_ice_mark_modifier",
        "score_rez_installed_ice_at_no_cost",
        "choose_fort_ice_strength_bonus",
        "reveal_top_rd_install_and_rez_ice_trash_rest",
      ].includes(String(scoredKind))
    )
      add("ice.corp_defense_support", "tax.ice");
    if (
      [
        "run_duration_encounter_cost_or_end_run",
        "run_duration_ice_strength",
        "runner_run_lock_actions",
        "prohibit_break_and_jack_out_next_ice",
        "runner_forgoes_next_action",
        "end_the_run_and_runner_forgoes_next_action",
        "run_duration_additional_subroutine",
        "random_resume_from_rezzed_ice_back_or_jack_out",
        "run_duration_jack_out_cost",
        "run_duration_trash_program_after_passing_rezzed_ice_unless_jack_out",
        "run_duration_break_subroutine_cost",
      ].some((kind) => printedKinds.has(kind))
    )
      add("corp_ice.encounter_tax", "tax.ice");
    if (
      engine.hiddenReplacementLongtail?.kind ===
      "conceal_and_reorder_installed_ice"
    )
      add("ice.corp_reorder", "defense.corp_hidden_ice");
    if (
      engine.fortRunWindows?.some((window) =>
        [
          "temporary_hq_ice_encounter_after_successful_run",
          "install_hq_ice_innermost_after_successful_run",
          "discounted_rez_ice_on_this_fort",
          "swap_unrezzed_fort_ice_with_hq_ice",
        ].includes(window.kind),
      )
    )
      add("ice.corp_fort_defense", "tax.ice");
  }
  if (strategyId === "corp.fast_advance") {
    if (
      abilityEffects.some((effect) =>
        [
          "move_advancement_counters",
          "distribute_advancement_counters",
        ].includes(effect.kind),
      )
    )
      add("advance.counter_manipulation", "score.fast_advance_support");
    if (
      (engine.abilities ?? []).some(
        (ability) =>
          ability.condition?.kind === "source_has_advancement_counters" &&
          ability.effects.some((effect) => effect.kind === "gain_actions"),
      ) ||
      abilityEffects.some((effect) => effect.kind === "gain_actions")
    )
      add("action.corp_burst", "score.fast_advance_action_support");
  }
  if (strategyId === "corp.asset_economy") {
    if (
      engine.fortRunWindows?.some(
        (w) => w.kind === "gain_credits_after_unsuccessful_run_on_same_fort",
      )
    )
      add("economy.corp_installed_engine");
    if (
      corpStartCreditProfile(engine) !== undefined ||
      engine.lifecycle?.on_runner_start_corp_fort_income_bank !== undefined ||
      abilityEffects.some((effect) =>
        [
          "add_hosted_credits",
          "take_hosted_credits",
          "gain_credits",
          "gain_credits_per_advancement_counter_on_source",
        ].includes(effect.kind),
      ) ||
      engine.lifecycle?.on_rez?.some(
        (effect) => effect.kind === "add_hosted_credits",
      ) ||
      engine.lifecycle?.start_of_corp_turn?.some(
        (trigger) =>
          trigger.condition === undefined &&
          trigger.effects.some(
            (effect) =>
              effect.kind === "gain_credits" &&
              effect.recipient === "controller" &&
              Number.isSafeInteger(effect.amount) &&
              effect.amount > 0,
          ),
      ) ||
      engine.remainingReplacementLongtail?.kind ===
        "basic_credit_diversion_to_recurring_credits"
    )
      add("economy.corp_installed_engine", "economy.corp_recurring");
  }
  if (strategyId === "corp.ambush_bluff") {
    if (
      accessEffects.some((effect) =>
        [
          "trash_installed_runner_cards",
          "damage",
          "damage_from_source_advancement_counters",
          "add_runner_counter",
          "prohibit_accessed_fort_runs_until_turn_end",
          "lock_runs_to_accessed_fort_until_success",
        ].includes(effect.kind),
      )
    )
      add("remote.ambush", "access.punish");
  }
  if (strategyId === "corp.remote_scoring") {
    if (
      [
        "score_rez_installed_ice_at_no_cost",
        "choose_fort_ice_strength_bonus",
      ].includes(String(scoredKind))
    )
      add("score.remote_defense", "ice.corp_defense_support");
    if (
      abilityEffects.some(
        (effect) => effect.kind === "distribute_advancement_counters",
      )
    )
      add("advance.counter_distribution", "score.remote_advancement_support");
    if (
      engine.hiddenReplacementLongtail?.kind ===
      "delayed_agenda_access_replacement"
    )
      add("access.corp_agenda_delay", "score.remote_window");
    if (
      engine.fortRunWindows?.some((window) =>
        [
          "temporary_hq_ice_encounter_after_successful_run",
          "install_hq_ice_innermost_after_successful_run",
          "roll_die_on_pass_rezzed_ice_on_same_fort",
        ].includes(window.kind),
      )
    )
      add("score.remote_defense", "ice.corp_fort_defense");
    if (
      engine.fortCapacityModifiers?.some(
        (modifier) =>
          modifier.kind === "additional_agenda_or_node_slot_inside_fort",
      )
    )
      add("score.remote_capacity", "remote.corp_slot_expansion");
  }
  if (strategyId === "corp.tag_trace_punish") {
    const traceEffects = abilityEffects.filter(
      (effect) => effect.kind === "trace",
    );
    if (
      traceEffects.some((effect) =>
        effect.onSuccess.some((entry) => entry.kind === "add_tags"),
      ) ||
      printed.some(
        (subroutine) =>
          subroutine.kind === "trace" &&
          subroutine.onSuccess.some((effect) => effect.kind === "add_tags"),
      ) ||
      accessEffects.some(
        (effect) =>
          effect.kind === "trace" &&
          effect.onSuccess.some((entry) => entry.kind === "add_tags"),
      )
    )
      add("trace.source", "tag.source");
    if (
      (engine.abilities ?? []).some(
        (ability) =>
          ability.condition?.kind === "runner_is_tagged" &&
          ability.effects.some((effect) =>
            ["add_tags", "damage", "lose_credits"].includes(effect.kind),
          ),
      ) ||
      engine.accessEffects?.some(
        (access) =>
          access.condition?.kind === "runner_is_tagged" &&
          access.effects.some((effect) => effect.kind === "damage"),
      )
    )
      add("condition.runner_tagged", "tag.payoff");
    if (
      [
        "trash_runner_resources_if_tagged",
        "installed_hardware_trash_by_counter",
        "encounter_tag",
        "end_turn_tag_if_runner_received_tag",
        "recurring_trace_credit_pool",
      ].includes(String(engine.corpUtility?.kind)) ||
      [
        "runner_draw_tax_tag",
        "trace_bit_counter_pool_asset",
        "link_reduction_counter_upgrade",
      ].includes(String(engine.remainingReplacementLongtail?.kind)) ||
      ["tagged_meat_damage", "tag_threshold_meat_damage_asset"].includes(
        String(engine.uniqueDirectLongtail?.kind),
      ) ||
      engine.fortRunWindows?.some(
        (window) => window.kind === "corp_trace_bits_during_runs_on_this_fort",
      )
    )
      add("tag.trace_typed_support");
  }
  for (const scored of engine.scoredAgenda === undefined
    ? []
    : [engine.scoredAgenda]) {
    if (
      scored.kind === "add_counters_on_score" &&
      hasScoredRunEndCounterConsumer(engine)
    )
      add(
        "score.run_end_counter_bank",
        "run.corp_end_run_counter",
        "defense.corp_run_end_counter",
      );
    if (scored.kind === "purge_runner_virus_counters_and_prevent_next")
      add(
        "virus.corp_counter_clear",
        "virus.corp_counter_prevention",
        "defense.virus_counter_defense",
      );
    if (scored.kind === "corp_start_turn_mandatory_draw")
      add("draw.corp_recurring", "score.recurring_draw");
  }
  if (engine.agendaAccessReplacement?.kind === "install_as_runner_program")
    add(
      "access.corp_agenda_steal_replacement",
      "risk.fragile_delayed_score",
      "risk.program_removal_denies_score",
    );
  for (const utility of engine.corpUtility === undefined
    ? []
    : [engine.corpUtility]) {
    if (utility.kind === "corp_archives_to_hq") {
      add("archives.corp_recovery");
      if (utility.filter?.cardType === "ice")
        add("hq.corp_ice_recovery", "ice.corp_recovery");
      if (utility.revealToRunner === true)
        add("info.reveal_recovered_cards_to_runner");
    }
    if (utility.kind === "corp_start_turn_tag_roll_per_runner_run_last_turn")
      add("condition.runner_attempted_run_last_turn", "tag.source");
    if (utility.kind === "corp_draw_extra_then_bottom_one")
      add("draw.corp_draw", "draw.corp_recurring", "hq.corp_hand_filter");
    if (
      utility.kind === "run_start_lose_runner_credits_per_tag" ||
      utility.kind === "run_start_tax"
    )
      add("tag.payoff", "tag.runner_credit_loss_payoff");
    if (utility.kind === "runner_memory_limit_modifier_until_end_of_turn")
      add(
        "tag.payoff",
        "tag.runner_memory_pressure",
        "runner.memory_reduction",
      );
  }
  for (const followup of engine.successfulRunFollowups ?? [])
    if (
      followup.kind ===
      "corp_optional_shuffle_runner_grip_into_stack_then_draw_same_count"
    )
      add("run.successful_run_grip_reset");
  for (const modifier of engine.modifiers ?? []) {
    if (modifier.kind === "install_cost")
      evidence.add(
        modifier.operation === "reduce"
          ? "setup.install_discount"
          : "tax.corp_ice_install",
      );
    if (modifier.kind === "rez_cost" && modifier.appliesTo.cardType === "ice")
      evidence.add("ice.corp_rez_discount");
    if (modifier.kind === "ice_strength") {
      if (!isSelfOnlyIceStrengthModifier(modifier))
        evidence.add("ice.corp_strength_support");
      evidence.add("tax.ice");
    }
    if (modifier.kind === "additional_subroutine") evidence.add("tax.ice");
    if (
      modifier.kind === "break_ability_use_cost" ||
      modifier.kind === "break_subroutine_cost"
    )
      evidence.add("tax.ice");
    if (modifier.kind === "steal_cost") {
      evidence.add("access.agenda_steal_tax");
      evidence.add("tax.remote");
    }
    if (modifier.kind === "trash_cost")
      evidence.add(
        runnerTrashCostReduction(modifier)
          ? "access.trash_cost_reduction"
          : "access.trash_tax",
      );
    if (modifier.kind === "agenda_difficulty") {
      const operation =
        modifier.operation === "reduce" ? "discount" : "increase";
      evidence.add(`score.agenda_difficulty_${operation}`);
      if (modifier.appliesTo.subtype !== undefined)
        evidence.add(
          `score.${modifier.appliesTo.subtype}_difficulty_${operation}`,
        );
    }
  }
  for (const access of engine.accessEffects ?? []) {
    const accessDamageEffects = access.effects.filter(
      (effect) =>
        effect.kind === "damage" ||
        effect.kind === "damage_with_runner_prevention_surcharge" ||
        effect.kind === "damage_from_source_advancement_counters",
    );
    if (accessDamageEffects.length > 0) {
      for (const effect of accessDamageEffects)
        evidence.add(accessDamageAmbushSignal(effect.damageType));
      if (strategyId === "corp.ambush_bluff") evidence.add("access.punish");
      if (strategyId === "corp.damage_kill") evidence.add("damage.payoff");
    } else if (
      access.effects.some(
        (effect) =>
          effect.kind ===
          "trash_other_corp_installed_cards_in_source_server_and_damage_runner",
      )
    ) {
      evidence.add("remote.ambush");
      evidence.add("access.corp_net_damage_ambush");
      if (strategyId === "corp.ambush_bluff") evidence.add("access.punish");
      if (strategyId === "corp.damage_kill") evidence.add("damage.payoff");
    } else if (
      access.effects.some(
        (effect) =>
          effect.kind === "trash_installed_runner_hardware_and_programs",
      )
    ) {
      add(
        "remote.ambush",
        "access.corp_hardware_trash",
        "access.corp_program_trash",
      );
      if (strategyId === "corp.ambush_bluff") evidence.add("access.punish");
      if (access.condition?.kind === "runner_tags_at_least")
        add("condition.runner_has_four_or_more_tags", "tag.payoff");
    }
  }
  for (const ability of engine.abilities ?? [])
    if (
      ability.effects?.some(
        (effect) =>
          effect.kind === "double_chosen_ice_strength_until_end_of_turn",
      )
    )
      add("ice.corp_targeted_strength_boost", "ice.corp_strength_support");
  const extendedPrintedEvidence = (engine.printedSubroutines ?? []).some(
    (subroutine) =>
      subroutine.kind === "random_damage" ||
      subroutine.kind === "trace" ||
      subroutine.kind === "prohibit_break_next_ice" ||
      subroutine.kind === "deflect_run" ||
      subroutine.kind === "end_the_run_and_trash_source_at_end_of_turn" ||
      subroutine.kind === "trash_program",
  );
  if (extendedPrintedEvidence)
    for (const subroutine of engine.printedSubroutines ?? []) {
      if (subroutine.kind === "damage") {
        add(
          "corp_ice.damage_source",
          `corp_ice.${subroutine.damageType}_damage`,
        );
        if (strategyId === "corp.damage_kill") evidence.add("damage.payoff");
      }
      if (subroutine.kind === "random_damage")
        add(
          subroutine.damageType === "brain"
            ? "corp_ice.brain_damage"
            : "corp_ice.net_damage",
          "corp_ice.damage_source",
          "damage.payoff",
          "risk.random_outcome",
        );
      if (subroutine.kind === "end_the_run") evidence.add("corp_ice.end_run");
      if (subroutine.kind === "prohibit_break_next_ice")
        add("corp_ice.next_ice_break_lock", "corp_ice.run_lock");
      if (subroutine.kind === "deflect_run")
        add("corp_ice.encounter_tax", "run.corp_redirect");
    }
  if (
    (engine.printedSubroutines ?? []).filter(
      (subroutine) => subroutine.kind === "end_the_run",
    ).length > 1
  )
    add("corp_ice.multi_end_run");
  for (const window of engine.fortRunWindows ?? [])
    if (window.kind === "move_self_to_outermost_position_on_other_fort")
      add("corp_ice.mobile_position_change");
  for (const counter of engine.runnerCounterEffects ?? [])
    if (counter.runStart?.kind === "damage")
      add("damage.corp_persistent_damage_counter");
  if (
    engine.scoredAgenda?.kind ===
    "score_install_hq_cards_into_new_remote_then_rez"
  ) {
    evidence.add("score.remote_fort_creation");
    evidence.add("score.remote_install_budget");
  }
  for (const window of engine.fortRunWindows ?? [])
    if (window.kind === "server_run_start_restriction") {
      evidence.add("run.corp_server_lock");
      evidence.add("condition.corp_installed_or_advanced_this_fort_last_turn");
    }
  if (engine.variableRez?.kind === "x_strength")
    evidence.add("corp_ice.rez_paid_scaling");
  if (
    engine.abilities?.some(
      (ability) =>
        ability.condition?.kind === "runner_is_tagged" &&
        ability.effects?.some(
          (effect) =>
            effect.kind === "lose_credits" && effect.recipient === "runner",
        ),
    )
  ) {
    evidence.add("punish.payoff");
    evidence.add("tag.payoff");
  }
  if (strategyId !== undefined && evidence.size === 0)
    throw new Error(
      `card_spec_strategy_support_evidence_missing: ${strategyId}`,
    );
  return [...evidence].sort();
}

import type { PlanningEntry, GenericTypedHintOverlay } from "./types";
import type { AiCardHint } from "../ai-hint-contracts";
import {
  strategySupportRole,
  appendUniqueObjects,
  countAddressableEngineNodes,
} from "./values";
import { derivedActionStrategyEvidence } from "./strategy";
import {
  appendTypedCondition,
  appendGenericAbilityCosts,
  appendGenericAbilityEffect,
  appendGenericTargetProfile,
  appendScoredAgendaActivatedAbilityMarker,
} from "./typed-effects";
import { uniqueConditions } from "./conditions";
import type { listPlanningCardsWithFacts } from "@netgrid/cards/planning";

export function deriveCapabilityStrategySupportPairs(
  entry: PlanningEntry,
  capabilityKey: string,
): NonNullable<AiCardHint["actionStrategySupportPairs"]> {
  const capability = (
    entry.planning.planningAnnotations?.capabilities ?? []
  ).find((candidate) => candidate.capabilityKey === capabilityKey);
  if (capability === undefined) return [];
  return capability.annotations.flatMap((annotation) =>
    annotation.kind !== "strategy_support"
      ? []
      : [
          {
            strategyId: annotation.strategyKey,
            role: strategySupportRole(annotation.role),
            roleDetail: annotation.roleDetail,
            evidence: derivedActionStrategyEvidence(
              entry.planning.engine,
              capabilityKey,
              annotation.strategyKey,
              strategySupportRole(annotation.role),
              annotation.roleDetail,
              annotation.evidenceAnchor,
            ),
            confidence: annotation.confidence,
            ...(annotation.rationale === undefined
              ? {}
              : { rationale: annotation.rationale }),
          },
        ],
  );
}

export function deriveActionCapabilitySemantics(
  entry: PlanningEntry,
): NonNullable<AiCardHint["actionCapabilitySemantics"]> {
  const abilitySemantics = (entry.planning.engine.abilities ?? []).map(
    (ability) => {
      const overlay: GenericTypedHintOverlay = {
        effects: [],
        conditions: [],
        functionSignals: [],
        targetProfiles: [],
      };
      appendTypedCondition(overlay.conditions, ability.condition);
      appendGenericAbilityCosts(overlay, entry, ability);
      for (const effect of ability.effects ?? []) {
        appendGenericAbilityEffect(overlay, entry, ability, effect);
        appendGenericTargetProfile(overlay.targetProfiles, ability, effect);
      }
      appendScoredAgendaActivatedAbilityMarker(overlay, entry, ability);
      const strategySupportPairs = deriveCapabilityStrategySupportPairs(
        entry,
        ability.capabilityKey,
      );
      const effects = appendUniqueObjects([], overlay.effects);
      const conditions = uniqueConditions(overlay.conditions);
      const targetProfiles = appendUniqueObjects([], overlay.targetProfiles);
      const functionSignals = [...new Set(overlay.functionSignals)].sort();
      const abilityCosts = Array.isArray(ability.costs) ? ability.costs : [];
      const creditCost = abilityCosts.reduce(
        (sum, cost) =>
          sum + (cost.kind === "credit" ? Math.max(0, cost.amount) : 0),
        0,
      );
      const clickCost = abilityCosts.reduce(
        (sum, cost) =>
          sum + (cost.kind === "action" ? Math.max(0, cost.amount) : 0),
        0,
      );
      const costProfile = {
        ...(clickCost > 0 ? { clicks: clickCost } : {}),
        ...(creditCost > 0 ? { credits: creditCost } : {}),
      };
      return {
        capabilityKey: ability.capabilityKey,
        ...(Object.keys(costProfile).length === 0 ? {} : { costProfile }),
        ...(effects.length === 0 ? {} : { effects }),
        ...(functionSignals.length === 0 ? {} : { functionSignals }),
        ...(conditions.length === 0 ? {} : { conditions }),
        ...(targetProfiles.length === 0 ? {} : { targetProfiles }),
        ...(strategySupportPairs.length === 0 ? {} : { strategySupportPairs }),
      };
    },
  );
  for (const trigger of entry.planning.engine.lifecycle?.end_of_runner_turn ?? [])
    if (
      trigger.capabilityKey &&
      trigger.mandatory &&
      trigger.condition?.kind === "runner_is_tagged" &&
      trigger.effects.some((effect) => effect.kind === "trash_source" && effect.preventable === false)
    )
      abilitySemantics.push({
        capabilityKey: trigger.capabilityKey,
        effects: [{
          kind: "delayed_penalty",
          scope: "runner",
          timing: "end_of_turn",
          target: "risk.tagged_unpreventable_source_trash",
          finite: true,
        }],
        conditions: [{ kind: "requires_runner_tagged" }],
        functionSignals: ["risk.tagged_unpreventable_source_trash"],
      });
  const runnerUtility = entry.planning.engine.runnerUtilityLongtail;
  if (runnerUtility?.kind === "hardware_trash_restricted_run")
    abilitySemantics.push({
      capabilityKey: runnerUtility.capabilityKey,
      effects: [
        { kind: "future_run_effect", scope: "runner", timing: "runner_turn",
          target: "bank_one_run_action_after_trashing_installed_hardware", amount: 1, finite: true },
        { kind: "future_encounter_effect", scope: "run_path", timing: "during_run",
          target: runnerUtility.restriction, finite: true },
      ],
      functionSignals: ["run.break_cost_penalty"],
      conditions: [{ kind: "requires_installed_card" }],
    });
  if (runnerUtility?.kind === "end_turn_consecutive_run_pair")
    abilitySemantics.push({
      capabilityKey: runnerUtility.capabilityKey,
      costProfile: { credits: runnerUtility.price },
      effects: [
        { kind: "future_run_effect", scope: "runner", timing: "end_of_turn",
          target: "consecutive_no_click_runs", amount: runnerUtility.runCount, finite: true },
        { kind: "delayed_penalty", scope: "runner", timing: "end_of_turn",
          target: "next_actions_lost_if_both_runs_succeed", amount: runnerUtility.debtIfBothSuccessful, finite: true },
        { kind: "delayed_penalty", scope: "runner", timing: "end_of_turn",
          target: "next_actions_lost_if_any_run_fails", amount: runnerUtility.debtOtherwise, finite: true },
      ],
      functionSignals: ["run.end_turn_pair", "risk.future_action_debt"],
      conditions: [{ kind: "requires_installed_card" }],
    });

  if (runnerUtility?.kind === "add_counters_to_fully_broken_passed_ice") {
    abilitySemantics.push({
      capabilityKey: runnerUtility.capabilityKey,
      costProfile: { credits: runnerUtility.cost.amount },
      effects: [
        {
          kind: "persistent_counter_effect",
          scope: "ice",
          timing: "encounter_resolution",
          resource: "strength",
          target: "ice.post_pass_strain_strength_penalty",
          amount:
            runnerUtility.amount * runnerUtility.counterEffect.amountPerCounter,
          finite: false,
        },
      ],
      functionSignals: ["ice.strength_modifier"],
      conditions: [
        { kind: "requires_encounter" },
        { kind: "requires_installed_card" },
      ],
    });
  }
  if (runnerUtility?.kind === "derez_fully_broken_passed_ice") {
    if (
      (runnerUtility.cost.kind !== "credit" &&
        runnerUtility.cost.kind !== "trash_source") ||
      (runnerUtility.cost.kind === "credit" &&
        (!Number.isSafeInteger(runnerUtility.cost.amount) ||
          runnerUtility.cost.amount < 0)) ||
      runnerUtility.timing !== "after_passing_fully_broken_ice" ||
      runnerUtility.target !== "that_ice" ||
      runnerUtility.visibility !== "public"
    )
      throw new Error("card_spec_unknown_continuing_post_pass_derez_shape");
    abilitySemantics.push({
      capabilityKey: runnerUtility.capabilityKey,
      ...(runnerUtility.cost.kind === "credit"
        ? { costProfile: { credits: runnerUtility.cost.amount } }
        : {}),
      effects: [
        {
          kind: "rez",
          scope: "ice",
          timing: "encounter_resolution",
          target: "derez",
          finite: true,
        },
        ...(runnerUtility.cost.kind === "trash_source"
          ? [
              {
                kind: "program_trash" as const,
                scope: "installed_program" as const,
                timing: "encounter_resolution" as const,
                target: "source.trash",
                finite: true,
              },
            ]
          : []),
      ],
      functionSignals: [
        "ice.derez",
        ...(runnerUtility.cost.kind === "trash_source"
          ? ["risk.self_trash"]
          : runnerUtility.cost.enterMaintenance === true
            ? ["maintenance.cost_disables_source"]
            : []),
      ],
      conditions: [
        { kind: "requires_encounter" },
        { kind: "requires_rezzed_ice" },
        { kind: "requires_installed_card" },
      ],
    });
  }
  if (runnerUtility?.kind === "derez_fully_broken_passed_ice_and_end_run") {
    abilitySemantics.push({
      capabilityKey: runnerUtility.capabilityKey,
      effects: [
        {
          kind: "rez",
          scope: "ice",
          timing: "encounter_resolution",
          target: "derez",
          finite: true,
        },
        {
          kind: "future_run_effect",
          scope: "run_path",
          timing: "encounter_resolution",
          target: "ends_run_after_effect",
          finite: true,
        },
      ],
      functionSignals: ["ice.derez", "run.ends_run_after_effect"],
      conditions: [
        { kind: "requires_encounter" },
        { kind: "requires_rezzed_ice" },
      ],
    });
  }
  return abilitySemantics.sort((left, right) =>
    left.capabilityKey.localeCompare(right.capabilityKey),
  );
}

export function deriveActionPlanOwnerBindings(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): NonNullable<AiCardHint["actionPlanOwnerBindings"]> {
  const result: NonNullable<AiCardHint["actionPlanOwnerBindings"]> = [];
  for (const capability of entry.planning.planningAnnotations?.capabilities ??
    []) {
    const annotations = capability.annotations.filter(
      (annotation) => annotation.kind === "plan_owner",
    );
    if (annotations.length === 0) continue;
    if (annotations.length !== 1)
      throw new Error(
        `card_spec_plan_owner_duplicate: ${capability.capabilityKey}`,
      );
    const ownerNodeCount = countAddressableEngineNodes(
      entry.planning.engine,
      capability.capabilityKey,
    );
    if (ownerNodeCount === 0)
      throw new Error(
        `card_spec_plan_owner_capability_missing: ${capability.capabilityKey}`,
      );
    if (ownerNodeCount !== 1)
      throw new Error(
        `card_spec_plan_owner_capability_duplicate: ${capability.capabilityKey}`,
      );
    const annotation = annotations[0]!;
    result.push({
      capabilityKey: capability.capabilityKey,
      owner: annotation.owner,
      ...(annotation.route === undefined ? {} : { route: annotation.route }),
    });
  }
  return result.sort((left, right) =>
    left.capabilityKey.localeCompare(right.capabilityKey),
  );
}

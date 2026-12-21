/**
 * Converts declarative printed ICE subroutines into engine SubroutineDefinitions.
 *
 * This module is the bridge for migrated ICE card text only. It must not append
 * dynamic subroutines, execute subroutine effects, or contain concrete ICE ids.
 */
import {
  nextApproachRezReduction,
  printedDieRewardParameters,
} from "@netgrid/cards/engine";
import type { CardDefinition, SubroutineDefinition } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import type { CardPrintedSubroutineImplementation } from "./definition-types";
import { traceSuccessEffectForCardImplementation } from "./trace-implementations";

export function printedSubroutineDefinitionForImplementation(
  definition: CardDefinition,
  subroutine: CardPrintedSubroutineImplementation,
  index: number,
): SubroutineDefinition {
  const identity = {
    id: index.toString(36),
    provenance: ["p", definition.id, index] as const,
  };
  if (subroutine.kind === "choose_mode") {
    if (
      subroutine.modes.length < 2 ||
      subroutine.modes.length > 4 ||
      new Set(subroutine.modes.map((mode) => mode.id)).size !==
        subroutine.modes.length
    )
      throw Error("Invalid printed subroutine modes.");
    return {
      ...identity,
      type: "choose_mode",
      ...(subroutine.breakTags ? { breakTags: [...subroutine.breakTags] } : {}),
      modes: subroutine.modes.map((mode) => {
        if (
          !/^[a-z][a-z0-9_]{0,31}$/.test(mode.id) ||
          mode.costs.length > 1 ||
          mode.costs.some(
            (cost) => cost.kind !== "enter_maintenance" || cost.amount !== 1,
          )
        )
          throw Error("Invalid printed subroutine mode cost.");
        return {
          id: mode.id,
          costs: mode.costs.map((cost) => ({ ...cost })),
          subroutine: printedSubroutineDefinitionForImplementation(
            definition,
            mode.subroutine,
            index,
          ),
        };
      }),
    };
  }
  if (
    subroutine.kind === "end_the_run" ||
    subroutine.kind === "end_the_run_if_last_passage_resolved"
  ) {
    return {
      ...identity,
      type: subroutine.kind,
      ...(subroutine.kind === "end_the_run" &&
      subroutine.additionalCopiesPerRunnerIcebreakerCounter === "rip"
        ? { additionalCopiesPerRunnerIcebreakerCounter: "rip" as const }
        : {}),
    };
  }
  if (subroutine.kind === "end_the_run_if_runner_icebreaker_counter") {
    if (!Number.isSafeInteger(subroutine.minimum) || subroutine.minimum <= 0)
      throw Error("printed_icebreaker_counter_condition_invalid");
    return {
      ...identity,
      type: subroutine.kind,
      runnerIcebreakerCounter: {
        counterType: subroutine.counterType,
        minimum: subroutine.minimum,
      },
    };
  }
  if (subroutine.kind === "roll_below_runner_icebreaker_counter_to_end_run") {
    if (subroutine.dieFaces !== 6 || subroutine.counterType !== "rip")
      throw Error("printed_die_end_run_binding_invalid");
    return {
      ...identity,
      type: subroutine.kind,
      dieFaces: subroutine.dieFaces,
      dieEndRunCounterType: subroutine.counterType,
    };
  }
  if (subroutine.kind === "corp_optional_draw") {
    if (!Number.isSafeInteger(subroutine.amount) || subroutine.amount <= 0)
      throw Error("printed_optional_draw_amount_invalid");
    return { ...identity, type: subroutine.kind, amount: subroutine.amount };
  }
  if (subroutine.kind === "end_the_run_and_trash_source_at_end_of_turn") {
    return {
      ...identity,
      type: "end_the_run_and_trash_source_at_end_of_turn",
    };
  }
  if (subroutine.kind === "end_the_run_unless_runner_pays") {
    return {
      ...identity,
      type: "end_the_run_unless_runner_pays",
      amount: subroutine.amount,
    };
  }
  if (
    subroutine.kind === "add_icebreaker_counter_if_runner_icebreaker_counter"
  ) {
    if (
      subroutine.counterType !== "rip" ||
      !Number.isSafeInteger(subroutine.amount) ||
      subroutine.amount <= 0 ||
      !Number.isSafeInteger(subroutine.minimum) ||
      subroutine.minimum <= 0
    )
      throw Error("invalid_printed_icebreaker_counter_parameters");
    return {
      ...identity,
      type: subroutine.kind,
      amount: subroutine.amount,
      runnerIcebreakerCounter: {
        counterType: subroutine.counterType,
        minimum: subroutine.minimum,
      },
    };
  }
  if (subroutine.kind === "add_icebreaker_strength_penalty") {
    if (!Number.isSafeInteger(subroutine.amount) || subroutine.amount <= 0)
      throw Error("Invalid installed icebreaker strength-counter amount.");
    return {
      ...identity,
      type: "add_icebreaker_strength_penalty",
      amount: subroutine.amount,
    };
  }
  if (subroutine.kind === "trash_program") {
    return {
      ...identity,
      type: "trash_installed_program",
      ...(subroutine.countPerRunnerIcebreakerCounter
        ? {
            trashCountByRunnerIcebreakerCounter: {
              ...subroutine.countPerRunnerIcebreakerCounter,
            },
          }
        : {}),
    };
  }
  if (subroutine.kind === "corp_burn_hosted_ice_trash_program")
    return { ...identity, type: "corp_burn_hosted_ice_trash_program" };
  if (subroutine.kind === "first_encounter_outermost_rewind")
    return { ...identity, type: subroutine.kind };
  if (subroutine.kind === "runner_select_installed_trash") {
    return {
      ...identity,
      type: subroutine.kind,
      runnerSelectedTrashTargetType: subroutine.targetType,
    };
  }
  if (subroutine.kind === "trash_program_unless_runner_pays") {
    const amount = Math.max(0, Math.floor(subroutine.amount));
    if (amount <= 0)
      throw new Error(
        "Pay-or-trash-program subroutines require a positive amount.",
      );
    return {
      ...identity,
      type: "trash_installed_program_unless_runner_pays",
      amount,
    };
  }
  if (
    subroutine.kind === "prohibit_break_next_ice" ||
    subroutine.kind === "prohibit_break_and_jack_out_next_ice"
  ) {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    return {
      ...identity,
      type:
        subroutine.kind === "prohibit_break_next_ice"
          ? "set_next_encounter_no_break_subroutines"
          : "set_next_encounter_lock",
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "runner_lose_stealth_credits_from_each_source") {
    if (!Number.isSafeInteger(subroutine.amount) || subroutine.amount <= 0)
      throw Error("invalid_stealth_loss_per_source");
    return { ...identity, type: subroutine.kind, amount: subroutine.amount };
  }
  if (subroutine.kind === "run_duration_ice_strength") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    const amount = Math.max(0, Math.floor(subroutine.amount));
    if (amount <= 0)
      throw new Error(
        "Run-duration ICE-strength subroutines require a positive amount.",
      );
    return {
      ...identity,
      type: "set_run_future_strength_bonus",
      amount,
      ...(subroutine.runnerMayCancelOnPassingSource
        ? {
            runFutureStrengthCancelPaymentAmount: Math.max(
              0,
              Math.floor(subroutine.runnerMayCancelOnPassingSource.amount),
            ),
          }
        : {}),
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "run_duration_additional_subroutine") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    if (
      subroutine.append !== "after_existing" ||
      subroutine.subroutine.kind !== "end_the_run"
    )
      throw new Error("Unsupported run-duration additional subroutine.");
    return {
      ...identity,
      type: "set_run_future_end_the_run_subroutine",
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "run_duration_break_subroutine_cost") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    const amount = Math.max(0, Math.floor(subroutine.amount));
    if (amount <= 0)
      throw new Error(
        "Run-duration break-cost subroutines require a positive amount.",
      );
    return {
      ...identity,
      type: subroutine.whileRunnerIcebreakerHasCounter
        ? "set_run_rip_break_subroutine_cost_modifier"
        : "set_run_break_subroutine_cost_modifier",
      amount,
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "run_duration_damage_per_unbroken_subroutine") {
    if (!Number.isSafeInteger(subroutine.amount) || subroutine.amount <= 0)
      throw Error("run_unbroken_subroutine_damage_amount_invalid");
    return {
      ...identity,
      type: "set_run_unbroken_subroutine_damage",
      amount: subroutine.amount,
      damageType: subroutine.damageType,
      ...(subroutine.breakTags?.length
        ? { breakTags: [...subroutine.breakTags] }
        : {}),
    };
  }
  if (subroutine.kind === "run_duration_cannot_jack_out") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    return {
      ...identity,
      type: "set_run_jack_out_lock",
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "run_duration_encounter_cost_or_end_run") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    const amount = Math.max(0, Math.floor(subroutine.amount));
    if (amount <= 0)
      throw new Error(
        "Run-duration encounter-tax subroutines require a positive amount.",
      );
    return {
      ...identity,
      type: "set_run_encounter_tax",
      amount,
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "run_duration_jack_out_cost") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    const amount = Math.max(0, Math.floor(subroutine.amount));
    if (amount <= 0)
      throw new Error(
        "Run-duration jack-out-cost subroutines require a positive amount.",
      );
    return {
      ...identity,
      type: "set_run_jack_out_additional_cost",
      ...(subroutine.perRunnerIcebreakerCounter !== undefined
        ? {
            jackOutCostPerRunnerIcebreakerCounter:
              subroutine.perRunnerIcebreakerCounter,
          }
        : {}),
      amount,
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (
    subroutine.kind ===
    "run_duration_trash_program_after_passing_rezzed_ice_unless_jack_out"
  ) {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    return {
      ...identity,
      type: "set_run_pass_rezzed_ice_program_trash",
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (
    subroutine.kind ===
    "secret_spend_compare_end_run_unless_corp_spent_at_least_runner"
  ) {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    if (subroutine.allowedAmounts.join(",") !== "0,1,2")
      throw new Error("Secret-spend comparison supports only 0/1/2.");
    return {
      ...identity,
      type: "secret_spend_compare_end_run_unless_corp_spent_at_least_runner",
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "random_resume_from_rezzed_ice_back_or_jack_out") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    return {
      ...identity,
      type: "rewind_run_to_rezzed_ice_by_die",
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "next_encounter_unless_fully_break_damage") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    const amount = Math.max(0, Math.floor(subroutine.amount));
    if (amount <= 0)
      throw new Error(
        "Next-encounter damage subroutines require a positive amount.",
      );
    return {
      ...identity,
      type: "set_next_encounter_unless_fully_break_damage",
      damageType: subroutine.damageType,
      amount,
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "runner_run_lock_actions") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    const amount = Math.max(0, Math.floor(subroutine.amount));
    if (amount <= 0)
      throw new Error("Runner run-lock subroutines require a positive amount.");
    return {
      ...identity,
      type: "set_runner_run_lock_actions",
      amount,
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "runner_forgoes_next_action") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    return {
      ...identity,
      type: "set_runner_forgo_next_action",
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "end_the_run_and_runner_forgoes_next_action") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    if (
      subroutine.sequence.join(",") !== "end_the_run,runner_forgoes_next_action"
    )
      throw new Error("Unsupported end-run/action-forgo sequence.");
    return {
      ...identity,
      type: "end_the_run_and_runner_forgoes_next_action",
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (
    subroutine.kind === "corp_pay_to_end_run" ||
    subroutine.kind === "corp_pay_to_redirect_or_jack_out"
  ) {
    if (!Number.isSafeInteger(subroutine.amount) || subroutine.amount <= 0)
      throw Error("corp_paid_run_subroutine_cost_invalid");
    return { ...identity, type: subroutine.kind, amount: subroutine.amount };
  }
  if (subroutine.kind === "deflect_run") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    const cost =
      subroutine.cost?.kind === "credit"
        ? Math.max(0, Math.floor(subroutine.cost.amount))
        : undefined;
    return {
      ...identity,
      type: "deflect_run",
      deflectorTarget: subroutine.target,
      ...(cost !== undefined ? { deflectorCost: cost } : {}),
      ...(subroutine.autoBreakIfNoTarget
        ? { deflectorAutoBreakIfNoTarget: true }
        : {}),
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  if (subroutine.kind === "damage") {
    if (typeof subroutine.preventable !== "boolean")
      throw new Error(
        "Printed damage subroutines require boolean preventability.",
      );
    if (typeof subroutine.amount !== "number") {
      const capabilityKey = (subroutine as { capabilityKey?: string })
        .capabilityKey;
      if (
        capabilityKey === undefined ||
        subroutine.amount.kind !== "derived" ||
        subroutine.amount.source !== "relative_ice_dynamic_damage"
      )
        throw new Error("Invalid derived printed damage subroutine binding.");
      return {
        id: capabilityKey,
        type: "do_damage",
        damageType: subroutine.damageType === "brain" ? "core" : "net",
        preventable: subroutine.preventable,
        ...(subroutine.endRunAfterDamage === true
          ? { endRunAfterDamage: true as const }
          : {}),
        derivedAmount: {
          kind: "relative_ice_dynamic_damage",
          ownerCapabilityKey: subroutine.amount.ownerCapabilityKey,
        },
      };
    }
    const amount = Math.max(0, Math.floor(subroutine.amount));
    if (amount <= 0)
      throw new Error("Printed damage subroutines require a positive amount.");
    return {
      ...identity,
      type: "do_damage",
      damageType: subroutine.damageType === "brain" ? "core" : "net",
      amount,
      ...(subroutine.damagePerRunnerIcebreakerCounter !== undefined
        ? {
            damagePerRunnerIcebreakerCounter:
              subroutine.damagePerRunnerIcebreakerCounter,
          }
        : {}),
      preventable: subroutine.preventable,
      ...(subroutine.endRunAfterDamage === true
        ? { endRunAfterDamage: true as const }
        : {}),
    };
  }
  if (subroutine.kind === "reduce_next_inner_ice_rez_cost")
    return {
      ...identity,
      type: subroutine.kind,
      amount: nextApproachRezReduction(subroutine.amount),
    };
  if (subroutine.kind === "gain_credits_and_bypass_inner_ice") {
    if (!Number.isSafeInteger(subroutine.amount) || subroutine.amount < 0)
      throw Error("invalid_inner_ice_credit_amount");
    return { ...identity, type: subroutine.kind, amount: subroutine.amount };
  }
  if (subroutine.kind === "roll_die_credit_or_optional_draw")
    return {
      ...identity,
      type: subroutine.kind,
      ...printedDieRewardParameters(subroutine),
    };
  if (subroutine.kind === "random_damage") {
    if (subroutine.preventable !== true)
      throw new Error(
        "Unsupported unpreventable printed random damage subroutine.",
      );
    if (subroutine.dieFaces !== 6)
      throw new Error("Printed random damage supports only six-sided dice.");
    const amount = Math.max(0, Math.floor(subroutine.amount));
    if (amount <= 0)
      throw new Error(
        "Printed random damage subroutines require a positive amount.",
      );
    const damageOnResults = [...new Set(subroutine.damageOnResults)]
      .map((result) => Math.floor(result))
      .filter((result) => result >= 1 && result <= subroutine.dieFaces)
      .sort((left, right) => left - right);
    if (damageOnResults.length === 0)
      throw new Error("Printed random damage subroutines require die results.");
    return {
      ...identity,
      type: "random_damage",
      dieFaces: subroutine.dieFaces,
      damageOnResults,
      ...(subroutine.corpCreditsOnOtherResults === undefined
        ? {}
        : { corpCreditsOnOtherResults: subroutine.corpCreditsOnOtherResults }),
      damageType: subroutine.damageType === "brain" ? "core" : "net",
      amount,
    };
  }
  if (subroutine.kind === "trace") {
    const breakTags = subroutine.breakTags ? [...subroutine.breakTags] : [];
    const traceLimit = Math.max(0, Math.floor(subroutine.traceLimit));
    return {
      ...identity,
      type: "initiate_trace",
      traceLimit,
      ...(subroutine.traceLimitPerRunnerIcebreakerCounter === "rip"
        ? { traceLimitPerRunnerIcebreakerCounter: "rip" as const }
        : {}),
      traceSuccessEffect: traceSuccessEffectForCardImplementation(
        subroutine.onSuccess,
      ),
      ...(breakTags.length ? { breakTags } : {}),
    };
  }
  throw new Error(
    `Unsupported printed subroutine: ${JSON.stringify(subroutine)}`,
  );
}

/**
 * Returns CardImplementation-provided printed subroutines for migrated ICE.
 *
 * Undefined means the card is not migrated for printed subroutines and the
 * caller should keep using the legacy/shared card-definition list.
 */
export function printedSubroutinesForCardImplementation(
  definition: CardDefinition,
): SubroutineDefinition[] | undefined {
  const implementation = cardImplementationForDefinitionId(definition.id);
  if (!implementation?.printedSubroutines) return undefined;
  if (definition.type !== "ice")
    throw new Error("Printed subroutines can only be declared for ICE.");
  return implementation.printedSubroutines.map((subroutine, index) =>
    printedSubroutineDefinitionForImplementation(definition, subroutine, index),
  );
}

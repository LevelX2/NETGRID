import { totalPublicRunnerIcebreakerCounters } from "../../ability-engine/public-runner-icebreaker-counters";
import type {
  CardInstanceId,
  GameState,
  SubroutineDefinition,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export type PublicIceRunSubroutineDerivation = {
  printedSubroutines: SubroutineDefinition[];
  appendedSubroutines: SubroutineDefinition[];
  counterRepeatedSubroutines: SubroutineDefinition[];
};

/**
 * Derives only public, deterministic changes to an ICE's printed encounter
 * subroutines. Both encounter resolution and PlayerView quotes consume this
 * source so a known rezzed ICE cannot advertise a different public path than
 * the one the engine will resolve.
 */
export function publicIceRunSubroutineDerivation(
  state: GameState,
  iceId: CardInstanceId,
  printedSubroutines: readonly SubroutineDefinition[],
): PublicIceRunSubroutineDerivation {
  const instance = state.cardInstances[iceId];
  const implementation = instance?.definitionId
    ? cardImplementationForDefinitionId(instance.definitionId)
    : undefined;
  const variableRez = implementation?.variableRez;
  const variableIceState = instance?.variableIceState;
  const relativeIce = implementation?.relativeIce;
  const rezzedIceOutsideThisIce = rezzedIceOutsideThisIceCount(state, iceId);
  const dynamicDamageBinding = assertDynamicDamageSubroutineBinding(
    relativeIce,
    printedSubroutines,
  );

  const counterRepeatedSubroutines: SubroutineDefinition[] = [];
  const adjustedPrintedSubroutines = printedSubroutines.map(
    (subroutine, printedIndex) => {
      if (subroutine.trashCountByRunnerIcebreakerCounter !== undefined) {
        const { trashCountByRunnerIcebreakerCounter: count, ...bound } =
          subroutine;
        if (
          bound.type !== "trash_installed_program" ||
          bound.programTarget !== "faceup_runner_controlled_programs" ||
          count.counterType !== "rip" ||
          !Number.isSafeInteger(count.multiplier) ||
          count.multiplier <= 0
        )
          throw Error("counter_scaled_program_trash_binding_invalid");
        return {
          ...bound,
          amount:
            count.multiplier *
            totalPublicRunnerIcebreakerCounters(state, count.counterType),
        };
      }
      if (subroutine.damagePerRunnerIcebreakerCounter !== undefined) {
        const { damagePerRunnerIcebreakerCounter: counter, ...bound } =
          subroutine;
        if (
          counter !== "rip" ||
          bound.type !== "do_damage" ||
          typeof bound.amount !== "number" ||
          !Number.isSafeInteger(bound.amount) ||
          bound.amount <= 0 ||
          bound.derivedAmount !== undefined
        )
          throw Error("counter_scaled_damage_binding_invalid");
        return {
          ...bound,
          amount:
            bound.amount * totalPublicRunnerIcebreakerCounters(state, counter),
        };
      }
      if (subroutine.additionalCopiesPerRunnerIcebreakerCounter !== undefined) {
        const {
          additionalCopiesPerRunnerIcebreakerCounter: counter,
          ...bound
        } = subroutine;
        if (!instance || subroutine.type !== "end_the_run" || counter !== "rip")
          throw Error("counter_repeated_subroutine_binding_invalid");
        const count = totalPublicRunnerIcebreakerCounters(state, counter);
        for (let index = 0; index < count; index++) {
          counterRepeatedSubroutines.push({
            id: `rip:${printedIndex}:${index}`,
            type: "end_the_run",
            provenance: [
              "a",
              instance.definitionId,
              iceId,
              printedIndex,
              index,
            ],
          });
        }
        return bound;
      }
      if (
        subroutine.type === "roll_below_runner_icebreaker_counter_to_end_run"
      ) {
        const { dieEndRunCounterType: counter, ...bound } = subroutine;
        if (counter !== "rip" || bound.dieFaces !== 6)
          throw Error("die_end_run_counter_binding_invalid");
        return {
          ...bound,
          amount: totalPublicRunnerIcebreakerCounters(state, counter),
        };
      }
      if (subroutine.type === "initiate_trace") {
        if (subroutine.traceLimitPerRunnerIcebreakerCounter !== undefined) {
          const { traceLimitPerRunnerIcebreakerCounter: counter, ...bound } =
            subroutine;
          if (
            typeof bound.traceLimit !== "number" ||
            !Number.isSafeInteger(bound.traceLimit) ||
            bound.traceLimit < 0 ||
            counter !== "rip" ||
            variableRez?.kind === "x_strength"
          )
            throw Error("counter_scaled_trace_binding_invalid");
          return {
            ...bound,
            traceLimit:
              bound.traceLimit +
              totalPublicRunnerIcebreakerCounters(state, counter),
          };
        }

        if (
          variableRez?.kind === "x_strength" &&
          variableIceState?.family === "x_strength"
        ) {
          const value = Math.max(0, Math.floor(variableIceState.value));
          return {
            ...subroutine,
            ...(variableRez.traceLimitFromValue ? { traceLimit: value } : {}),
          };
        }
      }
      if (
        subroutine.type === "do_damage" &&
        dynamicDamageBinding !== undefined &&
        dynamicDamageBinding.subroutineCapabilityKey === subroutine.id
      ) {
        return {
          ...subroutine,
          amount: rezzedIceOutsideThisIce * dynamicDamageBinding.amountPerCount,
        };
      }
      return subroutine;
    },
  );

  const appendedSubroutines: SubroutineDefinition[] = [];
  if (variableIceState?.family === "paid_end_the_run_subroutines") {
    const subroutineCount = Math.max(
      0,
      Math.floor(variableIceState.subroutineCount ?? 0),
    );
    for (let index = 0; index < subroutineCount; index += 1) {
      appendedSubroutines.push({
        id: `v${index.toString(36)}`,
        provenance: ["v", instance!.definitionId, index],
        type: "end_the_run",
      });
    }
  }
  if (relativeIce?.dynamicTraceSubroutines?.visibility === "public") {
    for (let index = 0; index < rezzedIceOutsideThisIce; index += 1) {
      appendedSubroutines.push({
        id: `t${index.toString(36)}`,
        provenance: ["t", instance!.definitionId, index],
        type: "initiate_trace",
        traceLimit: relativeIce.dynamicTraceSubroutines.traceLimit,
        traceSuccessEffect:
          relativeIce.dynamicTraceSubroutines.traceSuccessEffect,
      });
    }
  }

  return {
    printedSubroutines: adjustedPrintedSubroutines,
    appendedSubroutines,
    counterRepeatedSubroutines,
  };
}

function assertDynamicDamageSubroutineBinding(
  relativeIce:
    | NonNullable<
        ReturnType<typeof cardImplementationForDefinitionId>
      >["relativeIce"]
    | undefined,
  printedSubroutines: readonly SubroutineDefinition[],
):
  | {
      subroutineCapabilityKey: string;
      amountPerCount: number;
    }
  | undefined {
  const binding = relativeIce?.dynamicDamageSubroutine;
  const derived = printedSubroutines.filter(
    (subroutine) =>
      subroutine.derivedAmount?.kind === "relative_ice_dynamic_damage",
  );
  if (binding === undefined) {
    if (derived.length > 0)
      throw new Error("runtime_orphan_derived_damage_subroutine");
    return undefined;
  }
  if (
    relativeIce?.capabilityKey === undefined ||
    binding.visibility !== "public" ||
    !Number.isInteger(binding.amountPerCount) ||
    binding.amountPerCount <= 0
  )
    throw new Error("runtime_invalid_dynamic_damage_binding");
  const targets = printedSubroutines.filter(
    (subroutine) => subroutine.id === binding.subroutineCapabilityKey,
  );
  if (targets.length === 0)
    throw new Error("runtime_dynamic_damage_target_missing");
  if (targets.length > 1)
    throw new Error("runtime_dynamic_damage_target_duplicate");
  const target = targets[0];
  if (
    target?.type !== "do_damage" ||
    target.derivedAmount?.kind !== "relative_ice_dynamic_damage" ||
    target.derivedAmount.ownerCapabilityKey !== relativeIce.capabilityKey
  )
    throw new Error("runtime_dynamic_damage_target_mismatch");
  if (
    derived.length !== 1 ||
    derived[0]?.id !== binding.subroutineCapabilityKey
  )
    throw new Error("runtime_dynamic_damage_binding_duplicate");
  return binding;
}

export function publicEncounterTemporaryTraceCreditsForIce(
  state: GameState,
  iceId: CardInstanceId,
): number | undefined {
  const definitionId = state.cardInstances[iceId]?.definitionId;
  const iceEncounter = definitionId
    ? cardImplementationForDefinitionId(definitionId)?.iceEncounter
    : undefined;
  if (
    iceEncounter?.kind !== "add_encounter_temporary_credits" ||
    iceEncounter.visibility !== "public" ||
    iceEncounter.side !== "corp" ||
    iceEncounter.usableFor !== "this_ice_printed_trace_subroutines"
  )
    return undefined;
  const amount = Math.max(0, Math.floor(iceEncounter.amount));
  return amount > 0 ? amount : undefined;
}

function rezzedIceOutsideThisIceCount(
  state: GameState,
  iceId: CardInstanceId,
): number {
  const instance = state.cardInstances[iceId];
  const zone = instance?.zone;
  if (!zone || zone.side !== "corp" || zone.zone !== "serverIce") return 0;
  const server = state.corp.servers.find(
    (candidate) => candidate.id === zone.serverId,
  );
  if (!server) return 0;
  const iceIndex = server.ice.indexOf(iceId);
  if (iceIndex < 0) return 0;
  return server.ice
    .slice(iceIndex + 1)
    .filter((candidateId) => state.cardInstances[candidateId]?.rezzed === true)
    .length;
}

export function dieEndRunSuccessCount(
  subroutine: SubroutineDefinition,
): number {
  if (
    subroutine.type !== "roll_below_runner_icebreaker_counter_to_end_run" ||
    subroutine.dieFaces !== 6 ||
    typeof subroutine.amount !== "number" ||
    !Number.isSafeInteger(subroutine.amount) ||
    subroutine.amount < 0
  )
    throw Error("die_end_run_threshold_unbound");
  return Math.min(subroutine.dieFaces, Math.max(0, subroutine.amount - 1));
}

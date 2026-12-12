import type {
  CardInstanceId,
  GameState,
  VisibleChoiceRequest,
} from "@netgrid/shared";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { runnerProgramUsesMemory } from "../state/runner-program-trash";
import { hostedCardsOn } from "../state/zone-mutation";
import {
  runnerInstalledProgramMemoryCost,
  runnerProgramInstallMemoryDeficit,
} from "./runner-program-install-memory";

export function daemonHostedMemoryUsed(
  state: GameState,
  hostId: CardInstanceId,
) {
  return hostedCardsOn(state, hostId).reduce((sum, id) => {
    const definition = definitionFor(state, id);
    if (definition.type !== "program") return sum;
    return sum + (definition.memoryCost ?? 0);
  }, 0);
}

export function replacementMemoryFreed(
  state: GameState,
  id: CardInstanceId,
  hostOnCardId?: CardInstanceId,
): number {
  const instance = state.cardInstances[id];
  if (!state.runner.rig.programs.includes(id) || !instance)
    throw Error("program_trash_install_guest_missing");
  if (hostOnCardId) {
    if (instance.hostedOn !== hostOnCardId)
      throw Error("program_trash_install_guest_mismatch");
    return definitionFor(state, id).memoryCost ?? 0;
  }
  return runnerProgramUsesMemory(state, id)
    ? runnerInstalledProgramMemoryCost(instance, definitionFor(state, id))
    : 0;
}

export function programReplacementDeficit(
  state: GameState,
  source: CardInstanceId,
  hostOnCardId?: CardInstanceId,
): number {
  let memoryUsed = state.runner.memoryUsed;
  let memoryLimit = runnerMemoryLimit(state);
  if (hostOnCardId) {
    const host = definitionFor(state, hostOnCardId);
    const capacity = cardImplementationForDefinitionId(
      host.id,
    )?.hostedProgramCapacity;
    if (!capacity) throw Error("program_trash_install_capacity_missing");
    memoryUsed = daemonHostedMemoryUsed(state, hostOnCardId);
    memoryLimit = capacity.capacityMu;
  }
  return runnerProgramInstallMemoryDeficit({
    memoryUsed,
    memoryLimit,
    targetMemoryCost: definitionFor(state, source).memoryCost ?? 0,
  });
}

export function programReplacementMemory(
  state: GameState,
  source: CardInstanceId,
  guests: readonly CardInstanceId[],
  hostOnCardId?: CardInstanceId,
): NonNullable<VisibleChoiceRequest["programInstallMemory"]> {
  return {
    ...(hostOnCardId ? { hostOnCardId } : {}),
    requiredMemoryToFree: programReplacementDeficit(
      state,
      source,
      hostOnCardId,
    ),
    freedByCard: Object.fromEntries(
      guests.map((id) => [id, replacementMemoryFreed(state, id, hostOnCardId)]),
    ),
  };
}

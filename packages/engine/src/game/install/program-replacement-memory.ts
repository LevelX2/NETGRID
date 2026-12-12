import type {
  CardDefinition,
  CardInstanceId,
  ChoiceRequest,
  GameState,
  VisibleChoiceRequest,
} from "@netgrid/shared";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { cardHasNormalizedSubtype } from "../../ability-engine/card-implementation-modifiers";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { runnerProgramUsesMemory } from "../state/runner-program-trash";
import { hostedCardsOn } from "../state/zone-mutation";
import {
  runnerInstalledProgramMemoryCost,
  runnerProgramInstallMemoryDeficit,
} from "./runner-program-install-memory";

export function daemonHostingCapacity(definition: CardDefinition): number {
  return Math.max(
    0,
    Math.floor(
      cardImplementationForDefinitionId(definition.id)?.hostedProgramCapacity
        ?.capacityMu ?? 0,
    ),
  );
}

export function canHostProgramOnDaemon(
  state: GameState,
  hostId: CardInstanceId,
  programDefinition: CardDefinition,
  programsToTrash: readonly CardInstanceId[] = [],
): boolean {
  if (programDefinition.type !== "program") return false;
  if (
    new Set(programsToTrash).size !== programsToTrash.length ||
    programsToTrash.some(
      (cardId) =>
        !state.runner.rig.programs.includes(cardId) ||
        state.cardInstances[cardId]?.hostedOn !== hostId ||
        definitionFor(state, cardId).type !== "program",
    )
  )
    return false;
  // A hosted daemon is still installed. Only direct children use its MU.
  if (
    !state.runner.rig.programs.includes(hostId) &&
    !state.runner.rig.hardware.includes(hostId)
  )
    return false;
  const hostDefinition = definitionFor(state, hostId);
  if (hostDefinition.type !== "program" && hostDefinition.type !== "hardware")
    return false;
  const implementation = cardImplementationForDefinitionId(hostDefinition.id);
  if (
    implementation?.hostedProgramCapacity?.hostedProgramsAreInstalled !==
      true ||
    !implementation.hostedProgramCapacity.allowedCardTypes.includes("program")
  )
    return false;
  const allowedProgramSubtypes =
    implementation.hostedProgramCapacity.allowedProgramSubtypes;
  if (
    allowedProgramSubtypes?.length &&
    !allowedProgramSubtypes.some((subtype) =>
      cardHasNormalizedSubtype(programDefinition, subtype),
    )
  )
    return false;
  const maxHostedPrograms =
    implementation.hostedProgramCapacity.maxHostedPrograms;
  if (
    typeof maxHostedPrograms === "number" &&
    hostedCardsOn(state, hostId).length - programsToTrash.length >=
      maxHostedPrograms
  )
    return false;
  const capacity = daemonHostingCapacity(hostDefinition);
  if (capacity <= 0) return false;
  return (
    daemonHostedMemoryUsed(state, hostId) +
      (programDefinition.memoryCost ?? 0) -
      programsToTrash.reduce(
        (sum, cardId) => sum + (definitionFor(state, cardId).memoryCost ?? 0),
        0,
      ) <=
    capacity
  );
}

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
  choice: ChoiceRequest,
): NonNullable<VisibleChoiceRequest["programInstallMemory"]> {
  if (choice.continuation?.family !== "runner_program_trash_before_install")
    throw Error("program_trash_install_continuation_missing");
  const { sourceCardInstanceId: source, hostOnCardId } = choice.continuation;
  const guests = choice.options.map(({ value }) => {
    if (typeof value !== "string")
      throw Error("program_trash_install_option_missing");
    return value;
  });
  const requiredMemoryToFree = programReplacementDeficit(
    state,
    source,
    hostOnCardId,
  );
  const daemonTargets = [];
  // An unbound selection can replace guests in a single daemon when rig MU is short.
  // Compute this from the frozen choice so a resumed choice has the same destinations.
  if (!hostOnCardId && requiredMemoryToFree > 0) {
    const definition = definitionFor(state, source);
    for (const host of state.runner.rig.programs) {
      const direct = guests.filter(
        (id) => state.cardInstances[id]?.hostedOn === host,
      );
      if (
        !direct.length ||
        !canHostProgramOnDaemon(state, host, definition, direct)
      )
        continue;
      const deficit = programReplacementDeficit(state, source, host);
      if (deficit === 0) continue;
      daemonTargets.push({
        hostOnCardId: host,
        requiredMemoryToFree: deficit,
        freedByCard: Object.fromEntries(
          direct.map((id) => [id, replacementMemoryFreed(state, id, host)]),
        ),
      });
    }
  }
  return {
    ...(hostOnCardId ? { hostOnCardId } : {}),
    ...(daemonTargets.length ? { daemonTargets } : {}),
    requiredMemoryToFree,
    freedByCard: Object.fromEntries(
      guests.map((id) => [id, replacementMemoryFreed(state, id, hostOnCardId)]),
    ),
  };
}

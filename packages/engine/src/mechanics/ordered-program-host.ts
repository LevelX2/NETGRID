import { mustInstance } from "../game/state/card-server-lookup";
import { returnProgramReserveOnSourceDeparture } from "./program-reserve-departure";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { cardHasNormalizedSubtype } from "../ability-engine/card-implementation-modifiers";
import {
  releaseRunnerProgramMemory,
  runnerInstalledProgramMemoryCost,
  runnerProgramUsesMemory,
} from "./runner-program-memory-state";

export function orderedProgramHostRule(
  state: GameState,
  hostId: CardInstanceId,
) {
  const instance = state.cardInstances[hostId];
  if (
    !instance ||
    instance.controller !== "runner" ||
    !instance.faceup ||
    !state.runner.rig.hardware.includes(hostId)
  )
    return;
  return cardImplementationForDefinitionId(instance.definitionId)
    ?.orderedRunnerProgramHost;
}

export function acceptsOrderedHostedProgram(
  state: GameState,
  hostId: CardInstanceId,
  definition: CardDefinition,
): boolean {
  const rule = orderedProgramHostRule(state, hostId);
  return (
    !!rule &&
    definition.type === "program" &&
    !cardHasNormalizedSubtype(definition, rule.installExcludesSubtype)
  );
}

export function orderedProgramIds(state: GameState, hostId: CardInstanceId) {
  return state.cardInstances[hostId]?.orderedHostedProgramIds ?? [];
}

function children(state: GameState, id: CardInstanceId): CardInstanceId[] {
  return Object.values(state.cardInstances)
    .filter((child) => child.hostedOn === id)
    .map((child) => child.instanceId)
    .sort();
}

export function orderedProgramTopMemory(
  state: GameState,
  hostId: CardInstanceId,
): number {
  const top = orderedProgramIds(state, hostId)[0];
  const memory = (id: CardInstanceId): number =>
    (state.runner.rig.programs.includes(id) &&
    runnerProgramUsesMemory(state, id)
      ? runnerInstalledProgramMemoryCost(state, id)
      : 0) + children(state, id).reduce((sum, child) => sum + memory(child), 0);
  return top ? memory(top) : 0;
}

function parkPrograms(
  state: GameState,
  id: CardInstanceId,
  hostId: CardInstanceId,
): void {
  if (!state.runner.rig.programs.includes(id)) return;
  const card = mustInstance(state.cardInstances, id);
  returnProgramReserveOnSourceDeparture(state, id);
  for (const child of children(state, id)) parkPrograms(state, child, hostId);
  releaseRunnerProgramMemory(state, id);
  state.runner.rig.programs = state.runner.rig.programs.filter((i) => i !== id);
  (state.specialZones ??= { setAside: [], removedFromGame: [] }).setAside.push(
    id,
  );
  card.zone = { side: "special", zone: "set_aside", visibility: "public" };
  card.rezzed = false;
  card.inactiveOrderedProgramHost = hostId;
}

function activatePrograms(
  state: GameState,
  id: CardInstanceId,
  hostId: CardInstanceId,
): void {
  const card = mustInstance(state.cardInstances, id);
  if (
    card.inactiveOrderedProgramHost !== hostId ||
    !state.specialZones?.setAside.includes(id)
  )
    throw Error("ordered_program_activation_unbound");
  state.specialZones.setAside = state.specialZones.setAside.filter(
    (i) => i !== id,
  );
  state.runner.rig.programs.push(id);
  delete card.inactiveOrderedProgramHost;
  card.zone = { side: "runner", zone: "rig" };
  card.rezzed = true;
  if (runnerProgramUsesMemory(state, id))
    state.runner.memoryUsed += runnerInstalledProgramMemoryCost(state, id);
  for (const child of children(state, id)) {
    if (state.cardInstances[child]?.inactiveOrderedProgramHost === hostId)
      activatePrograms(state, child, hostId);
  }
}

export function prepareOrderedProgramInstallation(
  state: GameState,
  hostId: CardInstanceId,
) {
  const top = orderedProgramIds(state, hostId)[0];
  if (top) parkPrograms(state, top, hostId);
  return top;
}

export function registerOrderedProgramInstallation(
  state: GameState,
  hostId: CardInstanceId,
  id: CardInstanceId,
): void {
  const host = mustInstance(state.cardInstances, hostId);
  if (
    !orderedProgramHostRule(state, hostId) ||
    id === hostId ||
    orderedProgramIds(state, hostId).includes(id) ||
    state.cardInstances[id]?.hostedOn !== hostId ||
    !state.runner.rig.programs.includes(id)
  )
    throw Error("ordered_program_installation_unbound");
  host.orderedHostedProgramIds = [id, ...orderedProgramIds(state, hostId)];
}

export function rotateOrderedPrograms(
  state: GameState,
  hostId: CardInstanceId,
) {
  const [before, ...rest] = orderedProgramIds(state, hostId);
  if (!before) throw Error("ordered_program_rotation_empty");
  const after = rest[0] ?? before;
  if (rest.length) {
    parkPrograms(state, before, hostId);
    activatePrograms(state, after, hostId);
    const host = mustInstance(state.cardInstances, hostId);
    host.orderedHostedProgramIds = [...rest, before];
  }
  return { before, after };
}

/** Remove one member, promoting the next if necessary; physical departure
 * and its costs remain the zone/lifecycle owner's responsibility. */
export function removeOrderedProgramFromHost(
  state: GameState,
  id: CardInstanceId,
) {
  const hostId = mustInstance(state.cardInstances, id).hostedOn;
  if (!hostId) return;
  const host = mustInstance(state.cardInstances, hostId);
  const list = host.orderedHostedProgramIds;
  if (!list?.includes(id)) return;
  const after = list.filter((entry) => entry !== id);
  if (after.length) host.orderedHostedProgramIds = after;
  else delete host.orderedHostedProgramIds;
  if (list[0] === id && after[0]) activatePrograms(state, after[0], hostId);
}

// The zone mutation sends exactly these direct members to the heap with the
// host. A card already returned as payment can reach the heap later through
// unrelated damage. Neither the old stack nor the final heap distinguishes it.
const detaching = new WeakMap<GameState, Map<CardInstanceId, readonly CardInstanceId[]>>();

export function programsDetachedWithHost(state: GameState, hostId: CardInstanceId) {
  return detaching.get(state)?.get(hostId);
}

/** Snapshot children first and clear the host order before trashing members,
 * so leaving the host never promotes a program or runs a second lifecycle. */
export function detachOrderedProgramHost(
  state: GameState,
  hostId: CardInstanceId,
): CardInstanceId[] {
  const host = mustInstance(state.cardInstances, hostId);
  const list = host.orderedHostedProgramIds;
  if (!list?.length) return [];
  let departures = detaching.get(state);
  if (!departures) {
    departures = new Map();
    detaching.set(state, departures);
  }
  departures.set(hostId, list.slice());
  delete host.orderedHostedProgramIds;
  const subtree = (id: CardInstanceId): CardInstanceId[] => [
    ...children(state, id).flatMap(subtree),
    id,
  ];
  return list.flatMap(subtree);
}

export function validateOrderedProgramHosting(
  errors: string[],
  state: GameState,
) {
  for (const card of Object.values(state.cardInstances)) {
    const list = card.orderedHostedProgramIds;
    if (
      list &&
      (!orderedProgramHostRule(state, card.instanceId) ||
        !list.length ||
        new Set(list).size !== list.length ||
        list.some((id, i) => {
          const child = state.cardInstances[id];
          return (
            child?.hostedOn !== card.instanceId ||
            (i === 0
              ? !state.runner.rig.programs.includes(id) ||
                child.inactiveOrderedProgramHost !== undefined
              : child.inactiveOrderedProgramHost !== card.instanceId)
          );
        }))
    )
      errors.push("ordered_program_host_position_invalid");
    if (card.inactiveOrderedProgramHost) {
      let ancestor = card;
      const seen = new Set([card.instanceId]);
      while (
        ancestor.hostedOn &&
        ancestor.hostedOn !== card.inactiveOrderedProgramHost &&
        !seen.has(ancestor.hostedOn) &&
        state.cardInstances[ancestor.hostedOn]
      ) {
        seen.add(ancestor.hostedOn);
        ancestor = state.cardInstances[ancestor.hostedOn]!;
      }
      if (
        !state.specialZones?.setAside.includes(card.instanceId) ||
        state.runner.rig.programs.includes(card.instanceId) ||
        card.rezzed ||
        !orderedProgramIds(state, card.inactiveOrderedProgramHost)
          .slice(1)
          .includes(ancestor.instanceId)
      )
        errors.push("ordered_program_host_inactive_position_invalid");
    }
  }
}

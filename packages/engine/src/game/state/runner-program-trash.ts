import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { cardHasNormalizedSubtype } from "../../ability-engine/card-implementation-modifiers";
import { definitionFor, mustInstance } from "./card-server-lookup";
import {
  ensureSpecialZones,
  hostedCardsOn,
  removeFromAllZones,
} from "./zone-mutation";
import { clearCardCounters } from "./turn-flags-counters";
import { clearDepartedBreakerStrength } from "./temporary-breaker-strength";

/** The actual program leave-play mutation, also used by conditional board projections. */
export function trashRunnerInstalledProgram(
  state: GameState,
  cardId: CardInstanceId,
): void {
  if (!state.runner.rig.programs.includes(cardId)) return;
  const hostedIds = hostedCardsOn(state, cardId);
  for (const hostedId of hostedIds) {
    trashRunnerInstalledProgram(state, hostedId);
  }
  definitionFor(state, cardId);
  const instance = mustInstance(state.cardInstances, cardId);
  const usesMemory = runnerProgramUsesMemory(state, cardId);
  const memoryCost = runnerInstalledProgramMemoryCost(state, cardId);
  const {
    hostedOn: _hostedOn,
    installedAsRunnerProgram: _installedAsRunnerProgram,
    ...withoutHost
  } = instance;
  void _hostedOn;
  void _installedAsRunnerProgram;
  if (usesMemory) {
    state.runner.memoryUsed = Math.max(0, state.runner.memoryUsed - memoryCost);
  }
  removeFromAllZones(state, cardId);
  if (instance.installedAsRunnerProgram?.removeFromGameOnLeavePlay) {
    ensureSpecialZones(state).removedFromGame.push(cardId);
    state.cardInstances[cardId] = {
      ...withoutHost,
      faceup: true,
      rezzed: true,
      zone: {
        side: "special",
        zone: "removed_from_game",
        visibility: "public",
      },
    };
    clearCardCounters(state, cardId);
    clearDepartedBreakerStrength(state, cardId);
    return;
  }
  state.runner.heap.push(cardId);
  state.cardInstances[cardId] = {
    ...withoutHost,
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "heap" },
  };
  clearCardCounters(state, cardId);
  clearDepartedBreakerStrength(state, cardId);
}

export function runnerProgramUsesMemory(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const instance = mustInstance(state.cardInstances, cardId);
  if (!instance.hostedOn) return true;
  const hostDefinition = definitionFor(state, instance.hostedOn);
  if (
    (hostDefinition.type === "program" &&
      cardHasNormalizedSubtype(hostDefinition, "daemon")) ||
    cardImplementationForDefinitionId(hostDefinition.id)?.runnerUtilityLongtail
      ?.kind === "replace_installed_program_trash_with_host_on_source"
  )
    return false;
  return true;
}

export function runnerInstalledProgramMemoryCost(
  state: GameState,
  cardId: CardInstanceId,
): number {
  const instance = mustInstance(state.cardInstances, cardId);
  if (instance.installedAsRunnerProgram)
    return Math.max(
      0,
      Math.floor(instance.installedAsRunnerProgram.memoryCost ?? 0),
    );
  return Math.max(0, Math.floor(definitionFor(state, cardId).memoryCost ?? 0));
}

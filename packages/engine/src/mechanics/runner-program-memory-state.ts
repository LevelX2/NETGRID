import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { cardHasNormalizedSubtype } from "../ability-engine/card-implementation-modifiers";
import { definitionFor, mustInstance } from "../game/state/card-server-lookup";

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

export function releaseRunnerProgramMemory(
  state: GameState,
  cardId: CardInstanceId,
): void {
  if (!runnerProgramUsesMemory(state, cardId)) return;
  const cost = runnerInstalledProgramMemoryCost(state, cardId);
  if (
    !Number.isSafeInteger(state.runner.memoryUsed - cost) ||
    cost > state.runner.memoryUsed
  )
    throw new Error("runner_program_memory_release_invalid");
  state.runner.memoryUsed -= cost;
}

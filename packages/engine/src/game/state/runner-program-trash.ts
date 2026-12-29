import { noteTrashedProgramForReserve } from "../install/trashed-program-reserve";
import { settleArchiveServiceForTrash } from "./archive-service";
import type { CardDefinitionId, CardInstanceId, GameState, Side } from "@netgrid/shared";
import {
  runnerInstalledProgramMemoryCost,
  runnerProgramUsesMemory,
} from "../../mechanics/runner-program-memory-state";
export {
  runnerInstalledProgramMemoryCost,
  runnerProgramUsesMemory,
} from "../../mechanics/runner-program-memory-state";
import { definitionFor, mustInstance } from "./card-server-lookup";
import { moveCard } from "./move-card";
import { hostedCardsOn } from "./zone-mutation";

/** The actual program leave-play mutation, also used by conditional board projections. */
export function trashRunnerInstalledProgram(
  state: GameState,
  cardId: CardInstanceId,
  actor: Side | "system" = "system",
  trashedDefinitionIds?: CardDefinitionId[],
): void {
  if (!state.runner.rig.programs.includes(cardId)) return;
  const hostedIds = hostedCardsOn(state, cardId);
  for (const hostedId of hostedIds) {
    trashRunnerInstalledProgram(state, hostedId, "system", trashedDefinitionIds);
  }
  const definition = definitionFor(state, cardId);
  const instance = mustInstance(state.cardInstances, cardId);
  const usesMemory = runnerProgramUsesMemory(state, cardId);
  const memoryCost = runnerInstalledProgramMemoryCost(state, cardId);
  if (usesMemory) {
    state.runner.memoryUsed = Math.max(0, state.runner.memoryUsed - memoryCost);
  }
  const removeFromGame =
    instance.installedAsRunnerProgram?.removeFromGameOnLeavePlay;
  if (removeFromGame) {
    moveCard(
      state,
      cardId,
      { side: "special", zone: "removed_from_game", visibility: "public" },
      { faceup: true, rezzed: true },
    );
    return;
  }
  const trashed = moveCard(
    state,
    cardId,
    { side: "runner", zone: "heap" },
    { faceup: true, rezzed: true },
  );
  trashedDefinitionIds?.push(definition.id);
  settleArchiveServiceForTrash(state, trashed, actor);
  noteTrashedProgramForReserve(state, cardId);
}

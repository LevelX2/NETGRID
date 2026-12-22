import { noteTrashedProgramForReserve } from "../install/trashed-program-reserve";
import { settleArchiveServiceForTrash } from "./archive-service";
import type { CardInstanceId, GameState, Side } from "@netgrid/shared";
import {
  runnerInstalledProgramMemoryCost,
  runnerProgramUsesMemory,
} from "../../mechanics/runner-program-memory-state";
export {
  runnerInstalledProgramMemoryCost,
  runnerProgramUsesMemory,
} from "../../mechanics/runner-program-memory-state";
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
  actor: Side | "system" = "system",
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
  if (usesMemory) {
    state.runner.memoryUsed = Math.max(0, state.runner.memoryUsed - memoryCost);
  }
  const removeFromGame =
    instance.installedAsRunnerProgram?.removeFromGameOnLeavePlay;
  removeFromAllZones(state, cardId);
  // Copy only after the canonical departure clears installation-bound receipts.
  const {
    hostedOn: _hostedOn,
    installedAsRunnerProgram: _installedAsRunnerProgram,
    ...withoutHost
  } = mustInstance(state.cardInstances, cardId);
  void _hostedOn;
  void _installedAsRunnerProgram;
  if (removeFromGame) {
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
  settleArchiveServiceForTrash(state,state.cardInstances[cardId],actor);
  clearCardCounters(state, cardId);
  clearDepartedBreakerStrength(state, cardId);
  noteTrashedProgramForReserve(state, cardId);
}

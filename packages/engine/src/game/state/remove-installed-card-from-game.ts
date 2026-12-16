import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { mustInstance } from "./card-server-lookup";
import {
  runnerInstalledProgramMemoryCost,
  runnerProgramUsesMemory,
} from "./runner-program-trash";
import { clearDepartedBreakerStrength } from "./temporary-breaker-strength";
import {
  ensureSpecialZones,
  hostedCardsOn,
  moveCorpCardToArchivesFaceup,
  removeFromAllZones,
} from "./zone-mutation";

export function isNegotiableInstalledCard(
  state: GameState,
  id: CardInstanceId,
) {
  const instance = state.cardInstances[id];
  if (!instance) return false;
  const { zone } = instance;
  if (zone.side === "runner" && zone.zone === "rig")
    return [
      state.runner.rig.programs,
      state.runner.rig.resources,
      state.runner.rig.hardware,
    ].some((cards) => cards.includes(id));
  if (
    zone.side === "corp" &&
    (zone.zone === "serverRoot" || zone.zone === "serverIce")
  )
    return state.corp.servers.some(
      (server) =>
        server.id === zone.serverId &&
        (zone.zone === "serverRoot" ? server.root : server.ice).includes(id),
    );
  return false;
}

/** Remove and expose the selected installation; its own departure is not a trash. */
export function removeInstalledCardFromGame(
  state: GameState,
  cardId: CardInstanceId,
  action: LegalAction,
): void {
  if (!isNegotiableInstalledCard(state, cardId))
    throw Error("remove_from_game_installed_target_missing");
  for (const id of hostedCardsOn(state, cardId)) {
    const child = mustInstance(state.cardInstances, id);
    if (child.zone.side === "runner")
      trashRunnerInstalledCardToHeap(state, id, action, "system");
    else if (child.zone.side === "corp") {
      moveCorpCardToArchivesFaceup(state, id);
      delete mustInstance(state.cardInstances, id).hostedOn;
    } else throw Error("remove_from_game_hosted_zone_invalid");
  }
  if (
    state.runner.rig.programs.includes(cardId) &&
    runnerProgramUsesMemory(state, cardId)
  )
    state.runner.memoryUsed = Math.max(
      0,
      state.runner.memoryUsed - runnerInstalledProgramMemoryCost(state, cardId),
    );
  removeFromAllZones(state, cardId);
  const target = mustInstance(state.cardInstances, cardId);
  delete target.hostedOn;
  delete target.installedAsRunnerProgram;
  delete target.maintenance;
  delete target.tapped;
  target.zone = {
    side: "special",
    zone: "removed_from_game",
    visibility: "public",
  };
  target.faceup = true;
  target.rezzed = false;
  target.advancementCounters = 0;
  ensureSpecialZones(state).removedFromGame.push(cardId);
  ensureSpecialZones(state).removedFromGame.sort();
  clearDepartedBreakerStrength(state, cardId);
}

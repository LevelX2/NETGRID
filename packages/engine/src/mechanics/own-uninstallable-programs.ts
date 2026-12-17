import type { GameState } from "@netgrid/shared";
import { definitionFor } from "../game/state/card-server-lookup";

export function ownUninstallablePrograms(state: GameState) {
  return state.runner.rig.programs.filter((id) => {
    const card = state.cardInstances[id];
    return (
      card?.controller === "runner" &&
      card.owner === "runner" &&
      card.zone.side === "runner" &&
      card.zone.zone === "rig" &&
      definitionFor(state, id).type === "program"
    );
  });
}

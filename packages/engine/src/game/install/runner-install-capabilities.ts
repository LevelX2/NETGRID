import type { CardDefinition, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

/** Printed successful-run install prerequisites, independent of the grant's action cost. */
export function runnerInstallCapabilitiesMet(
  state: GameState,
  definition: CardDefinition,
): boolean {
  return (
    cardImplementationForDefinitionId(definition.id)?.installCapabilities ?? []
  ).every((capability) => {
    if (capability.kind !== "runner_made_successful_run_on_server_this_turn")
      return true;
    const flags = state.runnerTurnFlags;
    return (
      (capability.server === "hq" && flags?.successfulHqRunThisTurn === true) ||
      (capability.server === "rd" && flags?.successfulRdRunThisTurn === true) ||
      (capability.server === "any_data_fort" &&
        flags?.successfulRunThisTurn === true)
    );
  });
}

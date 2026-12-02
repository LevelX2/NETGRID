import type {
  CardInstanceId,
  GameState,
  SubroutineDefinition,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { payMaintenanceEntryCost } from "../../mechanics/maintenance-state";
import { resolveMaintenanceEntryCreditRewards } from "../economy/maintenance-entry-credit-rewards";

/** Read-only projection through the actual state-cost and automatic-income
 * owners. Each caller owns its clone; the input and its RNG remain unchanged. */
export function projectPrintedSubroutineModeCost(
  state: GameState,
  sourceId: CardInstanceId,
  mode: NonNullable<SubroutineDefinition["modes"]>[number],
): GameState {
  const projected = cloneGameStateForAction(state);
  for (const cost of mode.costs) {
    if (cost.kind !== "enter_maintenance" || cost.amount !== 1)
      throw Error("printed_mode_outcome_cost_invalid");
    payMaintenanceEntryCost(projected, sourceId);
  }
  resolveMaintenanceEntryCreditRewards(projected, {});
  return projected;
}

import type {
  GameState,
  LegalAction,
  RunnerMaintenanceHandRepairQuote,
} from "@netgrid/shared";
import { maxHandSize } from "../../ability-engine/effective-values";
import { cloneGameStateForAction } from "../apply-action-state";
import { executeMaintenanceAction } from "../access/maintenance-access-protection";

/** Current actual state-action outcome, without a future action or run proposal. */
export function visibleRunnerMaintenanceHandRepairQuote(
  state: GameState,
  action: LegalAction,
): RunnerMaintenanceHandRepairQuote | undefined {
  if (
    action.side !== "runner" ||
    action.type !== "repair_card" ||
    state.run ||
    state.timingPoint !== "runner_action.main"
  )
    return undefined;
  const source = state.cardInstances[action.source];
  if (!source?.maintenance) return undefined;
  const repaired = cloneGameStateForAction(state);
  if (!executeMaintenanceAction(repaired, structuredClone(action)))
    throw new Error("runner_hand_repair_action_unbound");
  const handLimitBefore = maxHandSize(state, "runner"),
    handLimitAfter = maxHandSize(repaired, "runner");
  if (handLimitAfter <= handLimitBefore) return undefined;
  return {
    schemaVersion: "runner-maintenance-hand-repair-v1",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    cost: {
      clicks: state.runner.clicks - repaired.runner.clicks,
      credits: state.runner.credits - repaired.runner.credits,
    },
    handLimitBefore,
    handLimitAfter,
  };
}

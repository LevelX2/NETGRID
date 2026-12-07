import type { GameState, LegalAction } from "@netgrid/shared";
import { maxHandSize } from "../../ability-engine/effective-values";
import { runnerDirectDrawProjectionPayload } from "../../ability-engine/runner-draw-projection";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  executeMaintenanceAction,
  maintenanceRepairActions,
} from "../access/maintenance-access-protection";

/** Project actual installation and actual normal repair; no future action IDs,
 * card identities or invented maintenance prices leave the Engine. */
export function visibleRunnerNormalMaintenanceDrawQuote(
  state: GameState,
  action: LegalAction,
  install: () => GameState,
): LegalAction["runnerNormalMaintenanceDrawQuote"] {
  if (
    action.side !== "runner" ||
    state.run ||
    state.pendingChoice ||
    state.timingPoint !== "runner_action.main"
  )
    return;
  const source = state.cardInstances[action.source];
  const installReward =
    action.type === "install_card" &&
    source &&
    !!cardImplementationForDefinitionId(source.definitionId)
      ?.normalMaintenanceReward;
  if (!installReward && action.type !== "repair_card") return;
  const binding = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    mode: installReward
      ? ("install_reward_source" as const)
      : ("normal_repair" as const),
    assumption: "other_optional_rewards_declined" as const,
  };
  if (
    state.normalMaintenanceThisTurn?.turnSerial === state.turnSerial &&
    state.normalMaintenanceThisTurn?.controllers.includes("runner")
  )
    return { ...binding, complete: true, options: [] };
  if (installReward && action.choiceRequirements?.length)
    return {
      ...binding,
      complete: false,
      reason: "installation_response_required",
    };
  const prepared = installReward ? install() : state;
  if (prepared.pendingChoice || prepared.run || prepared.winner)
    return {
      ...binding,
      complete: false,
      reason: "installation_response_required",
    };
  const repairs = installReward ? maintenanceRepairActions(prepared) : [action];
  let interruptedRepair = false;
  const options = repairs.flatMap((repair) => {
    const paid = cloneGameStateForAction(prepared);
    if (!executeMaintenanceAction(paid, structuredClone(repair)))
      throw Error("normal_maintenance_draw_quote_repair_unbound");
    if (paid.pendingChoice || paid.eventModificationWindow || paid.winner) {
      interruptedRepair = true;
      return [];
    }
    return (paid.pendingNormalMaintenanceRewards?.remaining ?? []).flatMap(
      (reward) => {
        if (installReward && reward.sourceCardId !== action.source) return [];
        const { runnerDrawProjectionSchemaVersion, ...draw } =
          runnerDirectDrawProjectionPayload(paid, [reward.amount]);
        return [
          {
            targetCardId: repair.source,
            rewardSourceCardId: reward.sourceCardId,
            rewardSourceDefinitionId: reward.sourceDefinitionId,
            amount: reward.amount,
            repairCost: {
              clicks: repair.costs.reduce(
                (sum, cost) => sum + (cost.clicks ?? 0),
                0,
              ),
              credits: repair.costs.reduce(
                (sum, cost) => sum + (cost.credits ?? 0),
                0,
              ),
            },
            creditsAfterRepair: paid.runner.credits,
            clicksAfterRepair: paid.runner.clicks,
            handCountAfterPreparation: paid.runner.grip.length,
            handLimitAfterRepair: maxHandSize(paid, "runner"),
            draw: { schemaVersion: runnerDrawProjectionSchemaVersion, ...draw },
          },
        ];
      },
    );
  });
  if (interruptedRepair)
    return { ...binding, complete: false, reason: "repair_response_required" };
  return { ...binding, complete: true, options };
}

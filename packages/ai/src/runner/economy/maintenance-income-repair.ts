import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentRunnerIncomeRepairQuote } from "../../actions/maintenance-income-repair-facts";
import {
  minimumCreditFloorForPersistentInstall,
  runnerVisibleRemoteScoreThreat,
} from "../hand-development/runner-persistent-install-evaluation";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";
import type { RunnerMaintenanceIncomeRepairSignal } from "./economy-types";

/** Restore an exact installed income function as ordinary development. This is
 * neither an immediate funding route nor a prediction of future successful runs. */
export function runnerMaintenanceIncomeRepairSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerMaintenanceIncomeRepairSignal[] {
  const routes = input.legalActions
    .flatMap((action) => {
      const q = currentRunnerIncomeRepairQuote(input, action);
      return q ? [{ action, q }] : [];
    })
    .sort(
      (a, b) =>
        a.q.currentCost.credits - b.q.currentCost.credits ||
        a.action.actionId.localeCompare(b.action.actionId),
    );
  const repairActionIds = new Set(
    candidates
      .filter((c) => c.semanticActionType === "card_state.repair")
      .map((c) => c.actionId),
  );
  if (!routes.some(({ action }) => repairActionIds.has(action.actionId)))
    return [];
  const damage = runnerDamageThreatAssessment(input).flatlineRisk;
  const creditFloor = minimumCreditFloorForPersistentInstall(input);
  const remoteScoreThreat = runnerVisibleRemoteScoreThreat(input);
  const preferredRouteBySource = new Map<string, string>();
  for (const { action, q } of routes) {
    if (!preferredRouteBySource.has(q.sourceCardInstanceId))
      preferredRouteBySource.set(q.sourceCardInstanceId, action.actionId);
  }
  return routes.flatMap(({ action, q }) => {
    if (!repairActionIds.has(action.actionId)) return [];
    const improvement =
      q.restoredIncome.creditedGain - q.currentIncomePerAction;
    const reason =
      preferredRouteBySource.get(q.sourceCardInstanceId) !== action.actionId
        ? "runner_income_repair_alternative_payment_route"
        : improvement <= 0
          ? "runner_income_repair_has_no_current_income_improvement"
          : q.actionsAfterRepair < 1
            ? "runner_income_repair_waits_for_usable_action_capacity"
            : q.creditsAfterRepair < creditFloor
              ? "runner_income_repair_preserves_current_credit_floor"
              : input.playerView.own.tags > 0 ||
                  remoteScoreThreat ||
                  damage.level === "critical" ||
                  damage.level === "confirmed" ||
                  damage.activeDeliverySourceCount > 0 ||
                  input.playerView.own.gripOrHq.length <
                    damage.recommendedHandFloor
                ? "runner_income_repair_defers_to_current_defense"
                : input.playerView.own.agendaPoints >=
                      input.playerView.agendaPointsToWin - 2 ||
                    input.playerView.opponent.agendaPoints >=
                      input.playerView.agendaPointsToWin - 2
                  ? "runner_income_repair_defers_at_matchpoint"
                  : undefined;
    return [
      {
        actionId: action.actionId,
        sourceCardInstanceId: q.sourceCardInstanceId,
        sourceDefinitionId: q.sourceDefinitionId,
        stateVersion: q.stateVersion,
        status: reason ? "deferred" : "restore_income",
        value: Math.max(0, improvement),
        evidenceCode:
          reason ?? "runner_engine_bound_repeatable_income_restoration",
      },
    ];
  });
}

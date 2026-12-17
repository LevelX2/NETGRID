import type { AiDecisionInput } from "@netgrid/shared";
import { boundRunnerHardwareTrashRun } from "../../actions/runner-hardware-trash-run-facts";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { RunnerPressureSignal } from "../../plans/runner-tactical-plan-contracts";
import { visibleWinningArchivesAccess } from "../../runtime/runner-archives-score";

/** The scarce payment is discretionary; only reserve it for a proven
 * immediately convertible last-click opportunity, not a speculation. */
export function prepareHardwareTrashRun(
  input: AiDecisionInput, candidates: readonly ActionSemanticCandidate[],
): RunnerPressureSignal | undefined {
  const view = input.playerView;
  if (view.own.clicks !== 0 ||
    !visibleWinningArchivesAccess(input, view.own.credits) ||
    input.legalActions.some((a) =>
      a.type === "start_run" && a.payload?.serverId === "archives",
    )) return;
  const ids = new Set(candidates.map((c) => c.actionId));
  const options = input.legalActions.flatMap((action) => {
    const bound = boundRunnerHardwareTrashRun(input, action, "bank");
    const clearForts = action.payload?.hardwareTrashRunClearForts;
    if (!ids.has(action.actionId) || !bound?.target || action.costs.length ||
      typeof clearForts !== "string" || !clearForts.split(",").includes("archives"))
      return [];
    return [{ ...bound, target: bound.target }];
  }).sort((a, b) =>
    (a.target.cost ?? a.target.installCost ?? 0) - (b.target.cost ?? b.target.installCost ?? 0) ||
    a.action.actionId.localeCompare(b.action.actionId),
  );
  const chosen = options[0];
  if (!chosen) return;
  return {
    pressureId: "pressure:archives",
    serverId: "archives",
    purpose: "access",
    strategyLineIds: [],
    priorityClass: "P1",
    reachable: true,
    marginalValue: 5_000,
    evidenceCode: "runner_hardware_cost_banks_proven_winning_archives_run",
    routePreparation: "develop_payoff",
    sourceDefinitionIds: [chosen.sourceDefinitionId],
    preparationActionIds: [chosen.action.actionId],
  };
}

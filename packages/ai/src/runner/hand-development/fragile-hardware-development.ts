import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { runnerPreparedCardNeed } from "./hand-development-evaluation";
import type { RunnerDevelopmentSignal } from "./development-types";

/** An immediate installation payment can match ordinary income without assuming
 * the fragile device will remain installed. Admit memory utility only under
 * current memory pressure; future run credit use needs its own native owner. */
export function runnerFragileHardwareDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  if (
    input.side !== "runner" ||
    input.playerView.pendingChoice ||
    input.playerView.run
  )
    return [];
  return input.legalActions.flatMap((action) => {
    if (
      action.type !== "install_card" ||
      !actionMatchesCurrentDecision(input, action) ||
      action.choiceRequirements?.length ||
      action.costs.some((c) =>
        Object.keys(c).some((k) => k !== "credits" && k !== "clicks"),
      )
    )
      return [];
    const card = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === action.source && c.known && c.type === "hardware",
    );
    if (!card?.definitionId) return [];
    const engine = planningCardByDefinitionId(card.definitionId)?.engine;
    const trigger = engine?.lifecycle?.on_other_runner_installation_leaves;
    if (trigger?.effect !== "trash_source" || trigger.visibility !== "public")
      return [];
    const gain = engine!.lifecycle?.on_install?.find(
      (e) => e.kind === "gain_credits",
    );
    const price = actionCreditCost(action);
    const clicks = actionClickCost(action);
    if (
      !gain ||
      gain.recipient !== "controller" ||
      gain.visibility !== "public" ||
      gain.condition ||
      gain.per ||
      gain.amount - price < clicks
    )
      return [];
    const hasMemory =
      engine!.modifiers?.some(
        (m) => m.kind === "memory_units" && m.operation === "increase",
      ) === true &&
      (runnerPreparedCardNeed({ input }, card).currentNeed === "acute" ||
        (input.playerView.own.memoryLimit !== undefined &&
          input.playerView.own.memoryUsed !== undefined &&
          input.playerView.own.memoryUsed >= input.playerView.own.memoryLimit));
    if (!hasMemory && gain.amount - price <= clicks) return [];
    return [
      {
        developmentId: `fragile-hardware:${card.instanceId}`,
        definitionId: card.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "install_fragile_hardware_with_immediate_return",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["install.card"],
        actionIds: [action.actionId],
        priorityClass: "P3",
        value: hasMemory ? 340 : 170,
        evidenceCode: hasMemory
          ? "runner_fragile_hardware_install_cash_and_needed_memory"
          : "runner_fragile_hardware_install_cash",
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}

import { actionCreditCost } from "../../runtime/action-cost";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

export function runnerMurphyRemovalValues(input: AiDecisionInput): Record<string, number> {
  const values: Record<string, number> = {};
  if (input.side !== "runner" || input.playerView.run || input.playerView.pendingChoice)
    return values;
  for (const action of input.legalActions) {
    if (action.payload?.runnerAbility !== "remove_program_murphy_counter" ||
        !actionMatchesCurrentDecision(input, action))
      continue;
    const target = (input.playerView.own.rig ?? []).find((card) =>
      card.known && card.faceup && card.instanceId === action.source && card.controller === "runner",
    );
    const marked = target?.counters?.murphy ?? 0;
    const cost = actionCreditCost(action);
    if (!target || target.definitionId === undefined || marked < 1 ||
        action.payload.murphyCounterCount !== marked || !Number.isSafeInteger(cost) ||
        cost <= 0 || input.playerView.own.credits < cost + 2)
      continue;
    const profile = planningCardByDefinitionId(target.definitionId)?.engine;
    const plannedReturn = profile?.icebreakerAbilities?.some(
      (ability) => ability.kind === "break_subroutine" &&
        ability.onSuccessfulBreak?.some((effect) => effect.kind === "return_source_to_grip"),
    );
    if (plannedReturn || !target.subtypes?.includes("icebreaker")) continue;
    const investment = target.installCost ?? 0;
    if (investment < cost && marked < 2) continue;
    values[action.actionId] = 170 + 25 * Math.min(marked, 3) + 10 * investment;
  }
  return values;
}

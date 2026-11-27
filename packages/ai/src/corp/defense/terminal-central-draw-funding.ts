import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { assessCorpTerminalAgendaDefense } from "./corp-terminal-agenda-defense";

/** Preserve a quoted reserve funded by every remaining action. */
export function corpTerminalCentralDrawFundingHead(
  input: AiDecisionInput,
  draw: CorpGenericDefenseSignal,
  domain: Pick<CorpPlanDomain, "defenseNeeds" | "economyNeeds">,
): string | undefined {
  if (
    draw.phase !== "draw_for_ice" ||
    !draw.urgent ||
    draw.centralPressure !== "terminal" ||
    (draw.serverId !== "hq" && draw.serverId !== "rd")
  ) {
    return undefined;
  }
  const view = input.playerView;
  for (const funding of domain.economyNeeds) {
    if (
      funding.kind !== "parent_funding" ||
      funding.parentPlanModuleId !== "corp.defend_servers" ||
      funding.parentPriorityClass !== "P2" ||
      funding.incrementalDefenseReserve?.serverId !== draw.serverId
    ) {
      continue;
    }
    const route = funding.fundingRouteAssessment;
    const preparation = route?.freeRezPayoutPreparation;
    const action = input.legalActions.find(
      (head) => head.actionId === route?.headActionId,
    );
    if (
      route?.status !== "covered_guaranteed" ||
      route.reliability !== "guaranteed" ||
      !preparation ||
      preparation.stateVersion !== view.stateVersion ||
      preparation.setupClicks !== 0 ||
      preparation.currentPayoutExecutions <= 1 ||
      preparation.currentPayoutExecutions * preparation.payoutClicks !==
        view.own.clicks ||
      view.own.credits + preparation.projectedCurrentCredits <
        funding.incrementalDefenseReserve.targetCredits ||
      !actionMatchesCurrentDecision(input, action) ||
      action.type !== "rez_card" ||
      action.actionId !== preparation.actionId ||
      !funding.actionIds.includes(action.actionId) ||
      !domain.defenseNeeds.some(
        (need) =>
          need.kind === "generic" &&
          need.phase === "fund_rez_reserve" &&
          need.defenseId === funding.parentNeedId &&
          need.serverId === draw.serverId &&
          need.targetIceInstanceId ===
            funding.incrementalDefenseReserve?.iceInstanceId &&
          need.rezReserveNeed?.observedAtStateVersion === view.stateVersion,
      )
    ) {
      continue;
    }

    const defense = assessCorpTerminalAgendaDefense(
      input,
      draw.serverId,
      funding.needId,
    );
    const baseline = defense?.need.baseline;
    if (baseline?.knowledge !== "known") continue;
    const costs = baseline.minimumSatisfyingRezCosts;
    if (
      baseline.minimumSatisfyingRezCost ===
        funding.incrementalDefenseReserve.targetCredits &&
      costs?.length === 1 &&
      costs[0]?.iceInstanceId ===
        funding.incrementalDefenseReserve.iceInstanceId &&
      costs[0]?.credits === funding.incrementalDefenseReserve.targetCredits
    ) {
      return action.actionId;
    }
  }
  return undefined;
}

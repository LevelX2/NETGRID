import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import type { CorpEconomyNeedSignal } from "../corp/economy/economy-types";
import type { CorpCorePlanDomain } from "./corp-core-plan-contracts";
import { planInstanceIdForProposal } from "./plan-instance";
import { hasExactNonNegativeCostProfile } from "../runtime/exact-action-cost-facts";

// Keep IDs in the private witness. A cost profile describes the head only.
export function observeOfferSteps(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
) {
  return candidates.map((c) => {
    const a = input.legalActions.find((a) => a.actionId === c.actionId);
    if (
      !a ||
      a.side !== "corp" ||
      a.timingPoint !== input.playerView.timingPoint ||
      a.expiresAtStateVersion !== input.playerView.stateVersion
    )
      throw Error("corp_offers:step_binding");
    return {
      actionId: a.actionId,
      version: a.expiresAtStateVersion,
      type: a.type,
      source: a.source,
      fort: typeof a.payload?.serverId === "string" ? a.payload.serverId : null,
      placement: a.payload?.placement === "ice" ? ("ice" as const) : null,
      cost: hasExactNonNegativeCostProfile(c)
        ? {
            credits: c.costProfile.creditCost!,
            clicks: c.costProfile.clickCost!,
          }
        : null,
    };
  });
}

export type FundingSources = Pick<
  CorpCorePlanDomain,
  "scoreProjects" | "defenseNeeds" | "remoteProjects"
>;

export function observeIncome(
  needs: readonly CorpEconomyNeedSignal[],
  sources: FundingSources,
) {
  return needs.map((n) => {
    const parent = n.kind === "parent_funding" ? n : undefined;
    if (
      parent &&
      !(
        parent.parentPlanModuleId &&
        parent.parentPlanInstanceId &&
        parent.parentNeedId
      )
    )
      throw Error("corp_offers:funding_parent");
    const moduleId = parent?.parentPlanModuleId;
    const score =
      moduleId === "corp.score_agenda"
        ? sources.scoreProjects.find(
            (s) =>
              planInstanceIdForProposal({
                moduleId,
                dedupeKey: s.projectId,
              }) === parent?.parentPlanInstanceId,
          )
        : undefined;
    const defense =
      moduleId === "corp.defend_servers"
        ? sources.defenseNeeds.find((s) => s.defenseId === parent?.parentNeedId)
        : undefined;
    const remote =
      moduleId === "corp.establish_scoring_remote"
        ? sources.remoteProjects.find(
            (s) =>
              s.need?.needId === parent?.parentNeedId &&
              planInstanceIdForProposal({
                moduleId,
                dedupeKey: s.projectId,
              }) === parent?.parentPlanInstanceId,
          )
        : undefined;
    if (
      (moduleId === "corp.score_agenda" && !score) ||
      (moduleId === "corp.defend_servers" && !defense) ||
      (moduleId === "corp.establish_scoring_remote" && !remote)
    )
      throw Error("corp_offers:funding_source");
    return {
      fort: score?.serverId ?? defense?.serverId ?? remote?.serverId ?? null,
      agenda: score?.agendaInstanceId ?? null,
      id: n.needId,
      kind: n.kind,
      actions: [...n.actionIds],
      parent: parent
        ? {
            module: parent.parentPlanModuleId!,
            plan: parent.parentPlanInstanceId!,
            need: parent.parentNeedId!,
          }
        : null,
      deadline:
        parent?.scoreFundingMilestone?.deadline ??
        (n.kind === "develop_liquidity" ||
        (n.kind === "reserve" && n.mandatoryCreditObligation)
          ? ("current_turn" as const)
          : null),
      gap:
        "gap" in n
          ? n.gap
          : n.kind === "prepare_immediate_operation"
            ? n.threshold.fundingGap
            : null,
      target:
        "targetCredits" in n
          ? n.targetCredits
          : n.kind === "prepare_immediate_operation"
            ? n.threshold.operationCreditCost
            : (parent?.scoreFundingMilestone?.targetCredits ??
              parent?.incrementalDefenseReserve?.targetCredits ??
              null),
      restricted: !!parent?.restrictedCreditFunding,
      gain:
        n.kind === "develop_liquidity"
          ? n.projectedCreditGain
          : n.kind === "convert_immediate_operation" ||
              n.kind === "convert_visible_card_payout"
            ? n.conversion.netLiquidCreditGain
            : null,
      phase: n.kind === "develop_campaign" ? n.phase : null,
    };
  });
}

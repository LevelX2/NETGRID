import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import type { CorpEconomyNeedSignal } from "../corp/economy/economy-types";
import type { CorpCorePlanDomain } from "./corp-core-plan-contracts";
import { planInstanceIdForProposal } from "./plan-instance";
import { hasExactNonNegativeCostProfile } from "../runtime/exact-action-cost-facts";
import { sanitizeCorpScoreDevelopmentQuote } from "../corp/score/score-development-quote";

// Inspect the exact first install. This quote includes all uninterrupted
// advances and any on-score changes. A conditional continuation is not a win.
function installationWindow(a: AiDecisionInput["legalActions"][number]) {
  if (a.type !== "install_card" || a.payload?.placement !== "root") return null;
  const q = sanitizeCorpScoreDevelopmentQuote(a);
  if (!q?.complete) return null;
  return {
    outcome: q.outcome.kind,
    clicks: q.before.clicks - q.after.clicks,
    advances: q.steps.filter((s) => s === "advance_agenda").length,
    creditsBefore: q.before.liquidCredits,
    creditsAfter: q.after.liquidCredits,
    remaining:
      q.outcome.kind === "conditional_next_corp_turn"
        ? q.outcome.advancementRemaining
        : null,
    minimumOpeningCredits:
      q.outcome.kind === "conditional_next_corp_turn"
        ? q.outcome.minimumOpeningCredits
        : null,
    mandatoryDrawCount:
      q.outcome.kind === "conditional_next_corp_turn"
        ? q.outcome.mandatoryDrawCount
        : null,
  };
}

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
      installation: installationWindow(a),
      ...(c.semanticActionType === "economy.gain_credit" &&
      (a.type === "play_operation" || a.type === "activated_card_ability")
        ? {
            conversion: {
              gross: c.economyProjection?.grossLiquidCreditGain ?? null,
              net: c.economyProjection?.netLiquidCreditGain ?? null,
              timing: c.economyProjection?.timing ?? null,
              reliability: c.economyProjection?.reliability ?? null,
              restriction: c.economyProjection?.creditRestriction ?? null,
            },
          }
        : {}),
      type: a.type,
      source: a.source,
      definition: c.sourceDefinitionId,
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
> & { drawExclusions: ReadonlyMap<string, string> | undefined };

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
    const draw = sources.drawExclusions?.get(n.needId);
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
    if (
      draw &&
      (!score ||
        !sources.defenseNeeds.some(
          (s) =>
            s.kind === "score_protection_draw" &&
            s.defenseId === draw &&
            s.parentProjectId === score.projectId &&
            s.parentNeedId === score.protectionNeed?.needId,
        ))
    )
      throw Error("corp_offers:draw_comparison_binding");
    return {
      ...(n.kind === "reserve" && n.mandatoryCreditObligation
        ? { obligation: { ...n.mandatoryCreditObligation } }
        : {}),
      competingDraw: draw ?? null,
      fort: score?.serverId ?? defense?.serverId ?? remote?.serverId ?? null,
      reserveIce: parent?.incrementalDefenseReserve?.iceInstanceId ?? null,
      residual: n.kind === "develop_liquidity" && !!n.residualCapacityOnly,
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
      ...(n.kind === "develop_campaign"
        ? {
            campaign: {
              cadence: n.cadence.kind,
              source: n.sourceInstanceId,
              definition: n.sourceDefinitionId,
              ...(n.liquidation && {
                sale: {
                  credits: n.liquidation.conditionalCredits,
                  clicks: n.liquidation.saleClicks,
                  available: n.liquidation.eligibleLayers,
                },
              }),
              ...n.payback,
            },
          }
        : {}),
      phase: n.kind === "develop_campaign" ? n.phase : null,
    };
  });
}

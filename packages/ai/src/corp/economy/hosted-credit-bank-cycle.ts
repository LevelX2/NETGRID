import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { settleCorpCreditGainDebt } from "@netgrid/engine";
import {
  compactPlanInstanceId,
  CORP_DEFENSE_PORTFOLIO,
} from "../../plans/compact-plan-identity";
import { isRemoteServerId } from "@netgrid/shared";
import type { CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { corpFundedDefenseContinuationWindow } from "../defense/corp-funded-continuation-window";
import { corpIceInstallHasCurrentCompleteRezQuote } from "../defense/ice-install-facts";
import {
  isCanonicalCapabilityId,
  type AiDecisionInput,
  type CorpHostedCreditBankCycleQuote,
} from "@netgrid/shared";
import { parseCanonicalCapabilityId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import type {
  CorpEconomyDevelopmentSignal,
  CorpEconomyParentFundingSignal,
} from "./economy-types";

const defensePortfolioId = compactPlanInstanceId(CORP_DEFENSE_PORTFOLIO);

const bankCycleQuoteKey = Symbol("corp hosted bank cycle quotes");

export function currentCorpHostedBankCycleQuotes(
  input: AiDecisionInput,
): readonly CorpHostedCreditBankCycleQuote[] {
  return decisionDerivedValue(input, bankCycleQuoteKey, () =>
    readCorpHostedBankCycleQuotes(input),
  );
}

function readCorpHostedBankCycleQuotes(
  input: AiDecisionInput,
): CorpHostedCreditBankCycleQuote[] {
  return input.legalActions.flatMap((action) => {
    const encoded = action.payload?.hostedCreditBankCycleQuoteJson;
    if (encoded === undefined) return [];
    const fail = (): never => {
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((a) => a.type),
        unresolvedActionIds: [action.actionId],
        owner: "plan_module",
        removalCondition:
          "Provide a complete current Engine bank-cycle quote bound to the owning Corp source, exact head and remaining normal action capacity.",
      });
    };
    if (typeof encoded !== "string") return fail();
    let q: CorpHostedCreditBankCycleQuote;
    try {
      q = JSON.parse(encoded);
    } catch {
      return fail();
    }
    const server = input.playerView.servers.find(
      (s) => s.id === q?.sourceServerId,
    );
    const card = visibleInstalledRoot(server).find(
      (c) => c.instanceId === q?.sourceCardInstanceId,
    );
    const debt = input.playerView.own.corpCreditGainDebt ?? 0;
    const numbers = q && [
      q.stateVersion,
      q.currentCredits,
      q.currentClicks,
      q.currentHostedCredits,
      q.setupCreditCost,
      q.loadCredits,
      q.loadExecutions,
      q.totalClickCost,
      q.cashoutCredits,
      q.netLiquidCreditGain,
      q.baselineLiquidCreditGain,
      q.extraLiquidCredits,
    ];
    if (
      !q ||
      q.schemaVersion !== "corp-hosted-credit-bank-cycle-quote-v1" ||
      input.side !== "corp" ||
      !actionMatchesCurrentDecision(input, action) ||
      input.playerView.timingPoint !== "corp_action.main" ||
      input.playerView.run ||
      !numbers?.every((n) => Number.isSafeInteger(n) && n >= 0) ||
      q.actionId !== action.actionId ||
      q.sourceCardInstanceId !== action.source ||
      q.stateVersion !== input.playerView.stateVersion ||
      q.currentCredits !== input.playerView.own.credits ||
      q.currentClicks !== input.playerView.own.clicks ||
      q.currentClicks < 2 ||
      q.currentClicks > 3 ||
      q.totalClickCost !== q.currentClicks ||
      q.loadExecutions !== q.currentClicks - 1 ||
      q.loadCredits <= 1 ||
      q.cashoutCredits !==
        q.currentHostedCredits + q.loadExecutions * q.loadCredits ||
      q.netLiquidCreditGain !==
        settleCorpCreditGainDebt(q.cashoutCredits, debt).poolGain -
          q.setupCreditCost ||
      q.baselineLiquidCreditGain !==
        settleCorpCreditGainDebt(
          q.currentHostedCredits > 0
            ? q.currentHostedCredits + q.currentClicks - 1
            : q.currentClicks,
          debt,
        ).poolGain ||
      q.extraLiquidCredits !==
        q.netLiquidCreditGain - q.baselineLiquidCreditGain ||
      q.extraLiquidCredits <= 0 ||
      card?.known !== true ||
      card.owner !== "corp" ||
      card.controller !== "corp" ||
      card.definitionId !== q.sourceDefinitionId ||
      !isRemoteServerId(server?.id) ||
      q.currentHostedCredits !== (card.counters?.bit ?? 0) ||
      !isCanonicalCapabilityId(q.loadAbilityId) ||
      !isCanonicalCapabilityId(q.cashoutAbilityId) ||
      q.loadAbilityId === q.cashoutAbilityId ||
      (q.headKind === "rez"
        ? card.rezzed ||
          action.type !== "rez_card" ||
          action.payload?.rootRez !== true
        : q.headKind !== "load" ||
          !card.rezzed ||
          action.type !== "activated_card_ability" ||
          action.abilityRef?.sourceAbilityId !== q.loadAbilityId ||
          action.abilityRef.sourceCardInstanceId !== q.sourceCardInstanceId)
    )
      return fail();
    try {
      if (
        parseCanonicalCapabilityId(q.loadAbilityId).cardDefinitionId !==
          q.sourceDefinitionId ||
        parseCanonicalCapabilityId(q.cashoutAbilityId).cardDefinitionId !==
          q.sourceDefinitionId
      )
        return fail();
    } catch {
      return fail();
    }
    if (
      action.costs.some((cost) =>
        Object.entries(cost).some(
          ([key, value]) =>
            (key !== "credits" && key !== "clicks") ||
            !Number.isSafeInteger(value) ||
            Number(value) < 0,
        ),
      ) ||
      q.setupCreditCost !==
        action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0) ||
      action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0) !==
        (q.headKind === "rez" ? 0 : 1) ||
      q.currentCredits < q.setupCreditCost ||
      (q.headKind === "load" && q.setupCreditCost !== 0)
    )
      return fail();
    return [q];
  });
}

export type CorpHostedBankFundingWindowContext = Pick<
  CorpCorePlanDomain,
  "centralDefenseAllocation" | "scoreProjects" | "remoteProjects"
> &
  Pick<CorpPlanDomain, "ambushes" | "punishCampaigns">;

/** A long-term installation's funding child may improve its current progress
 * without pretending to finish that installation. Every earlier basic/payout
 * prefix is checked by Defense for an actual funded continuation. */
function admitsIncrementalInstallFunding(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  signal: CorpEconomyParentFundingSignal,
  context: CorpHostedBankFundingWindowContext | undefined,
  q: CorpHostedCreditBankCycleQuote,
): boolean {
  const reserve = signal.incrementalDefenseReserve;
  if (
    !context ||
    !reserve ||
    signal.parentPlanModuleId !== CORP_DEFENSE_PORTFOLIO.moduleId ||
    signal.parentPlanInstanceId !== defensePortfolioId ||
    signal.immediateDefenseConversion !== true ||
    reserve.targetCredits !== input.playerView.own.credits + signal.gap ||
    reserve.targetCredits <= q.currentCredits + q.baselineLiquidCreditGain ||
    q.headKind !== "load" ||
    context.scoreProjects.some((p) => p.feasible) ||
    input.playerView.own.gripOrHq.some((c) => c.known && c.type === "agenda") ||
    input.playerView.servers.some(
      (s) =>
        isRemoteServerId(s.id) &&
        visibleInstalledRoot(s).some((c) => c.known && c.type === "agenda"),
    ) ||
    context.ambushes.some((p) => p.actionIds.length > 0) ||
    context.punishCampaigns.some((p) => p.feasible) ||
    input.legalActions.some(
      (a) => a.type === "score_agenda" || a.type === "advance_card",
    )
  )
    return false;
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === reserve.iceInstanceId &&
      a.payload?.placement === "ice" &&
      a.payload.serverId === reserve.serverId &&
      signal.parentNeedId ===
        "install:" + reserve.serverId + ":" + a.actionId &&
      actionMatchesCurrentDecision(input, a),
  );
  if (
    !install ||
    !input.playerView.own.gripOrHq.some(
      (c) => c.instanceId === install.source && c.known,
    ) ||
    !corpIceInstallHasCurrentCompleteRezQuote(
      input,
      install,
      install.source,
      reserve.serverId,
    )
  )
    return false;
  for (let basicActions = 1; basicActions < q.totalClickCost; basicActions++) {
    const payout = settleCorpCreditGainDebt(
      q.currentHostedCredits > 0
        ? q.currentHostedCredits + basicActions - 1
        : basicActions,
      input.playerView.own.corpCreditGainDebt ?? 0,
    );
    const available = {
      credits: q.currentCredits + payout.poolGain,
      corpCreditGainDebt: payout.remainingDebt,
      clicks: q.currentClicks - basicActions,
    };
    const window = corpFundedDefenseContinuationWindow({
      input,
      candidates,
      centralAllocation: context.centralDefenseAllocation,
      remoteProjects: context.remoteProjects,
      scoreProjects: context.scoreProjects,
      available,
    });
    if (window.actionIds.length || window.unknown.length) return false;
  }
  return true;
}

/** A multi-turn Score or exact current installed-ICE reserve funding child
 * can improve its rest-turn credit route.
 * An earlier available conversion or another income source retains its route.
 */
export function corpHostedBankCycleForParentFunding(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  signal: CorpEconomyParentFundingSignal,
  fundingContext?: CorpHostedBankFundingWindowContext,
): CorpHostedCreditBankCycleQuote | undefined {
  const scoreFunding =
    signal.parentPlanModuleId === "corp.score_agenda" &&
    signal.scoreFundingMilestone?.deadline === "multi_turn" &&
    signal.gap >= input.playerView.own.clicks;
  const installedDefenseFunding =
    signal.parentPlanModuleId === CORP_DEFENSE_PORTFOLIO.moduleId &&
    signal.parentPlanInstanceId === defensePortfolioId &&
    signal.incrementalDefenseReserve !== undefined &&
    signal.incrementalDefenseReserve.targetCredits ===
      input.playerView.own.credits + signal.gap &&
    input.playerView.servers
      .find(
        (server) => server.id === signal.incrementalDefenseReserve!.serverId,
      )
      ?.ice.some(
        (ice) =>
          ice.instanceId === signal.incrementalDefenseReserve!.iceInstanceId &&
          !ice.rezzed &&
          ice.effectiveRezCostQuote?.context === "installed" &&
          ice.effectiveRezCostQuote.complete === true &&
          ice.effectiveRezCostQuote.expiresAtStateVersion ===
            input.playerView.stateVersion,
      ) === true;
  if (
    (!scoreFunding && !installedDefenseFunding && !fundingContext) ||
    signal.restrictedCreditFunding ||
    signal.restrictedCreditPreparations?.length
  )
    return undefined;
  return currentCorpHostedBankCycleQuotes(input)
    .filter(
      (q) =>
        candidates.some((c) => c.actionId === q.actionId) &&
        candidates
          .filter(
            (c) =>
              c.economyProjection?.kind === "immediate_liquid" &&
              (c.economyProjection.netLiquidCreditGain ?? 0) > 0,
          )
          .every(
            (c) =>
              c.actionType === "gain_credit" ||
              (c.sourceCardInstanceId === q.sourceCardInstanceId &&
                c.abilityId === q.cashoutAbilityId),
          ) &&
        ((installedDefenseFunding &&
          q.currentCredits + q.netLiquidCreditGain >=
            signal.incrementalDefenseReserve!.targetCredits &&
          !input.legalActions.some((a) => a.type === "score_agenda")) ||
          (scoreFunding &&
            q.currentHostedCredits < signal.gap &&
            q.totalClickCost <= signal.gap) ||
          admitsIncrementalInstallFunding(
            input,
            candidates,
            signal,
            fundingContext,
            q,
          )),
    )
    .sort(
      (a, b) =>
        b.netLiquidCreditGain - a.netLiquidCreditGain ||
        a.actionId.localeCompare(b.actionId),
    )[0];
}

export function corpHostedBankCycleDevelopment(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpEconomyDevelopmentSignal[] {
  return currentCorpHostedBankCycleQuotes(input).flatMap((q) => {
    const hint = AI_HINTS_BY_CARD.get(q.sourceDefinitionId);
    if (
      hint?.quality?.hintReviewed !== true ||
      hint.quality.strategyCovered !== true ||
      hint.quality.needsHumanReview === true ||
      !hint.planRoles?.includes("remote_asset_economy") ||
      !candidates.some((c) => c.actionId === q.actionId)
    )
      return [];
    return [
      {
        kind: "develop_campaign",
        needId: `economy-hosted-bank-cycle:${q.sourceCardInstanceId}:${q.headKind}`,
        sourceInstanceId: q.sourceCardInstanceId,
        sourceDefinitionId: q.sourceDefinitionId,
        phase: q.headKind,
        actionIds: [q.actionId],
        hostedCreditBankCycle: q,
        cadence: {
          kind: "hosted_credit_bank_cycle",
          maximumSetupExecutions: 1,
        },
        payback: {
          projectedCredits: q.cashoutCredits,
          setupCreditCost: q.setupCreditCost,
          projectedNetCredits: q.netLiquidCreditGain - q.totalClickCost,
          horizonTurns: 0,
          projectedOpportunityCostCredits: q.totalClickCost,
        },
        completion: {
          kind: "source_phase_reached",
          expectedState:
            q.headKind === "rez" ? "installed_rezzed" : "hosted_credits_added",
        },
        urgentForScore: false,
        evidenceCode: "corp_engine_quoted_same_turn_hosted_bank_cycle",
      },
    ];
  });
}

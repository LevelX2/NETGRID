import { ambushFundingNeedId } from "../ambush/ambush-install-facts";
import { corpTacticalPlanDomain } from "../../plans/corp-tactical-module-support";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { domain } from "../../plans/corp-core-module-support";
import { CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";
import { uncoveredFundingRouteId } from "../../plans/funding-route";
import {
  corpGeneralCredits,
  currentCorpCreditObligation,
} from "../../plans/corp-credit-obligation";
import { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import {
  corpGenericDefensePriorityClass,
  genericDefenseFundingRequirement,
  genericDefenseFundingRequirementIsCurrent,
} from "../../plans/corp-defense-funding-contract";
import { corpScorePriorityClass } from "../score/corp-score-priority";
import { CORP_DEFENSE_PORTFOLIO } from "../../plans/compact-plan-identity";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import { corpRestrictedRezPreparationCandidates } from "../../runtime/corp-restricted-credit-reserve";
import {
  economyCandidates,
  immediateCorpLiquidCreditGain,
} from "./economy-routes";
import { punishCampaignPriority } from "../punish/punish-priority";
import type {
  CorpEconomyDevelopmentSignal,
  CorpEconomyNeedSignal,
  CorpEconomyParentFundingSignal,
} from "./economy-types";
import { corpHostedBankCycleForParentFunding } from "./hosted-credit-bank-cycle";
import { corpFreeRezPayoutPreparation } from "./free-rez-payout-preparation";

type FundingDomain = CorpCorePlanDomain &
  Partial<Pick<CorpPlanDomain, "ambushes" | "punishCampaigns" | "virusPressure">>;
type FundingFacts = {
  context: PlanSchedulerContext;
  currentDomain: FundingDomain;
  liquid: ReadonlySet<string>;
};

export function validatedEconomyNeeds(
  context: PlanSchedulerContext,
): CorpCorePlanDomain {
  const currentDomain: FundingDomain = domain(context);
  const fail = (
    removalCondition: string,
    signal?: CorpEconomyParentFundingSignal,
  ): never => {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: context.input.side,
      stateVersion: context.input.playerView.stateVersion,
      timingPoint: context.input.playerView.timingPoint,
      legalActionTypes: context.input.legalActions.map((action) => action.type),
      ...(signal && { unresolvedActionIds: signal.actionIds }),
      owner: "plan_module",
      removalCondition,
    });
  };
  let facts: FundingFacts | undefined;
  for (const signal of currentDomain.economyNeeds) {
    if (signal.kind === "reserve" && invalidObligation(context, signal))
      fail(
        "Bind mandatory P1 credit funding to the current Engine obligation and guaranteed liquid funding actions.",
      );
    if (signal.kind !== "parent_funding") continue;
    facts ??= {
      context,
      currentDomain,
      liquid: new Set(
        context.actionCandidates
          .filter((c) => immediateCorpLiquidCreditGain(c) > 0)
          .map((c) => c.actionId),
      ),
    };
    if (invalidScoreParent(facts, signal))
      fail(
        `Bind score funding need ${signal.needId} to its exact score parent, inherited P1-P4 priority class, matching evidence and current liquid-credit actions.`,
        signal,
      );
    if (invalidAmbushParent(facts, signal))
      fail(
        `Bind Ambush funding need ${signal.needId} to its exact visible Ambush root, inherited phase priority, current quoted funding gap and liquid-credit actions.`,
        signal,
      );
    if (signal.parentPlanModuleId === "corp.respond_to_virus_pressure") {
      const parent = currentDomain.virusPressure?.find(
        (v) => v.fundingNeedId === signal.needId,
      );
      if (
        !parent ||
        !parent.drawRoute ||
        parent.stateVersion !== context.input.playerView.stateVersion ||
        signal.parentNeedId !== parent.fundingNeedId ||
        signal.parentPlanInstanceId !==
          planInstanceIdForProposal({
            moduleId: signal.parentPlanModuleId,
            dedupeKey: parent.pressureId,
          }) ||
        signal.parentPriorityClass !== "P2" ||
        signal.gap !== parent.drawRoute.fundingClicks ||
        signal.actionIds.length !== 1 ||
        signal.actionIds[0] !== parent.actionId ||
        !facts.liquid.has(parent.actionId)
      )
        fail(
          "Bind virus funding to the current source, exact shortfall and certified income action.",
          signal,
        );
    }
    if (invalidPunishParent(facts, signal))
      fail(
        `Bind punish funding need ${signal.needId} to the exact complete current quoted campaign route, inherited parent priority, same-turn funding horizon and current liquid-credit action.`,
        signal,
      );
    if (invalidDefenseParent(facts, signal))
      fail(
        `Bind defense funding need ${signal.needId} to the exact corp.defend_servers parent, its funding-only child route, inherited priority, matching evidence and current liquid-credit actions.`,
        signal,
      );
  }
  return currentDomain;
}

function invalidObligation(
  context: PlanSchedulerContext,
  signal: Extract<CorpEconomyNeedSignal, { kind: "reserve" }>,
) {
  if (signal.priorityClass !== "P1" && !signal.mandatoryCreditObligation)
    return false;
  const requiredCredits = currentCorpCreditObligation(context.input);
  return (
    signal.priorityClass !== "P1" ||
    requiredCredits === undefined ||
    signal.mandatoryCreditObligation?.creditsDue !== requiredCredits ||
    signal.mandatoryCreditObligation.stateVersion !==
      context.input.playerView.stateVersion ||
    signal.targetCredits !== requiredCredits ||
    signal.gap !==
      requiredCredits - corpGeneralCredits(context.input.playerView.own) ||
    signal.gap <= 0 ||
    signal.actionIds.some(
      (id) =>
        !context.actionCandidates.some(
          (candidate) =>
            candidate.actionId === id &&
            immediateCorpLiquidCreditGain(candidate) > 0 &&
            candidate.economyProjection?.reliability === "guaranteed",
        ),
    )
  );
}

function validRouteBinding(
  signal: CorpEconomyParentFundingSignal,
  actions: ReadonlySet<string>,
) {
  if (signal.actionIds.length)
    return signal.actionIds.every((id) => actions.has(id));
  const route = signal.fundingRouteAssessment;
  return (
    (route?.status === "uncovered" || route?.status === "search_incomplete") &&
    route.headActionId === undefined
  );
}

function invalidScoreParent(
  facts: FundingFacts,
  signal: CorpEconomyParentFundingSignal,
) {
  const { currentDomain } = facts;
  const scoreFundingNeed = signal.needId.startsWith("score-support:");
  const scoreParentBound = signal.parentPlanModuleId === "corp.score_agenda";
  const scorePriorityDelegated = signal.delegatedPriorityClass !== undefined;
  if (!scoreFundingNeed && !scoreParentBound && !scorePriorityDelegated)
    return false;
  const projectId = signal.needId.slice("score-support:".length);
  const parentProject = currentDomain.scoreProjects.find(
    (project) => project.projectId === projectId,
  );
  const expectedParent = parentProject
    ? planInstanceIdForProposal({
        moduleId: "corp.score_agenda",
        dedupeKey: parentProject.projectId,
      })
    : undefined;
  const expectedMilestone = parentProject?.fundingMilestone;
  const hasMilestoneContract =
    expectedMilestone !== undefined ||
    signal.scoreFundingMilestone !== undefined;
  const actions = currentParentFundingActions(facts, signal);
  return (
    !parentProject ||
    signal.parentPlanInstanceId !== expectedParent ||
    signal.parentNeedId !== signal.needId ||
    !scorePriorityDelegated ||
    signal.delegatedPriorityClass !== corpScorePriorityClass(parentProject) ||
    (hasMilestoneContract &&
      (!expectedMilestone ||
        signal.scoreFundingMilestone?.kind !== "score_credit_milestone" ||
        signal.scoreFundingMilestone.targetCredits !==
          expectedMilestone.targetCredits ||
        signal.scoreFundingMilestone.observedCredits !==
          expectedMilestone.observedCredits ||
        signal.scoreFundingMilestone.remainingGap !==
          expectedMilestone.remainingGap ||
        signal.scoreFundingMilestone.priorityClass !==
          expectedMilestone.priorityClass ||
        signal.gap !== expectedMilestone.remainingGap)) ||
    signal.evidenceCode !== parentProject.evidenceCode ||
    !actions ||
    !validRouteBinding(signal, actions)
  );
}

function invalidAmbushParent(
  { context, currentDomain, liquid }: FundingFacts,
  signal: CorpEconomyParentFundingSignal,
) {
  const ambushFundingShape =
    signal.needId.startsWith("ambush-funding:") ||
    signal.parentPlanModuleId === "corp.ambush_and_bluff";
  if (!ambushFundingShape) return false;
  const defenseFunding = signal.needId.startsWith("ambush-defense-funding:");

  const ambush = currentDomain.ambushes?.find(
    (candidate) =>
      (candidate.phase === "install" ||
        (defenseFunding && candidate.phase === "recycle_rd")) &&
      ambushFundingNeedId(candidate) === signal.needId,
  );
  const expectedParent = ambush
    ? planInstanceIdForProposal({
        moduleId: "corp.ambush_and_bluff",
        dedupeKey: ambush.ambushId,
      })
    : undefined;
  return (
    !ambush ||
    (defenseFunding
      ? ambush.defenseNeed?.fundingGap
      : ambush.installRoute?.fundingGap) !== signal.gap ||
    (defenseFunding &&
      (ambush.defenseNeed?.observedAtStateVersion !==
        context.input.playerView.stateVersion ||
        ambush.defenseNeed.sourceInstanceId !== ambush.sourceInstanceId ||
        context.input.playerView.run !== undefined)) ||
    signal.parentPlanInstanceId !== expectedParent ||
    signal.parentNeedId !== signal.needId ||
    signal.delegatedPriorityClass !== undefined ||
    signal.parentPriorityClass !== (ambush.phase === "install" ? "P5" : "P4") ||
    signal.evidenceCode !== ambush.evidenceCode ||
    !validRouteBinding(signal, liquid)
  );
}

function invalidPunishParent(
  { currentDomain, liquid }: FundingFacts,
  signal: CorpEconomyParentFundingSignal,
) {
  if (!signal.needId.startsWith("punish-funding:")) return false;
  const campaign = currentDomain.punishCampaigns?.find(
    (candidate) =>
      candidate.routeContract?.quoteStatus === "complete" &&
      candidate.routeContract.horizon === "fund" &&
      candidate.routeContract.fundingNeedId === signal.needId,
  );
  const expectedParent = campaign
    ? planInstanceIdForProposal({
        moduleId: "corp.punish_campaign",
        dedupeKey: campaign.campaignId,
      })
    : undefined;
  return (
    !campaign ||
    signal.parentPlanInstanceId !== expectedParent ||
    signal.parentNeedId !== signal.needId ||
    signal.gap !== campaign.routeContract?.fundingGap ||
    signal.evidenceCode !== campaign.evidenceCode ||
    signal.delegatedPriorityClass !== undefined ||
    signal.parentPriorityClass !== punishCampaignPriority(campaign) ||
    signal.actionIds.length === 0 ||
    signal.actionIds.some(
      (actionId) =>
        !campaign.routeContract?.fundingActionIds.includes(actionId) ||
        !liquid.has(actionId),
    )
  );
}

function invalidDefenseParent(
  facts: FundingFacts,
  signal: CorpEconomyParentFundingSignal,
) {
  const isDefenseFundingShape =
    signal.needId.startsWith("defense-reserve:") ||
    signal.immediateDefenseConversion === true ||
    signal.incrementalDefenseReserve !== undefined ||
    signal.parentPlanModuleId === "corp.defend_servers";
  if (!isDefenseFundingShape) return false;
  const { context, currentDomain } = facts;
  const expectedDefenseParent = planInstanceIdForProposal(
    CORP_DEFENSE_PORTFOLIO,
  );
  const parentNeed = currentDomain.defenseNeeds.find(
    (need): need is CorpGenericDefenseSignal =>
      need.kind === "generic" && need.defenseId === signal.parentNeedId,
  );
  if (signal.restrictedCreditFunding || parentNeed?.restrictedRezFunding) {
    const quotes = parentNeed?.restrictedRezFunding?.quotes;
    return (
      !parentNeed ||
      !quotes?.length ||
      signal.needId !== `defense-restricted-funding:${parentNeed.defenseId}` ||
      signal.parentPlanInstanceId !== expectedDefenseParent ||
      signal.parentPriorityClass !==
        corpGenericDefensePriorityClass([parentNeed]) ||
      signal.evidenceCode !== parentNeed.evidenceCode ||
      signal.gap !== parentNeed.restrictedRezFunding?.gap ||
      signal.immediateDefenseConversion !== true ||
      signal.incrementalDefenseReserve !== undefined ||
      JSON.stringify(signal.restrictedCreditFunding) !==
        JSON.stringify(quotes) ||
      JSON.stringify(signal.actionIds) !==
        JSON.stringify(quotes.map((quote) => quote.request.payoutActionId)) ||
      quotes.some(
        (quote) =>
          !(context.input.corpRestrictedCreditRouteQuotes ?? []).some(
            (current) => JSON.stringify(current) === JSON.stringify(quote),
          ),
      ) ||
      economyCandidates(context, signal).length === 0
    );
  }
  const validFundingActions = currentParentFundingActions(facts, signal);
  if (!validFundingActions) return true;
  const requirement = parentNeed
    ? genericDefenseFundingRequirement(
        parentNeed,
        context.input.playerView.own.credits,
      )
    : undefined;
  const expectedPreparations =
    parentNeed?.rezReserveNeed && parentNeed.targetIceInstanceId
      ? corpRestrictedRezPreparationCandidates(
          context.input,
          context.actionCandidates,
          {
            targetIceInstanceId: parentNeed.targetIceInstanceId,
            targetServerId: parentNeed.serverId,
            requiredRezCredits: parentNeed.rezReserveNeed.requiredCredits,
          },
        )
      : [];
  if (
    JSON.stringify(signal.restrictedCreditPreparations ?? []) !==
    JSON.stringify(expectedPreparations)
  )
    return true;
  // A real reserve can stay open when the last available gain would only
  // service debt. Keep the assessed need blocked, with no executable route.
  const route = signal.fundingRouteAssessment;
  const blocked =
    signal.parentPlanModuleId === "corp.defend_servers" &&
    (route?.status === "uncovered" || route?.status === "search_incomplete") &&
    route.routeId === uncoveredFundingRouteId(signal.needId) &&
    route.reliability === "contingent" &&
    route.headActionId === undefined &&
    route.fundingProgress?.projectedCredits ===
      context.input.playerView.own.credits &&
    route.fundingProgress.targetCredits === requirement?.targetCredits &&
    !route.hostedCreditBankCycle &&
    !route.freeRezPayoutPreparation &&
    !route.currentTurnDefenseFunding &&
    expectedPreparations.length === 0;
  const exactNeedId = requirement
    ? `defense-reserve:${parentNeed!.serverId}:${requirement.iceInstanceId}`
    : undefined;
  return (
    signal.needId !== exactNeedId ||
    signal.immediateDefenseConversion !== true ||
    signal.parentPlanInstanceId !== expectedDefenseParent ||
    !parentNeed ||
    !requirement ||
    !genericDefenseFundingRequirementIsCurrent(
      context,
      parentNeed,
      requirement,
    ) ||
    signal.gap !== requirement.gap ||
    signal.parentPriorityClass !==
      corpGenericDefensePriorityClass([parentNeed]) ||
    signal.evidenceCode !== parentNeed.evidenceCode ||
    signal.incrementalDefenseReserve?.targetCredits !==
      requirement.targetCredits ||
    signal.incrementalDefenseReserve?.serverId !== parentNeed.serverId ||
    signal.incrementalDefenseReserve?.iceInstanceId !==
      requirement.iceInstanceId ||
    (signal.actionIds.length === 0 && !blocked) ||
    signal.actionIds.some(
      (actionId) =>
        !validFundingActions.has(actionId) &&
        !expectedPreparations.some((p) => p.actionId === actionId),
    )
  );
}

// Bank and rez offers belong only to their requesting parent.
function currentParentFundingActions(
  { context, currentDomain, liquid }: FundingFacts,
  signal: CorpEconomyParentFundingSignal,
): ReadonlySet<string> | undefined {
  const { hostedCreditBankCycle, freeRezPayoutPreparation } =
    signal.fundingRouteAssessment ?? {};
  if (!hostedCreditBankCycle && !freeRezPayoutPreparation) return liquid;
  const validFundingActions = new Set(liquid);
  if (hostedCreditBankCycle) {
    const current = corpHostedBankCycleForParentFunding(
      context.input,
      context.actionCandidates,
      signal,
      signal.incrementalDefenseReserve
        ? corpTacticalPlanDomain<CorpPlanDomain>(context)
        : undefined,
    );
    if (
      current &&
      JSON.stringify(current) === JSON.stringify(hostedCreditBankCycle)
    )
      validFundingActions.add(current.actionId);
  }
  if (freeRezPayoutPreparation) {
    const current = corpFreeRezPayoutPreparation(
      context.input,
      context.actionCandidates,
      signal,
      freeRezPayoutPreparation.basicFundingActionId,
      currentDomain.economyNeeds.filter(
        (s): s is CorpEconomyDevelopmentSignal => s.kind === "develop_campaign",
      ),
    );
    if (
      !current ||
      JSON.stringify(current) !== JSON.stringify(freeRezPayoutPreparation)
    )
      return undefined;
    validFundingActions.add(current.actionId);
  }
  return validFundingActions;
}

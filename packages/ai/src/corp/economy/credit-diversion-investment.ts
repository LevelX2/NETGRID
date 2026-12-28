import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import {
  corpGeneralCredits,
  currentCorpCreditObligation,
} from "../../plans/corp-credit-obligation";
import type { CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";
import { corpReservedScoreServerIds } from "../../runtime/corp-scoreline/score-hand-support";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { corpRemoteContestabilityAssessment } from "../defense/corp-remote-contestability";
import { assessCorpSpendAgainstScoreFundingMilestones } from "../score/corp-score-funding";
import {
  corpExactCurrentBasicLiquidCreditCandidate,
  corpVisibleLiquidityDemandTarget,
} from "./economy-domain-signals";
import { campaignTrashEffort } from "./deferred-start-campaign";
import { readEconomyInstallationPrice } from "./economy-installation-facts";
import type {
  CorpEconomyDevelopmentSignal,
  CorpEconomyNeedSignal,
} from "./economy-types";

export function creditDiversionProfile(card: VisibleCard) {
  if (!card.known || !card.definitionId) return;
  const hint = AI_HINTS_BY_CARD.get(card.definitionId);
  const definition = planningCardByDefinitionId(card.definitionId);
  const terms = definition?.engine.remainingReplacementLongtail;
  if (
    definition?.side !== "corp" ||
    definition.cardType !== "asset" ||
    hint?.planRoles?.includes("remote_asset_economy") !== true ||
    hint.quality?.hintReviewed !== true ||
    hint.quality.strategyCovered !== true ||
    hint.quality.needsHumanReview === true ||
    terms?.kind !== "basic_credit_diversion_to_recurring_credits" ||
    terms.excludeStartTurnCreditGains !== true ||
    terms.counterType !== "recurring_credit" ||
    terms.visibility !== "public" ||
    !Number.isSafeInteger(terms.hostedCreditsPerDivertedCredit) ||
    terms.hostedCreditsPerDivertedCredit <= 1 ||
    !Number.isSafeInteger(terms.startTurnTakeCredits) ||
    terms.startTurnTakeCredits <= 0
  )
    return;
  return terms;
}
function protectedFort(input: AiDecisionInput, serverId: string) {
  const server = input.playerView.servers.find((s) => s.id === serverId);
  return (
    !!server?.ice.length &&
    server.ice.every((ice) => ice.rezzed && !ice.maintenance) &&
    corpRemoteContestabilityAssessment(input, serverId)?.contestable === false
  );
}
function protectedLiquidity(input: AiDecisionInput) {
  return (
    Math.max(
      corpFundedCentralProtectionReserve(input),
      currentCorpCreditObligation(input) ?? 0,
    ) + corpVisibleLiquidityDemandTarget(input)
  );
}
function basicGain(input: AiDecisionInput, candidate: ActionSemanticCandidate) {
  return (
    corpExactCurrentBasicLiquidCreditCandidate(input, candidate) &&
    candidate.economyProjection?.grossLiquidCreditGain === 1 &&
    candidate.economyProjection.reliability === "guaranteed"
  );
}
export type CorpCreditDiversionAllocation = {
  actionId: string;
  version: number;
  sourceInstanceId: string;
  sourceDefinitionId: number;
  serverId: string;
  divertedCredits: 1;
  hostedCredits: number;
  payoutPerTurn: number;
  storedBefore: number;
  creditsBefore: number;
  requiredLiquidReserve: number;
  requiredPayoutTurns: number;
  incrementalConditionalCredits: number;
};
export type CorpCreditDiversionSetup = {
  minimumDeposits: number;
  requiredPayoutTurns: number;
  conditionalNetCredits: number;
  futureRezCredits: number;
  requiredLiquidReserve: number;
  depositSource: "current_basic_general_credit";
  allocationRoute:
    | "visible_protected"
    | "requires_current_protected_allocation";
  latestConditionalPayoutTurn: number;
  trashEffort: ReturnType<typeof campaignTrashEffort>;
  ifTrashedAfterSetupNet: number;
  futureRezPriceStatus:
    | "printed_conditional"
    | "current_post_install_quote"
    | "current_rez";
};
/** Conditional setup against the existing basic liquid gain, not a quoted
 * allocation. Every deposit/rez still needs its own real future offer. */
export function conditionalDiversionSetup(params: {
  input: AiDecisionInput;
  card: VisibleCard;
  site: string;
  cost: number;
  clicks: number;
  futureRezCredits: number;
  futureRezPriceStatus: CorpCreditDiversionSetup["futureRezPriceStatus"];
  comparisonOnly?: true;
}): CorpCreditDiversionSetup | undefined {
  const {
    input,
    card,
    site,
    cost,
    clicks,
    futureRezCredits,
    futureRezPriceStatus,
  } = params;
  const terms = creditDiversionProfile(card);
  const trashCost =
    card.definitionId === undefined
      ? undefined
      : planningCardFactsByDefinitionId(card.definitionId)?.trashCost;
  if (
    !terms ||
    typeof trashCost !== "number" ||
    !Number.isSafeInteger(trashCost)
  )
    return;
  const trashEffort = campaignTrashEffort(input, site, trashCost);
  const allocationRoute = protectedFort(input, site)
    ? ("visible_protected" as const)
    : ("requires_current_protected_allocation" as const);
  if (!params.comparisonOnly && allocationRoute !== "visible_protected") return;
  const requiredLiquidReserve = protectedLiquidity(input);
  if (
    corpGeneralCredits(input.playerView.own) - cost - futureRezCredits <
    requiredLiquidReserve
  )
    return;
  const minimumDeposits =
    Math.floor(
      (cost + futureRezCredits + clicks) /
        (terms.hostedCreditsPerDivertedCredit - 1),
    ) + 1;
  let outstanding = minimumDeposits - (input.playerView.own.clicks - clicks),
    depositTurns = 0;
  for (const available of input.playerView.own.corpFutureFlexibleClicks ?? []) {
    if (outstanding <= 0) break;
    outstanding -= available;
    depositTurns++;
  }
  const requiredPayoutTurns = Math.ceil(
    (minimumDeposits * terms.hostedCreditsPerDivertedCredit) /
      terms.startTurnTakeCredits,
  );
  const latestConditionalPayoutTurn = depositTurns + requiredPayoutTurns;
  if (
    outstanding > 0 ||
    latestConditionalPayoutTurn > input.playerView.own.stackOrRdCount
  )
    return;
  return {
    minimumDeposits,
    requiredPayoutTurns,
    latestConditionalPayoutTurn,
    conditionalNetCredits:
      minimumDeposits * (terms.hostedCreditsPerDivertedCredit - 1) -
      cost -
      futureRezCredits -
      clicks,
    futureRezCredits,
    futureRezPriceStatus,
    requiredLiquidReserve,
    depositSource: "current_basic_general_credit",
    allocationRoute,
    trashEffort,
    ifTrashedAfterSetupNet: -cost - futureRezCredits - clicks - minimumDeposits,
  };
}

/** Evaluate a genuine future allocation, separate from a promised liquid gain. */
export function currentCreditDiversionAllocation(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  sourceInstanceId: string,
): CorpCreditDiversionAllocation | undefined {
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.own.clicks < 1 ||
    input.playerView.pendingChoice ||
    (input.playerView.own.corpCreditGainDebt ?? 0) > 0 ||
    !basicGain(input, candidate)
  )
    return;
  const fort = input.playerView.servers.find((s) =>
    s.root.some((c) => c.instanceId === sourceInstanceId),
  );
  const card = fort?.root.find((c) => c.instanceId === sourceInstanceId);
  const terms = card && creditDiversionProfile(card);
  if (
    !fort ||
    !card?.rezzed ||
    card.maintenance ||
    !card.definitionId ||
    !terms ||
    !protectedFort(input, fort.id)
  )
    return;
  const storedBefore = card.counters?.recurring_credit ?? 0;
  const requiredPayoutTurns = Math.ceil(
    (storedBefore + terms.hostedCreditsPerDivertedCredit) /
      terms.startTurnTakeCredits,
  );
  const requiredLiquidReserve = protectedLiquidity(input);
  if (
    !Number.isSafeInteger(storedBefore) ||
    storedBefore < 0 ||
    requiredPayoutTurns > input.playerView.own.stackOrRdCount ||
    corpGeneralCredits(input.playerView.own) < requiredLiquidReserve
  )
    return;
  return {
    actionId: candidate.actionId,
    version: input.playerView.stateVersion,
    sourceInstanceId,
    sourceDefinitionId: card.definitionId,
    serverId: fort.id,
    divertedCredits: 1,
    hostedCredits: terms.hostedCreditsPerDivertedCredit,
    payoutPerTurn: terms.startTurnTakeCredits,
    storedBefore,
    creditsBefore: input.playerView.own.credits,
    requiredLiquidReserve,
    requiredPayoutTurns,
    incrementalConditionalCredits: terms.hostedCreditsPerDivertedCredit - 1,
  };
}
export function creditDiversionInvestmentSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: CorpCorePlanDomain["scoreProjects"],
  requiredNeeds: readonly CorpEconomyNeedSignal[],
): CorpEconomyDevelopmentSignal[] {
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.pendingChoice ||
    (input.playerView.own.corpCreditGainDebt ?? 0) > 0 ||
    scoreProjects.some((p) => p.sameTurnCloseout || p.deadlinePressure) ||
    requiredNeeds.some((n) => "gap" in n && n.gap > 0)
  )
    return [];
  const basic = candidates.find((c) => basicGain(input, c));
  // Even a setup requires a reviewed affordable income source and action budget.
  if (!basic) return [];
  const scoreSites = corpReservedScoreServerIds(input, scoreProjects);
  const result: CorpEconomyDevelopmentSignal[] = [];
  const liquidity = protectedLiquidity(input);
  for (const candidate of candidates) {
    const phase =
      candidate.semanticActionType === "install.card"
        ? "install"
        : candidate.semanticActionType === "corp_window.rez"
          ? "rez"
          : null;
    if (
      !phase ||
      candidate.costProfile.costKnownStatus !== "known" ||
      candidate.costProfile.additionalCosts.length ||
      !Number.isSafeInteger(candidate.costProfile.creditCost) ||
      !Number.isSafeInteger(candidate.costProfile.clickCost)
    )
      continue;
    const action = input.legalActions.find(
      (a) =>
        a.actionId === candidate.actionId &&
        a.expiresAtStateVersion === input.playerView.stateVersion &&
        a.source === candidate.sourceCardInstanceId,
    );
    const site = action?.payload?.serverId;
    if (!action || typeof site !== "string" || scoreSites.has(site)) continue;
    const server = input.playerView.servers.find((s) => s.id === site);
    const card = (
      phase === "install" ? input.playerView.own.gripOrHq : (server?.root ?? [])
    ).find(
      (c) =>
        c.instanceId === candidate.sourceCardInstanceId &&
        c.definitionId === candidate.sourceDefinitionId,
    );
    const terms = card && creditDiversionProfile(card);
    if (
      !card?.definitionId ||
      !terms ||
      card.rezzed ||
      (phase === "install" &&
        server?.root.some((c) => !c.known || c.type !== "upgrade"))
    )
      continue;
    const price =
      phase === "install"
        ? readEconomyInstallationPrice(input, action, candidate, card, site)
        : undefined;
    // The native direct-income installation quote deliberately omits credit
    // diversion cards. For this hidden-install option only, printed base rez
    // is a conditional scenario, never an actual quote or authority to rez.
    if (
      phase === "install" &&
      price?.status !== "payable" &&
      price?.status !== "missing"
    )
      continue;
    const baseRez = planningCardFactsByDefinitionId(card.definitionId)?.rezCost;
    if (
      phase === "install" &&
      price?.status === "missing" &&
      (!Number.isSafeInteger(baseRez) || baseRez! < 0)
    )
      continue;
    const cost = candidate.costProfile.creditCost!,
      clicks = candidate.costProfile.clickCost!,
      futureRezCredits =
        phase === "install"
          ? price?.status === "payable"
            ? price.rezCredits
            : baseRez!
          : 0;
    const futureRezPriceStatus =
      phase === "rez"
        ? ("current_rez" as const)
        : price?.status === "payable"
          ? ("current_post_install_quote" as const)
          : ("printed_conditional" as const);
    const after = corpGeneralCredits(input.playerView.own) - cost;
    if (
      after < liquidity ||
      after - futureRezCredits < liquidity ||
      !assessCorpSpendAgainstScoreFundingMilestones({
        currentCredits: input.playerView.own.credits,
        actionCreditCost: cost,
        actionPriorityClass: "P6",
        scoreProjects,
      }).preservesMilestone
    )
      continue;
    const deferredInvestment = conditionalDiversionSetup({
      input,
      card,
      site,
      cost,
      clicks,
      futureRezCredits,
      futureRezPriceStatus,
    });
    if (!deferredInvestment) continue;
    result.push({
      kind: "develop_campaign",
      needId: `economy-credit-diversion:${card.instanceId}:${phase}:${site}`,
      sourceInstanceId: card.instanceId,
      sourceDefinitionId: card.definitionId,
      phase,
      actionIds: [candidate.actionId],
      deferredInvestment,
      cadence: {
        kind: "credit_diversion_investment",
        maximumSetupExecutions: 1,
      },
      payback: {
        projectedCredits: 0,
        setupCreditCost: cost,
        projectedNetCredits: -cost - clicks,
        horizonTurns: 0,
      },
      completion: {
        kind: "source_phase_reached",
        expectedState:
          phase === "install" ? "installed_unrezzed" : "installed_rezzed",
      },
      urgentForScore: false,
      evidenceCode: `corp_credit_diversion_setup:${phase}:${site}`,
    });
  }
  for (const server of input.playerView.servers)
    for (const card of server.root) {
      const investmentAllocation = currentCreditDiversionAllocation(
        input,
        basic,
        card.instanceId,
      );
      if (!investmentAllocation) continue;
      result.push({
        kind: "develop_campaign",
        needId: `economy-credit-diversion:${card.instanceId}:allocate:${server.id}`,
        sourceInstanceId: card.instanceId,
        sourceDefinitionId: investmentAllocation.sourceDefinitionId,
        phase: "load",
        actionIds: [basic.actionId],
        investmentAllocation,
        cadence: {
          kind: "credit_diversion_investment",
          maximumSetupExecutions: 1,
        },
        payback: {
          projectedCredits: 0,
          setupCreditCost: 0,
          projectedNetCredits: -1,
          horizonTurns: 0,
        },
        completion: {
          kind: "source_phase_reached",
          expectedState: "hosted_credits_added",
        },
        urgentForScore: false,
        evidenceCode: `corp_credit_diversion_bound_future_bank:${server.id}`,
      });
    }
  return result;
}

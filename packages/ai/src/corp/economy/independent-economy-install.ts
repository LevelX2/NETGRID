import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { corpCentralRezShortfall } from "../defense/corp-defense-domain-signals";
import { assessCorpSpendAgainstScoreFundingMilestones } from "../score/corp-score-funding";
import { corpReservedScoreServerIds } from "../../runtime/corp-scoreline/score-hand-support";
import { readCampaignIncome } from "./campaign-income-facts";
import { corpUnsuccessfulRunIncomeProfile } from "./unsuccessful-run-income";
import { readEconomyInstallationPrice } from "./economy-installation-facts";
import {
  deferredStartCampaign,
  campaignTrashEffort,
} from "./deferred-start-campaign";
import {
  corpExactCurrentBasicLiquidCreditCandidate,
  corpVisibleLiquidityDemandTarget,
} from "./economy-domain-signals";
import {
  creditDiversionProfile,
  conditionalDiversionSetup,
} from "./credit-diversion-investment";
import type { CorpEconomyDevelopmentSignal } from "./economy-types";
export type CorpIndependentEconomyInstall = {
  actionId: string;
  stateVersion: number;
  sourceInstanceId: string;
  targetServerId: string;
  installCredits: number;
  futureRezCredits: number;
  futureRezPriceStatus: "current_quote" | "printed_conditional";
  income: "finite_automatic" | "credit_diversion";
  conditionalMaximumCredits?: number;
  funding: {
    requiredLiquidReserve: number;
    futureRezFundingGap: number;
    fundingDelayTurns: number | null;
  };
  campaign?: NonNullable<ReturnType<typeof deferredStartCampaign>>;
  investment?: import("./credit-diversion-investment").CorpCreditDiversionSetup;
  trashEffort?: ReturnType<typeof campaignTrashEffort>;
};
/** Executable current staging and its known terms, not an Economy recommendation
 * or a positive prediction of surviving the next Runner turn. */
export function independentEconomyInstall(
  context: PlanSchedulerContext,
  actionId: string,
): { signal: CorpEconomyDevelopmentSignal } | { reason: string } {
  const { input } = context,
    d = context.domain as CorpPlanDomain;
  const action = input.legalActions.find((a) => a.actionId === actionId),
    candidate = context.actionCandidates.find((c) => c.actionId === actionId),
    site = action?.payload?.serverId;
  if (
    !action ||
    !candidate ||
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    typeof site !== "string" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.targetRequirements.length ||
    action.choiceRequirements?.length ||
    candidate.semanticActionType !== "install.card" ||
    candidate.costProfile.costKnownStatus !== "known" ||
    candidate.costProfile.additionalCosts.length ||
    !Number.isSafeInteger(candidate.costProfile.creditCost) ||
    candidate.costProfile.clickCost !== 1
  )
    return { reason: "not_exact_root_install" };
  const card = input.playerView.own.gripOrHq.find(
    (c) =>
      c.instanceId === action.source &&
      c.known &&
      c.definitionId === candidate.sourceDefinitionId,
  );
  if (!card?.definitionId || card.type !== "asset")
    return { reason: "not_reviewed_economy_asset" };
  const hint = AI_HINTS_BY_CARD.get(card.definitionId);
  if (hint?.planRoles?.includes("remote_asset_modifier"))
    return { reason: "reviewed_modifier_without_independent_income" };
  if (
    hint?.planRoles?.includes("remote_asset_economy") !== true ||
    hint.quality?.hintReviewed !== true ||
    hint.quality.strategyCovered !== true ||
    hint.quality.needsHumanReview === true
  )
    return { reason: "not_reviewed_economy_asset" };
  const income = readCampaignIncome(
    input,
    card,
    hint,
    corpUnsuccessfulRunIncomeProfile(card.definitionId),
    false,
  );
  const investment = creditDiversionProfile(card);
  const finite =
    income?.cadence === "automatic_start_of_turn" &&
    income.finitePoolCredits > 0;
  if (!finite && !investment)
    return { reason: "no_supported_independent_income_terms" };
  const server = input.playerView.servers.find((s) => s.id === site);
  if (
    server?.root.some((c) => !c.known || c.type !== "upgrade") ||
    corpReservedScoreServerIds(input, d.scoreProjects).has(site)
  )
    return { reason: "site_reserved_or_occupied" };
  const cost = candidate.costProfile.creditCost!,
    remaining = corpGeneralCredits(input.playerView.own) - cost;
  if (
    remaining < corpFundedCentralProtectionReserve(input) ||
    corpCentralRezShortfall(input, d.centralDefenseAllocation, {
      credits: remaining,
      clicks: input.playerView.own.clicks - 1,
      corpCreditGainDebt: input.playerView.own.corpCreditGainDebt ?? 0,
    }) ||
    !assessCorpSpendAgainstScoreFundingMilestones({
      currentCredits: input.playerView.own.credits,
      actionCreditCost: cost,
      actionPriorityClass: "P6",
      scoreProjects: d.scoreProjects,
    }).preservesMilestone
  )
    return { reason: "current_reserve_or_score_obligation" };
  const quote = readEconomyInstallationPrice(
    input,
    action,
    candidate,
    card,
    site,
  );
  const printed = planningCardFactsByDefinitionId(card.definitionId)?.rezCost;
  if (
    quote.status !== "payable" &&
    quote.status !== "unpayable" &&
    !(
      quote.status === "missing" &&
      investment &&
      Number.isSafeInteger(printed) &&
      printed! >= 0
    )
  )
    return { reason: "missing_exact_future_terms" };
  const futureRezCredits = "rezCredits" in quote ? quote.rezCredits : printed!;
  const requiredLiquidReserve =
    corpFundedCentralProtectionReserve(input) +
    corpVisibleLiquidityDemandTarget(input);
  const futureRezFundingGap = Math.max(
    0,
    requiredLiquidReserve + futureRezCredits - remaining,
  );
  const basic = context.actionCandidates.find((c) =>
    corpExactCurrentBasicLiquidCreditCandidate(input, c),
  );
  let fundingDelayTurns: number | null = 0;
  if (futureRezFundingGap > 0) {
    if (
      basic?.economyProjection?.reliability !== "guaranteed" ||
      basic.economyProjection.grossLiquidCreditGain !== 1
    )
      fundingDelayTurns = null;
    else {
      let gap =
        futureRezFundingGap +
        (input.playerView.own.corpCreditGainDebt ?? 0) -
        (input.playerView.own.clicks - 1);
      for (const clicks of input.playerView.own.corpFutureFlexibleClicks ??
        []) {
        if (gap <= 0) break;
        gap -= clicks;
        fundingDelayTurns++;
      }
      if (gap > 0) fundingDelayTurns = null;
    }
  }
  const trashCredits = planningCardFactsByDefinitionId(
    card.definitionId,
  )?.trashCost;
  const trashEffort =
    typeof trashCredits === "number" && Number.isSafeInteger(trashCredits)
      ? campaignTrashEffort(input, site, trashCredits)
      : undefined;
  const campaign =
    finite &&
    income &&
    typeof trashCredits === "number" &&
    fundingDelayTurns !== null &&
    !("startCondition" in income && income.startCondition !== undefined)
      ? deferredStartCampaign({
          input,
          serverId: site,
          pool: income.finitePoolCredits,
          payout: income.payoutCreditsPerExecution,
          installCredits: cost,
          futureRezCredits,
          currentRezCredits: 0,
          setupClicks: 1,
          trashCredits,
          futureRezFundingGap,
          fundingDelayTurns,
          comparisonOnly: true,
        })
      : undefined;
  const investmentEstimate =
    investment &&
    basic?.economyProjection?.reliability === "guaranteed" &&
    basic.economyProjection.grossLiquidCreditGain === 1 &&
    !(input.playerView.own.corpCreditGainDebt ?? 0)
      ? conditionalDiversionSetup({
          input,
          card,
          site,
          cost,
          clicks: 1,
          futureRezCredits,
          futureRezPriceStatus:
            "rezCredits" in quote
              ? "current_post_install_quote"
              : "printed_conditional",
          comparisonOnly: true,
        })
      : undefined;
  const comparisonInstall: CorpIndependentEconomyInstall = {
    actionId,
    stateVersion: input.playerView.stateVersion,
    sourceInstanceId: card.instanceId,
    targetServerId: site,
    installCredits: cost,
    futureRezCredits: "rezCredits" in quote ? quote.rezCredits : printed!,
    futureRezPriceStatus:
      "rezCredits" in quote ? "current_quote" : "printed_conditional",
    income: finite ? "finite_automatic" : "credit_diversion",
    funding: { requiredLiquidReserve, futureRezFundingGap, fundingDelayTurns },
    ...(trashEffort ? { trashEffort } : {}),
    ...(campaign ? { campaign } : {}),
    ...(investmentEstimate ? { investment: investmentEstimate } : {}),
    ...(finite && income
      ? { conditionalMaximumCredits: income.finitePoolCredits }
      : {}),
  };
  return {
    signal: {
      kind: "develop_campaign",
      needId: `economy-independent-install:${card.instanceId}:${site}`,
      sourceInstanceId: card.instanceId,
      sourceDefinitionId: card.definitionId,
      phase: "install",
      actionIds: [actionId],
      comparisonInstall,
      cadence: {
        kind: finite
          ? "automatic_start_of_turn"
          : "credit_diversion_investment",
        maximumSetupExecutions: 1,
      },
      payback: {
        projectedCredits: 0,
        setupCreditCost: cost,
        projectedNetCredits: -cost - 1,
        horizonTurns: 0,
      },
      completion: {
        kind: "source_phase_reached",
        expectedState: "installed_unrezzed",
      },
      urgentForScore: false,
      evidenceCode: `corp_independent_economy_install:${site}`,
    },
  };
}

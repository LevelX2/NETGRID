import { settleCorpCreditGainDebt } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  corpImmediateEconomyGainFromHint,
  corpRezHostedCreditPayoutProfile,
} from "../../runtime/corp-canonical-credit-facts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type {
  CorpEconomyParentFundingSignal,
  CorpEconomyDevelopmentSignal,
  CorpFreeRezPayoutPreparation,
} from "./economy-types";

/** Only replace an admitted Basic Credit head with a free setup and a strictly better current payout. */
export function corpFreeRezPayoutPreparation(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  signal: CorpEconomyParentFundingSignal,
  basicFundingActionId: string,
  campaigns: readonly CorpEconomyDevelopmentSignal[],
): CorpFreeRezPayoutPreparation | undefined {
  const basic = candidates.find((c) => c.actionId === basicFundingActionId);
  const clicks = input.playerView.own.clicks;
  const debt = input.playerView.own.corpCreditGainDebt ?? 0;
  const scoreFunding =
    signal.parentPlanModuleId === "corp.score_agenda" &&
    signal.parentNeedId === signal.needId &&
    signal.delegatedPriorityClass === "P4" &&
    signal.scoreFundingMilestone?.deadline === "multi_turn" &&
    signal.scoreFundingMilestone.observedCredits ===
      input.playerView.own.credits &&
    signal.scoreFundingMilestone.remainingGap === signal.gap &&
    signal.scoreFundingMilestone.targetCredits ===
      input.playerView.own.credits + signal.gap &&
    signal.gap >= clicks;
  const defenseFunding =
    signal.immediateDefenseConversion &&
    signal.incrementalDefenseReserve &&
    signal.parentPlanModuleId === "corp.defend_servers" &&
    typeof signal.parentPlanInstanceId === "string" &&
    signal.parentPlanInstanceId.length > 0;
  // This reserve pays for already installed ICE before the next Runner turn.
  // Setup may not use more actions before reaching it than the Basic route.
  const exactTerminalDefenseReserve =
    defenseFunding &&
    signal.parentPriorityClass === "P2" &&
    Number.isSafeInteger(signal.gap) &&
    signal.gap >= 2 &&
    signal.incrementalDefenseReserve!.targetCredits ===
      input.playerView.own.credits + signal.gap &&
    input.playerView.servers.some(
      (server) =>
        server.id === signal.incrementalDefenseReserve!.serverId &&
        server.ice.some(
          (ice) =>
            ice.instanceId ===
              signal.incrementalDefenseReserve!.iceInstanceId &&
            ice.known &&
            !ice.rezzed,
        ),
    );
  const defenseSetupFunding =
    exactTerminalDefenseReserve && signal.gap <= clicks;
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.own.clicks < 1 ||
    signal.gap <= 0 ||
    (!scoreFunding && !defenseFunding) ||
    !signal.parentNeedId ||
    basic?.actionType !== "gain_credit" ||
    basic.sourceKind !== "basic_action" ||
    basic.costProfile.clickCost !== 1 ||
    basic.economyProjection?.netLiquidCreditGain !== 1
  )
    return undefined;
  const canCompareInstallFunding =
    (scoreFunding || defenseSetupFunding) &&
    clicks >= 2 &&
    !hasUncomparedCurrentFunding(input, candidates);
  const preparations = candidates.flatMap((candidate) => {
    const install = candidate.actionType === "install_card";
    const setupClicks = install ? (1 as const) : (0 as const);
    if (
      (install
        ? !canCompareInstallFunding ||
          candidate.semanticActionType !== "install.card"
        : candidate.semanticActionType !== "corp_window.rez") ||
      !candidate.sourceCardInstanceId ||
      !candidate.sourceDefinitionId ||
      candidate.costProfile.creditCost !== 0 ||
      candidate.costProfile.clickCost !== setupClicks
    )
      return [];
    const legal = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (
      !legal ||
      legal.type !== (install ? "install_card" : "rez_card") ||
      (install && legal.payload?.placement !== "root") ||
      legal.source !== candidate.sourceCardInstanceId ||
      !actionMatchesCurrentDecision(input, legal) ||
      !legal.costs.every((cost) =>
        Object.entries(cost).every(
          ([key, value]) =>
            (key === "credits" && value === 0) ||
            (key === "clicks" && value === setupClicks),
        ),
      )
    )
      return [];
    const server = input.playerView.servers.find(
      (s) =>
        s.id !== "archives" &&
        s.root.some(
          (c) =>
            c.instanceId === candidate.sourceCardInstanceId &&
            c.definitionId === candidate.sourceDefinitionId &&
            c.known &&
            !c.rezzed,
        ),
    );
    const profile = corpRezHostedCreditPayoutProfile(
      candidate.sourceDefinitionId,
      install,
    );
    const campaign = campaigns.find(
      (c) =>
        c.phase === (install ? "install" : "rez") &&
        c.cadence.kind === "finite_pool" &&
        c.sourceInstanceId === candidate.sourceCardInstanceId &&
        c.sourceDefinitionId === candidate.sourceDefinitionId &&
        c.actionIds.includes(candidate.actionId) &&
        c.payback.setupCreditCost === 0,
    );
    if (
      (!install && !server) ||
      !profile ||
      profile.payoutCredits <= 1 ||
      !campaign
    )
      return [];
    if (
      install &&
      defenseSetupFunding &&
      setupClicks + Math.ceil((signal.gap + debt) / profile.payoutCredits) >
        signal.gap + debt
    )
      return [];
    if (!campaign.riskAdjustment)
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((a) => a.type),
        unresolvedActionIds: [candidate.actionId],
        owner: "plan_module",
        removalCondition:
          "Bind the admitted free finite-pool campaign to its current payout-execution and risk quote before using it for parent funding.",
      });
    const targetServerId = install ? legal.payload?.serverId : server?.id;
    if (
      typeof targetServerId !== "string" ||
      campaign.riskAdjustment.serverId !== targetServerId
    )
      return [];
    const protectedInstall =
      install &&
      targetServerId !== "new_remote" &&
      (campaign.riskAdjustment.fundedLightProtection === true ||
        campaign.riskAdjustment.protectionState ===
          "protected_not_contestable");
    if (install && targetServerId !== "new_remote" && !protectedInstall)
      return [];
    const payoutsForDefenseReserve = Math.ceil(
      (signal.gap + debt) / profile.payoutCredits,
    );
    const freeRezCoversDefenseReserve =
      !install &&
      exactTerminalDefenseReserve &&
      payoutsForDefenseReserve <= clicks &&
      payoutsForDefenseReserve <=
        campaign.riskAdjustment.projectedPayoutExecutions &&
      profile.poolCredits >= signal.gap + debt;
    const currentPayoutExecutions =
      scoreFunding || (install && defenseSetupFunding)
        ? clicks - setupClicks
        : freeRezCoversDefenseReserve
          ? payoutsForDefenseReserve
          : 1;
    const projectedCurrentCredits = settleCorpCreditGainDebt(
      Math.min(
        profile.poolCredits,
        currentPayoutExecutions * profile.payoutCredits,
      ),
      debt,
    ).poolGain;
    const basicCredits = settleCorpCreditGainDebt(
      scoreFunding || install ? clicks : 1,
      debt,
    ).poolGain;
    if (
      campaign.riskAdjustment.projectedPayoutExecutions <
        currentPayoutExecutions ||
      projectedCurrentCredits <= basicCredits
    )
      return [];
    return [
      {
        actionId: candidate.actionId,
        basicFundingActionId,
        campaignNeedId: campaign.needId,
        stateVersion: input.playerView.stateVersion,
        parentPlanInstanceId: signal.parentPlanInstanceId!,
        parentNeedId: signal.parentNeedId!,
        sourceInstanceId: candidate.sourceCardInstanceId,
        sourceDefinitionId: candidate.sourceDefinitionId,
        sourceServerId: targetServerId,
        poolCreditsOnRez: profile.poolCredits,
        payoutCredits: profile.payoutCredits,
        payoutClicks: 1 as const,
        setupClicks,
        currentPayoutExecutions,
        projectedCurrentCredits,
      },
    ];
  });
  return preparations.sort(
    (a, b) =>
      b.payoutCredits - a.payoutCredits ||
      a.setupClicks - b.setupClicks ||
      Number(b.sourceServerId !== "new_remote") -
        Number(a.sourceServerId !== "new_remote") ||
      a.actionId.localeCompare(b.actionId),
  )[0];
}

/** Setup is not certified while another known current-turn income route
 * remains uncompared. In particular preserve Basic -> Basic -> burst paths
 * whose operation is not legal yet at the current credit balance.
 */
function hasUncomparedCurrentFunding(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): boolean {
  if (
    candidates.some(
      (c) =>
        c.actionType !== "gain_credit" &&
        c.economyProjection?.kind === "immediate_liquid" &&
        (c.economyProjection.netLiquidCreditGain === undefined ||
          c.economyProjection.netLiquidCreditGain > 0),
    )
  )
    return true;
  return input.playerView.own.gripOrHq.some((card) => {
    if (!card.known || !card.definitionId) return false;
    const definition = planningCardFactsByDefinitionId(card.definitionId);
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    return (
      definition?.type === "operation" &&
      Number.isSafeInteger(definition.cost) &&
      definition.cost! <=
        input.playerView.own.credits + input.playerView.own.clicks - 1 &&
      hint?.quality?.hintReviewed === true &&
      hint.planRoles?.includes("recover_economy") === true &&
      (corpImmediateEconomyGainFromHint(hint) ?? 0) > 1
    );
  });
}

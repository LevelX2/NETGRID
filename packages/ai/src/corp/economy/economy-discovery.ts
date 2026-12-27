import { automaticRunIncomeSignals } from "./automatic-run-income-choice";
import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { type CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";
import { corpGeneralCredits, currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import { corpTurnLiquidityDevelopmentNeed } from "./economy-domain-signals";
import { type CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { type CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { corpDefenseSignalReservesActionWindow } from "../defense/corp-funded-continuation-window";
import { type ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { uniqueBy } from "../../runtime/collection";
import type { CorpEconomyDevelopmentSignal } from "./economy-types";
import {
  corpCandidatePreservesVoluntaryDrawHorizon,
  exactCurrentBasicCorpDrawCandidate,
} from "../../runtime/corp-draw-action-facts";
import { turnKey } from "../../runtime/runtime-identifiers";
import { corpHostedBankCycleDevelopment } from "./hosted-credit-bank-cycle";
import { corpHostedBankInvestments } from "./hosted-credit-bank-investment";
import {
  corpHostedBankRestTurnDevelopment,
  corpHostedBankRestTurnPayoutContinuation,
} from "./hosted-credit-bank-restturn";
import {
  assessCorpEconomyFundingRoute,
  corpEconomyActionIsOwned,
  corpEconomyCandidateHasExecutablePayload,
} from "./economy-routes";
import {
  corpEconomyDevelopmentCampaigns,
  corpImmediateOperationEconomyConversions,
  corpImmediateOperationThresholdPreparations,
  corpOptionalActionCapacityConversions,
  corpRequiredEconomyNeeds,
  corpReservedCampaignNextTurnClicks,
  corpVisibleCardEconomyWithdrawals,
} from "./economy-signals";
import { compareCorpScoreProtectionDrawWithCurrentPool } from "./score-funding-before-draw";
import { corpHostedReserveSignals } from "./hosted-credit-reserve";
import { corpMaintenanceIncomeRepairs } from "./maintenance-income-repair";

export function corpEconomyFundingActionIds(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): { immediateFundingActionIds: string[]; terminalFundingActionIds: string[] } {
  const executableFundingCandidates = candidates.filter(
    (candidate) =>
      corpEconomyActionIsOwned(candidate) &&
      corpEconomyCandidateHasExecutablePayload(input, candidate),
  );
  const immediateFundingActionIds = executableFundingCandidates
    .filter((candidate) =>
      corpCandidatePreservesVoluntaryDrawHorizon(input, candidate),
    )
    .map((candidate) => candidate.actionId);
  const terminalFundingActionIds = executableFundingCandidates.map(
    (candidate) => candidate.actionId,
  );
  return { immediateFundingActionIds, terminalFundingActionIds };
}

export function buildCorpEconomySignals({
  input,
  observeFunding,
  campaignChecks,
  compareReserves,
  refusals,
  candidates,
  scoreProjects,
  defenseNeeds,
  centralDefenseAllocation,
  remoteProjects,
  ambushes,
  punishCampaigns,
  immediateFundingActionIds,
  terminalFundingActionIds,
  previous,
  currentTurnKey,
  deferredLastClickScoreProject,
}: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  scoreProjects: CorpCorePlanDomain["scoreProjects"];
  defenseNeeds: CorpCorePlanDomain["defenseNeeds"];
  centralDefenseAllocation: CorpCorePlanDomain["centralDefenseAllocation"];
  remoteProjects: CorpCorePlanDomain["remoteProjects"];
  ambushes: CorpPlanDomain["ambushes"];
  punishCampaigns: CorpPlanDomain["punishCampaigns"];
  immediateFundingActionIds: string[];
  terminalFundingActionIds: string[];
  previous: ResidentPlanPortfolio | undefined;
  currentTurnKey: string;
  deferredLastClickScoreProject: CorpScoreProjectSignal | undefined;
  observeFunding?: import("../../plans/corp-resource-probe").CorpResourceObserver["funding"];
  campaignChecks?: import("./campaign-review").CampaignCheck[];
  compareReserves?: boolean;
  refusals?: import("./campaign-review").IncomeRefusal[];
}): CorpCorePlanDomain["economyNeeds"] {
  const basicDraw = candidates.find((candidate) =>
    exactCurrentBasicCorpDrawCandidate(input, candidate),
  );
  const comparedDraws =
    basicDraw && input.playerView.own.gripOrHq.length >= 4
      ? defenseNeeds.flatMap((need) =>
          need.kind === "score_protection_draw" &&
          need.delegatedPriorityClass === "P4" &&
          need.actionId === basicDraw.actionId
            ? [need]
            : [],
        )
      : [];
  const comparedDrawsByFundingNeed = new Map(
    comparedDraws.map((need) => [
      `score-support:${need.parentProjectId}`,
      need,
    ]),
  );
  const drawExclusions = observeFunding ? new Map<string, string>() : undefined;
  const requiredEconomyNeeds = corpRequiredEconomyNeeds(
    input,
    scoreProjects,
    defenseNeeds,
    remoteProjects,
    ambushes,
    punishCampaigns,
    immediateFundingActionIds,
    terminalFundingActionIds,
    candidates,
    new Set(comparedDraws.map((need) => need.defenseId)),
  );
  const undisputedRequiredNeeds = requiredEconomyNeeds.filter(
    (need) => !comparedDrawsByFundingNeed.has(need.needId),
  );
  const operationThresholdPreparations =
    corpImmediateOperationThresholdPreparations(input, candidates);
  const bankInvestments = corpHostedBankInvestments(
    input,
    candidates,
    undisputedRequiredNeeds,
    {
      centralAllocation: centralDefenseAllocation,
      scoreProjects,
      remoteProjects,
    },
  );
  const genericTurnLiquidityDevelopment =
    operationThresholdPreparations.length === 0
      ? corpTurnLiquidityDevelopmentNeed(
          input,
          candidates,
          previous,
          currentTurnKey,
          {
            // Required needs can belong to inactive or currently
            // unmaterialized plans. Residual capacity remains discoverable;
            // the progress-root coverage contract rejects it fail-closed if
            // it would actually mask an active blocked Score/Remote root.
            admitResidualCapacity: true,
          },
        )
      : undefined;
  const turnLiquidityDevelopment =
    genericTurnLiquidityDevelopment && deferredLastClickScoreProject
      ? {
          ...genericTurnLiquidityDevelopment,
          evidenceCode: deferredLastClickScoreProject.evidenceCode,
        }
      : genericTurnLiquidityDevelopment;
  let payment: import("../../plans/corp-resource-probe").CorpResourceTrace["payment"] = null;
  const unboundEconomyNeeds: CorpCorePlanDomain["economyNeeds"] = uniqueBy(
    [
      ...requiredEconomyNeeds,
      ...corpHostedReserveSignals(input, candidates),
      ...automaticRunIncomeSignals(input),
      ...corpMaintenanceIncomeRepairs(input, candidates, scoreProjects),
      ...((): CorpCorePlanDomain["economyNeeds"] => {
        const due = currentCorpCreditObligation(input);
        if (due === undefined) return [];
        const free = corpGeneralCredits(input.playerView.own);
        if (observeFunding) payment = {
          version: input.playerView.stateVersion, due, free,
          restricted: input.playerView.own.installRezOnlyCredits ?? 0,
        };
        if (free >= due) return [];
        return [
          {
            kind: "reserve",
            needId: `mandatory-credit-obligation:${currentTurnKey}`,
            targetCredits: due,
            gap: due - free,
            actionIds: terminalFundingActionIds.filter((id) =>
              candidates.some(
                (candidate) =>
                  candidate.actionId === id &&
                  candidate.economyProjection?.reliability === "guaranteed",
              ),
            ),
            priorityClass: "P1",
            mandatoryCreditObligation: {
              creditsDue: due,
              stateVersion: input.playerView.stateVersion,
            },
            urgentForScore: false,
            evidenceCode: "corp_engine_quoted_terminal_credit_obligation",
          },
        ];
      })(),
      ...(turnLiquidityDevelopment ? [turnLiquidityDevelopment] : []),
      ...operationThresholdPreparations,
      ...corpImmediateOperationEconomyConversions(input, candidates, refusals),
      ...corpVisibleCardEconomyWithdrawals(input, candidates, {
        ...(refusals && { checks: refusals }),
        slotReleaseActionIds: new Set(
          scoreProjects.flatMap((project) =>
            project.campaignSlotRelease?.stateVersion ===
            input.playerView.stateVersion
              ? [project.campaignSlotRelease.payoutActionId]
              : [],
          ),
        ),
        reservedNextTurnClicks:
          corpReservedCampaignNextTurnClicks(scoreProjects),
      }).filter((signal) => {
        if (bankInvestments.get(signal.sourceInstanceId)?.shouldCashout !== false ||
            corpHostedBankRestTurnPayoutContinuation({ input, candidates, previous, signal }))
          return true;
        refusals?.push({
          action: signal.actionIds[0]!, source: signal.sourceInstanceId,
          version: input.playerView.stateVersion, kind: "activated_card_ability", reason: "bank_retained",
        });
        return false;
      }),
      ...corpOptionalActionCapacityConversions(input, candidates),
      ...corpEconomyDevelopmentCampaigns(
        input,
        candidates,
        scoreProjects,
        remoteProjects,
        centralDefenseAllocation,
        campaignChecks,
        compareReserves,
      ),
      ...corpHostedBankCycleDevelopment(input, candidates).filter(
        (signal) => !bankInvestments.has(signal.sourceInstanceId),
      ),
      ...(operationThresholdPreparations.length === 0
        ? corpHostedBankRestTurnDevelopment({
            input,
            candidates,
            requiredNeeds: undisputedRequiredNeeds,
            scoreProjects,
            defenseNeeds,
            remoteProjects,
            ambushes,
            punishCampaigns,
            centralAllocation: centralDefenseAllocation,
            bankChoices: bankInvestments,
          })
        : []),
      ...[...bankInvestments.values()].flatMap((choice) =>
        choice.development ? [choice.development] : [],
      ),
    ],
    (signal) => signal.needId,
  );
  const campaigns = unboundEconomyNeeds.filter(
    (signal): signal is CorpEconomyDevelopmentSignal =>
      signal.kind === "develop_campaign",
  );
  const economyNeeds: CorpCorePlanDomain["economyNeeds"] =
    unboundEconomyNeeds.flatMap<CorpCorePlanDomain["economyNeeds"][number]>(
      (signal) => {
        if (signal.kind === "parent_funding" && signal.restrictedCreditFunding)
          return [signal];
        if (
          signal.kind === "restore_income" ||
          signal.kind === "develop_campaign" ||
          signal.kind === "convert_immediate_operation" ||
          signal.kind === "convert_visible_card_payout" ||
          signal.kind === "prepare_immediate_operation" ||
          signal.kind === "develop_liquidity" ||
          signal.kind === "resolve_reserve_withdrawal" ||
          signal.kind === "resolve_automatic_run_income" ||
          signal.kind === "resolve_normal_advance_reward" ||
          signal.kind === "resolve_start_rez_choice" ||
          signal.kind === "resolve_optional_action_capacity_offer"
        )
          return [signal];
        const fundingRouteAssessment = assessCorpEconomyFundingRoute(
          {
            input,
            actionCandidates: candidates,
            turnKey: turnKey(input),
          },
          signal,
          campaigns,
          {
            ...(centralDefenseAllocation ? { centralDefenseAllocation } : {}),
            scoreProjects,
            remoteProjects,
            ambushes,
            punishCampaigns,
          },
        );
        const competingDraw = comparedDrawsByFundingNeed.get(signal.needId);
        if (competingDraw) {
          const project = scoreProjects.find(
            (p) => p.projectId === competingDraw.parentProjectId,
          );
          if (!project) return [];
          const deferral = compareCorpScoreProtectionDrawWithCurrentPool({
            input,
            project,
            draw: competingDraw,
            route: fundingRouteAssessment,
            economyOffers: unboundEconomyNeeds,
          });
          // Keep the draw eligible when the current funding comparison cannot
          // establish a competing payout.
          if (!deferral) {
            drawExclusions?.set(signal.needId, competingDraw.defenseId);
            return [];
          }
          fundingRouteAssessment.scoreProtectionDrawDeferral = deferral;
          fundingRouteAssessment.evidence.push(
            `corp_current_finite_pool_payout_before_draw:${deferral.projectedCurrentCredits}`,
          );
        }
        return [
          {
            ...signal,
            actionIds: [
              ...(fundingRouteAssessment.headActionId
                ? [fundingRouteAssessment.headActionId]
                : []),
              ...(signal.kind === "parent_funding"
                ? (signal.restrictedCreditPreparations ?? []).map(
                    (preparation) => preparation.actionId,
                  )
                : []),
            ],
            fundingRouteAssessment,
          },
        ];
      },
    );
  observeFunding?.(unboundEconomyNeeds, economyNeeds, {
    scoreProjects,
    defenseNeeds,
    remoteProjects,
    drawExclusions,
  }, payment);
  const previousExecutor = previous?.instances.find(
    (instance) => instance.instanceId === previous.executorInstanceId,
  );
  const previousFunding =
    previousExecutor?.moduleId === "corp.economy"
      ? (previousExecutor.moduleState as import("./economy-types").EconomyState)
          .signal
      : undefined;
  if (previousFunding?.kind !== "parent_funding") return economyNeeds;
  const continuingFunding = economyNeeds.find(
    (signal) =>
      signal.kind === "parent_funding" &&
      signal.gap > 0 &&
      signal.needId === previousFunding.needId &&
      signal.parentNeedId === previousFunding.parentNeedId &&
      signal.parentPlanInstanceId === previousFunding.parentPlanInstanceId,
  );
  if (continuingFunding?.kind !== "parent_funding") return economyNeeds;
  const currentHead = continuingFunding.fundingRouteAssessment?.headActionId;
  if (currentHead === undefined) return economyNeeds;
  // A real payout reached by the current funding sequence remains its child.
  // An independent copy of that same current head must not discard its Need.
  return economyNeeds.filter((signal) => {
    if (signal.kind === "convert_visible_card_payout")
      return !signal.actionIds.includes(currentHead);
    // Several score projects may quote the same liquid-credit action. An
    // equal-priority alias is not a new task and must not steal an active,
    // revalidated funding sequence. Different heads and urgent needs remain
    // available to the scheduler; an invalidated old Need reached no branch
    // above and is released normally.
    return !(
      signal.kind === "parent_funding" &&
      signal !== continuingFunding &&
      signal.parentPlanInstanceId !== continuingFunding.parentPlanInstanceId &&
      signal.delegatedPriorityClass ===
        continuingFunding.delegatedPriorityClass &&
      signal.fundingRouteAssessment?.headActionId === currentHead
    );
  });
}

/** Revalidate a pre-admission bank veto only when current Hand admission
 * releases an optional Defense draw. Bank loads do not release hand capacity. */
export function withCorpHostedBankRestTurnDevelopment(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  domain: CorpPlanDomain,
  preAdmissionDefenseNeeds: CorpPlanDomain["defenseNeeds"],
): CorpPlanDomain {
  if (
    !preAdmissionDefenseNeeds.some(
      (signal) =>
        corpDefenseSignalReservesActionWindow(input, signal) &&
        !corpDefenseSignalReservesActionWindow(
          input,
          signal,
          domain.drawArbitrations,
        ),
    )
  )
    return domain;
  if (corpImmediateOperationThresholdPreparations(input, candidates).length > 0)
    return domain;
  const { immediateFundingActionIds, terminalFundingActionIds } =
    corpEconomyFundingActionIds(input, candidates);
  const requiredNeeds = corpRequiredEconomyNeeds(
    input,
    domain.scoreProjects,
    domain.defenseNeeds,
    domain.remoteProjects,
    domain.ambushes,
    domain.punishCampaigns,
    immediateFundingActionIds,
    terminalFundingActionIds,
    candidates,
  );
  const signals = corpHostedBankRestTurnDevelopment({
    input,
    candidates,
    requiredNeeds,
    scoreProjects: domain.scoreProjects,
    defenseNeeds: preAdmissionDefenseNeeds,
    defenseDrawAdmissions: domain.drawArbitrations,
    remoteProjects: domain.remoteProjects,
    ambushes: domain.ambushes,
    punishCampaigns: domain.punishCampaigns,
    centralAllocation: domain.centralDefenseAllocation,
    bankChoices: corpHostedBankInvestments(input, candidates, requiredNeeds, {
      centralAllocation: domain.centralDefenseAllocation,
      scoreProjects: domain.scoreProjects,
      remoteProjects: domain.remoteProjects,
    }),
  });
  return signals.length === 0
    ? domain
    : {
        ...domain,
        economyNeeds: uniqueBy(
          [...domain.economyNeeds, ...signals],
          (signal) => signal.needId,
        ),
      };
}

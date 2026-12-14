import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { exactBankCashOutPayout } from "../../actions/action-economy-projection";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { mergedPublicHistory } from "../../public-event-history";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { DeckCapabilityProfile } from "../../deck-capabilities";
import type { RunnerHandDevelopmentEvaluation } from "../hand-development/hand-development-evaluation";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  assessRunnerDevelopmentCashOutAdmission,
  runnerDevelopmentCashOutTargetIsPlanEligible,
} from "../../runtime/runner-development-cashout-admission";
import {
  assessRunnerRunFundingAdmission,
  runnerRunTargetIsDirectlyConvertible,
} from "../../runtime/runner-run-funding-admission";
import { runnerDefinitionRequiresTargetedBypassPlan } from "../run-window/runner-targeted-bypass-plan";
import { runnerNoRunRecurringEconomyProfile } from "../../runtime/runner-canonical-card-facts";
import { createRunnerCreditDemand } from "../../plans/credit-demand";
import { searchFundingRoutes } from "../../plans/funding-route";
import {
  rematerializedRunnerCreditBankBuildCandidate,
  runnerCreditBankProspectivePlan,
} from "./credit-bank-prospective-planning";
import {
  assessAutomaticCreditBankInvestment,
  assessCreditBankInvestment,
  bankAlternativeIncomePerAction,
  clickCreditBankProfile,
} from "../../plans/credit-bank-investment";
import type { RunnerCreditBankSignal } from "./credit-bank-types";
import {
  creditBankReplacesBasicRunFunding,
  runnerCreditBankRunFundingClickCapacity,
} from "./credit-bank-basic-run-funding";
import { creditBankFloorRecoveryWindow } from "./credit-bank-floor-recovery";
import { creditBankInstallHasSameTurnWindow } from "./credit-bank-investment-window";
import { creditBankFundsKnownUrgentRun } from "./credit-bank-known-run-funding";
import { finiteBankTurnLiquiditySupport } from "./credit-bank-turn-liquidity";
import type { RunnerFundingNeedSignal } from "../../plans/runner-funding-contracts";
import type { RunnerRunFundingSupport } from "../../plans/runner-funding-service-contract";

/** Facts/routes from other owners, bound to the same decision input and candidates.
 * These services never choose a bank phase or execute a bank action.
 */
export type RunnerCreditBankServices = {
  turnLiquidityFundingNeeds: readonly RunnerFundingNeedSignal[];
  hasExactRunUrgency: (target: RunnerRunTargetEvaluation) => boolean;
  requiredPostRunReserve: (
    target: RunnerRunTargetEvaluation,
  ) => number | undefined;
  terminalVisibleHazardFundingGap: (
    target: RunnerRunTargetEvaluation,
  ) => number | undefined;
  isDirectlyMandatoryRun: (target: RunnerRunTargetEvaluation) => boolean;
  terminalKnownPathFundingGap: (
    target: RunnerRunTargetEvaluation,
  ) => number | undefined;
  quoteRunAfterCashout: (
    target: RunnerRunTargetEvaluation,
    actionId: string,
  ) => RunnerRunTargetEvaluation | undefined;
  quoteRunAfterCashoutRoute: (
    target: RunnerRunTargetEvaluation,
    actionIds: readonly string[],
  ) => RunnerRunTargetEvaluation | undefined;
  runFundingAfterCashout: (
    target: RunnerRunTargetEvaluation,
    actionId: string,
  ) => RunnerRunFundingSupport | undefined;
  developmentFundingRoute: (target: RunnerHandDevelopmentEvaluation) => {
    actionIds: string[];
    evidenceCodes: string[];
  };
};

export function runnerCreditBankSignals(
  input: AiDecisionInputWithDeckCapabilities,
  candidates: readonly ActionSemanticCandidate[],
  deckCapabilities: DeckCapabilityProfile,
  economy: RunnerEconomyPosture,
  runTargets: readonly RunnerRunTargetEvaluation[],
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[],
  minimumHandBuffer: number,
  services: RunnerCreditBankServices,
): RunnerCreditBankSignal[] {
  const publicMatchpoint =
    input.playerView.opponent.agendaPoints >=
    input.playerView.agendaPointsToWin - 1;
  const tools = (deckCapabilities.runner?.economyBankTools ?? []).filter(
    (tool) =>
      tool.status === "in_hand" ||
      tool.status === "installed" ||
      tool.buildActionLegal ||
      tool.cashOutActionLegal ||
      candidates.some(
        (candidate) =>
          candidate.sourceDefinitionId === tool.cardId &&
          (tool.sourceCardInstanceId === undefined ||
            candidate.sourceCardInstanceId === tool.sourceCardInstanceId) &&
          (candidate.planOwnerBinding?.owner === "runner.credit_bank" ||
            runnerCandidateProvidesCreditBankBuild(candidate)),
      ),
  );
  if (tools.length === 0) return [];
  const actionsById = new Map(input.legalActions.map((a) => [a.actionId, a]));
  const alternativeCreditsPerAction =
    bankAlternativeIncomePerAction(candidates);
  let builtSourceKeys: Set<string> | undefined;
  const builtSources = () =>
    (builtSourceKeys ??= creditBanksBuiltThisTurn(input));
  const portfolioStoredCredits = tools.reduce(
    (sum, tool) =>
      sum +
      Math.max(0, tool.portfolioStoredAmount ?? tool.currentBankAmount ?? 0),
    0,
  );
  const signals = tools.flatMap((tool): RunnerCreditBankSignal[] => {
    const currentStoredCredits = Math.max(0, tool.currentBankAmount ?? 0);
    const estimatedPayout = Math.max(0, tool.estimatedPayout ?? 0);
    const bankProfile = clickCreditBankProfile(tool.cardId);
    const exactBankOwnerCandidates = candidates.filter(
      (candidate) =>
        candidate.sourceDefinitionId === tool.cardId &&
        (tool.sourceCardInstanceId === undefined ||
          candidate.sourceCardInstanceId === tool.sourceCardInstanceId) &&
        (candidate.planOwnerBinding?.owner === "runner.credit_bank" ||
          runnerCandidateProvidesCreditBankBuild(candidate)),
    );
    const buildActionIds = exactBankOwnerCandidates
      .filter(
        (candidate) =>
          candidate.planOwnerBinding?.route === "build" ||
          (candidate.planOwnerBinding === undefined &&
            runnerCandidateProvidesCreditBankBuild(candidate)),
      )
      .map((candidate) => candidate.actionId)
      .sort();
    const cashOutActionIds = exactBankOwnerCandidates
      .filter((candidate) => candidate.planOwnerBinding?.route === "cash_out")
      .map((candidate) => candidate.actionId)
      .sort();
    const buildActionLegal = buildActionIds.length > 0;
    const cashOutActionLegal = cashOutActionIds.length > 0;
    const installActionIds = candidates
      .filter((candidate) => {
        if (
          candidate.semanticActionType !== "install.card" ||
          candidate.sourceDefinitionId !== tool.cardId
        ) {
          return false;
        }
        if (!tool.sourceCardInstanceId) return true;
        const action = actionsById.get(candidate.actionId);
        const sourceCardInstanceId =
          candidate.sourceCardInstanceId ??
          (typeof action?.payload?.cardId === "string"
            ? action.payload.cardId
            : typeof action?.source === "string"
              ? action.source
              : undefined);
        return sourceCardInstanceId === tool.sourceCardInstanceId;
      })
      .map((candidate) => candidate.actionId);
    if (tool.status === "in_hand" && installActionIds.length > 0) {
      const prospectivePlan =
        tool.sourceCardInstanceId !== undefined &&
        input.planningStateIdentity !== undefined
          ? runnerCreditBankProspectivePlan({
              sourceDefinitionId: tool.cardId,
              sourceCardInstanceId: tool.sourceCardInstanceId,
              currentCredits: input.playerView.own.credits,
              currentActions: input.playerView.own.clicks,
              installation: {
                kind: "current",
                action: currentBankInstallOffer(
                  input,
                  actionsById,
                  installActionIds,
                  tool.sourceCardInstanceId,
                ),
              },
              stateIdentity: input.planningStateIdentity,
            })
          : undefined;
      const handEvaluation = handDevelopment.find(
        (evaluation) =>
          evaluation.definitionId === tool.cardId &&
          evaluation.legalActionId !== undefined &&
          installActionIds.includes(evaluation.legalActionId),
      );
      const unsatisfiedActivationPrerequisites =
        handEvaluation?.activationPrerequisites.filter(
          (prerequisite) => !prerequisite.satisfied,
        ) ?? [];
      const delayedInstallWithoutFundingNeed =
        handEvaluation !== undefined &&
        handEvaluation.activationPrerequisites.length === 0 &&
        handEvaluation.liquidityTiming !== "immediate" &&
        !economy.fundingNeed &&
        input.playerView.own.credits >= economy.desiredCreditReserve;
      const portfolioBudgetAlreadyFunded =
        bankProfile !== undefined &&
        portfolioStoredCredits > 0 &&
        input.playerView.own.credits + portfolioStoredCredits >=
          economy.desiredCreditReserve;
      const lastActionInstallBreaksHandBuffer =
        prospectivePlan?.install.remainingActions === 0 &&
        input.playerView.own.gripOrHq.length - 1 <
          Math.min(input.playerView.own.gripOrHq.length, minimumHandBuffer);
      const deferredReturnAtMatchpoint =
        publicMatchpoint &&
        prospectivePlan !== undefined &&
        !creditBankInstallHasSameTurnWindow(prospectivePlan);
      if (
        prospectivePlan === undefined ||
        prospectivePlan.install.projection !== "feasible_in_projection" ||
        unsatisfiedActivationPrerequisites.length > 0 ||
        delayedInstallWithoutFundingNeed ||
        portfolioBudgetAlreadyFunded ||
        lastActionInstallBreaksHandBuffer ||
        deferredReturnAtMatchpoint
      )
        return [
          {
            bankId: tool.sourceCardInstanceId ?? String(tool.cardId),
            phase: "hold" as const,
            actionIds: [],
            rejectedActionIds: installActionIds,
            priorityClass: "P5" as const,
            currentStoredCredits,
            estimatedPayout,
            value: 0,
            evidenceCodes: [
              ...(deferredReturnAtMatchpoint
                ? ["runner_credit_bank_install_deferred_at_public_matchpoint"]
                : []),
              ...(portfolioBudgetAlreadyFunded
                ? [
                    "runner_credit_bank_install_deferred_portfolio_budget_funded",
                  ]
                : []),
              ...(lastActionInstallBreaksHandBuffer
                ? ["runner_credit_bank_last_action_install_hand_floor"]
                : []),
              ...(prospectivePlan === undefined
                ? ["runner_credit_bank_prospective_projection_unknown"]
                : prospectivePlan.install.projection === "blocked"
                  ? ["runner_credit_bank_prospective_install_blocked"]
                  : []),
              ...unsatisfiedActivationPrerequisites.map(
                (prerequisite) =>
                  `runner_credit_bank_install_prerequisite_unsatisfied:${prerequisite.kind}`,
              ),
              ...(delayedInstallWithoutFundingNeed
                ? ["runner_credit_bank_install_deferred_reserve_satisfied"]
                : []),
              ...tool.evidence,
            ],
          },
        ];
      const plausibleFollowupWindow = input.playerView.own.clicks >= 2;
      if (!plausibleFollowupWindow)
        return [
          {
            bankId: tool.sourceCardInstanceId ?? String(tool.cardId),
            phase: "install" as const,
            actionIds: installActionIds,
            priorityClass: "P5" as const,
            currentStoredCredits,
            estimatedPayout,
            prospectivePlan,
            value: 180,
            evidenceCodes: [
              "runner_credit_bank_install_resident_without_same_turn_build",
              ...prospectivePlan.evidenceCodes,
              ...tool.evidence,
            ],
          },
        ];
      return [
        {
          bankId: tool.sourceCardInstanceId ?? String(tool.cardId),
          phase: "install" as const,
          actionIds: installActionIds,
          priorityClass: "P5" as const,
          currentStoredCredits,
          estimatedPayout,
          prospectivePlan,
          value: 350,
          evidenceCodes: [
            "runner_credit_bank_install_ready",
            ...prospectivePlan.evidenceCodes,
            ...tool.evidence,
          ],
        },
      ];
    }

    const convertibleRunFundingRoute = runnerCreditBankRunFundingRoute({
      input,
      candidates,
      economy,
      runTargets,
      cashOutActionIds,
      estimatedPayout,
      services,
    });
    const convertibleRunFundingNeed = convertibleRunFundingRoute !== undefined;
    const developmentCashOutAdmission = assessRunnerDevelopmentCashOutAdmission(
      {
        evaluations: handDevelopment,
        currentCredits: input.playerView.own.credits,
        estimatedPayout,
        clicksRemaining: input.playerView.own.clicks,
        gripCount: input.playerView.own.gripOrHq.length,
        minimumHandBuffer,
      },
    );
    const developmentCashOutTarget =
      developmentCashOutAdmission.route === undefined
        ? undefined
        : handDevelopment.find(
            (evaluation) =>
              evaluation.cardInstanceId ===
              developmentCashOutAdmission.route!.targetCardInstanceId,
          );
    const developmentCashOutFundingRoute =
      developmentCashOutTarget &&
      runnerDevelopmentCashOutTargetCanMaterialize(developmentCashOutTarget)
        ? services.developmentFundingRoute(developmentCashOutTarget)
        : undefined;
    const exactCashOutActionIds = new Set(cashOutActionIds);
    const materializedDevelopmentCashOutActionIds =
      developmentCashOutFundingRoute?.actionIds.filter((actionId) =>
        exactCashOutActionIds.has(actionId),
      ) ?? [];
    const convertibleDevelopmentFundingNeed =
      developmentCashOutAdmission.admitted &&
      materializedDevelopmentCashOutActionIds.length > 0;
    const matureBankDevelopmentFundingRoute =
      runnerMatureCreditBankDevelopmentFundingRoute({
        input,
        handDevelopment,
        currentStoredCredits,
        estimatedPayout,
      });
    const matureBankDevelopmentFundingNeed =
      matureBankDevelopmentFundingRoute !== undefined;
    const urgentCreditFloor =
      input.playerView.own.credits < economy.minimumCreditFloor;
    const installedBankProjection =
      tool.status === "installed" &&
      !bankProfile &&
      tool.sourceCardInstanceId &&
      input.planningStateIdentity
        ? runnerCreditBankProspectivePlan({
            sourceDefinitionId: tool.cardId,
            sourceCardInstanceId: tool.sourceCardInstanceId,
            currentCredits: input.playerView.own.credits,
            currentActions: input.playerView.own.clicks,
            installation: { kind: "installed" },
            stateIdentity: input.planningStateIdentity,
          })
        : undefined;
    const automaticLifecycleBank =
      installedBankProjection?.cashOut.kind === "automatic_lifecycle";
    const automaticBuildCandidate =
      automaticLifecycleBank && installedBankProjection
        ? rematerializedRunnerCreditBankBuildCandidate(
            installedBankProjection,
            candidates,
          )
        : undefined;
    const automaticInvestment =
      automaticBuildCandidate &&
      installedBankProjection?.build.kind === "activated" &&
      installedBankProjection.cashOut.kind === "automatic_lifecycle"
        ? assessAutomaticCreditBankInvestment({
            liquidCredits: input.playerView.own.credits,
            storedCredits: currentStoredCredits,
            desiredLiquidity: economy.desiredCreditReserve,
            creditsPerLoad: installedBankProjection.build.hostedCreditsAdded,
            loadActionCost: installedBankProjection.build.actionCost,
            creditsPerTrigger:
              installedBankProjection.cashOut.creditsPerTrigger,
            // A conditional development window, shortened by public Corp deckout.
            // Future automatic payouts never pay for a current action.
            horizonTurns: publicMatchpoint
              ? 0
              : Math.max(0, Math.min(3, input.playerView.opponent.deckCount)),
            alternativeCreditsPerAction,
          })
        : undefined;
    const automaticInvestmentEvidence =
      automaticInvestment?.status === "quoted"
        ? [
            `runner_credit_bank_automatic_payout_horizon:${automaticInvestment.horizonTurns}`,
            `runner_credit_bank_automatic_remaining_budget:${automaticInvestment.remainingBudget}`,
            `runner_credit_bank_automatic_payout_without_load:${automaticInvestment.payoutWithoutLoad}`,
            `runner_credit_bank_automatic_payout_with_load:${automaticInvestment.payoutWithLoad}`,
            `runner_credit_bank_automatic_marginal_payout:${automaticInvestment.marginalPayout}`,
            `runner_credit_bank_automatic_incremental_advantage:${automaticInvestment.incrementalCreditsOverAlternative}`,
          ]
        : automaticLifecycleBank
          ? ["runner_credit_bank_automatic_projection_unavailable"]
          : [];
    const investment = bankProfile
      ? {
          desiredLiquidity: economy.desiredCreditReserve,
          ...assessCreditBankInvestment({
            liquidCredits: input.playerView.own.credits,
            storedCredits: currentStoredCredits,
            otherStoredCredits: Math.max(
              0,
              portfolioStoredCredits - currentStoredCredits,
            ),
            desiredLiquidity: economy.desiredCreditReserve,
            ...bankProfile,
            alternativeCreditsPerAction,
          }),
        }
      : undefined;
    const exposedResourceBank =
      bankProfile?.cardType === "resource" &&
      input.playerView.own.tags > 0 &&
      input.playerView.opponent.credits >= 2;
    const alreadyBuiltThisTurn =
      bankProfile?.sharedTurnLimit === true &&
      builtSources().has(String(tool.cardId) + ":" + tool.sourceCardInstanceId);
    const deferredFloorCashout =
      bankProfile?.sharedTurnLimit &&
      currentStoredCredits > 0 &&
      buildActionLegal &&
      !alreadyBuiltThisTurn &&
      investment &&
      investment.additionalLoadExecutions > 0 &&
      investment.incrementalCreditsOverAlternative > 0 &&
      !convertibleRunFundingNeed &&
      !convertibleDevelopmentFundingNeed &&
      !matureBankDevelopmentFundingNeed &&
      !exposedResourceBank &&
      !runTargets.some(services.hasExactRunUrgency)
        ? creditBankFloorRecoveryWindow({
            input,
            candidates,
            economy,
            runTargets,
            handDevelopment,
            minimumHandBuffer,
            loadActionIds: buildActionIds,
          })
        : undefined;
    const efficientLiquidityNeed =
      cashOutActionLegal &&
      estimatedPayout > 1 &&
      currentStoredCredits > 0 &&
      bankProfile !== undefined &&
      ((urgentCreditFloor && !deferredFloorCashout) || exposedResourceBank);
    // A prefilled finite source has no independent strategic cashout goal.
    // Without a concrete consumer it may only serve the bound P6 liquidity
    // need below, so its payout cannot displace an already executable run.
    // The bank remains the sole action owner. Development plans contribute a
    // typed, visible funding route; they never execute the cashout themselves.
    // A sufficient bank may also replace a repeated basic-credit funding sequence
    // even when the eventual install remains deferred by another guard.
    const shouldCashOut =
      cashOutActionLegal &&
      estimatedPayout > 0 &&
      (convertibleRunFundingNeed ||
        convertibleDevelopmentFundingNeed ||
        matureBankDevelopmentFundingNeed ||
        efficientLiquidityNeed);
    if (shouldCashOut) {
      // The standalone assessment prices the quoted payout once. A smaller
      // withdrawal cannot inherit that value or its funding certificate.
      // A bound run instead owns the exact first step of its quoted route.
      const firstStep =
        convertibleRunFundingRoute?.runFunding?.routeAssessment
          .firstStepActionId;
      const fundedActionIds = cashOutActionIds.filter((id) => {
        if (firstStep !== undefined) return id === firstStep;
        const action = actionsById.get(id);
        return (
          action &&
          (action.payload?.hostedCreditTakeMode !== "chosen_up_to_amount" ||
            exactBankCashOutPayout(action) === estimatedPayout)
        );
      });
      const concreteFundingNeed =
        convertibleRunFundingNeed ||
        convertibleDevelopmentFundingNeed ||
        matureBankDevelopmentFundingNeed;
      return [
        {
          bankId: tool.sourceCardInstanceId ?? String(tool.cardId),
          phase: "cash_out" as const,
          actionIds: fundedActionIds,
          rejectedActionIds: [
            ...buildActionIds,
            ...cashOutActionIds.filter((id) => !fundedActionIds.includes(id)),
          ],
          // A mature bank replaces ordinary development credit clicks. That
          // efficiency alone is no acute P2 obligation and cannot preempt a
          // terminal contest's bound coverage search.
          priorityClass:
            convertibleRunFundingRoute?.priorityClass ??
            (convertibleDevelopmentFundingNeed &&
            developmentCashOutTarget?.currentNeed === "acute" &&
            (developmentCashOutTarget.developmentRole === "defense_support" ||
              developmentCashOutTarget.developmentRole ===
                "breaker_or_rig_piece")
              ? ("P2" as const)
              : ("P4" as const)),
          currentStoredCredits,
          estimatedPayout,
          ...(investment ? { investment } : {}),
          value: concreteFundingNeed
            ? 1_200 + estimatedPayout
            : 700 + estimatedPayout,
          ...(convertibleRunFundingRoute?.runFunding
            ? { runFunding: convertibleRunFundingRoute.runFunding }
            : {}),
          evidenceCodes: [
            ...(convertibleRunFundingRoute?.evidenceCodes ?? []),
            ...(convertibleRunFundingNeed
              ? ["runner_credit_bank_cashout_for_run_funding"]
              : []),
            ...(convertibleDevelopmentFundingNeed
              ? ["runner_credit_bank_cashout_for_development_funding"]
              : []),
            ...(matureBankDevelopmentFundingRoute?.evidenceCodes ?? []),
            ...(efficientLiquidityNeed && !concreteFundingNeed
              ? ["runner_credit_bank_cashout_for_click_efficient_liquidity"]
              : []),
            ...tool.evidence,
            ...(developmentCashOutAdmission.route?.evidenceCodes ?? []),
          ],
        },
      ];
    }

    const liquiditySupport = tool.sourceCardInstanceId
      ? finiteBankTurnLiquiditySupport({
          input,
          candidates,
          needs: services.turnLiquidityFundingNeeds,
          definitionId: tool.cardId,
          bankId: tool.sourceCardInstanceId,
          cashOutActionIds,
          estimatedPayout,
        })
      : undefined;
    if (liquiditySupport)
      return [
        {
          bankId: tool.sourceCardInstanceId!,
          phase: "cash_out",
          actionIds: [liquiditySupport.actionId],
          rejectedActionIds: [
            ...buildActionIds,
            ...cashOutActionIds.filter(
              (id) => id !== liquiditySupport.actionId,
            ),
          ],
          priorityClass: "P6",
          currentStoredCredits,
          estimatedPayout,
          liquidityFunding: liquiditySupport.funding,
          value: 0,
          evidenceCodes: [
            "runner_credit_bank_finite_payout_for_bound_turn_liquidity",
          ],
        },
      ];
    const shouldBuild =
      buildActionLegal &&
      !(publicMatchpoint && bankProfile?.sharedTurnLimit) &&
      !alreadyBuiltThisTurn &&
      !convertibleRunFundingNeed &&
      !convertibleDevelopmentFundingNeed &&
      (!urgentCreditFloor ||
        deferredFloorCashout ||
        input.playerView.own.clicks === 1) &&
      !exposedResourceBank &&
      (investment
        ? investment.additionalLoadExecutions > 0 &&
          investment.incrementalCreditsOverAlternative > 0
        : automaticInvestment?.status === "quoted" &&
          automaticInvestment.incrementalCreditsOverAlternative > 0);
    if (!shouldBuild)
      return [
        {
          bankId: tool.sourceCardInstanceId ?? String(tool.cardId),
          phase: "hold" as const,
          actionIds: [],
          rejectedActionIds: [
            ...buildActionIds,
            ...(convertibleDevelopmentFundingNeed ? [] : cashOutActionIds),
          ],
          priorityClass: "P5" as const,
          currentStoredCredits,
          estimatedPayout,
          ...(investment ? { investment } : {}),
          value: 0,
          evidenceCodes: [
            ...(publicMatchpoint && bankProfile?.sharedTurnLimit
              ? ["runner_credit_bank_build_deferred_at_public_matchpoint"]
              : []),
            developmentCashOutAdmission.admitted &&
            !convertibleDevelopmentFundingNeed
              ? `runner_credit_bank_cashout_delegation_missing_exact_route:${developmentCashOutAdmission.route?.targetCardInstanceId ?? "unknown"}`
              : alreadyBuiltThisTurn
                ? "runner_credit_bank_hold_instance_built_this_turn"
                : investment && investment.additionalLoadExecutions === 0
                  ? "runner_credit_bank_hold_spending_budget_funded"
                  : investment &&
                      investment.incrementalCreditsOverAlternative <= 0
                    ? "runner_credit_bank_hold_better_current_income"
                    : !bankProfile &&
                        buildActionLegal &&
                        !automaticLifecycleBank
                      ? "runner_credit_bank_build_projection_unavailable"
                      : automaticInvestment?.status === "quoted"
                        ? "runner_credit_bank_automatic_load_not_profitable_within_horizon"
                        : convertibleDevelopmentFundingNeed
                          ? "runner_credit_bank_cashout_delegated_to_development_plan"
                          : "runner_credit_bank_hold_no_current_conversion_need",
            ...(developmentCashOutAdmission.route?.evidenceCodes ?? []),
            ...(developmentCashOutAdmission.admitted &&
            !convertibleDevelopmentFundingNeed
              ? [...(developmentCashOutFundingRoute?.evidenceCodes ?? [])]
              : []),
            ...automaticInvestmentEvidence,
            ...developmentCashOutAdmission.rejectionCodes,
            ...tool.evidence,
          ],
        },
      ];
    return [
      {
        bankId: tool.sourceCardInstanceId ?? String(tool.cardId),
        phase: "build" as const,
        actionIds: automaticBuildCandidate
          ? [automaticBuildCandidate.actionId]
          : buildActionIds,
        rejectedActionIds: convertibleDevelopmentFundingNeed
          ? []
          : cashOutActionIds,
        priorityClass:
          currentStoredCredits === 0 || deferredFloorCashout
            ? ("P4" as const)
            : ("P5" as const),
        currentStoredCredits,
        estimatedPayout,
        ...(investment ? { investment } : {}),
        value:
          (deferredFloorCashout ? 700 : currentStoredCredits === 0 ? 60 : 40) +
          (investment
            ? investment.incrementalCreditsOverAlternative
            : automaticInvestment?.status === "quoted"
              ? automaticInvestment.incrementalCreditsOverAlternative
              : 0),
        evidenceCodes: [
          ...(deferredFloorCashout
            ? [
                "runner_credit_bank_load_before_recoverable_floor_cashout",
                `runner_credit_bank_same_turn_floor_projection:${deferredFloorCashout.projectedEndTurnCredits}`,
              ]
            : []),
          currentStoredCredits === 0
            ? "runner_credit_bank_first_load"
            : "runner_credit_bank_continue_to_value_target",
          ...(currentStoredCredits === 0
            ? ["runner_credit_bank_first_load_establishes_engine_value"]
            : []),
          ...(urgentCreditFloor && input.playerView.own.clicks === 1
            ? ["runner_credit_bank_last_click_deferred_value"]
            : []),
          ...(investment
            ? [
                `runner_credit_bank_spending_budget:${investment.desiredLiquidity}`,
                `runner_credit_bank_revalidated_remaining_loads:${investment.additionalLoadExecutions}`,
                `runner_credit_bank_incremental_income_advantage:${investment.incrementalCreditsOverAlternative}`,
              ]
            : []),
          ...automaticInvestmentEvidence,
          ...tool.evidence,
        ],
      },
    ];
  });
  // One exact parent need has one provider. Choose among sufficient current
  // bank payouts here, before publishing proposals to the support graph.
  const providers = new Map<string, RunnerCreditBankSignal>();
  for (const signal of signals
    .filter((signal) => signal.runFunding)
    .sort(
      (left, right) =>
        left.runFunding!.routeAssessment.totalClickCost -
          right.runFunding!.routeAssessment.totalClickCost ||
        right.estimatedPayout - left.estimatedPayout ||
        left.bankId.localeCompare(right.bankId),
    )) {
    if (!providers.has(signal.runFunding!.needId))
      providers.set(signal.runFunding!.needId, signal);
  }
  return signals.map((signal) => {
    const provider = signal.runFunding
      ? providers.get(signal.runFunding.needId)
      : undefined;
    if (!provider || provider === signal) return signal;
    const { runFunding, ...resident } = signal;
    return {
      ...resident,
      phase: "hold" as const,
      actionIds: [],
      rejectedActionIds: [
        ...signal.actionIds,
        ...(signal.rejectedActionIds ?? []),
      ],
      priorityClass: "P5" as const,
      value: 0,
      evidenceCodes: [
        `runner_credit_bank_equivalent_run_funding_owned_by:${provider.bankId}`,
      ],
    };
  });
}

function currentBankInstallOffer(
  input: AiDecisionInput,
  actionsById: ReadonlyMap<string, LegalAction>,
  ids: readonly string[],
  source: string,
): LegalAction {
  const offers = ids
    .map((id) => actionsById.get(id))
    .filter(
      (a): a is LegalAction =>
        actionMatchesCurrentDecision(input, a) &&
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.cardId === source,
    );
  if (offers.length !== 1 || ids.length !== 1)
    throw new PlanResolutionFailure("invalid_player_view_card_projection", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "rules_contract",
      removalCondition:
        "Bind one exact current ordinary bank installation offer for source " +
        source,
    });
  return offers[0]!;
}

function runnerCandidateProvidesCreditBankBuild(
  candidate: ActionSemanticCandidate,
): boolean {
  return (
    candidate.planOwnerBinding === undefined &&
    candidate.economyProjection?.kind === "stored_credit_build" &&
    candidate.economyProjection.storedCreditsAdded !== undefined &&
    candidate.economyProjection.storedCreditsAdded > 0 &&
    candidate.functionalEffects?.some(
      (effect) =>
        effect.kind === "counter_economy" &&
        effect.scope === "runner" &&
        effect.timing === "action" &&
        effect.economyMode === "bank_load" &&
        effect.resource === "credits",
    ) === true
  );
}

function runnerDevelopmentCashOutTargetCanMaterialize(
  evaluation: RunnerHandDevelopmentEvaluation,
): boolean {
  return (
    ((evaluation.availability === "missing_credits" &&
      evaluation.deferReason === "missing_credits") ||
      (evaluation.availability === "legal_now" &&
        evaluation.deferReason === "preserve_credit_floor")) &&
    evaluation.fundingNeed !== undefined &&
    evaluation.definitionId !== undefined &&
    !runnerDefinitionRequiresTargetedBypassPlan(evaluation.definitionId) &&
    runnerNoRunRecurringEconomyProfile(evaluation.definitionId) === undefined &&
    !evaluation.activationPrerequisites.some(
      (prerequisite) => prerequisite.kind === "same_turn_access",
    )
  );
}

function runnerMatureCreditBankDevelopmentFundingRoute(params: {
  input: AiDecisionInput;
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[];
  currentStoredCredits: number;
  estimatedPayout: number;
}): { evidenceCodes: string[] } | undefined {
  if (
    params.currentStoredCredits <= 0 ||
    params.estimatedPayout <= 0 ||
    params.input.playerView.own.clicks < 2
  ) {
    return undefined;
  }
  const basicCreditActionIds = new Set(
    params.input.legalActions
      .filter(
        (action) =>
          action.side === "runner" &&
          action.type === "gain_credit" &&
          action.source === "basic_action",
      )
      .map((action) => action.actionId),
  );
  if (basicCreditActionIds.size === 0) return undefined;
  const basicFundingClickBudget = Math.max(
    0,
    params.input.playerView.own.clicks - 1,
  );

  for (const evaluation of [...params.handDevelopment].sort(
    (left, right) =>
      right.priority - left.priority ||
      left.cardInstanceId.localeCompare(right.cardInstanceId),
  )) {
    const fundingNeed = evaluation.fundingNeed;
    if (
      !(
        (evaluation.availability === "missing_credits" &&
          evaluation.deferReason === "missing_credits") ||
        (evaluation.availability === "legal_now" &&
          evaluation.deferReason === "preserve_credit_floor")
      ) ||
      !runnerDevelopmentCashOutTargetIsPlanEligible(evaluation, 0) ||
      !fundingNeed ||
      !Number.isFinite(fundingNeed.targetCredits) ||
      !Number.isFinite(fundingNeed.installOrPlayCost) ||
      fundingNeed.targetCredits < fundingNeed.installOrPlayCost ||
      fundingNeed.targetCredits !==
        params.input.playerView.own.credits + fundingNeed.missingCredits ||
      fundingNeed.missingCredits < 2 ||
      fundingNeed.missingCredits > params.estimatedPayout ||
      fundingNeed.missingCredits > basicFundingClickBudget
    ) {
      continue;
    }
    return {
      evidenceCodes: [
        "runner_credit_bank_cashout_for_mature_development_funding",
        `runner_credit_bank_funding_target:${evaluation.cardInstanceId}`,
        `runner_credit_bank_funding_missing_credits:${fundingNeed.missingCredits}`,
        `runner_credit_bank_value_target_reached:${params.currentStoredCredits}`,
        `runner_credit_bank_replaced_basic_credit_clicks:${fundingNeed.missingCredits}`,
      ],
    };
  }
  return undefined;
}

function creditBanksBuiltThisTurn(input: AiDecisionInput): Set<string> {
  const keys = new Set<string>();
  const turn = input.playerView.turnSerial;
  if (turn === undefined || !Number.isSafeInteger(turn) || turn < 0)
    return keys;
  for (const event of mergedPublicHistory(input)) {
    const payload = event.publicPayload;
    const effects = Array.isArray(payload?.resolvedEffects)
      ? payload.resolvedEffects
      : [];
    if (
      event.type === "activated_card_ability" &&
      event.turnSerial === turn &&
      payload?.actor === "runner" &&
      typeof payload.sourceCardInstanceId === "string" &&
      typeof payload.sourceDefinitionId === "number" &&
      effects.some((effect) => effect.kind === "add_hosted_credits")
    )
      keys.add(
        String(payload.sourceDefinitionId) + ":" + payload.sourceCardInstanceId,
      );
  }
  return keys;
}

function runnerCreditBankRunFundingRoute(params: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  economy: RunnerEconomyPosture;
  runTargets: readonly RunnerRunTargetEvaluation[];
  cashOutActionIds: readonly string[];
  estimatedPayout: number;
  services: RunnerCreditBankServices;
}):
  | {
      evidenceCodes: string[];
      runFunding?: RunnerCreditBankSignal["runFunding"];
      priorityClass?: "P4";
    }
  | undefined {
  if (params.cashOutActionIds.length === 0) return undefined;
  const cashOutActionIds = new Set(params.cashOutActionIds);
  for (const evaluation of [...params.runTargets].sort((left, right) => {
    const urgencyDelta =
      Number(params.services.hasExactRunUrgency(right)) -
      Number(params.services.hasExactRunUrgency(left));
    return (
      urgencyDelta ||
      right.score - left.score ||
      left.actionId.localeCompare(right.actionId)
    );
  })) {
    if (
      evaluation.accessTargetKind === "archives" ||
      evaluation.knownAccessState === "known_no_current_payoff"
    ) {
      continue;
    }
    const remainingFundingClicks = runnerCreditBankRunFundingClickCapacity(
      params.input,
      evaluation.actionId,
    );
    if (remainingFundingClicks === undefined) continue;
    const requiredPostRunReserve =
      params.services.requiredPostRunReserve(evaluation);
    const admission = assessRunnerRunFundingAdmission({
      input: params.input,
      target: evaluation,
      runTargets: params.runTargets,
      economy: params.economy,
      urgentScoreThreat: params.services.hasExactRunUrgency(evaluation),
      ...(requiredPostRunReserve !== undefined
        ? { requiredPostRunReserve }
        : {}),
    });
    const terminalVisibleHazardFundingGap =
      params.services.terminalVisibleHazardFundingGap(evaluation);
    const directlySafeSameServerSibling = params.runTargets.some(
      (candidate) =>
        candidate.actionId !== evaluation.actionId &&
        candidate.targetServerId === evaluation.targetServerId &&
        params.services.isDirectlyMandatoryRun(candidate),
    );
    if (
      (!admission.admitted && terminalVisibleHazardFundingGap === undefined) ||
      directlySafeSameServerSibling
    ) {
      continue;
    }
    const knownRunFunding = creditBankFundsKnownUrgentRun({
      input: params.input,
      candidates: params.candidates,
      economy: params.economy,
      target: evaluation,
      admission,
      cashOutActionIds: params.cashOutActionIds,
      quoteAfterCashouts: params.services.quoteRunAfterCashoutRoute,
      ...(requiredPostRunReserve !== undefined
        ? { requiredPostRunReserve }
        : {}),
    });
    if (knownRunFunding) return knownRunFunding;
    const basicReplacement = creditBankReplacesBasicRunFunding({
      input: params.input,
      candidates: params.candidates,
      economy: params.economy,
      target: evaluation,
      admission,
      cashOutActionIds: params.cashOutActionIds,
      quoteAfterCashouts: params.services.quoteRunAfterCashoutRoute,
      ...(requiredPostRunReserve !== undefined
        ? { requiredPostRunReserve }
        : {}),
    });
    if (basicReplacement) return basicReplacement;
    if (params.services.hasExactRunUrgency(evaluation)) {
      for (const actionId of params.cashOutActionIds) {
        const continuation = params.services.runFundingAfterCashout(
          evaluation,
          actionId,
        );
        if (continuation)
          return {
            runFunding: {
              parentPlanInstanceId: continuation.parentPlanInstanceId,
              needId: continuation.needId,
              runActionId: evaluation.actionId,
              stateVersion: params.input.playerView.stateVersion,
              gap: continuation.gap,
              routeAssessment: continuation.routeAssessment,
            },
            evidenceCodes: continuation.routeAssessment.evidenceCodes,
          };
      }
    }
    const fundedTerminalTarget =
      params.services.terminalKnownPathFundingGap(evaluation) !== undefined
        ? params.cashOutActionIds
            .map((actionId) =>
              params.services.quoteRunAfterCashout(evaluation, actionId),
            )
            .find(
              (target) =>
                target !== undefined &&
                target.pathPassability === "reachable" &&
                target.routeQuote?.reachability === "guaranteed_access" &&
                target.routeQuote.unknownIceCount === 0 &&
                target.routeQuote.conditionalReasons.length === 0 &&
                target.prerunReserveQuote?.status !== "blocked" &&
                target.creditsAfterRun >= 0 &&
                (target.unavoidableVisibleIceHazardCount ?? 0) === 0 &&
                target.visibleTraceTagHazardUnavoidable !== true,
            )
        : undefined;
    const remoteFundingGap =
      terminalVisibleHazardFundingGap ?? admission.concreteFundingGap;
    const remoteFundingRoute =
      evaluation.accessTargetKind === "remote" &&
      ((admission.admitted &&
        (evaluation.prerunReserveQuote?.creditGap ?? 0) > 0 &&
        (evaluation.prerunReserveQuote?.unknownIceCount ?? 0) > 0) ||
        terminalVisibleHazardFundingGap !== undefined) &&
      params.services.hasExactRunUrgency(evaluation)
        ? searchFundingRoutes({
            demand: createRunnerCreditDemand({
              demandId: `run-support:${evaluation.actionId}`,
              sourcePlanId: `runner.contest_remote:${evaluation.targetServerId}`,
              purpose: "current_run",
              priority: "acute_hard_plan_blocker",
              hardness: "hard",
              deadline: "end_of_current_turn",
              currentCredits: params.input.playerView.own.credits,
              targetCredits:
                params.input.playerView.own.credits + remoteFundingGap,
            }),
            candidates: params.candidates.filter(
              (candidate) =>
                candidate.planOwnerBinding?.owner === "runner.credit_bank" &&
                candidate.economyProjection?.payoutMode === "all_available" &&
                candidate.economyProjection.sourcePool === "finite",
            ),
            remainingClicks: remainingFundingClicks,
            maxSteps: remainingFundingClicks,
            maxRoutes: 16,
            acceptRoute: (route) => {
              if (!cashOutActionIds.has(route.steps[0]?.actionId ?? ""))
                return false;
              const actionIds = route.steps.map((step) => step.actionId);
              if (actionIds.some((actionId) => actionId === undefined))
                return false;
              const funded = params.services.quoteRunAfterCashoutRoute(
                evaluation,
                actionIds as string[],
              );
              // Certify the admitted parent's actual hazard/reserve funding.
              // A local hazard gap is only a lower bound on the complete cost.
              // Unknown ICE does not become a guaranteed or terminal access.
              return (
                funded !== undefined &&
                funded.actionId === evaluation.actionId &&
                funded.targetServerId === evaluation.targetServerId &&
                funded.prerunReserveQuote?.status === "satisfied" &&
                (params.services.isDirectlyMandatoryRun(funded) ||
                  (funded.visibleTraceTagHazardUnavoidable !== true &&
                    (funded.unavoidableVisibleIceHazardCount ?? 0) === 0 &&
                    runnerRunTargetIsDirectlyConvertible({
                      target: funded,
                      economy: params.economy,
                      allowCreditFloorOverride: admission.urgentScoreThreat,
                      ...(requiredPostRunReserve !== undefined
                        ? { requiredPostRunReserve }
                        : {}),
                    })))
              );
            },
          }).routes.find(
            (route) =>
              route.status === "covered_guaranteed" &&
              route.horizon === "same_turn" &&
              cashOutActionIds.has(route.steps[0]?.actionId ?? ""),
          )
        : undefined;
    const exactUrgentConvertibleTarget =
      params.services.hasExactRunUrgency(evaluation) &&
      (remoteFundingRoute !== undefined ||
        fundedTerminalTarget !== undefined ||
        evaluation.score > 0 ||
        (terminalVisibleHazardFundingGap !== undefined &&
          terminalVisibleHazardFundingGap <= params.estimatedPayout)) &&
      (evaluation.recommendation === "gain_credits_first" ||
        remoteFundingRoute !== undefined);
    if (!exactUrgentConvertibleTarget) continue;
    const conversionFundingGap = remoteFundingRoute
      ? remoteFundingGap
      : fundedTerminalTarget
        ? Math.max(
            0,
            params.estimatedPayout - fundedTerminalTarget.creditsAfterRun,
          )
        : (terminalVisibleHazardFundingGap ?? admission.concreteFundingGap);
    if (conversionFundingGap <= 0) continue;
    const demand = createRunnerCreditDemand({
      demandId: `run-support:${evaluation.actionId}`,
      sourcePlanId:
        evaluation.accessTargetKind === "remote"
          ? `runner.contest_remote:${evaluation.targetServerId}`
          : `runner.pressure_central:${evaluation.targetServerId}`,
      purpose: "foreground_plan",
      priority: "current_foreground_plan",
      hardness: "hard",
      deadline: "end_of_current_turn",
      currentCredits: params.input.playerView.own.credits,
      targetCredits: params.input.playerView.own.credits + conversionFundingGap,
      evidence: [
        `run_funding_target:${evaluation.targetServerId}`,
        `run_funding_action:${evaluation.actionId}`,
        `run_funding_gap:${conversionFundingGap}`,
      ],
    });
    const route =
      remoteFundingRoute ??
      searchFundingRoutes({
        demand,
        // This certificate belongs to the bank payout itself. An unrelated
        // loan must not prune it before the bank's route can be materialized.
        candidates: fundedTerminalTarget
          ? params.candidates.filter((candidate) =>
              cashOutActionIds.has(candidate.actionId),
            )
          : params.candidates,
        remainingClicks: remainingFundingClicks,
        maxSteps: remainingFundingClicks,
        maxRoutes: 16,
      }).routes.find(
        (candidateRoute) =>
          candidateRoute.status === "covered_guaranteed" &&
          candidateRoute.horizon === "same_turn" &&
          candidateRoute.steps[0]?.actionId !== undefined &&
          cashOutActionIds.has(candidateRoute.steps[0].actionId),
      );
    if (route) {
      return {
        ...(fundedTerminalTarget || remoteFundingRoute
          ? {
              runFunding: {
                parentPlanInstanceId: planInstanceIdForProposal({
                  moduleId: "runner.contest_remote",
                  dedupeKey: `remote:${evaluation.targetServerId}`,
                }),
                needId: `run-support:remote:${evaluation.targetServerId}`,
                runActionId: evaluation.actionId,
                stateVersion: params.input.playerView.stateVersion,
                gap: conversionFundingGap,
                routeAssessment: {
                  stateVersion: params.input.playerView.stateVersion,
                  routeId: route.routeId,
                  status: route.status,
                  reliability: route.reliability,
                  horizon: route.horizon,
                  projectedGap: route.projectedGap,
                  totalClickCost: route.totalClickCost,
                  firstStepActionId: route.steps[0]!.actionId!,
                  evidenceCodes: route.evidence,
                },
              },
            }
          : {}),
        evidenceCodes: [
          `runner_credit_bank_bound_run_action:${evaluation.actionId}`,
          `runner_credit_bank_bound_run_target:${evaluation.targetServerId}`,
          `runner_credit_bank_bound_funding_demand:${demand.demandId}`,
          `runner_credit_bank_bound_funding_route:${route.routeId}`,
          `runner_credit_bank_bound_funding_gap:${conversionFundingGap}`,
          ...(fundedTerminalTarget
            ? ["runner_credit_bank_complete_terminal_path_after_cashout"]
            : []),
          ...(remoteFundingRoute
            ? [
                terminalVisibleHazardFundingGap !== undefined
                  ? "runner_credit_bank_terminal_hazard_and_reserve_after_cashout_route"
                  : "runner_credit_bank_complete_prerun_reserve_after_cashout_route",
              ]
            : []),
          ...(terminalVisibleHazardFundingGap !== undefined
            ? [
                `runner_credit_bank_terminal_visible_hazard_gap:${terminalVisibleHazardFundingGap}`,
              ]
            : [
                `runner_credit_bank_bound_admission_gap:${admission.concreteFundingGap}`,
                ...admission.evidenceCodes,
              ]),
        ],
      };
    }
  }
  return undefined;
}

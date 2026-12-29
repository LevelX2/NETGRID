import { installThenCentralRunDevelopments } from "../../runner/hand-development/install-then-central-run";
import { territorySearchDevelopments } from "../../runner/hand-development/territory-search-development";
import { hardwareSalvageDevelopments } from "../../runner/hand-development/hardware-salvage-development";
import { discardPriceHqInspectionDevelopments } from "../../runner/hand-development/discard-price-hq-inspection";
import type { RunnerHandDevelopmentEvaluation } from "../../runner/hand-development/hand-development-evaluation";
import {
  type RunnerEconomyPosture,
  type RunnerRunTargetEvaluation,
  quoteRunnerRunAfterGuaranteedFunding,
  quoteRunnerRunAfterGuaranteedBankCashouts,
} from "../../runner-run-target-evaluation";
import { type AiDecisionInput, isRemoteServerId } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { DeckCapabilityProfile } from "../../deck-capabilities";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { RunnerDevelopmentInstallServices } from "../../runner/hand-development/development-services";
import { optionalGripInstallDevelopments } from "../../runner/hand-development/optional-grip-install";
import type {
  RunnerPlanDomain,
  RunnerRunRiskReassessmentSignal,
} from "../../plans/runner-tactical-plan-contracts";
import type { ActiveRunnerRunRoot } from "../../plans/runner-run-origin-contract";
import type { RunnerExposeInformationSignal } from "../../runner/expose-information/expose-information-types";
import type { RunnerDiscardChoiceBinding } from "../../runner/defense-recovery/defense-types";
import type { DiscardKeepScorer } from "../discard-choice-selection";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { uniqueCoverageGaps } from "../../runner/rig-coverage/coverage-signals";
import {
  runnerKnownNeedDrawFacts,
  assessRunnerHandRotation,
} from "../runner-hand-rotation-assessment";
import {
  runnerRemoteHasCurrentContestMaterial,
  runnerRemoteHasKnownIceScheduledForRunnerTurnEndTrash,
  buildRunnerRemoteContestSignals,
} from "../../runner/remote-contest/remote-contest-signals";
import {
  runnerRunTargetCanConvertNow,
  runnerRunFundingSupport,
  runnerRunHasExactUrgency,
  bestRunTargetsByServer,
  runnerRunRequiredPostRunReserve,
} from "../../run-analysis/runner-plan-run-funding";
import {
  runnerCentralPressureHasMaterialMarginalValue,
  runnerCentralPressureCadence,
  buildRunnerCentralPressureSignals,
} from "../../runner/central-pressure/central-pressure-signals";
import { runnerExactFundingRouteContract } from "../runner-exact-funding-routes";
import { runnerRemoteCoveragePaymentNeed } from "../../runner/remote-contest/remote-contest-payment-need";
import type { RunnerRigDemandProjection } from "../../runner/rig-demand/runner-rig-demand-projection";
import { bindRunnerRigDemandProjectionToCoverageGaps } from "../runner-rig-demand-adapter";
import { bindRunnerSparePartMemoryCoverage } from "../../runner/rig-coverage/coverage-spare-part-memory";
import {
  runnerEconomyReserveFacts,
  buildRunnerEconomySignals,
} from "../../runner/economy/economy-signals";
import {
  runnerDefenseHandBufferFacts,
  runnerDefenseSupportSignals,
  buildRunnerDefenseSignals,
} from "../../runner/defense-recovery/defense-signals";
import { turnKey } from "../runtime-identifiers";
import { runnerTerminalContestThreat } from "../runner-terminal-contest-threat";
import { runnerCentralPressureDevelopmentSignals } from "../../runner/central-pressure/central-pressure-development";
import { runnerRunLockReleaseRoutes } from "../../run-analysis/runner-run-lock-release-routes";
import { runnerRecurringEconomySignals } from "../../runner/recurring-economy/recurring-economy-signals";
import { runnerRecurringEconomyRunDeferral } from "../../runner/recurring-economy/recurring-economy-run-deferral";
import { runnerRecentFutureEncounterDamageSafetyAbort } from "../../runner-damage-threat-assessment";
import { runnerNextCorpTurnGripBlocksAction } from "../../runner/defense-recovery/defense-dispositions";
import { buildRunnerCentralPressureFunding } from "../../runner/central-pressure/central-pressure-funding";
import { archivesIsKnownWithoutAgenda } from "../visible-server-agenda-facts";
import { bindRunnerCentralSelfTagProtection } from "../../runner/central-pressure/self-tag-protection-preparation";
import {
  reconcileRunnerCoverageRequesterBindings,
  bindRunnerCoverageSearchProgramTrashSacrifices,
} from "../../runner/rig-coverage/coverage-bindings";
import { runnerInstalledCardLiquidationChoiceSignal } from "../../runner/economy/installed-card-liquidation";
import {
  runnerLiquiditySaturationOptionDevelopment,
  runnerImmediateAgendaPointDevelopmentSignals,
  runnerHardwareSearchDevelopmentSignals,
  runnerEventInstallChoiceDevelopmentSignals,
  runnerProgramSearchStrategyDevelopmentSignals,
  runnerGenericDrawDevelopmentSignals,
} from "../../runner/hand-development/development-signals";
import { buildRunnerShellTradersPipelineSignals } from "../../runner/shell-traders/shell-traders-plan-signals";
import { runnerResourceLifecycleSignals } from "../../runner/resource-lifecycle/resource-lifecycle-signals";
import { runnerInstalledAgendaScoreSignals } from "../../runner/installed-agenda/installed-agenda-signals";
import {
  runnerImmediateAgendaPointTerminalWinSignals,
  runnerTerminalWinSignals,
} from "../../runner/terminal-win/terminal-win-signals";
import { runnerCreditBankSignals } from "../../runner/credit-bank/credit-bank-signals";
import {
  runnerTerminalRemoteContestVisibleHazardFundingGap,
  runnerTerminalRemoteContestIsDirectlyMandatory,
  runnerTerminalRemoteLastChanceKnownPathFundingGap,
} from "../../runner/remote-contest/remote-contest-admission";
import { runnerSameTurnDevelopmentFundingRoute } from "../../runner/hand-development/development-funding";
import { runnerBankRunFundingContinuation } from "../../run-analysis/runner-bank-run-funding-continuation";
import type { RunnerCorePlanDomain } from "../../plans/runner-core-plan-contracts";
import { runnerResourceLifecycleFundingNeeds } from "../../runner/resource-lifecycle/resource-lifecycle-funding-needs";
import { bindRunnerCreditBankDefenseFunding } from "../../runner/credit-bank/credit-bank-defense-funding";
import { reconcileRunnerCreditBankRunFunding } from "../../runner/credit-bank/credit-bank-funding-revalidation";
import { bindRunnerCreditBankCoverageFunding } from "../../runner/credit-bank/credit-bank-coverage-funding";
import { uniqueBy } from "../collection";
import { runnerRunFundingParentHasCurrentNeed } from "../../plans/runner-funding-parent";
import { runnerDelegatedFundingActionIds } from "./runner-dispositions";
import {
  currentBoundRunnerCoveragePaymentDraw,
  currentBoundRunnerDefensePaymentHandBuffer,
  currentBoundRunnerCoveragePaymentSearch,
  currentBoundRunnerCentralCoveragePayment,
  currentBoundRunnerCoveragePaymentInstall,
  currentBoundRunnerSelfCoveragePaymentInstallGap,
  currentBoundRunnerCoveragePaymentPreparation,
  currentBoundRunnerCentralPaymentInstall,
  reconcileBoundCentralPaymentPressure,
  currentBoundRunnerEconomyPaymentContinuation,
} from "../../runner/run-window/run-window-cost-offers";
import { runnerCoverageOwnedActionIds } from "../../runner/rig-coverage/coverage-actions";
import { buildRunnerCardDevelopmentSignals } from "../../runner/hand-development/development-discovery";
import { runnerUniqueCleanupDevelopments } from "../../runner/hand-development/unique-cleanup";
import {
  startInstallOverloadDevelopments,
  startInstallRepairDevelopments,
} from "../../runner/hand-development/start-install-overload";
import { hardwareRevealDevelopments } from "../../runner/hand-development/hardware-reveal";
import { freeMaintenanceDevelopments } from "../../runner/hand-development/free-maintenance";
import { normalMaintenanceDrawDevelopments } from "../../runner/hand-development/normal-maintenance-draw";
import { stackInspectionDevelopments } from "../../runner/hand-development/stack-inspection";
import { matchedDiscardPlayDevelopments } from "../../runner/hand-development/matched-discard-assessment";
import { handDiscardDevelopments } from "../../runner/hand-development/hand-discard-choice";
import { buildRunnerRunWindowSignals } from "../../runner/run-window/run-window-discovery";
import { runnerMaintenanceIncomeRepairSignals } from "../../runner/economy/maintenance-income-repair";

export type RunnerDecisionFacts = {
  handDevelopment: RunnerHandDevelopmentEvaluation[];
  economyKey: string;
  economy: RunnerEconomyPosture;
  runTargets: RunnerRunTargetEvaluation[];
};

type RunnerCoverageContext = {
  input: AiDecisionInput;
  actionCandidates: readonly ActionSemanticCandidate[];
  deckCapabilities: DeckCapabilityProfile;
  strategicIntent: RunnerStrategicIntentProfile;
  previous: ResidentPlanPortfolio | undefined;
  assessProgramInstallTarget: RunnerDevelopmentInstallServices["assessCard"];
};

export type RunnerDomainContext = RunnerCoverageContext & {
  evaluateInstallOption: Parameters<typeof optionalGripInstallDevelopments>[2];
  restrictedProgramInstallSequenceDevelopments: RunnerPlanDomain["developments"];
  activeRunRoot: ActiveRunnerRunRoot | undefined;
  runRiskReassessment: RunnerRunRiskReassessmentSignal | undefined;
  exposeInformation: readonly RunnerExposeInformationSignal[];
  discardChoiceBinding: RunnerDiscardChoiceBinding | undefined;
  discardKeepScore: DiscardKeepScorer | undefined;
};

export function discoverRunnerCoverageForFrame(
  context: RunnerCoverageContext,
  runFacts?: Pick<RunnerDecisionFacts, "runTargets" | "economy">,
): RunnerCoverageGapSignal[] {
  const {
    input,
    actionCandidates: candidates,
    deckCapabilities,
    strategicIntent,
    previous,
    assessProgramInstallTarget,
  } = context;
  const installedRoles = new Set(
    (input.playerView.own.rig ?? [])
      .filter((card) => card.maintenance !== true)
      .flatMap((card) => rolesForDeckDoctrineCard(card.definitionId)),
  );
  const discoveredCoverageGaps = uniqueCoverageGaps(
    input,
    candidates,
    runFacts,
    installedRoles,
    deckCapabilities,
    strategicIntent,
    runnerKnownNeedDrawFacts(input),
    {
      assessProgramInstallTarget,
      runnerRemoteHasCurrentContestMaterial,
      runnerRemoteHasKnownIceScheduledForRunnerTurnEndTrash,
      runnerRunTargetCanConvertNow,
      runnerRunFundingSupport,
      runnerCentralPressureHasMaterialMarginalValue,
      runnerCentralPressureCadence,
      runnerExactFundingRouteContract,
    },
  );
  const centralPayment = currentBoundRunnerCentralCoveragePayment(
    input,
    previous,
  );
  const paymentCoverage =
    centralPayment?.coverageGap ??
    runnerRemoteCoveragePaymentNeed(input, previous)?.coverageGap;
  return paymentCoverage
    ? [
        ...discoveredCoverageGaps
          .filter((gap) => gap.gapId !== paymentCoverage.gapId)
          .map((gap) => {
            // Remove only the already bound action from independent rediscovery;
            // unrelated gaps and their other current actions remain available.
            if (!centralPayment) return gap;
            const unbound = (id: string) =>
              !paymentCoverage.directSearchActionIds.includes(id) &&
              !paymentCoverage.installActionIds?.includes(id);
            return {
              ...gap,
              ...(gap.installActionIds ? {installActionIds: gap.installActionIds.filter(unbound)} : {}),
              directSearchActionIds: gap.directSearchActionIds.filter(unbound),
              ...(gap.directSearchChoiceBindings
                ? {
                    directSearchChoiceBindings:
                      gap.directSearchChoiceBindings.filter((binding) =>
                        unbound(binding.actionId),
                      ),
                  }
                : {}),
            };
          }),
        paymentCoverage,
      ]
    : discoveredCoverageGaps;
}

export function prepareRunnerDomain(
  context: RunnerDomainContext,
  facts: RunnerDecisionFacts,
  rigDemandProjection?: RunnerRigDemandProjection,
  discoveredCoverageGaps?: RunnerCoverageGapSignal[],
) {
  const {
    input,
    actionCandidates: candidates,
    deckCapabilities,
    strategicIntent,
    activeRunRoot,
    runRiskReassessment,
    exposeInformation,
    previous,
    discardChoiceBinding,
    restrictedProgramInstallSequenceDevelopments,
    discardKeepScore,
    assessProgramInstallTarget,
  } = context;
  const { economy, handDevelopment, runTargets } = facts;
  const currentCredits = input.playerView.own.credits;
  const remainingClicks = input.playerView.own.clicks;
  const projectedCoverageGaps =
    discoveredCoverageGaps ?? discoverRunnerCoverageForFrame(context, facts);
  const rigCoverageGaps = rigDemandProjection
    ? bindRunnerRigDemandProjectionToCoverageGaps({
        input,
        coverageGaps: projectedCoverageGaps,
        projection: rigDemandProjection,
      })
    : projectedCoverageGaps;
  const coverageGaps = bindRunnerSparePartMemoryCoverage(
    input,
    rigCoverageGaps,
    handDevelopment,
    discardKeepScore,
    assessProgramInstallTarget,
  );

  let runOwners: ReturnType<typeof buildRunOwners> | undefined;
  function buildRunOwners() {
    const economyReserve = runnerEconomyReserveFacts(input, economy);
    const defenseHandBuffer = runnerDefenseHandBufferFacts(
      input,
      runTargets,
      (target) =>
        runnerRunTargetCanConvertNow(input, economy, target, candidates),
    );
    const { handSize, damageThreat, minimumHandBuffer } = defenseHandBuffer;
    const defenseSupport = runnerDefenseSupportSignals(
      input,
      candidates,
      handDevelopment,
    );
    const { defenseSupportAllInstallActionIds } = defenseSupport;
    const {
      turnLiquidityFundingNeeds,
      portfolioReserveFundingNeeds,
      forgoTerminalDeckPressureCapacity,
    } = buildRunnerEconomySignals({
      input,
      candidates,
      economy,
      handDevelopment,
      previous,
      currentTurnKey: turnKey(input),
      reserve: economyReserve,
      minimumHandBuffer,
      findFundingRoute: (request) =>
        runnerExactFundingRouteContract(input, candidates, request),
    });
    const terminalContestThreat = runnerTerminalContestThreat(input);
    const exactCoverageRecoveryActionIds = new Set(
      coverageGaps.flatMap((gap) => [
        ...gap.directSearchActionIds,
        ...(gap.heapRecoveryPreparation
          ? [gap.heapRecoveryPreparation.actionId]
          : []),
      ]),
    );
    const accessPayoffCampaignSignals = runnerCentralPressureDevelopmentSignals(
      input,
      candidates,
      handDevelopment,
      runTargets,
      coverageGaps,
      strategicIntent,
      economy,
      minimumHandBuffer,
    );
    const runLockReleaseRoutes = runnerRunLockReleaseRoutes(
      input,
      candidates,
      previous,
    );
    const recurringEconomy = runnerRecurringEconomySignals(
      input,
      candidates,
      runTargets,
      economy,
      handDevelopment,
      strategicIntent,
      (target) => runnerRunHasExactUrgency(input, target),
      runLockReleaseRoutes,
    );
    const recurringEconomyRunDeferralEvidenceCode =
      runnerRecurringEconomyRunDeferral(recurringEconomy);
    const {
      defense: discoveredDefense,
      forgoUnsafeRunCapacity,
      runOnlyActionCapacity,
      confirmedDamageTaxedDrawActionIdSet,
    } = buildRunnerDefenseSignals({
      input,
      candidates,
      runTargets,
      strategicIntent,
      handBuffer: defenseHandBuffer,
      support: defenseSupport,
      exactCoverageRecoveryActionIds,
      forgoTerminalDeckPressureCapacity,
      discardChoiceBinding,
      services: {
        findFundingRoute: (request) =>
          runnerExactFundingRouteContract(input, candidates, request),
        runCanConvertNow: (target) =>
          runnerRunTargetCanConvertNow(input, economy, target, candidates),
      },
    });
    const pendingHandBuffer = currentBoundRunnerDefensePaymentHandBuffer(
      input,
      previous,
    );
    const baseDefense = pendingHandBuffer
      ? {
          ...discoveredDefense,
          ...pendingHandBuffer,
          minimumHandBuffer: Math.max(
            discoveredDefense.minimumHandBuffer,
            pendingHandBuffer.minimumHandBuffer,
          ),
        }
      : discoveredDefense;
    const recentSafetyAbort =
      runnerRecentFutureEncounterDamageSafetyAbort(input);
    // A preparation head and Defense must share the same current Grip
    // constraint. Keep exact urgent run offers eligible for their own owner.
    const targetedPreparationCandidates = candidates.filter(
      (candidate) =>
        !runnerNextCorpTurnGripBlocksAction(input, candidate, baseDefense) ||
        runTargets.some(
          (target) =>
            target.actionId === candidate.actionId &&
            runnerRunHasExactUrgency(input, target),
        ),
    );
    const { accessPayoffFundingNeeds, effectiveAccessPayoffCampaignSignals } =
      buildRunnerCentralPressureFunding({
        input,
        candidates,
        accessPayoffCampaignSignals,
        currentCredits,
        remainingClicks,
      });
    const constrainedRunCandidates =
      runOnlyActionCapacity && !forgoUnsafeRunCapacity
        ? bestRunTargetsByServer(input, economy, runTargets, candidates)
            .filter(
              (evaluation) =>
                evaluation.pathPassability === "reachable" &&
                evaluation.knownAccessState !== "known_no_current_payoff" &&
                !(
                  evaluation.targetServerId === "archives" &&
                  evaluation.hqInspection === undefined &&
                  archivesIsKnownWithoutAgenda(input)
                ) &&
                (evaluation.recommendation === "run_now" ||
                  evaluation.recommendation === "run_if_free") &&
                evaluation.score > 0,
            )
            .sort(
              (left, right) =>
                right.score - left.score ||
                left.targetServerId.localeCompare(right.targetServerId) ||
                left.actionId.localeCompare(right.actionId),
            )
            .slice(0, 1)
            .flatMap((evaluation) => {
              const candidate = candidates.find(
                (entry) => entry.actionId === evaluation.actionId,
              );
              return candidate
                ? [
                    {
                      candidate,
                      serverId: evaluation.targetServerId,
                      marginalValue: evaluation.score,
                      evidenceCode:
                        evaluation.evidence[0] ??
                        "best_restricted_run_capacity_target",
                    },
                  ]
                : [];
            })
        : [];
    function centralAndDefense(currentGaps: RunnerPlanDomain["coverageGaps"]) {
      const baseCentralPressure = buildRunnerCentralPressureSignals({
        input,
        candidates,
        targetedPreparationCandidates,
        strategicIntent,
        economy,
        runTargets,
        handDevelopment,
        previous,
        runLockReleaseRoutes,
        coverageGaps: currentGaps,
        damageThreat,
        recentSafetyAbort,
        handSize,
        minimumHandBuffer,
        forgoUnsafeRunCapacity,
        constrainedRunCandidates,
        effectiveAccessPayoffCampaignSignals,
        activeRunRoot,
        recurringEconomyRunDeferralEvidenceCode,
      });
      const payment = currentBoundRunnerCentralCoveragePayment(
        input,
        previous,
      );
      return bindRunnerCentralSelfTagProtection({
        input,
        candidates,
        runTargets,
        centralPressure: payment
          ? [
              ...baseCentralPressure.filter(
                (signal) => signal.pressureId !== payment.signal.pressureId,
              ),
              payment.signal,
            ]
          : baseCentralPressure,
        defense: baseDefense,
      });
    }
    const { centralPressure, defense } = centralAndDefense(coverageGaps);
    const remoteContests = buildRunnerRemoteContestSignals({
      input,
      previous,
      candidates,
      targetedPreparationCandidates,
      runTargets,
      runLockReleaseRoutes,
      economy,
      coverageGaps,
      terminalContestThreat,
      recentSafetyAbort,
      damageThreat,
      forgoUnsafeRunCapacity,
      constrainedRunCandidates,
      handDevelopment,
      recurringEconomyRunDeferralEvidenceCode,
      activeRunRoot,
    });
    return {
      centralPressure,
      remoteContests,
      defense,
      centralAndDefense,
      minimumHandBuffer,
      defenseSupportAllInstallActionIds,
      effectiveAccessPayoffCampaignSignals,
      accessPayoffFundingNeeds,
      recurringEconomy,
      runLockReleaseRoutes,
      forgoUnsafeRunCapacity,
      recentSafetyAbort,
      confirmedDamageTaxedDrawActionIdSet,
      turnLiquidityFundingNeeds,
      portfolioReserveFundingNeeds,
    };
  }

  return {
    rawCoverageGaps: projectedCoverageGaps,
    coverageGapsForRigDemand() {
      // A gap can supply a parent binding only after the requesting owner
      // admits that same need in this frame.
      const gaps = coverageGaps.some((gap) => gap.requesterPlanInstanceId)
        ? reconcileRunnerCoverageRequesterBindings({
            coverageGaps,
            ...(runOwners ??= buildRunOwners()),
          })
        : coverageGaps;
      return bindRunnerCoverageSearchProgramTrashSacrifices(
        input,
        { coverageGaps: gaps },
        assessProgramInstallTarget,
      ).coverageGaps;
    },
    finish(
      runWindowActionAssessments: NonNullable<
        RunnerPlanDomain["runWindows"][number]["actionAssessments"]
      >,
    ): RunnerPlanDomain {
      const {
        centralPressure: initialCentralPressure,
        remoteContests,
        defense: initialDefense,
        centralAndDefense,
        minimumHandBuffer,
        defenseSupportAllInstallActionIds,
        effectiveAccessPayoffCampaignSignals,
        accessPayoffFundingNeeds,
        recurringEconomy,
        runLockReleaseRoutes,
        forgoUnsafeRunCapacity,
        recentSafetyAbort,
        confirmedDamageTaxedDrawActionIdSet,
        turnLiquidityFundingNeeds,
        portfolioReserveFundingNeeds,
      } = (runOwners ??= buildRunOwners());
      const handRotationAssessment = assessRunnerHandRotation(
        input,
        handDevelopment,
      );
      const installedCardLiquidationChoice =
        runnerInstalledCardLiquidationChoiceSignal(input, candidates);
      const liquiditySaturationOptionDevelopment =
        runnerLiquiditySaturationOptionDevelopment(
          input,
          Math.max(10, economy.desiredCreditReserve + 3),
        );
      const shellTradersPipelines = buildRunnerShellTradersPipelineSignals({
        input,
        candidates,
        coverageGaps,
        handDevelopment,
        strategicIntent,
        deckCapabilities,
      });
      const resourceLifecycle = runnerResourceLifecycleSignals(
        input,
        candidates,
        (request) =>
          runnerExactFundingRouteContract(input, candidates, request),
        runTargets,
      );
      const installedAgendaScores = runnerInstalledAgendaScoreSignals(
        input,
        candidates,
      );
      const immediateAgendaPointTerminalWins =
        runnerImmediateAgendaPointTerminalWinSignals(input, candidates);
      const immediateAgendaPointDevelopments =
        runnerImmediateAgendaPointDevelopmentSignals(
          input,
          candidates,
          immediateAgendaPointTerminalWins,
        );
      const prospectiveCreditBanks = runnerCreditBankSignals(
        input,
        candidates,
        deckCapabilities,
        economy,
        runTargets,
        handDevelopment,
        initialDefense.minimumHandBuffer,
        {
          hasExactRunUrgency: (target) =>
            runnerRunHasExactUrgency(input, target),
          turnLiquidityFundingNeeds: [
            ...portfolioReserveFundingNeeds,
            ...turnLiquidityFundingNeeds,
          ],
          requiredPostRunReserve: (target) =>
            runnerRunRequiredPostRunReserve(input, candidates, economy, target),
          terminalVisibleHazardFundingGap: (target) =>
            runnerTerminalRemoteContestVisibleHazardFundingGap(input, target),
          isDirectlyMandatoryRun: (target) =>
            runnerTerminalRemoteContestIsDirectlyMandatory(input, target),
          terminalKnownPathFundingGap: (target) =>
            runnerTerminalRemoteLastChanceKnownPathFundingGap(input, target),
          quoteRunAfterCashout: (target, actionId) => {
            const fundingCandidate = candidates.find(
              (candidate) => candidate.actionId === actionId,
            );
            return fundingCandidate
              ? quoteRunnerRunAfterGuaranteedFunding({
                  input,
                  deckCapabilities,
                  fundingCandidate,
                  runActionId: target.actionId,
                  targetServerId: target.targetServerId,
                })
              : undefined;
          },
          quoteRunAfterCashoutRoute: (target, actionIds) => {
            const fundingCandidates = actionIds.map((actionId) =>
              candidates.find((candidate) => candidate.actionId === actionId),
            );
            if (fundingCandidates.some((candidate) => candidate === undefined))
              return undefined;
            return quoteRunnerRunAfterGuaranteedBankCashouts({
              input,
              deckCapabilities,
              fundingCandidates: fundingCandidates as ActionSemanticCandidate[],
              runActionId: target.actionId,
              targetServerId: target.targetServerId,
            });
          },
          developmentFundingRoute: (target) =>
            runnerSameTurnDevelopmentFundingRoute(input, candidates, target),
          runFundingAfterCashout: (target, actionId) =>
            runnerBankRunFundingContinuation(
              input,
              candidates,
              deckCapabilities,
              target,
              actionId,
            ),
        },
      );
      const runFundingNeeds = bestRunTargetsByServer(
        input,
        economy,
        runTargets,
        candidates,
      ).flatMap((evaluation) => {
        const safetyBlocked =
          recentSafetyAbort?.serverId === evaluation.targetServerId ||
          forgoUnsafeRunCapacity ||
          (evaluation.targetKind === "remote" &&
            runnerRemoteHasKnownIceScheduledForRunnerTurnEndTrash(
              input,
              evaluation.targetServerId,
            ));
        const support = safetyBlocked
          ? undefined
          : runnerRunFundingSupport(
              input,
              economy,
              evaluation,
              runTargets,
              candidates,
            );
        const bankFunding = support
          ? prospectiveCreditBanks.find(
              (bank) =>
                bank.runFunding?.parentPlanInstanceId ===
                  support.parentPlanInstanceId &&
                bank.runFunding.needId === support.needId,
            )?.runFunding
          : undefined;
        return support
          ? [
              {
                kind: "parent_plan_support" as const,
                needId: support.needId,
                driver: support.driver,
                targetCredits: support.targetCredits,
                currentCreditsAtRevalidation: currentCredits,
                gap: support.gap,
                priorityClass: support.priorityClass,
                parentPlanInstanceId: support.parentPlanInstanceId,
                revalidation: {
                  stateVersion: input.playerView.stateVersion,
                  status: "material_parent_open" as const,
                },
                routeActionIds: support.routeActionIds,
                routeAssessment: support.routeAssessment,
                evidenceCode: support.evidenceCode,
                ...(bankFunding
                  ? {
                      providerModuleId: "runner.credit_bank" as const,
                      gap: bankFunding.gap,
                      targetCredits: currentCredits + bankFunding.gap,
                      routeActionIds: [
                        bankFunding.routeAssessment.firstStepActionId!,
                      ],
                      routeAssessment: bankFunding.routeAssessment,
                    }
                  : {}),
              },
            ]
          : [];
      });
      const runLockFundingNeeds: RunnerCorePlanDomain["fundingNeeds"] =
        runLockReleaseRoutes.flatMap((route) =>
          route.supportNeedId && route.fundingGap > 0
            ? [
                {
                  kind: "parent_plan_support" as const,
                  needId: route.supportNeedId,
                  driver: {
                    kind: isRemoteServerId(route.serverId)
                      ? ("contest" as const)
                      : ("run" as const),
                    targetId: route.serverId,
                    reasonCode: "release_run_lock_for_bound_run_plan",
                  },
                  targetCredits: route.targetCredits,
                  currentCreditsAtRevalidation: currentCredits,
                  gap: route.fundingGap,
                  priorityClass: route.terminal
                    ? ("P2" as const)
                    : ("P4" as const),
                  parentPlanInstanceId: route.parentPlanInstanceId,
                  revalidation: {
                    stateVersion: input.playerView.stateVersion,
                    status: "material_parent_open" as const,
                  },
                  ...runnerExactFundingRouteContract(input, candidates, {
                    demandId: route.supportNeedId,
                    sourcePlanId: route.parentPlanInstanceId,
                    purpose: "foreground_plan",
                    priority: route.terminal
                      ? "acute_hard_plan_blocker"
                      : "current_foreground_plan",
                    hardness: "hard",
                    deadline: "end_of_current_turn",
                    targetCredits: route.targetCredits,
                    remainingClicks: Math.max(
                      0,
                      input.playerView.own.clicks - 1,
                    ),
                    allowStrategicExchange: true,
                    evidence: [
                      route.projectionEvidenceCode,
                      "run_lock_release_conversion_click_reserved:1",
                    ],
                  }),
                  evidenceCode: route.projectionEvidenceCode,
                },
              ]
            : [],
        );
      const resourceLifecycleFundingNeeds = runnerResourceLifecycleFundingNeeds(
        resourceLifecycle,
        currentCredits,
        input.playerView.stateVersion,
      );
      const protectedCreditBanks = bindRunnerCreditBankDefenseFunding(
        input,
        candidates,
        initialDefense,
        reconcileRunnerCreditBankRunFunding(
          prospectiveCreditBanks,
          input.playerView.stateVersion,
          { centralPressure: initialCentralPressure, remoteContests },
        ),
      );
      const coverageBankSupport = bindRunnerCreditBankCoverageFunding(
        input,
        candidates,
        coverageGaps,
        protectedCreditBanks,
        handDevelopment,
      );
      const pendingCoverageAcquisition =
        currentBoundRunnerCoveragePaymentPreparation(input, previous) ??
        currentBoundRunnerCoveragePaymentDraw(input, previous) ??
        currentBoundRunnerCoveragePaymentSearch(input, previous) ??
        currentBoundRunnerSelfCoveragePaymentInstallGap(input, previous);
      const fundedCoverageGaps = pendingCoverageAcquisition
        ? [
            ...coverageBankSupport.coverageGaps.filter(
              (gap) => gap.gapId !== pendingCoverageAcquisition.gapId,
            ),
            pendingCoverageAcquisition,
          ]
        : coverageBankSupport.coverageGaps;
      // Only a bound bank executor can displace the last-chance Central route.
      const urgentBankSupport = fundedCoverageGaps.some(
        (gap) =>
          gap.bankFunding !== undefined &&
          gap.bankFunding.actionId ===
            gap.sameTurnRunConversion?.bankCashOutActionId,
      );
      const { centralPressure, defense } = urgentBankSupport
        ? centralAndDefense(fundedCoverageGaps)
        : { centralPressure: initialCentralPressure, defense: initialDefense };
      const runFundingParents = { centralPressure, remoteContests };
      const creditBanks = urgentBankSupport
        ? reconcileRunnerCreditBankRunFunding(
            coverageBankSupport.creditBanks,
            input.playerView.stateVersion,
            runFundingParents,
          )
        : coverageBankSupport.creditBanks;
      const preDevelopmentFundingNeeds = uniqueBy(
        [
          ...runFundingNeeds.filter((need) =>
            runnerRunFundingParentHasCurrentNeed(runFundingParents, need),
          ),
          ...runLockFundingNeeds.filter(
            (need) =>
              need.kind === "parent_plan_support" &&
              runnerRunFundingParentHasCurrentNeed(runFundingParents, need),
          ),
          ...resourceLifecycleFundingNeeds,
          ...accessPayoffFundingNeeds,
          ...portfolioReserveFundingNeeds,
          ...turnLiquidityFundingNeeds,
        ],
        (need) => need.needId,
      );
      const delegatedFundingActionIds = runnerDelegatedFundingActionIds(
        input,
        {
          fundingNeeds: preDevelopmentFundingNeeds,
          coverageGaps: fundedCoverageGaps,
          defense,
          resourceLifecycle,
          centralPressure,
          remoteContests,
          developments: [],
        },
        candidates,
        input.playerView.stateVersion,
      );
      const economyPayment = currentBoundRunnerEconomyPaymentContinuation(
        input,
        previous,
      );
      if (economyPayment)
        delegatedFundingActionIds.add(economyPayment.actionId);
      const rejectedCreditBankActionIds = new Set(
        creditBanks.flatMap((signal) => signal.rejectedActionIds ?? []),
      );
      const coverageOwnedActionIds = runnerCoverageOwnedActionIds(
        input,
        candidates,
        fundedCoverageGaps,
      );
      const coveragePaymentInstall = currentBoundRunnerCoveragePaymentInstall(
        input,
        previous,
      );
      if (coveragePaymentInstall)
        coverageOwnedActionIds.add(coveragePaymentInstall.actionId);
      const centralPaymentInstall = currentBoundRunnerCentralPaymentInstall(
        input,
        previous,
      );
      const coverageSearchActionIds = new Set(
        fundedCoverageGaps.flatMap((gap) => [
          ...(gap.directSearchActionIds ?? []),
          ...(gap.preparationActionIds ?? []),
          ...(gap.searchEngineSetupActionIds ?? []),
          ...(gap.drawForAnswerActionIds ?? []),
          ...(gap.installActionIds ?? []),
          ...(gap.directSearchChoiceBindings ?? []).map(
            (binding) => binding.actionId,
          ),
        ]),
      );
      const { cardDevelopments, developmentFundingNeeds } =
        buildRunnerCardDevelopmentSignals({
          handDevelopment,
          effectiveAccessPayoffCampaignSignals,
          recurringEconomy,
          candidates,
          confirmedDamageTaxedDrawActionIdSet,
          input,
          coverageOwnedActionIds,
          ...(centralPaymentInstall
            ? {
                suspendedSpecialistInstallActionId:
                  centralPaymentInstall.actionId,
              }
            : {}),
          coverageGaps: fundedCoverageGaps,
          centralPressure,
          runTargets,
          creditBanks,
          resourceLifecycle,
          installedAgendaScores,
          immediateAgendaPointTerminalWins,
          immediateAgendaPointDevelopments,
          shellTradersPipelines,
          defenseSupportAllInstallActionIds,
          exposeInformation,
          delegatedFundingActionIds,
          fundingNeeds: preDevelopmentFundingNeeds,
          economy,
          minimumHandBuffer,
          assessProgramInstallTarget,
          discardKeepScore,
          remainingClicks,
          rejectedCreditBankActionIds,
          coverageSearchActionIds,
        });
      const fundingNeeds = uniqueBy(
        [...preDevelopmentFundingNeeds, ...developmentFundingNeeds],
        (need) => need.needId,
      );
      const developments = [
        ...runnerUniqueCleanupDevelopments(input, candidates),
        ...installThenCentralRunDevelopments(input, candidates),
        ...normalMaintenanceDrawDevelopments(input, candidates),
        ...freeMaintenanceDevelopments(input, candidates),
        ...startInstallOverloadDevelopments(input, candidates),
        ...startInstallRepairDevelopments(input, candidates),
        ...hardwareRevealDevelopments(input, candidates),
        ...stackInspectionDevelopments(input, candidates, discardKeepScore),
        ...runnerHardwareSearchDevelopmentSignals(
          input,
          candidates,
          strategicIntent,
          minimumHandBuffer,
        ),
        ...handDiscardDevelopments(input, candidates, discardKeepScore),
        ...matchedDiscardPlayDevelopments(input, candidates, discardKeepScore),
        ...discardPriceHqInspectionDevelopments(input, discardKeepScore),
        ...hardwareSalvageDevelopments(input, discardKeepScore),
        ...territorySearchDevelopments(input),
        ...optionalGripInstallDevelopments(
          input,
          candidates,
          context.evaluateInstallOption,
          assessProgramInstallTarget,
        ),
        ...runnerEventInstallChoiceDevelopmentSignals(
          input,
          candidates,
          previous,
        ),
        ...immediateAgendaPointDevelopments,
        ...cardDevelopments,
        ...restrictedProgramInstallSequenceDevelopments,
        ...runnerProgramSearchStrategyDevelopmentSignals(
          input,
          candidates,
          strategicIntent,
          fundedCoverageGaps,
          handDevelopment,
          minimumHandBuffer,
          previous,
        ),
        ...runnerGenericDrawDevelopmentSignals(
          input,
          candidates,
          strategicIntent,
          fundedCoverageGaps,
          handRotationAssessment,
          liquiditySaturationOptionDevelopment,
          economy,
          runTargets,
        ),
      ];
      const { runWindows } = buildRunnerRunWindowSignals({
        previous,
        candidates,
        input,
        economy,
        activeRunRoot,
        runRiskReassessment,
        runWindowActionAssessments,
        runTargets,
      });
      const coverageGapsWithResidentRequesters =
        reconcileRunnerCoverageRequesterBindings({
          coverageGaps: fundedCoverageGaps,
          centralPressure,
          remoteContests,
        });
      return {
        fundingNeeds,
        maintenanceIncomeRepairs: runnerMaintenanceIncomeRepairSignals(
          input,
          candidates,
        ),
        coverageGaps: coverageGapsWithResidentRequesters,
        ...(coveragePaymentInstall ? { coveragePaymentInstall } : {}),
        creditBanks,
        recurringEconomy,
        installedCardLiquidationChoices: installedCardLiquidationChoice
          ? [installedCardLiquidationChoice]
          : [],
        resourceLifecycle,
        installedAgendaScores,
        shellTradersPipelines,
        defense,
        terminalWins: runnerTerminalWinSignals(
          input,
          candidates,
          immediateAgendaPointTerminalWins,
        ),
        centralPressure: reconcileBoundCentralPaymentPressure(
          centralPressure,
          input,
          previous,
        ),
        remoteContests,
        developments,
        exposeInformation: exposeInformation.map((signal) =>
          structuredClone(signal),
        ),
        runWindows,
        runTargetEvaluations: runTargets.map((evaluation) =>
          structuredClone(evaluation),
        ),
      };
    },
  };
}

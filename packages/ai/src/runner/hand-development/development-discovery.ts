import { runnerDeckHostDevelopments } from "./deck-host-development";
import { connectionPublicityDevelopment } from "./connection-publicity";
import { runnerHeapShuffleRecoveryDevelopments } from "./heap-shuffle-recovery";
import { runnerDeckCreditDevelopments } from "./deck-credit-development";
import { runnerFragileHardwareDevelopments } from "./fragile-hardware-development";
import { runnerHardwareDiscountDevelopments } from "./hardware-discount-development";
import { runnerCyberpunkSearchDevelopments } from "./cyberpunk-search-development";
import { runnerHardwareBundleDevelopments } from "./hardware-install-bundle-development";
import { runnerStealthRefreshDevelopments } from "./stealth-refresh-development";
import {
  installedBreakerStrengthDevelopments,
  isInstalledBreakerStrengthCounterAction,
} from "./installed-breaker-strength-development";
import { runnerUnfundedStealthConsumers } from "../../runtime/runner-breaker-supply";
import { currentRunnerReserveTradePreparation } from "../../actions/runner-reserve-trade-facts";
import {
  assessReserveTradeSource,
  runnerReserveTradePreparations,
} from "./reserve-trade-development";
import { runnerSparePartMemoryDevelopments } from "./spare-part-memory-development";
import { assessProgramReserveDevelopment } from "./program-reserve-development";
import { runnerProgramSwapDevelopments } from "./program-swap-development";
import { coreDamageRepairDevelopments } from "./core-damage-repair";
import { runnerHandRepairDevelopments } from "./maintenance-hand-repair";
import { runnerPostBreakDerezRepairDevelopments } from "./post-break-derez-repair";
import { runnerCentralMultiaccessRepairDevelopments } from "./central-multiaccess-repair";
import { type RunnerCorePlanDomain } from "../../plans/runner-core-plan-contracts";
import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { runnerCandidateSourceDefinitionId } from "../../runtime/runner-action-source-facts";

import { runnerInstallDefinitionCoversCoverageGap } from "../rig-coverage/coverage-plan-module";
import { runnerDevelopmentFundingMilestone } from "../../plans/runner-development-contracts";
import { type RunnerPlanDomain } from "../../plans/runner-tactical-plan-contracts";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";
import {
  runnerCandidateIsOneShotSearch,
  runnerCandidateIsOptionalProgramTrashInstall,
} from "../../runtime/runner-development-action-facts";
import { runnerExactFundingRouteContract } from "../../runtime/runner-exact-funding-routes";
import {
  runnerStrategicExchangeHardExclusion,
  runnerStrategicExchangeRequiresBoundParent,
} from "../../runtime/runner-strategic-exchange";
import { assessRunnerSuccessfulRunCreditInvestment } from "../../runtime/runner-successful-run-credit-investment";
import { runnerLastClickInstallPreservesHandBuffer } from "./last-click-install-admission";
import {
  runnerDefinitionRequiresTargetedBypassPlan,
  runnerGenericDevelopmentMayOwnAction,
} from "../run-window/runner-targeted-bypass-plan";
import type { RunnerExposeInformationSignal } from "../expose-information/expose-information-types";
import { runnerMatchpointReserveBlocksOverlappingBreakerInstall } from "../rig-coverage/coverage-dispositions";
import { runnerCoverageRecoveryTarget } from "../rig-coverage/coverage-support";
import {
  restrictedActionCapacityHasProductiveFollowup,
  runnerRestrictedProgramInstallSequenceCommitment,
} from "./development-restricted-sequence";
import {
  runnerCandidateExecutesHeapRecovery,
  runnerCandidateExecutesTopHeapRecovery,
  runnerEventInstallChoiceCommitment,
  runnerRecoveryActionContract,
  runnerRecoverySearchCommitment,
} from "./development-search-targets";
import type { RunnerDevelopmentInstallServices } from "./development-services";
import { runnerAccessPayoffDevelopmentLacksBoundAccessRoute } from "./development-signals";
import type { RunnerHandDevelopmentEvaluation } from "./hand-development-evaluation";
import { runnerInstallTaxTarget } from "./ice-install-tax-target";
import { assessPassiveStrengthInvestment } from "./passive-strength-investment";
import { assessRunStrengthStock } from "./run-strength-stock";
import { assessPostBreakDerezDevelopment } from "./post-break-derez-development";
import { assessConditionalStrengthSupportDevelopment } from "./conditional-strength-support-development";
import { assessConditionalBreakerStrengthDevelopment } from "./conditional-breaker-strength-development";
import { runnerReserveIncomeAlternativeDispositions } from "../economy/funding-income-alternatives";
import type { RunnerFundingNeedSignal } from "../../plans/runner-funding-contracts";

export function buildRunnerCardDevelopmentSignals({
  handDevelopment,
  effectiveAccessPayoffCampaignSignals,
  recurringEconomy,
  candidates,
  confirmedDamageTaxedDrawActionIdSet,
  input,
  coverageOwnedActionIds,
  suspendedSpecialistInstallActionId,
  coverageGaps,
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
  fundingNeeds,
  economy,
  minimumHandBuffer,
  assessProgramInstallTarget,
  discardKeepScore,
  remainingClicks,
  rejectedCreditBankActionIds,
  coverageSearchActionIds,
}: {
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[];
  effectiveAccessPayoffCampaignSignals: RunnerPlanDomain["centralPressure"];
  recurringEconomy: NonNullable<RunnerPlanDomain["recurringEconomy"]>;
  candidates: readonly ActionSemanticCandidate[];
  confirmedDamageTaxedDrawActionIdSet: ReadonlySet<string>;
  input: AiDecisionInput;
  coverageOwnedActionIds: ReadonlySet<string>;
  suspendedSpecialistInstallActionId?: string;
  coverageGaps: RunnerPlanDomain["coverageGaps"];
  centralPressure: RunnerPlanDomain["centralPressure"];
  runTargets: readonly RunnerRunTargetEvaluation[];
  creditBanks: RunnerPlanDomain["creditBanks"];
  resourceLifecycle: NonNullable<RunnerPlanDomain["resourceLifecycle"]>;
  installedAgendaScores: NonNullable<RunnerPlanDomain["installedAgendaScores"]>;
  immediateAgendaPointTerminalWins: RunnerPlanDomain["terminalWins"];
  immediateAgendaPointDevelopments: RunnerPlanDomain["developments"];
  shellTradersPipelines: NonNullable<RunnerPlanDomain["shellTradersPipelines"]>;
  defenseSupportAllInstallActionIds: readonly string[];
  exposeInformation: readonly RunnerExposeInformationSignal[];
  delegatedFundingActionIds: ReadonlySet<string>;
  fundingNeeds: readonly RunnerFundingNeedSignal[];
  economy: RunnerEconomyPosture;
  minimumHandBuffer: number;
  assessProgramInstallTarget: RunnerDevelopmentInstallServices["assessCard"];
  discardKeepScore: DiscardKeepScorer | undefined;
  remainingClicks: number;
  rejectedCreditBankActionIds: ReadonlySet<string>;
  coverageSearchActionIds: ReadonlySet<string>;
}): {
  cardDevelopments: RunnerPlanDomain["developments"];
  developmentFundingNeeds: RunnerCorePlanDomain["fundingNeeds"];
} {
  const reserveTrades = runnerReserveTradePreparations(input, discardKeepScore);
  const sparePartMemory = runnerSparePartMemoryDevelopments(
    input,
    handDevelopment,
    discardKeepScore,
    assessProgramInstallTarget,
  ).filter(
    (signal) => !signal.actionIds.some((id) => coverageOwnedActionIds.has(id)),
  );
  const deckHostSwitches = runnerDeckHostDevelopments(input);
  const programSwaps = runnerProgramSwapDevelopments(input).filter(
    (signal) => !signal.actionIds.some((id) => coverageOwnedActionIds.has(id)),
  );
  const publicity = connectionPublicityDevelopment(
    input,
    candidates,
    runTargets,
    minimumHandBuffer,
  );
  const specialistOwnedActionIds = new Set([
    ...(suspendedSpecialistInstallActionId
      ? [suspendedSpecialistInstallActionId]
      : []),
    ...publicity.flatMap((signal) => signal.actionIds),
    ...input.legalActions
      .filter((action) => currentRunnerReserveTradePreparation(input, action))
      .map((action) => action.actionId),
    ...sparePartMemory.flatMap((signal) => signal.actionIds),
    ...deckHostSwitches.flatMap((signal) => signal.actionIds),
    ...programSwaps.flatMap((signal) => signal.actionIds),
    ...creditBanks.flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
    ...(recurringEconomy ?? []).flatMap((signal) => signal.actionIds),
    ...(resourceLifecycle ?? []).flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
    ...(installedAgendaScores ?? []).map((signal) => signal.actionId),
    ...immediateAgendaPointTerminalWins.flatMap(
      (signal) => signal.actionIds ?? [],
    ),
    ...immediateAgendaPointDevelopments.flatMap((signal) => signal.actionIds),
    ...shellTradersPipelines.flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActions ?? []).map(({ actionId }) => actionId),
    ]),
    ...defenseSupportAllInstallActionIds,
    ...exposeInformation.flatMap(
      (signal) => signal.actionIds ?? [signal.selectedActionId],
    ),
  ]);
  const fundingIncomeAlternatives = new Set(
    runnerReserveIncomeAlternativeDispositions({
      input,
      candidates,
      fundingNeeds,
      independentlyOwnedActionIds: new Set([
        ...delegatedFundingActionIds,
        ...coverageOwnedActionIds,
        ...specialistOwnedActionIds,
      ]),
    }).map((disposition) => disposition.actionId),
  );
  // A paid strength marker cannot buy a required break. Keep other legal
  // targets of the same event, including the exact terminal line below.
  const strengthOffers = input.legalActions.filter(
    isInstalledBreakerStrengthCounterAction,
  );
  const unfunded = strengthOffers.length
    ? runnerUnfundedStealthConsumers(input)
    : [];
  const unpoweredStrengthActions = new Set(
    strengthOffers
      .filter((a) =>
        unfunded.some((c) => c.instanceId === a.payload?.targetCardId),
      )
      .map((a) => a.actionId),
  );
  const actions = currentLegalActionsById(input);
  const delegatedInstalls = new Set([
    ...specialistOwnedActionIds,
    ...coverageOwnedActionIds,
    ...coverageGaps.flatMap((gap) => gap.reserveRejectedInstallActionIds ?? []),
  ]);
  const handCardDevelopments: RunnerPlanDomain["developments"] =
    handDevelopment.flatMap((original): RunnerPlanDomain["developments"] => {
      // The card evaluation has one representative. Only its concrete subtype
      // is delegated to Coverage. Other direct modes can have their own use.
      let evaluation = original;
      const representative =
        original.legalActionId && actions.get(original.legalActionId);
      if (
        representative &&
        representative.type === "install_card" &&
        typeof representative.payload?.selectedSubtype === "string" &&
        !original.hostedBreakerDevelopment?.admitted &&
        delegatedInstalls.has(representative.actionId)
      ) {
        const independent = candidates.find((candidate) => {
          if (
            candidate.sourceCardInstanceId !== original.cardInstanceId ||
            candidate.sourceDefinitionId !== original.definitionId ||
            candidate.semanticActionType !== "install.card" ||
            delegatedInstalls.has(candidate.actionId)
          )
            return false;
          const variant = actions.get(candidate.actionId);
          return (
            variant?.type === "install_card" &&
            variant.source === representative.source &&
            typeof variant.payload?.selectedSubtype === "string" &&
            variant.payload.runnerProgramTrashBeforeInstall !== true &&
            variant.payload.hostOnCardId ===
              representative.payload?.hostOnCardId &&
            variant.payload.hostCardId === representative.payload?.hostCardId
          );
        });
        if (!independent) return [];
        evaluation = { ...original, legalActionId: independent.actionId };
      }
      const runStrengthStock = assessRunStrengthStock(
        input,
        evaluation,
        runTargets,
        economy,
      );
      const counterInvestment = assessConditionalStrengthSupportDevelopment(
        input,
        evaluation,
        runTargets,
        economy,
      );
      const derezInvestment = assessPostBreakDerezDevelopment(
        input,
        evaluation,
        runTargets,
        economy,
      );
      const conditionalStrengthInvestment =
        assessConditionalBreakerStrengthDevelopment(
          input,
          evaluation,
          runTargets,
          economy,
        );
      const reserveDevelopment = assessProgramReserveDevelopment(
        input,
        evaluation,
        runTargets,
        economy,
      );
      const tradeInvestment = assessReserveTradeSource(
        input,
        evaluation,
        economy,
        discardKeepScore,
      );
      const strengthInvestment =
        tradeInvestment ??
        reserveDevelopment ??
        conditionalStrengthInvestment ??
        derezInvestment ??
        counterInvestment ??
        assessPassiveStrengthInvestment(
          input,
          evaluation,
          runTargets,
          economy,
        ) ??
        runStrengthStock ??
        (evaluation.hostedBreakerDevelopment?.admitted
          ? evaluation.hostedBreakerDevelopment
          : undefined);
      if (strengthInvestment && !strengthInvestment.admitted) return [];
      const executableNow =
        evaluation.availability === "legal_now" &&
        (evaluation.deferReason === "none" ||
          (strengthInvestment?.admitted === true &&
            evaluation.deferReason === "no_current_need"));
      const waitingForCredits =
        evaluation.availability === "missing_credits" &&
        evaluation.deferReason === "missing_credits" &&
        evaluation.fundingNeed !== undefined;
      const waitingForReserve =
        evaluation.availability === "legal_now" &&
        evaluation.deferReason === "preserve_credit_floor" &&
        evaluation.fundingNeed !== undefined &&
        evaluation.fundingNeed.reason !== "cannot_pay";
      if (
        (!executableNow && !waitingForCredits && !waitingForReserve) ||
        !evaluation.definitionId
      ) {
        return [];
      }
      if (runnerDefinitionRequiresTargetedBypassPlan(evaluation.definitionId)) {
        return [];
      }
      if (
        effectiveAccessPayoffCampaignSignals.some(
          (signal) =>
            signal.accessPayoffCampaign?.payoffCardInstanceId ===
            evaluation.cardInstanceId,
        )
      ) {
        return [];
      }
      if (
        recurringEconomy.some(
          (signal) => signal.commitmentId === evaluation.cardInstanceId,
        )
      ) {
        return [];
      }
      if (
        evaluation.activationPrerequisites.some(
          (prerequisite) => prerequisite.kind === "same_turn_access",
        )
      ) {
        return [];
      }
      const candidate = executableNow
        ? candidates.find(
            (entry) =>
              entry.sourceDefinitionId === evaluation.definitionId &&
              entry.sourceCardInstanceId === evaluation.cardInstanceId &&
              entry.actionId === evaluation.legalActionId,
          )
        : undefined;
      if (executableNow && !candidate) return [];
      if (
        candidate &&
        !runnerLastClickInstallPreservesHandBuffer(
          input,
          candidate,
          evaluation,
          minimumHandBuffer,
        )
      )
        return [];
      if (
        candidate?.economyProjection !== undefined &&
        candidate.economyProjection.kind === "immediate_liquid" &&
        candidate.economyProjection.timing === "immediate" &&
        candidate.economyProjection.creditRestriction === "general" &&
        candidate.economyProjection.netHandDelta !== undefined &&
        input.playerView.own.gripOrHq.length +
          candidate.economyProjection.netHandDelta <
          Math.min(input.playerView.own.gripOrHq.length, minimumHandBuffer)
      )
        return [];
      if (
        candidate !== undefined &&
        confirmedDamageTaxedDrawActionIdSet.has(candidate.actionId)
      ) {
        return [];
      }
      if (
        candidate !== undefined &&
        runnerMatchpointReserveBlocksOverlappingBreakerInstall(
          input,
          candidate,
          coverageOwnedActionIds,
          coverageGaps,
        )
      ) {
        return [];
      }
      if (
        candidate !== undefined &&
        runnerStrategicExchangeRequiresBoundParent(candidate)
      ) {
        // Irreversible financing is support for an already selected parent
        // plan, never a standalone board-development objective.
        return [];
      }
      if (
        candidate !== undefined &&
        runnerStrategicExchangeHardExclusion(input, candidate) !== undefined
      ) {
        // The development owner remains authoritative for the card, but a
        // terminal or unquoted exchange must not materialize an executable
        // plan route that conflicts with its own fail-closed disposition.
        return [];
      }
      if (
        candidate !== undefined &&
        centralPressure.some((signal) =>
          signal.preparationActionIds?.includes(candidate.actionId),
        )
      ) {
        return [];
      }
      if (
        runnerAccessPayoffDevelopmentLacksBoundAccessRoute(
          evaluation,
          candidate,
          runTargets,
          coverageGaps,
        )
      ) {
        return [];
      }
      if (
        candidate !== undefined &&
        !runnerGenericDevelopmentMayOwnAction(candidate)
      ) {
        return [];
      }
      const executableCardActionCandidates =
        executableNow && candidate
          ? candidates.filter((entry) => {
              if (
                (evaluation.hostedBreakerDevelopment?.admitted &&
                  entry.actionId !==
                    evaluation.hostedBreakerDevelopment.actionId) ||
                entry.sourceCardInstanceId !== evaluation.cardInstanceId ||
                entry.actionType !== candidate.actionType ||
                entry.semanticActionType !== candidate.semanticActionType ||
                unpoweredStrengthActions.has(entry.actionId) ||
                delegatedInstalls.has(entry.actionId)
              ) {
                return false;
              }
              return (
                runnerCandidateIsOptionalProgramTrashInstall(
                  input,
                  candidate,
                ) || !runnerCandidateIsOptionalProgramTrashInstall(input, entry)
              );
            })
          : [];
      if (
        candidate &&
        unpoweredStrengthActions.has(candidate.actionId) &&
        executableCardActionCandidates.length === 0
      )
        return [];
      const installTax =
        candidate?.actionType === "install_card"
          ? runnerInstallTaxTarget(
              input,
              evaluation.definitionId,
              executableCardActionCandidates,
            )
          : undefined;
      if (installTax && !installTax.target) return [];
      if (
        (candidate !== undefined &&
          specialistOwnedActionIds.has(candidate.actionId)) ||
        (evaluation.legalActionId !== undefined &&
          specialistOwnedActionIds.has(evaluation.legalActionId))
      ) {
        return [];
      }
      if (
        candidate !== undefined &&
        coverageOwnedActionIds.has(candidate.actionId)
      ) {
        return [];
      }
      const ownedByActiveEconomyPlan =
        candidate !== undefined &&
        delegatedFundingActionIds.has(candidate.actionId);
      if (
        ownedByActiveEconomyPlan ||
        (candidate !== undefined &&
          fundingIncomeAlternatives.has(candidate.actionId))
      )
        return [];
      const evaluationDefinitionId = evaluation.definitionId;
      const assignedCoveragePlanIds = evaluationDefinitionId
        ? coverageGaps
            .filter(
              (gap) =>
                // An explicit coverage route may own a different legal install
                // for this card (for example a program swap). That does not
                // delegate the plain install to Coverage.
                (evaluation.legalActionId === undefined ||
                  gap.installActionIds === undefined ||
                  gap.installActionIds.includes(evaluation.legalActionId) ||
                  // The exact rejected payment still belongs to Coverage.
                  // Development must not readmit it as a generic install.
                  gap.reserveRejectedInstallActionIds?.includes(
                    evaluation.legalActionId,
                  )) &&
                (gap.handAnswerDefinitionId === evaluationDefinitionId ||
                  candidates.some(
                    (boundCandidate) =>
                      gap.installActionIds?.includes(boundCandidate.actionId) &&
                      runnerCandidateSourceDefinitionId(
                        input,
                        boundCandidate,
                      ) === evaluationDefinitionId,
                  )) &&
                runnerInstallDefinitionCoversCoverageGap(
                  evaluationDefinitionId,
                  rolesForDeckDoctrineCard(evaluationDefinitionId),
                  gap.requiredRole,
                  input.legalActions.find(
                    (action) => action.actionId === evaluation.legalActionId,
                  )?.payload?.selectedSubtype,
                ),
            )
            .map((gap) => `runner.rig_and_coverage:${gap.gapId}`)
        : [];
      if (
        candidate &&
        runTargets.some(
          (runEvaluation) => runEvaluation.actionId === candidate.actionId,
        )
      ) {
        return [];
      }
      const restrictedCapacitySetup =
        candidate?.actionCapacityProjection?.kind ===
          "immediate_restricted_gain" &&
        candidate.actionCapacityProjection.followupActionCapacity > 0;
      const restrictedProgramInstallCommitment =
        executableNow &&
        candidate?.actionCapacityProjection?.restriction ===
          "program_install_only"
          ? runnerRestrictedProgramInstallSequenceCommitment(
              input,
              candidate,
              handDevelopment,
              economy.minimumCreditFloor,
            )
          : undefined;
      const eventInstallChoiceCommitment = candidate
        ? runnerEventInstallChoiceCommitment(
            input,
            candidate,
            handDevelopment,
            assessProgramInstallTarget,
          )
        : undefined;
      const recoverySearchAction =
        candidate !== undefined &&
        runnerCandidateExecutesHeapRecovery(input, candidate);
      const recoverySearchCommitment =
        recoverySearchAction && discardKeepScore
          ? runnerRecoverySearchCommitment(input, candidate, discardKeepScore)
          : undefined;
      if (recoverySearchAction && !recoverySearchCommitment) {
        return [];
      }
      const unboundOneShotSearch =
        executableNow &&
        evaluation.developmentRole === "draw_or_search_engine" &&
        candidate?.actionType === "play_event" &&
        runnerCandidateIsOneShotSearch(candidate) &&
        !recoverySearchCommitment &&
        !coverageOwnedActionIds.has(candidate.actionId);
      if (unboundOneShotSearch) {
        return [];
      }
      if (
        executableNow &&
        candidate &&
        restrictedCapacitySetup &&
        candidate.actionCapacityProjection?.restriction ===
          "program_install_only" &&
        restrictedProgramInstallCommitment === undefined
      ) {
        return [
          {
            developmentId: `card:${evaluation.cardInstanceId}`,
            definitionId: evaluation.definitionId,
            targetKind: "capability" as const,
            phase: "prepare_restricted_sequence" as const,
            purposeCode: "prepare_productive_program_install_sequence",
            assignedDomainPlanIds: assignedCoveragePlanIds,
            duplicateAlreadyInstalled: false,
            affordableOrSupportable: false,
            semanticActionTypes: [candidate.semanticActionType],
            actionIds: [],
            priorityClass: "P6" as const,
            value: 0,
            evidenceCode:
              "runner_restricted_program_sequence_waiting_for_productive_bundle",
            evidenceCodes: [
              "runner_restricted_program_sequence_source_held",
              "runner_restricted_program_sequence_requires_visible_targets",
            ],
          },
        ];
      }
      if (
        executableNow &&
        candidate &&
        restrictedCapacitySetup &&
        candidate.actionCapacityProjection?.restriction !==
          "program_install_only" &&
        !restrictedActionCapacityHasProductiveFollowup(
          candidate,
          candidates,
          handDevelopment,
          runTargets,
        )
      ) {
        return [];
      }
      const duplicate =
        !strengthInvestment?.admitted &&
        evaluation.persistentInstallEvaluation?.duplicateRole ===
          "redundant_duplicate";
      const productiveRunNowAvailable = runTargets.some(
        (run) =>
          run.pathPassability === "reachable" &&
          run.recommendation === "run_now" &&
          run.score > 0,
      );
      const breakerSetupYieldsToProductiveRun =
        evaluation.developmentRole === "breaker_or_rig_piece" &&
        productiveRunNowAvailable;
      const unassignedWeakCardPlan =
        evaluation.developmentRole === "unknown" &&
        evaluation.strategicFit === "weak";
      const recovery = evaluation.persistentInstallEvaluation?.incomeRecovery;
      const buildsIncome =
        executableNow &&
        !duplicate &&
        evaluation.developmentRole === "economy_engine" &&
        recovery !== undefined &&
        recovery.recoveryClicks > 0 &&
        !productiveRunNowAvailable;
      const developmentPriorityClass = buildsIncome
        ? ("P4" as const)
        : evaluation.currentNeed === "acute" &&
            !breakerSetupYieldsToProductiveRun
          ? ("P4" as const)
          : unassignedWeakCardPlan
            ? ("P6" as const)
            : evaluation.currentNeed === "useful_now" ||
                evaluation.currentNeed === "setup" ||
                restrictedCapacitySetup
              ? ("P5" as const)
              : ("P6" as const);
      const runCreditInvestment = assessRunnerSuccessfulRunCreditInvestment(
        input,
        evaluation,
        runTargets,
        economy,
      );
      // The mechanic-specific investment quote owns admission as well as value.
      // A deferred investment cannot return through the generic useful-card plan.
      if (runCreditInvestment && !runCreditInvestment.admitted) return [];
      const baseDevelopmentValue = buildsIncome
        ? 80 + recovery.recoveryClicks * (recovery.incomePerClick - 1) * 20
        : evaluation.installPreparation
          ? evaluation.installPreparation.value
          : strengthInvestment?.admitted
            ? strengthInvestment.value
            : runCreditInvestment?.admitted
              ? runCreditInvestment.value
              : unassignedWeakCardPlan
                ? Math.min(20, evaluation.priority)
                : restrictedCapacitySetup
                  ? Math.min(
                      120,
                      60 +
                        candidate.actionCapacityProjection!
                          .followupActionCapacity *
                          10,
                    )
                  : evaluation.currentNeed === "acute"
                    ? Math.min(300, evaluation.priority)
                    : evaluation.currentNeed === "useful_now" ||
                        evaluation.currentNeed === "setup"
                      ? Math.min(80, evaluation.priority)
                      : Math.min(20, evaluation.priority);
      // Immediate income events already belong to this current hand plan.
      // Compare their Engine-certified net outcome, preserving the existing
      // urgency class and without valuing an unquoted future branch.
      const immediateIncome = candidate?.economyProjection;
      const normalizedDevelopmentValue =
        baseDevelopmentValue +
        (candidate?.actionType === "play_event" &&
        evaluation.developmentRole === "economy_engine" &&
        immediateIncome?.kind === "immediate_liquid" &&
        immediateIncome.reliability === "guaranteed" &&
        immediateIncome.creditRestriction === "general"
          ? Math.max(0, immediateIncome.netLiquidCreditGain ?? 0)
          : 0);
      const reserveProtectedTargetCredits = waitingForReserve
        ? evaluation.fundingNeed!.targetCredits
        : undefined;
      const fundingTargetCredits =
        reserveProtectedTargetCredits ?? evaluation.fundingNeed?.targetCredits;
      const executableCurrentActionConsumesRemainingTurn =
        executableNow &&
        candidate !== undefined &&
        ((candidate.costProfile.clickCost ?? 0) >= remainingClicks ||
          (candidate.semanticActionType === "install.card" &&
            remainingClicks <= 1));
      const developmentFundingMilestone =
        !executableCurrentActionConsumesRemainingTurn &&
        (waitingForCredits || waitingForReserve) &&
        fundingTargetCredits !== undefined
          ? runnerDevelopmentFundingMilestone({
              targetCredits: fundingTargetCredits,
              currentCredits: input.playerView.own.credits,
              normalizedDevelopmentValue,
              strategicFit: evaluation.strategicFit,
              currentNeed: evaluation.currentNeed,
              developmentRole: evaluation.developmentRole,
              duplicateAlreadyInstalled: duplicate,
              assignedDomainPlanIds: assignedCoveragePlanIds,
            })
          : undefined;
      if (
        (waitingForCredits || waitingForReserve) &&
        developmentFundingMilestone === undefined &&
        !executableCurrentActionConsumesRemainingTurn
      ) {
        return [];
      }
      const supportNeedId = developmentFundingMilestone
        ? `development-support:${evaluation.cardInstanceId}`
        : undefined;
      const parentPlanInstanceId = planInstanceIdForProposal({
        moduleId: "runner.develop_board_and_hand",
        dedupeKey: `card:${evaluation.cardInstanceId}`,
      });
      const fundingRoute =
        developmentFundingMilestone && supportNeedId
          ? runnerExactFundingRouteContract(
              input,
              candidates.filter(
                (entry) => !rejectedCreditBankActionIds.has(entry.actionId),
              ),
              {
                demandId: supportNeedId,
                sourcePlanId: parentPlanInstanceId,
                purpose: "foreground_plan",
                priority: "current_foreground_plan",
                hardness: developmentFundingMilestone.hardness,
                deadline: developmentFundingMilestone.deadline,
                targetCredits: developmentFundingMilestone.targetCredits,
                remainingClicks,
                allowIncrementalProgress: true,
                allowStrategicExchange: false,
                evidence: [
                  `development_card:${evaluation.definitionId}`,
                  `development_milestone_gap:${developmentFundingMilestone.remainingGap}`,
                ],
              },
            )
          : undefined;
      const actionIds = installTax?.target
        ? [installTax.target.actionId]
        : candidate
          ? executableCardActionCandidates.map((entry) => entry.actionId)
          : [];
      const semanticActionTypes = candidate
        ? [candidate.semanticActionType]
        : [];
      return [
        {
          developmentId: `card:${evaluation.cardInstanceId}`,
          definitionId: evaluation.definitionId,
          ...(restrictedProgramInstallCommitment || recoverySearchCommitment
            ? { targetKind: "capability" as const }
            : {}),
          phase: restrictedProgramInstallCommitment
            ? ("open_restricted_sequence" as const)
            : developmentFundingMilestone !== undefined
              ? ("fund" as const)
              : ("execute" as const),
          ...(strengthInvestment?.admitted
            ? {
                purposeCode: tradeInvestment?.admitted
                  ? "prepare_next_turn_reserve_trade"
                  : reserveDevelopment?.admitted
                    ? "prepare_later_turn_program_recovery"
                    : counterInvestment?.admitted
                      ? counterInvestment.purposeCode
                      : derezInvestment?.admitted
                        ? "prepare_post_break_derez"
                        : evaluation.hostedBreakerDevelopment?.admitted
                          ? "amortize_hosted_breaker_economy"
                          : runStrengthStock?.admitted
                            ? "stock_run_strength_support"
                            : conditionalStrengthInvestment?.admitted
                              ? "prepare_conditional_breaker_strength"
                              : "amortize_passive_ice_strength_reduction",
              }
            : restrictedProgramInstallCommitment
              ? {
                  purposeCode: "open_committed_program_install_sequence",
                }
              : recoverySearchCommitment
                ? { purposeCode: recoverySearchCommitment.targetPurpose }
                : evaluation.currentNeed !== "none" &&
                    evaluation.currentNeed !== undefined
                  ? {
                      purposeCode: `${evaluation.developmentRole}:${evaluation.currentNeed}`,
                    }
                  : {}),
          assignedDomainPlanIds: assignedCoveragePlanIds,
          duplicateAlreadyInstalled: duplicate,
          affordableOrSupportable:
            executableNow || developmentFundingMilestone !== undefined,
          semanticActionTypes:
            semanticActionTypes.length > 0
              ? semanticActionTypes
              : ["economy.gain_credit"],
          actionIds,
          ...(developmentFundingMilestone
            ? {
                fundingGap: developmentFundingMilestone.remainingGap,
                supportNeedId: supportNeedId!,
                developmentFundingMilestone,
                fundingRouteActionIds: fundingRoute!.routeActionIds,
                fundingRouteAssessment: fundingRoute!.routeAssessment,
              }
            : {}),
          priorityClass: evaluation.installPreparation
            ? evaluation.installPreparation.priorityClass
            : strengthInvestment?.admitted
              ? strengthInvestment.priorityClass
              : runCreditInvestment?.admitted
                ? ("P4" as const)
                : developmentPriorityClass,
          value: normalizedDevelopmentValue,
          evidenceCode: buildsIncome
            ? "runner_install_income_within_protected_turn_budget"
            : installTax?.target
              ? `runner_ice_install_tax_target:${installTax.target.serverId}`
              : (evaluation.evidence[0] ?? "runner_hand_development"),
          ...(strengthInvestment
            ? { evidenceCodes: strengthInvestment.evidenceCodes }
            : runCreditInvestment
              ? { evidenceCodes: runCreditInvestment.evidenceCodes }
              : {}),
          ...(restrictedProgramInstallCommitment
            ? {
                evidenceCodes: restrictedProgramInstallCommitment.evidenceCodes,
                restrictedProgramInstallCommitment,
              }
            : eventInstallChoiceCommitment
              ? { eventInstallChoiceCommitment }
              : recoverySearchCommitment
                ? {
                    evidenceCodes: [
                      `runner_recovery_search_target:${recoverySearchCommitment.targetCardInstanceId}`,
                    ],
                    recoverySearchCommitment,
                  }
                : fundingRoute
                  ? {
                      evidenceCodes: fundingRoute.routeAssessment.evidenceCodes,
                    }
                  : {}),
        },
      ];
    });
  const installedRecoveryDevelopments: RunnerPlanDomain["developments"] =
    discardKeepScore
      ? candidates.flatMap((candidate): RunnerPlanDomain["developments"] => {
          if (
            coverageOwnedActionIds.has(candidate.actionId) ||
            coverageSearchActionIds.has(candidate.actionId) ||
            coverageGaps.some(
              (gap) =>
                runnerCoverageRecoveryTarget(
                  input,
                  candidate,
                  gap.requiredRole,
                ) !== undefined,
            ) ||
            (!runnerCandidateExecutesHeapRecovery(input, candidate) &&
              !runnerCandidateExecutesTopHeapRecovery(input, candidate) &&
              !runnerRecoveryActionContract(input, candidate)?.hostedTarget)
          ) {
            return [];
          }
          const recoverySearchCommitment = runnerRecoverySearchCommitment(
            input,
            candidate,
            discardKeepScore,
          );
          if (!recoverySearchCommitment) return [];
          return [
            {
              developmentId: `recovery:${recoverySearchCommitment.sourceCardInstanceId}:${recoverySearchCommitment.targetCardInstanceId}`,
              definitionId: recoverySearchCommitment.sourceDefinitionId,
              targetKind: "capability" as const,
              phase: "execute" as const,
              purposeCode: recoverySearchCommitment.targetPurpose,
              assignedDomainPlanIds: [],
              duplicateAlreadyInstalled: false,
              affordableOrSupportable: true,
              semanticActionTypes: [candidate.semanticActionType],
              actionIds: [candidate.actionId],
              priorityClass: "P6" as const,
              value: 0,
              evidenceCode: `runner_recovery_search_target:${recoverySearchCommitment.targetCardInstanceId}`,
              evidenceCodes: [
                `runner_recovery_search_source:${recoverySearchCommitment.sourceCardInstanceId}`,
                `runner_recovery_search_target:${recoverySearchCommitment.targetCardInstanceId}`,
              ],
              recoverySearchCommitment,
            },
          ];
        })
      : [];
  const cardDevelopments: RunnerPlanDomain["developments"] = [
    ...publicity,
    ...runnerCentralMultiaccessRepairDevelopments(input, runTargets, economy),
    ...runnerPostBreakDerezRepairDevelopments(input, runTargets, economy),
    ...runnerHandRepairDevelopments(input),
    ...coreDamageRepairDevelopments(input),
    ...installedBreakerStrengthDevelopments(input),
    ...runnerStealthRefreshDevelopments(input),
    ...runnerHeapShuffleRecoveryDevelopments(input, candidates),
    ...runnerHardwareBundleDevelopments(input),
    ...runnerHardwareDiscountDevelopments(input),
    ...runnerFragileHardwareDevelopments(input),
    ...runnerDeckCreditDevelopments(input),
    ...runnerCyberpunkSearchDevelopments(input),
    ...programSwaps,
    ...sparePartMemory,
    ...deckHostSwitches,
    ...reserveTrades,
    ...handCardDevelopments,
    ...installedRecoveryDevelopments,
  ];
  const developmentFundingNeeds: RunnerCorePlanDomain["fundingNeeds"] =
    cardDevelopments.flatMap((signal) => {
      const milestone = signal.developmentFundingMilestone;
      if (
        !milestone ||
        !signal.supportNeedId ||
        !signal.fundingRouteActionIds ||
        !signal.fundingRouteAssessment
      ) {
        return [];
      }
      return [
        {
          kind: "parent_plan_support" as const,
          needId: signal.supportNeedId,
          parentPlanInstanceId: planInstanceIdForProposal({
            moduleId: "runner.develop_board_and_hand",
            dedupeKey: signal.developmentId,
          }),
          driver: {
            kind: "development" as const,
            targetId: signal.developmentId,
            reasonCode: "fund_bounded_strategic_install",
          },
          targetCredits: milestone.targetCredits,
          currentCreditsAtRevalidation: milestone.observedCredits,
          gap: milestone.remainingGap,
          priorityClass: milestone.priorityClass,
          developmentFundingMilestone: milestone,
          revalidation: {
            stateVersion: input.playerView.stateVersion,
            status: "material_parent_open" as const,
          },
          routeActionIds: signal.fundingRouteActionIds,
          routeAssessment: signal.fundingRouteAssessment,
          evidenceCode: `runner_development_funding:${signal.developmentId}`,
        },
      ];
    });
  return { cardDevelopments, developmentFundingNeeds };
}

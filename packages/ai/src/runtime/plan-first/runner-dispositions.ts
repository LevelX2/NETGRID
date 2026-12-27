import { currentRunnerProgramSwapFacts } from "../../actions/runner-program-swap-facts";
import { runnerCoverageHasCurrentMaintenanceFundingPreparation } from "../../runner/rig-coverage/coverage-plan-module";
import { aubreyRunPairIsWorthPaying } from "../../runner/run-window/aubrey-run-pair";
import { isRunnerPileShuffleAction } from "../../runner/hand-development/heap-shuffle-recovery";
import { fullyHostedKnownDeckInstall } from "../../runner/hand-development/deck-credit-development";
import { territorySearchFacts } from "../../actions/territory-search-facts";
import { runnerHardwareSalvageFacts } from "../../actions/runner-hardware-salvage-facts";
import { discardPriceHqInspectionFacts } from "../../actions/discard-price-hq-inspection-facts";
import { isRunnerHardwareBundleAction } from "../../runner/hand-development/hardware-install-bundle-development";
import { isRunnerStealthRefreshAction } from "../../runner/hand-development/stealth-refresh-development";
import { isInstalledBreakerStrengthCounterAction } from "../../runner/hand-development/installed-breaker-strength-development";
import { isCurrentProgramInstallGrantAction } from "../../actions/action-capacity-projection";
import type { RunnerPlanDomain } from "../../plans/runner-tactical-plan-contracts";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { RunnerHandDevelopmentEvaluation } from "../../runner/hand-development/hand-development-evaluation";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";
import type { RunnerProgramInstallTrashAssessment } from "../runner-program-install-trash-policy";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import {
  addRunnerCoverageMemoryDispositions,
  runnerCoverageInstallDeferrals,
  applyRunnerCoverageCandidateDisposition,
  runnerMatchpointReserveBlocksOverlappingBreakerInstall,
  runnerCoverageAlternativeCopyDisposition,
  runnerCoverageDrawPhaseDisposition,
  addRunnerCoverageRejectedSearchDispositions,
} from "../../runner/rig-coverage/coverage-dispositions";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { runnerExposeInformationActionDispositions } from "../../runner/expose-information/expose-information-dispositions";
import {
  runnerCoverageOwnedActionIds,
  runnerDrawActionHasCurrentCoveragePurpose,
} from "../../runner/rig-coverage/coverage-actions";
import { turnKey } from "../runtime-identifiers";
import { runnerInstalledCardCostExclusion } from "../../runner/economy/installed-card-cost-assessment";
import { runnerReserveIncomeAlternativeDispositions } from "../../runner/economy/funding-income-alternatives";
import {
  runnerStrategicExchangeHardExclusion,
  runnerStrategicExchangeRequiresBoundParent,
  runnerStrategicExchangeKinds,
} from "../runner-strategic-exchange";
import {
  runnerCandidateIsOptionalProgramTrashInstall,
  runnerCandidateIsOneShotSearch,
} from "../runner-development-action-facts";
import { exactBasicLiquidCreditCandidate } from "../../actions/action-candidate-facts";
import { runnerDevelopmentCardAdmission } from "../../plans/runner-development-contracts";
import { runnerImmediateGeneralLiquidEconomyRoute } from "../runner-exact-funding-routes";
import {
  runnerDefenseCurrentHeadActionIds,
  runnerDefenseDeferredHandBufferDispositions,
  runnerDefenseTagClearFundingIsCurrentPhase,
  runnerDefenseReactionReserveIsCurrentPhase,
  runnerDefensePersistentCounterFundingIsCurrentPhase,
} from "../../runner/defense-recovery/defense-plan-module";
import { currentRunnerTagReduction } from "../../actions/tag-effect-semantics";
import { runnerDevelopmentProgramTrashInstallDispositions } from "../../runner/hand-development/development-install-dispositions";
import {
  runnerCreditBankActionDispositions,
  runnerHostedCreditReservationDispositions,
} from "../../runner/credit-bank/credit-bank-dispositions";
import { runnerResourceLifecycleActionDispositions } from "../../runner/resource-lifecycle/resource-lifecycle-dispositions";
import { runnerShellTradersActionDispositions } from "../../runner/shell-traders/shell-traders-dispositions";
import {
  runnerDefenseSafetyDispositions,
  runnerDefenseSupportDispositions,
  runnerPreventionOnlyRepairDispositions,
} from "../../runner/defense-recovery/defense-dispositions";
import { runnerRestrictedActionCapacityDisposition } from "../../runner/hand-development/development-restricted-sequence";
import { archivesIsKnownWithoutAgenda } from "../visible-server-agenda-facts";
import { runnerActionRequiresTargetedBypassPlan } from "../../runner/run-window/runner-targeted-bypass-plan";
import { runnerActionRequiresTargetedIceTrashPlan } from "../runner-targeted-ice-trash-plan";
import {
  runnerDirectCentralRunDispositions,
  runnerInactiveBoundCentralRunEvidence,
  runnerCentralRunDispositions,
} from "../../runner/central-pressure/central-pressure-dispositions";
import { runnerRecurringEconomyActionDispositions } from "../../runner/recurring-economy/recurring-economy-dispositions";
import {
  runnerCandidateSourceDefinitionId,
  runnerInstallSourceInstanceId,
} from "../runner-action-source-facts";
import { runnerCandidateExecutesProgramSearch } from "../runner-program-search-facts";
import {
  runnerStackSearchResolvedThisTurn,
  runnerAccessPayoffDevelopmentLacksBoundAccessRoute,
  runnerHandDevelopmentExplicitlyRejected,
  runnerHandDevelopmentRejectionForCandidate,
} from "../../runner/hand-development/development-signals";
import {
  runnerCandidateIsRemoteExposePreparation,
  runnerCandidateIsCentralInformationAbility,
} from "../runner-information-action-facts";
import { runnerSameTurnAccessPreparationSourceDefinitionId } from "../../run-analysis/runner-run-preparation";
import {
  runnerCentralPayoffServer,
  runnerCentralPayoffServerForDefinition,
} from "../runner-access-payoff-facts";
import {
  runnerDevelopmentHeapRecoveryDispositions,
  runnerDevelopmentDerezRepairDispositions,
} from "../../runner/hand-development/development-recovery-dispositions";
import { runnerReserveTradeDispositions } from "../../runner/hand-development/reserve-trade-development";
import { runnerCentralMultiaccessRepairDispositions } from "../../runner/hand-development/central-multiaccess-repair";
import { runnerEffectsProvideTopTrashRecovery } from "../../runner-canonical-hint-semantics";
import { runnerRecoveryActionContract } from "../../runner/hand-development/development-search-targets";
import { runnerRemoteRunDispositions } from "../../runner/remote-contest/remote-contest-dispositions";
import { addRunnerRunWindowDispositions } from "../../runner/run-window/run-window-dispositions";
import { runnerRolesCoverCoverageGap } from "../../plans/runner-coverage-contracts";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import type { RunnerFundingNeedSignal } from "../../plans/runner-funding-contracts";
import { runnerRunFundingParentHasCurrentNeed } from "../../plans/runner-funding-parent";

type RunnerRunLockReleaseBoundRouteDisposition = {
  executable: boolean;
  ownerModuleId: "runner.pressure_central" | "runner.contest_remote";
  evidenceCode: string;
};

function runnerRunLockReleaseBoundRouteDisposition(
  domain: RunnerPlanDomain,
  actionId: string,
): RunnerRunLockReleaseBoundRouteDisposition {
  const centralRoute = domain.centralPressure.find(
    (signal) =>
      signal.routePreparation === "release_run_lock" &&
      signal.runActionIds?.includes(actionId) === true,
  );
  if (centralRoute) {
    const exclusions = centralRoute.runActionExclusions?.[actionId] ?? [];
    const executable =
      centralRoute.reachable &&
      centralRoute.marginalValue > 0 &&
      exclusions.length === 0;
    return {
      executable,
      ownerModuleId: "runner.pressure_central",
      evidenceCode: executable
        ? `runner_run_lock_release_bound_route_executable:${centralRoute.serverId}`
        : exclusions.length > 0
          ? `runner_run_lock_release_bound_route_excluded:${centralRoute.serverId}:${exclusions.join("|")}`
          : centralRoute.supportNeedId
            ? `runner_run_lock_release_waits_for_bound_support:${centralRoute.serverId}:${centralRoute.supportNeedId}`
            : `runner_run_lock_release_bound_route_not_executable:${centralRoute.serverId}:${centralRoute.evidenceCode}`,
    };
  }

  for (const remoteRoute of domain.remoteContests) {
    if (remoteRoute.routePreparation !== "release_run_lock") continue;
    const assessment = remoteRoute.runActionAssessments[actionId];
    if (!assessment) continue;
    return {
      executable: assessment.verdict === "executable",
      ownerModuleId: "runner.contest_remote",
      evidenceCode:
        assessment.evidenceCodes[0] ??
        `runner_remote_run_lock_release_bound_route_not_executable:${remoteRoute.serverId}`,
    };
  }

  return {
    executable: false,
    ownerModuleId: "runner.pressure_central",
    evidenceCode: "runner_run_lock_release_without_bound_run_plan",
  };
}

export function runnerActionDispositions(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  domain: RunnerPlanDomain,
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[],
  runTargets: readonly RunnerRunTargetEvaluation[],
  runnerProgramInstallTrashAssessmentForAction: (
    input: AiDecisionInput,
    action: LegalAction,
  ) => RunnerProgramInstallTrashAssessment | undefined,
): PlanActionDisposition[] {
  const dispositions: PlanActionDisposition[] = [];
  const addDisposition = (disposition: PlanActionDisposition) => {
    if (
      dispositions.some(
        (existing) =>
          existing.actionId === disposition.actionId &&
          existing.disposition === disposition.disposition &&
          existing.ownerModuleId === disposition.ownerModuleId,
      )
    ) {
      return;
    }
    dispositions.push(disposition);
  };
  const add = (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) => {
    addDisposition({
      actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId,
      evidenceCode,
    });
  };
  const addUnknown = (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) => {
    addDisposition({
      actionId,
      disposition: "assessment_unknown",
      ownerModuleId,
      evidenceCode,
    });
  };
  for (const action of input.legalActions) {
    if (
      action.payload?.runnerProgramTrashBeforeInstall === true &&
      currentRunnerProgramSwapFacts(input, action)
    )
      add(
        action.actionId,
        "runner.develop_board_and_hand",
        "runner_program_swap_requires_unbound_additional_memory_sacrifice",
      );
    if (action.payload?.runnerAbility === "bank_strength_marker_central_run")
      add(
        action.actionId,
        "runner.pressure_central",
        "runner_can_bind_strength_marker_cost_to_actual_run_instead_of_prepaying",
      );
    if (action.payload?.runnerAbility === "bank_resource_sacrifice_remote_run")
      add(
        action.actionId,
        "runner.contest_remote",
        "runner_can_bind_resource_sacrifice_to_actual_remote_run_instead_of_prepaying",
      );
    if (
      action.payload?.runnerAbility === "bank_hardware_trash_restricted_run" &&
      !domain.centralPressure.some((s) =>
        s.preparationActionIds?.includes(action.actionId),
      )
    )
      add(
        action.actionId,
        "runner.pressure_central",
        "runner_hardware_sacrifice_has_no_proven_conversion",
      );
  }
  addRunnerCoverageMemoryDispositions(domain, add);
  const remoteIncomePreparation = new Set(
    domain.remoteContests.flatMap((s) =>
      s.reachable && s.routePreparation === "prepare_income_run"
        ? (s.preparationActionIds ?? [])
        : [],
    ),
  );
  for (const repair of domain.maintenanceIncomeRepairs ?? []) {
    if (
      repair.status === "deferred" &&
      !remoteIncomePreparation.has(repair.actionId)
    )
      addDisposition({
        actionId: repair.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.economy",
        evidenceCode: repair.evidenceCode,
      });
  }
  const specializedEconomyActionIds = new Set([
    ...domain.creditBanks.flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
    ...(domain.recurringEconomy ?? []).flatMap((signal) => signal.actionIds),
    ...(domain.resourceLifecycle ?? []).flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
  ]);
  const admissibleRunWindowActionIds = new Set(
    domain.runWindows.flatMap((window) =>
      Object.entries(window.actionAssessments ?? {}).flatMap(
        ([actionId, assessment]) => (assessment.admissible ? [actionId] : []),
      ),
    ),
  );
  const exposeInformationActionIds = new Set(
    (domain.exposeInformation ?? []).flatMap(
      (signal) => signal.actionIds ?? [signal.selectedActionId],
    ),
  );
  // An exact multifunction installation can have independent information
  // and defense purposes. Neither owner's absent demand vetoes the other's
  // native route; only an agreed refusal reaches the scheduler.
  const currentInstallActionIds = new Set(
    input.legalActions.flatMap((action) =>
      action.type === "install_card" &&
      actionMatchesCurrentDecision(input, action)
        ? [action.actionId]
        : [],
    ),
  );
  const defenseInstallActionIds = new Set(
    domain.defense.defenseSupportInstallActionIds ?? [],
  );
  const informationDispositions = runnerExposeInformationActionDispositions(
    domain.exposeInformation ?? [],
  );
  const informationDecidesSharedInstall = new Set(
    (domain.exposeInformation ?? []).flatMap((signal) =>
      signal.kind === "proactive"
        ? (signal.actionIds ?? [signal.selectedActionId]).filter(
            (id) =>
              currentInstallActionIds.has(id) &&
              !defenseInstallActionIds.has(id),
          )
        : [],
    ),
  );
  for (const disposition of informationDispositions) {
    if (
      currentInstallActionIds.has(disposition.actionId) &&
      defenseInstallActionIds.has(disposition.actionId) &&
      disposition.evidenceCode ===
        "runner_expose_information_deferred_no_unknown_target"
    )
      continue;
    addDisposition(disposition);
  }
  const activeRestrictedSequence = domain.developments.find(
    (signal) =>
      signal.phase === "execute_restricted_sequence" ||
      signal.phase === "complete_restricted_sequence",
  );
  if (activeRestrictedSequence) {
    const committedNow = new Set(activeRestrictedSequence.actionIds);
    for (const candidate of candidates) {
      const action = input.legalActions.find(
        (entry) => entry.actionId === candidate.actionId,
      );
      if (
        committedNow.has(candidate.actionId) ||
        !isCurrentProgramInstallGrantAction(input, action)
      ) {
        continue;
      }
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        candidate.actionType === "stop_restricted_action_sequence"
          ? "runner_restricted_program_sequence_stop_before_commitment_completed"
          : "runner_restricted_program_sequence_action_not_next_committed_target",
      );
    }
  }
  const delegatedFundingActionIds = runnerDelegatedFundingActionIds(
    input,
    domain,
    candidates,
    input.playerView.stateVersion,
  );
  const boundStrategicExchangeFundingActionIds =
    runnerBoundStrategicExchangeFundingActionIds(domain);
  const coverageOwnedActionIds = runnerCoverageOwnedActionIds(
    input,
    candidates,
    domain.coverageGaps,
  );
  const terminalWinOwnedActionIds = new Set(
    (domain.terminalWins ?? []).flatMap((signal) => signal.actionIds ?? []),
  );
  for (const disposition of runnerReserveIncomeAlternativeDispositions({
    input,
    candidates,
    fundingNeeds: domain.fundingNeeds,
    independentlyOwnedActionIds: new Set([
      ...delegatedFundingActionIds,
      ...coverageOwnedActionIds,
      ...specializedEconomyActionIds,
      ...terminalWinOwnedActionIds,
    ]),
  }))
    addDisposition(disposition);
  const coverageInstallDeferrals = runnerCoverageInstallDeferrals(
    input,
    candidates,
    domain,
    dispositions,
    turnKey(input),
  );
  for (const candidate of candidates) {
    if (candidate.actionType === "end_turn") {
      const offer = input.legalActions.find(
        (a) => a.actionId === candidate.actionId,
      );
      if (
        offer?.payload?.runnerEndRunPairAction === "begin" &&
        !aubreyRunPairIsWorthPaying(input, offer)
      ) {
        add(
          candidate.actionId,
          "runner.resource_lifecycle",
          "runner_end_run_pair_not_worth_credit_and_future_actions",
        );
        continue;
      }
    }
    if (
      applyRunnerCoverageCandidateDisposition(
        {
          input,
          candidate,
          domain,
          coverageOwnedActionIds,
          remoteIncomePreparation,
          deferrals: coverageInstallDeferrals,
        },
        add,
        addUnknown,
      )
    )
      continue;
    const installedCostExclusion = runnerInstalledCardCostExclusion(
      input,
      candidate,
    );
    if (installedCostExclusion) {
      add(candidate.actionId, "runner.economy", installedCostExclusion);
      continue;
    }
    const strategicExchangeExclusion = runnerStrategicExchangeHardExclusion(
      input,
      candidate,
    );
    if (strategicExchangeExclusion) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        strategicExchangeExclusion,
      );
      continue;
    }
    if (runnerStrategicExchangeRequiresBoundParent(candidate)) {
      // Only a current terminal proof can own this damage outside funding.
      if (domain.terminalWins?.some(
        (signal) => signal.terminalCondition === "runner_immediate_bad_publicity" &&
          signal.proof.actionId === candidate.actionId,
      )) continue;
      if (!boundStrategicExchangeFundingActionIds.has(candidate.actionId)) {
        add(
          candidate.actionId,
          "runner.economy",
          runnerStrategicExchangeKinds(candidate).includes("self_damage")
            ? "runner_self_damage_economy_requires_bound_parent_funding"
            : "strategic_exchange_requires_bound_parent",
        );
      }
      // Bound strategic exchanges are exclusively owned by their exact
      // parent-support route. Generic development and economy classification
      // must not create a second authority for the same action.
      continue;
    }
    if (
      runnerMatchpointReserveBlocksOverlappingBreakerInstall(
        input,
        candidate,
        coverageOwnedActionIds,
        domain.coverageGaps,
      ) &&
      !runnerCandidateIsOptionalProgramTrashInstall(input, candidate)
    ) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        "runner_matchpoint_remote_reserve_blocks_overlapping_breaker_install",
      );
      continue;
    }
    if (
      candidate.semanticActionType === "turn_flow.end_turn" &&
      candidate.sourceKind === "card" &&
      !specializedEconomyActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.resource_lifecycle",
        "runner_card_scoped_end_turn_missing_bound_lifecycle_contract",
      );
      continue;
    }
    if (
      candidate.sourceKind === "basic_action" &&
      candidate.actionType === "gain_credit" &&
      candidate.semanticActionType === "economy.gain_credit" &&
      !exactBasicLiquidCreditCandidate(candidate)
    ) {
      addUnknown(
        candidate.actionId,
        "runner.economy",
        "runner_basic_credit_assessment_unknown:incomplete_exact_liquid_projection",
      );
      continue;
    }
    const cardDevelopmentAdmissions = domain.developments
      .filter((development) =>
        development.actionIds.includes(candidate.actionId),
      )
      .map((development) => ({
        development,
        admission: runnerDevelopmentCardAdmission({
          assignedDomainPlanIds: development.assignedDomainPlanIds,
          ...(development.purposeCode
            ? { concretePurposeCode: development.purposeCode }
            : {}),
          duplicateAlreadyInstalled: development.duplicateAlreadyInstalled,
          affordableOrSupportable: development.affordableOrSupportable,
        }),
      }));
    const cardDevelopmentOwnsActionRoute = cardDevelopmentAdmissions.some(
      ({ admission }) => admission.admitted,
    );
    const alternativeCopyDisposition = runnerCoverageAlternativeCopyDisposition(
      {
        input,
        candidate,
        candidates,
        coverageGaps: domain.coverageGaps,
        developments: cardDevelopmentAdmissions.flatMap(({ development }) =>
          typeof development.definitionId === "number"
            ? [
                {
                  definitionId: development.definitionId,
                  assignedDomainPlanIds: development.assignedDomainPlanIds,
                },
              ]
            : [],
        ),
      },
    );
    if (
      alternativeCopyDisposition &&
      !cardDevelopmentOwnsActionRoute &&
      !coverageOwnedActionIds.has(candidate.actionId) &&
      !delegatedFundingActionIds.has(candidate.actionId) &&
      !terminalWinOwnedActionIds.has(candidate.actionId) &&
      !runnerCandidateIsOptionalProgramTrashInstall(input, candidate)
    ) {
      add(
        candidate.actionId,
        "runner.rig_and_coverage",
        alternativeCopyDisposition,
      );
      continue;
    }
    const unconcreteDevelopment = cardDevelopmentAdmissions.find(
      ({ admission }) => admission.reasonCode === "no_concrete_plan_purpose",
    );
    if (
      unconcreteDevelopment &&
      candidate.actionId !== domain.defense.negotiatedInitiatorActionId &&
      candidate.actionId !== domain.defense.agendaScoreLicenseInstallActionId &&
      candidate.actionId !== domain.defense.scoreBonusInstallActionId &&
      candidate.actionId !== domain.defense.trashShieldInstallActionId &&
      candidate.actionId !== domain.defense.ripCounterShieldInstallActionId &&
      !cardDevelopmentOwnsActionRoute &&
      !delegatedFundingActionIds.has(candidate.actionId) &&
      !coverageOwnedActionIds.has(candidate.actionId) &&
      !terminalWinOwnedActionIds.has(candidate.actionId) &&
      !runnerCandidateIsOptionalProgramTrashInstall(input, candidate)
    ) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        "runner_card_development_rejected_no_concrete_plan_purpose",
      );
      continue;
    }
    if (
      !delegatedFundingActionIds.has(candidate.actionId) &&
      !coverageOwnedActionIds.has(candidate.actionId) &&
      !cardDevelopmentOwnsActionRoute &&
      runnerImmediateGeneralLiquidEconomyRoute(candidate) &&
      !specializedEconomyActionIds.has(candidate.actionId) &&
      !runnerDefenseCurrentHeadActionIds({
        input,
        actionCandidates: candidates,
        signals: domain.defense,
        actionDispositions: dispositions,
      }).includes(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.economy",
        "runner_immediate_credit_route_has_no_bound_funding_need",
      );
    }
  }
  if (input.playerView.own.gripOrHq.length > input.playerView.own.maxHandSize) {
    for (const candidate of candidates) {
      if (
        candidate.actionType === "draw_card" &&
        candidate.semanticActionType === "draw.card" &&
        candidate.sourceKind === "basic_action" &&
        !runnerDrawActionHasCurrentPlanPurpose(candidate, domain)
      ) {
        add(
          candidate.actionId,
          "runner.develop_board_and_hand",
          "runner_option_development_draw_bound_reached",
        );
      }
    }
  }
  for (const candidate of candidates) {
    const coverageDrawDisposition = runnerCoverageDrawPhaseDisposition(
      candidate,
      domain.coverageGaps,
      coverageInstallDeferrals,
    );
    if (
      coverageDrawDisposition &&
      !runnerDrawActionHasCurrentNonCoveragePlanPurpose(candidate, domain) &&
      !dispositions.some((entry) => entry.actionId === candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.rig_and_coverage",
        coverageDrawDisposition,
      );
      continue;
    }
    if (
      candidate.semanticActionType === "tag.remove" &&
      (domain.defense.activeTags <= 0 ||
        currentRunnerTagReduction(candidate, domain.defense.activeTags) ===
          0) &&
      !coverageOwnedActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.defense_and_recovery",
        domain.defense.activeTags <= 0
          ? "runner_tag_removal_has_no_active_tags"
          : "runner_tag_removal_variant_removes_no_tags",
      );
      continue;
    }
    if (
      candidate.semanticActionType === "draw.card" &&
      !runnerDrawActionHasCurrentPlanPurpose(candidate, domain) &&
      !dispositions.some(
        (disposition) => disposition.actionId === candidate.actionId,
      )
    ) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        "runner_optional_draw_has_no_current_plan_purpose",
      );
    }
  }
  const programTrashInstallDispositions =
    runnerDevelopmentProgramTrashInstallDispositions({
      input,
      candidates,
      handDevelopment,
      independentlyOwnedActionIds: specializedEconomyActionIds,
      existingDispositions: dispositions,
      assessAction: runnerProgramInstallTrashAssessmentForAction,
    });
  const optionalProgramTrashInstallDispositionActionIds = new Set(
    programTrashInstallDispositions.map((entry) => entry.actionId),
  );
  for (const disposition of programTrashInstallDispositions) {
    addDisposition(disposition);
  }
  for (const disposition of runnerCreditBankActionDispositions(
    domain.creditBanks,
    [
      ...(domain.recurringEconomy ?? []),
      ...(domain.resourceLifecycle ?? []),
    ].flatMap((signal) => signal.actionIds),
  )) {
    addDisposition(disposition);
  }
  for (const disposition of runnerHostedCreditReservationDispositions(
    input.legalActions,
  )) {
    addDisposition(disposition);
  }
  for (const disposition of runnerResourceLifecycleActionDispositions(
    domain.resourceLifecycle ?? [],
  )) {
    addDisposition(disposition);
  }
  for (const disposition of runnerShellTradersActionDispositions(
    domain.shellTradersPipelines ?? [],
  )) {
    addDisposition(disposition);
  }
  const defenseSafetyDispositions = runnerDefenseSafetyDispositions({
    input,
    candidates,
    signals: domain.defense,
    runWindows: domain.runWindows,
    runTargets,
    terminalActionIds: new Set(
      (domain.terminalWins ?? []).flatMap((signal) => signal.actionIds ?? []),
    ),
    alreadyClassifiedActionIds: new Set(
      dispositions.map((entry) => entry.actionId),
    ),
  });
  for (const disposition of defenseSafetyDispositions) {
    addDisposition(disposition);
  }
  for (const candidate of candidates) {
    const restrictedCapacityDisposition =
      runnerRestrictedActionCapacityDisposition(
        candidate,
        candidates,
        handDevelopment,
        runTargets,
        domain.developments,
      );
    if (
      restrictedCapacityDisposition &&
      // Defense owns the hard last-click grip boundary; Development must not
      // issue a second terminal classification for the same restricted grant.
      !defenseSafetyDispositions.some(
        (disposition) =>
          disposition.actionId === candidate.actionId &&
          disposition.ownerModuleId === "runner.defense_and_recovery" &&
          disposition.evidenceCode ===
            "runner_last_action_would_lose_next_corp_turn_hand_buffer",
      )
    )
      addDisposition(restrictedCapacityDisposition);
    if (
      !domain.defense.forgoUnsafeRunCapacity &&
      candidate.semanticActionType === "run.start" &&
      candidate.runProjectionSummary?.serverId === "archives" &&
      !dispositions.some((entry) => entry.actionId === candidate.actionId) &&
      archivesIsKnownWithoutAgenda(input) &&
      !domain.centralPressure.some(
        (signal) =>
          signal.reachable &&
          signal.runActionIds?.includes(candidate.actionId) === true &&
          (signal.runActionExclusions?.[candidate.actionId]?.length ?? 0) === 0,
      ) &&
      !domain.runWindows.some(
        (signal) =>
          signal.actionAssessments?.[candidate.actionId]?.admissible === true,
      )
    ) {
      add(
        candidate.actionId,
        "runner.pressure_central",
        "runner_archives_visible_state_has_no_agenda_payoff",
      );
    }
  }
  const coverageRejectedActionIds = new Set(
    domain.coverageGaps.flatMap((gap) => gap.rejectedSearchActionIds ?? []),
  );
  const developmentOwnedActionIds = new Set(
    domain.developments.flatMap((signal) => signal.actionIds),
  );
  const installedRecoveryOwnedActionIds = new Set(
    domain.developments
      .filter((signal) => signal.developmentId.startsWith("recovery:"))
      .flatMap((signal) => signal.actionIds),
  );
  const defenseHandBufferActionIds = new Set(
    domain.defense.handBufferActionIds ?? [],
  );
  const fundedMultiaccessInstallIds = new Set(
    domain.developments
      .filter(
        (signal) =>
          signal.phase === "execute" &&
          signal.purposeCode === "restore_funded_central_multiaccess" &&
          signal.semanticActionTypes.includes("install.card"),
      )
      .flatMap((signal) => signal.actionIds),
  );
  for (const disposition of runnerDefenseSupportDispositions(
    domain.defense,
    candidates,
    optionalProgramTrashInstallDispositionActionIds,
  )) {
    // Lack of defensive demand cannot veto an independently admitted install,
    // or repeat a shared offer’s already witnessed information refusal.
    if (
      disposition.evidenceCode ===
        "runner_defense_support_install_deferred_no_current_need_or_constraint" &&
      (fundedMultiaccessInstallIds.has(disposition.actionId) ||
        informationDecidesSharedInstall.has(disposition.actionId) ||
        input.legalActions.some(
          (action) =>
            action.actionId === disposition.actionId &&
            action.type === "install_card" &&
            domain.coverageGaps.some((gap) =>
              runnerCoverageHasCurrentMaintenanceFundingPreparation(
                input,
                action,
                gap,
              ),
            ),
        ))
    )
      continue;
    addDisposition(disposition);
  }
  // A bound preparation may precede a reachable run. Keep its discovery
  // separate from the already-admitted campaign heads used by Coverage.
  const remotePreparationActionIds = new Set(
    domain.remoteContests.flatMap(
      (signal) => signal.preparationActionIds ?? [],
    ),
  );
  const admittedCampaignPreparationActionIds = new Set([
    ...domain.centralPressure.flatMap((signal) =>
      signal.reachable && signal.marginalValue > 0
        ? (signal.preparationActionIds ?? [])
        : [],
    ),
    ...domain.remoteContests.flatMap((signal) =>
      signal.reachable && signal.marginalValue > 0
        ? (signal.preparationActionIds ?? [])
        : [],
    ),
  ]);
  addRunnerCoverageRejectedSearchDispositions(
    domain,
    coverageOwnedActionIds,
    new Set([
      ...developmentOwnedActionIds,
      ...admittedCampaignPreparationActionIds,
      ...runnerDefenseCurrentHeadActionIds({
        input,
        actionCandidates: candidates,
        signals: domain.defense,
        actionDispositions: dispositions,
      }),
    ]),
    new Set(defenseSafetyDispositions.map((entry) => entry.actionId)),
    add,
  );
  const centralPreparationActionIds = new Set(
    domain.centralPressure.flatMap((signal) => [
      ...(signal.preparationActionIds ?? []),
      ...(signal.rejectedPreparationActionIds ?? []),
    ]),
  );
  for (const disposition of runnerDefenseDeferredHandBufferDispositions({
    actionCandidates: candidates,
    stateVersion: input.playerView.stateVersion,
    signals: domain.defense,
    independentlyOwnedActionIds: new Set([
      ...coverageOwnedActionIds,
      ...developmentOwnedActionIds,
      ...specializedEconomyActionIds,
      ...centralPreparationActionIds,
      ...remotePreparationActionIds,
      ...admissibleRunWindowActionIds,
      ...exposeInformationActionIds,
    ]),
    actionDispositions: dispositions,
  })) {
    addDisposition(disposition);
  }
  for (const candidate of candidates) {
    if (
      (!runnerActionRequiresTargetedBypassPlan(candidate) &&
        !runnerActionRequiresTargetedIceTrashPlan(candidate)) ||
      centralPreparationActionIds.has(candidate.actionId) ||
      remotePreparationActionIds.has(candidate.actionId) ||
      dispositions.some(
        (disposition) => disposition.actionId === candidate.actionId,
      )
    ) {
      continue;
    }
    add(
      candidate.actionId,
      "runner.pressure_central",
      runnerActionRequiresTargetedIceTrashPlan(candidate)
        ? "runner_no_bound_targeted_ice_trash_route"
        : "runner_no_bound_targeted_bypass_route",
    );
  }
  const centralRuns = runnerDirectCentralRunDispositions({
    candidates,
    legalActions: input.legalActions,
    signals: domain.centralPressure,
    runTargets,
    admissibleRunWindowActionIds,
    existingDispositions: dispositions,
  });
  for (const disposition of centralRuns.dispositions) {
    addDisposition(disposition);
  }
  for (const disposition of runnerRecurringEconomyActionDispositions(
    domain.recurringEconomy ?? [],
    candidates,
    new Set([
      ...coverageOwnedActionIds,
      ...dispositions.map((entry) => entry.actionId),
    ]),
  )) {
    addDisposition(disposition);
  }
  for (const candidate of candidates) {
    if (
      dispositions.some(
        (disposition) => disposition.actionId === candidate.actionId,
      )
    ) {
      continue;
    }
    const sourceDefinitionId = runnerCandidateSourceDefinitionId(
      input,
      candidate,
    );
    const boundCentralEvidence = runnerInactiveBoundCentralRunEvidence(
      candidate,
      centralRuns.activeRunActionIds,
      runTargets,
    );
    if (boundCentralEvidence) {
      add(candidate.actionId, "runner.pressure_central", boundCentralEvidence);
      continue;
    }
    if (runnerCandidateExecutesProgramSearch(input, candidate)) {
      if (
        coverageOwnedActionIds.has(candidate.actionId) ||
        developmentOwnedActionIds.has(candidate.actionId) ||
        coverageRejectedActionIds.has(candidate.actionId)
      ) {
        continue;
      }
      const searchAnswerAlreadyInHand = domain.coverageGaps.some(
        (gap) => gap.answerInHand,
      );
      if (searchAnswerAlreadyInHand) {
        add(
          candidate.actionId,
          "runner.rig_and_coverage",
          `runner_program_search_rejected_visible_answer_already_in_hand:${sourceDefinitionId ?? "unknown"}`,
        );
        continue;
      }
      if (
        runnerStackSearchResolvedThisTurn(input) &&
        input.playerView.own.gripOrHq.some(
          (card) => card.known && card.type === "program",
        )
      ) {
        add(
          candidate.actionId,
          "runner.develop_board_and_hand",
          `runner_program_search_rejected_current_turn_search_cadence:${sourceDefinitionId ?? "unknown"}`,
        );
        continue;
      }
      if (
        input.playerView.own.gripOrHq.length >= input.playerView.own.maxHandSize
      ) {
        add(
          candidate.actionId,
          "runner.develop_board_and_hand",
          `runner_program_search_rejected_no_hand_capacity:${sourceDefinitionId ?? "unknown"}`,
        );
        continue;
      }
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        `runner_program_search_has_no_bound_useful_target:${sourceDefinitionId ?? "unknown"}`,
      );
      continue;
    }
    if (candidate.semanticActionType === "search.filtered_stack_to_grip") {
      if (!developmentOwnedActionIds.has(candidate.actionId)) {
        add(
          candidate.actionId,
          "runner.develop_board_and_hand",
          "runner_filtered_stack_search_has_no_bound_acquisition_route",
        );
      }
      continue;
    }
    if (
      runnerCandidateIsRemoteExposePreparation(input, candidate) &&
      !remotePreparationActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.contest_remote",
        `runner_expose_ability_has_no_bound_hidden_remote_target:${candidate.sourceDefinitionId ?? "unknown"}`,
      );
      continue;
    }
    const centralInformationServer =
      runnerCandidateIsCentralInformationAbility(candidate);
    if (
      centralInformationServer &&
      !centralPreparationActionIds.has(candidate.actionId) &&
      !centralRuns.activeRunActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.pressure_central",
        `runner_${centralInformationServer}_information_ability_has_no_bound_pre_run_step:${candidate.sourceDefinitionId ?? "unknown"}`,
      );
      continue;
    }
    const sameTurnAccessDefinitionId =
      runnerSameTurnAccessPreparationSourceDefinitionId(input, candidate);
    if (
      sameTurnAccessDefinitionId &&
      !centralPreparationActionIds.has(candidate.actionId) &&
      !remotePreparationActionIds.has(candidate.actionId) &&
      (runTargets.length > 0 ||
        domain.coverageGaps.length > 0 ||
        domain.defense.forgoUnsafeRunCapacity)
    ) {
      const strongestRejectedTarget = [...runTargets].sort(
        (left, right) => right.score - left.score,
      )[0];
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        [
          "runner_same_turn_access_preparation_rejected_without_convertible_access",
          sameTurnAccessDefinitionId,
          strongestRejectedTarget
            ? `${strongestRejectedTarget.targetServerId}:${strongestRejectedTarget.pathPassability}:${strongestRejectedTarget.recommendation}`
            : (domain.coverageGaps[0]?.gapId ??
              "runner_safety_capacity_reserved"),
        ].join(":"),
      );
      continue;
    }
  }
  const unboundOneShotSearchActionIds = new Set(
    candidates
      .filter(
        (candidate) =>
          runnerCandidateIsOneShotSearch(candidate) &&
          !admittedCampaignPreparationActionIds.has(candidate.actionId) &&
          !coverageOwnedActionIds.has(candidate.actionId) &&
          !developmentOwnedActionIds.has(candidate.actionId) &&
          !dispositions.some((entry) => entry.actionId === candidate.actionId),
      )
      .map((candidate) => candidate.actionId),
  );
  const specializedPlanOwnedActionIds = new Set([
    ...(domain.defense.trashShieldInstallActionId
      ? [domain.defense.trashShieldInstallActionId]
      : []),
    ...(domain.defense.ripCounterShieldInstallActionId
      ? [domain.defense.ripCounterShieldInstallActionId]
      : []),
    ...(domain.defense.scoreBonusInstallActionId
      ? [domain.defense.scoreBonusInstallActionId]
      : []),
    ...(domain.defense.agendaScoreLicenseInstallActionId
      ? [domain.defense.agendaScoreLicenseInstallActionId]
      : []),
    ...(domain.defense.negotiatedInitiatorActionId
      ? [domain.defense.negotiatedInitiatorActionId]
      : []),
    ...admittedCampaignPreparationActionIds,
    ...runnerDefenseCurrentHeadActionIds({
      input,
      actionCandidates: candidates,
      signals: domain.defense,
      actionDispositions: dispositions,
    }),
    ...boundStrategicExchangeFundingActionIds,
    ...domain.creditBanks.flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
    ...(domain.recurringEconomy ?? []).flatMap((signal) => signal.actionIds),
    ...(domain.resourceLifecycle ?? []).flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
    ...(domain.installedAgendaScores ?? []).map((signal) => signal.actionId),
    ...(domain.terminalWins ?? []).flatMap((signal) => signal.actionIds ?? []),
    ...coverageRejectedActionIds,
    ...unboundOneShotSearchActionIds,
    ...optionalProgramTrashInstallDispositionActionIds,
    ...(domain.defense.defenseSupportInstallActionIds ?? []),
    ...(domain.defense.defenseSupportRejectedInstallActionIds ?? []),
    ...(domain.exposeInformation ?? []).flatMap((signal) => [
      ...(signal.actionIds ?? [signal.selectedActionId]),
      ...signal.rejectedActionIds,
    ]),
  ]);
  for (const action of input.legalActions) {
    if (
      action.type !== "install_card" ||
      centralPreparationActionIds.has(action.actionId) ||
      developmentOwnedActionIds.has(action.actionId) ||
      coverageOwnedActionIds.has(action.actionId) ||
      specializedPlanOwnedActionIds.has(action.actionId) ||
      dispositions.some((entry) => entry.actionId === action.actionId)
    ) {
      continue;
    }
    const candidate = candidates.find(
      (entry) => entry.actionId === action.actionId,
    );
    const sourceDefinitionId = candidate
      ? runnerCandidateSourceDefinitionId(input, candidate)
      : undefined;
    const serverId =
      (candidate ? runnerCentralPayoffServer(candidate) : undefined) ??
      (sourceDefinitionId
        ? runnerCentralPayoffServerForDefinition(sourceDefinitionId)
        : undefined);
    if (!serverId) {
      add(
        action.actionId,
        "runner.develop_board_and_hand",
        "runner_install_has_no_bound_development_or_specialized_plan",
      );
      continue;
    }
    const targetEvaluations = runTargets.filter(
      (target) =>
        target.targetServerId === serverId ||
        target.accessServerId === serverId,
    );
    const currentAccessRoute = targetEvaluations.some(
      (target) =>
        target.pathPassability === "reachable" &&
        target.score > 0 &&
        (target.recommendation === "run_now" ||
          target.recommendation === "run_if_free"),
    );
    const boundCoverageContinuation = domain.coverageGaps.some(
      (gap) =>
        (gap.targetServerId === undefined || gap.targetServerId === serverId) &&
        (gap.answerInHand || (gap.directSearchActionIds?.length ?? 0) > 0),
    );
    add(
      action.actionId,
      "runner.pressure_central",
      currentAccessRoute
        ? `runner_access_payoff_install_not_admitted_to_current_central_campaign:${serverId}`
        : boundCoverageContinuation
          ? `runner_access_payoff_install_waits_for_coverage_bound_central_campaign:${serverId}`
          : `runner_access_payoff_install_waits_for_bound_access_route:${serverId}`,
    );
  }
  for (const signal of domain.centralPressure) {
    for (const actionId of signal.rejectedPreparationActionIds ?? []) {
      if (
        !candidates.some((candidate) => candidate.actionId === actionId) ||
        specializedPlanOwnedActionIds.has(actionId) ||
        dispositions.some((entry) => entry.actionId === actionId)
      ) {
        continue;
      }
      add(
        actionId,
        "runner.pressure_central",
        `runner_access_payoff_campaign_copy_not_selected:${signal.serverId}`,
      );
    }
  }
  for (const action of input.legalActions) {
    const territorySearch = territorySearchFacts(input, action);
    if (territorySearch && !developmentOwnedActionIds.has(action.actionId))
      add(
        action.actionId,
        "runner.develop_board_and_hand",
        "runner_territory_search_no_plausible_targets",
      );
    const salvage = runnerHardwareSalvageFacts(input, action);
    if (salvage && !developmentOwnedActionIds.has(action.actionId)) {
      add(
        action.actionId,
        "runner.develop_board_and_hand",
        salvage.credits <= 1
          ? "hardware_salvage_no_gain_over_basic_credit"
          : "hardware_salvage_preserve_useful_hand_card",
      );
    }
    const receipt = discardPriceHqInspectionFacts(input, action);
    if (receipt && !developmentOwnedActionIds.has(action.actionId)) {
      add(
        action.actionId,
        "runner.develop_board_and_hand",
        receipt.count < 2
          ? "private_hq_inspection_too_few_cards"
          : "private_hq_inspection_preserve_grip",
      );
    }
  }
  for (const evaluation of handDevelopment) {
    if (!evaluation.legalActionId) continue;
    // Run events are owned by the exact central/remote run route. Hand
    // development may describe their availability, but must not create a
    // second disposition authority for the same server-bound LegalAction.
    if (evaluation.developmentRole === "run_event") continue;
    const accessPayoffCandidate = candidates.find(
      (candidate) => candidate.actionId === evaluation.legalActionId,
    );
    if (
      dispositions.some((entry) => entry.actionId === evaluation.legalActionId)
    ) {
      continue;
    }
    if (
      accessPayoffCandidate !== undefined &&
      !centralPreparationActionIds.has(accessPayoffCandidate.actionId) &&
      runnerAccessPayoffDevelopmentLacksBoundAccessRoute(
        evaluation,
        accessPayoffCandidate,
        runTargets,
        domain.coverageGaps,
      )
    ) {
      const sourceCardInstanceId = runnerInstallSourceInstanceId(
        accessPayoffCandidate,
        input.legalActions.find(
          (action) => action.actionId === accessPayoffCandidate.actionId,
        ),
      );
      const actionIds = candidates
        .filter((candidate) => {
          if (
            sourceCardInstanceId === undefined ||
            candidate.actionType !== accessPayoffCandidate.actionType ||
            candidate.semanticActionType !==
              accessPayoffCandidate.semanticActionType
          ) {
            return false;
          }
          return (
            runnerInstallSourceInstanceId(
              candidate,
              input.legalActions.find(
                (action) => action.actionId === candidate.actionId,
              ),
            ) === sourceCardInstanceId
          );
        })
        .map((candidate) => candidate.actionId);
      if (!actionIds.includes(accessPayoffCandidate.actionId)) {
        actionIds.push(accessPayoffCandidate.actionId);
      }
      for (const actionId of actionIds) {
        if (
          centralPreparationActionIds.has(actionId) ||
          coverageOwnedActionIds.has(actionId) ||
          developmentOwnedActionIds.has(actionId) ||
          specializedPlanOwnedActionIds.has(actionId) ||
          dispositions.some((entry) => entry.actionId === actionId)
        ) {
          continue;
        }
        add(
          actionId,
          "runner.pressure_central",
          `runner_access_payoff_install_waits_for_bound_access_route:${runnerCentralPayoffServer(accessPayoffCandidate) ?? (evaluation.definitionId ? runnerCentralPayoffServerForDefinition(evaluation.definitionId) : undefined) ?? "unknown"}`,
        );
      }
      continue;
    }
    if (centralPreparationActionIds.has(evaluation.legalActionId)) continue;
    // A concrete investment admitted by Development supplies its own current
    // purpose. The generic hand role's lack of a need must not revoke it.
    // Capacity, reserve and other hard rejections retain their own guards.
    if (
      evaluation.deferReason === "no_current_need" &&
      developmentOwnedActionIds.has(evaluation.legalActionId)
    )
      continue;
    // Two distinct installed cards pay this event. Their persistent abilities
    // can overlap even when both instances are required by the current plan.
    const evaluatedActionId = evaluation.legalActionId;
    if (
      evaluation.deferReason === "duplicate" &&
      domain.developments.some(
        (signal) =>
          signal.purposeCode === "funded_connection_publicity" &&
          signal.actionIds.includes(evaluatedActionId),
      )
    )
      continue;
    if (
      evaluation.deferReason === "preserve_credit_floor" &&
      developmentOwnedActionIds.has(evaluation.legalActionId) &&
      input.legalActions.some(
        (action) =>
          action.actionId === evaluation.legalActionId &&
          fullyHostedKnownDeckInstall(input, action),
      )
    )
      continue;
    if (!runnerHandDevelopmentExplicitlyRejected(evaluation)) continue;
    if (coverageOwnedActionIds.has(evaluation.legalActionId)) {
      continue;
    }
    if (
      dispositions.some((entry) => entry.actionId === evaluation.legalActionId)
    ) {
      continue;
    }
    const evidenceCode = `runner_hand_development_rejected:${evaluation.deferReason}:${evaluation.cardInstanceId}`;
    const evaluatedCandidate = candidates.find(
      (candidate) => candidate.actionId === evaluation.legalActionId,
    );
    const actionIds = candidates
      .filter(
        (candidate) =>
          evaluatedCandidate !== undefined &&
          runnerHandDevelopmentRejectionForCandidate(input, candidate, [
            evaluation,
          ]) === evaluation &&
          candidate.actionType === evaluatedCandidate.actionType &&
          candidate.semanticActionType ===
            evaluatedCandidate.semanticActionType,
      )
      .map((candidate) => candidate.actionId);
    if (!actionIds.includes(evaluation.legalActionId)) {
      actionIds.push(evaluation.legalActionId);
    }
    for (const actionId of actionIds) {
      const install = evaluation.persistentInstallEvaluation;
      const softBundleInstallRejection =
        evaluation.deferReason === "duplicate" ||
        (evaluation.deferReason === "missing_mu" &&
          evaluation.availability === "legal_now" &&
          install?.memoryAfterInstall === 0 &&
          install.muPressurePenalty < 0 &&
          install.displacementPenalty === 0);
      // The exact committed install can use the last legal MU or a soft
      // duplicate; hard capacity and displacement remain authoritative.
      if (
        softBundleInstallRejection &&
        activeRestrictedSequence?.phase === "execute_restricted_sequence" &&
        activeRestrictedSequence.restrictedProgramInstallCommitment &&
        activeRestrictedSequence.actionIds.includes(actionId) &&
        input.legalActions.some(
          (action) =>
            action.actionId === actionId &&
            action.type === "install_card" &&
            isCurrentProgramInstallGrantAction(input, action),
        )
      )
        continue;
      if (
        specializedPlanOwnedActionIds.has(actionId) ||
        coverageOwnedActionIds.has(actionId) ||
        defenseHandBufferActionIds.has(actionId) ||
        dispositions.some((entry) => entry.actionId === actionId)
      )
        continue;
      add(actionId, "runner.develop_board_and_hand", evidenceCode);
    }
  }
  for (const disposition of runnerDevelopmentHeapRecoveryDispositions({
    input,
    candidates,
    boundActionIds: new Set([
      ...developmentOwnedActionIds,
      ...defenseHandBufferActionIds,
      ...coverageOwnedActionIds,
      ...delegatedFundingActionIds,
    ]),
    existingDispositions: dispositions,
  })) {
    addDisposition(disposition);
  }
  for (const disposition of runnerDevelopmentDerezRepairDispositions({
    input,
    candidates,
    boundActionIds: developmentOwnedActionIds,
    existingDispositions: dispositions,
  }))
    addDisposition(disposition);
  for (const action of input.legalActions) {
    if (
      !isInstalledBreakerStrengthCounterAction(action) ||
      developmentOwnedActionIds.has(action.actionId) ||
      dispositions.some((entry) => entry.actionId === action.actionId)
    )
      continue;
    addDisposition({
      actionId: action.actionId,
      ownerModuleId: "runner.develop_board_and_hand",
      disposition: "explicitly_nonproductive",
      evidenceCode:
        "runner_permanent_breaker_strength_has_no_exact_profitable_target",
    });
  }
  for (const action of input.legalActions) {
    if (
      !isRunnerPileShuffleAction(input, action) ||
      developmentOwnedActionIds.has(action.actionId) ||
      dispositions.some((entry) => entry.actionId === action.actionId)
    )
      continue;
    addDisposition({
      actionId: action.actionId,
      ownerModuleId: "runner.develop_board_and_hand",
      disposition: "explicitly_nonproductive",
      evidenceCode:
        "runner_pile_shuffle_has_no_current_advantage_over_direct_development",
    });
  }
  for (const action of input.legalActions) {
    if (
      !isRunnerStealthRefreshAction(action) ||
      developmentOwnedActionIds.has(action.actionId) ||
      dispositions.some((entry) => entry.actionId === action.actionId)
    )
      continue;
    addDisposition({
      actionId: action.actionId,
      ownerModuleId: "runner.develop_board_and_hand",
      disposition: "explicitly_nonproductive",
      evidenceCode:
        "runner_stealth_refresh_has_no_exact_profitable_current_run",
    });
  }
  for (const action of input.legalActions) {
    if (
      !isRunnerHardwareBundleAction(action) ||
      developmentOwnedActionIds.has(action.actionId) ||
      dispositions.some((entry) => entry.actionId === action.actionId)
    )
      continue;
    addDisposition({
      actionId: action.actionId,
      ownerModuleId: "runner.develop_board_and_hand",
      disposition: "explicitly_nonproductive",
      evidenceCode: "runner_hardware_bundle_has_no_productive_install",
    });
  }
  for (const disposition of runnerReserveTradeDispositions(
    input,
    developmentOwnedActionIds,
    dispositions,
  ))
    addDisposition(disposition);
  for (const disposition of runnerCentralMultiaccessRepairDispositions({
    input,
    candidates,
    boundActionIds: developmentOwnedActionIds,
    existingDispositions: dispositions,
  }))
    addDisposition(disposition);
  for (const candidate of candidates) {
    const structuredTopHeapRecovery =
      (candidate.actionType === "activated_card_ability" ||
        candidate.actionType === "trigger_ability") &&
      runnerEffectsProvideTopTrashRecovery(candidate.functionalEffects);
    const hostedProgramRecovery =
      candidate.actionType === "activated_card_ability" &&
      runnerRecoveryActionContract(input, candidate)?.hostedTarget !==
        undefined;
    if (
      (structuredTopHeapRecovery || hostedProgramRecovery) &&
      !dispositions.some((entry) => entry.actionId === candidate.actionId) &&
      !defenseHandBufferActionIds.has(candidate.actionId) &&
      !coverageOwnedActionIds.has(candidate.actionId) &&
      !delegatedFundingActionIds.has(candidate.actionId) &&
      !installedRecoveryOwnedActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        hostedProgramRecovery
          ? "runner.develop_board_and_hand"
          : "runner.defense_and_recovery",
        hostedProgramRecovery
          ? "runner_hosted_program_recovery_has_no_retained_hand_value"
          : "runner_top_heap_recovery_has_no_active_hand_or_coverage_need",
      );
    }
  }
  for (const action of input.legalActions) {
    const runLockRelease =
      action.type === "trigger_ability" &&
      (action.payload?.abilityId === "pay_to_remove_run_lock" ||
        action.payload?.v1920RunnerRunLockAbility === "pay_to_remove_run_lock");
    if (!runLockRelease) continue;
    const boundRoute = runnerRunLockReleaseBoundRouteDisposition(
      domain,
      action.actionId,
    );
    if (boundRoute.executable) continue;
    add(action.actionId, boundRoute.ownerModuleId, boundRoute.evidenceCode);
  }
  for (const actionId of unboundOneShotSearchActionIds) {
    add(
      actionId,
      "runner.develop_board_and_hand",
      "runner_one_shot_search_has_no_bound_target_plan",
    );
  }
  for (const signal of domain.centralPressure) {
    if (signal.reachable && signal.marginalValue > 0) continue;
    for (const actionId of Object.keys(signal.runActionExclusions ?? {})) {
      if (!candidates.some((candidate) => candidate.actionId === actionId)) {
        continue;
      }
      if (
        domain.defense.forgoUnsafeRunCapacity ||
        admissibleRunWindowActionIds.has(actionId) ||
        dispositions.some((entry) => entry.actionId === actionId)
      ) {
        continue;
      }
      add(actionId, "runner.pressure_central", signal.evidenceCode);
    }
  }
  for (const disposition of runnerRemoteRunDispositions({
    input,
    candidates,
    runTargets,
    signals: domain.remoteContests,
    forgoUnsafeRunCapacity: domain.defense.forgoUnsafeRunCapacity,
    independentlyOwnedActionIds: admissibleRunWindowActionIds,
    existingDispositions: dispositions,
  })) {
    addDisposition(disposition);
  }
  for (const disposition of runnerCentralRunDispositions({
    input,
    candidates,
    runTargets,
    signals: domain.centralPressure,
    forgoUnsafeRunCapacity: domain.defense.forgoUnsafeRunCapacity,
    independentlyOwnedActionIds: admissibleRunWindowActionIds,
    existingDispositions: dispositions,
  })) {
    addDisposition(disposition);
  }
  addRunnerRunWindowDispositions({ domain, input, candidates, add });
  const optionalBonusRunDeclineActionIds = new Set(
    input.legalActions
      .filter(
        (action) =>
          action.type === "trigger_ability" &&
          action.payload?.runnerAbility === "decline_optional_bonus_run",
      )
      .map((action) => action.actionId),
  );
  const runWindowActionIds = new Set(
    domain.runWindows.flatMap((window) =>
      Object.keys(window.actionAssessments ?? {}),
    ),
  );
  const exactProductiveActionIds = new Set([
    ...domain.fundingNeeds.flatMap((need) =>
      "routeActionIds" in need ? need.routeActionIds : need.actionIds,
    ),
    ...coverageOwnedActionIds,
    ...(domain.defense.handBufferActionIds ?? []),
    ...(domain.defense.reactionReserveNeed?.actionIds ?? []),
    ...(domain.defense.persistentHazardCounterFundingNeed?.actionIds ?? []),
    ...(domain.defense.discardChoiceBinding
      ? [domain.defense.discardChoiceBinding.actionId]
      : []),
    ...(domain.defense.onPlayTagRemovalBinding
      ? [domain.defense.onPlayTagRemovalBinding.actionId]
      : []),
    ...(domain.defense.programTrashBackupBinding
      ? [domain.defense.programTrashBackupBinding.actionId]
      : []),
    ...(domain.defense.damageReplacementBinding
      ? [domain.defense.damageReplacementBinding.actionId]
      : []),
    ...(domain.defense.maintenancePreventionChoice
      ? [domain.defense.maintenancePreventionChoice.actionId]
      : []),
    ...domain.creditBanks.flatMap((signal) => signal.actionIds),
    ...(domain.recurringEconomy ?? []).flatMap((signal) => signal.actionIds),
    ...(domain.installedCardLiquidationChoices ?? []).map(
      (signal) => signal.actionId,
    ),
    ...(domain.installedAgendaScores ?? []).map((signal) => signal.actionId),
    ...(domain.terminalWins ?? []).flatMap((signal) => signal.actionIds ?? []),
    ...(domain.resourceLifecycle ?? []).flatMap((signal) => signal.actionIds),
    ...(domain.shellTradersPipelines ?? []).flatMap(
      (signal) => signal.actionIds,
    ),
    ...domain.centralPressure.flatMap((signal) => [
      ...(signal.runActionIds ?? []),
      ...(signal.preparationActionIds ?? []),
    ]),
    ...domain.remoteContests.flatMap((signal) => [
      ...(signal.preparationActionIds ?? []),
      ...Object.entries(signal.runActionAssessments).flatMap(
        ([actionId, assessment]) =>
          assessment.verdict === "executable" ? [actionId] : [],
      ),
    ]),
    ...domain.developments.flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.fundingRouteActionIds ?? []),
    ]),
    ...exposeInformationActionIds,
    ...admissibleRunWindowActionIds,
  ]);
  for (const candidate of candidates) {
    const action = input.legalActions.find(
      (entry) => entry.actionId === candidate.actionId,
    );
    if (
      exactProductiveActionIds.has(candidate.actionId) ||
      dispositions.some((entry) => entry.actionId === candidate.actionId) ||
      candidate.sourceKind !== "card" ||
      candidate.sourceCardInstanceId === undefined ||
      action?.side !== "runner" ||
      (action.type !== "activated_card_ability" &&
        action.type !== "trigger_ability") ||
      action.source !== candidate.sourceCardInstanceId ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      action.payload?.cardId !== candidate.sourceCardInstanceId ||
      action.payload?.cardImplementationCapabilityBindingKind !==
        "card_spec_capability_key" ||
      typeof action.payload?.cardImplementationAbilityKey !== "string" ||
      action.payload.cardImplementationAbilityKey !== "trash_source_action" ||
      action.payload?.cardImplementationTrashesSource !== true
    ) {
      continue;
    }
    addUnknown(
      candidate.actionId,
      "runner.resource_lifecycle",
      `runner_resource_self_trash_assessment_unknown:${action.payload.cardImplementationAbilityKey}`,
    );
  }
  for (const disposition of runnerPreventionOnlyRepairDispositions(
    input,
    new Set([
      ...exactProductiveActionIds,
      ...dispositions.map((entry) => entry.actionId),
    ]),
  )) {
    addDisposition(disposition);
  }
  const exactLicensedEncounterWin = new Set(
    (domain.terminalWins ?? [])
      .filter((s) => s.terminalCondition === "licensed_encounter_victory")
      .flatMap((s) => s.actionIds),
  );
  for (const action of input.legalActions)
    if (
      action.payload?.runnerAbility === "license_break_encounter" &&
      !exactLicensedEncounterWin.has(action.actionId) &&
      !admissibleRunWindowActionIds.has(action.actionId)
    )
      add(
        action.actionId,
        "runner.secure_terminal_win",
        "runner_license_break_debt_without_witnessed_win",
      );
  const exactLicensedRdPressure = new Set(
    (domain.terminalWins ?? [])
      .filter((s) => s.terminalCondition === "licensed_rd_last_card")
      .flatMap((s) => s.actionIds),
  );
  for (const action of input.legalActions)
    if (
      action.payload?.runnerAbility === "license_trash_rd_top" &&
      !exactLicensedRdPressure.has(action.actionId)
    )
      add(
        action.actionId,
        "runner.secure_terminal_win",
        "runner_license_mill_without_witnessed_terminal_pressure",
      );
  const exactAgendaLicensePrep = new Set(
    domain.remoteContests
      .filter(
        (s) =>
          s.routePreparation === "prepare_access_payoff" &&
          s.evidenceCode.startsWith("runner_agenda_subtype_preparation_win:"),
      )
      .flatMap((s) => s.preparationActionIds ?? []),
  );
  for (const action of input.legalActions)
    if (
      action.payload?.runnerAbility === "change_license_agenda_subtype" &&
      !exactAgendaLicensePrep.has(action.actionId)
    )
      add(
        action.actionId,
        "runner.contest_remote",
        "runner_agenda_subtype_retarget_without_witnessed_gain",
      );
  return dispositions.filter(
    (entry) =>
      !exactAgendaLicensePrep.has(entry.actionId) &&
      !exactLicensedRdPressure.has(entry.actionId) &&
      !exactLicensedEncounterWin.has(entry.actionId) &&
      !optionalBonusRunDeclineActionIds.has(entry.actionId) &&
      (!runWindowActionIds.has(entry.actionId) ||
        entry.ownerModuleId === "runner.convert_run_window"),
  );
}

function runnerBoundStrategicExchangeFundingActionIds(
  domain: RunnerPlanDomain,
): Set<string> {
  return new Set(
    domain.fundingNeeds.flatMap((need) =>
      need.kind === "parent_plan_support" &&
      need.gap > 0 &&
      runnerFundingNeedHasMaterialParent(domain, need) &&
      (need.driver.kind === "run" || need.driver.kind === "contest")
        ? need.routeActionIds
        : [],
    ),
  );
}

type RunnerFundingOwnershipDomain = Pick<
  RunnerPlanDomain,
  | "fundingNeeds"
  | "coverageGaps"
  | "defense"
  | "resourceLifecycle"
  | "centralPressure"
  | "remoteContests"
  | "developments"
>;

export function runnerDelegatedFundingActionIds(
  input: AiDecisionInput,
  domain: RunnerFundingOwnershipDomain,
  candidates: readonly ActionSemanticCandidate[],
  stateVersion: number,
): Set<string> {
  const actionIds = new Set<string>();
  for (const need of domain.fundingNeeds) {
    if (
      need.gap <= 0 ||
      (need.kind === "parent_plan_support" &&
        !runnerFundingNeedHasMaterialParent(domain, need))
    ) {
      continue;
    }
    for (const actionId of need.kind === "develop_liquidity"
      ? need.actionIds
      : need.routeActionIds) {
      actionIds.add(actionId);
    }
  }
  for (const gap of domain.coverageGaps) {
    if (!gap.answerInHand || (gap.fundingGap ?? 0) <= 0) continue;
    const preparationAvailable = (gap.preparationActionIds ?? []).some(
      (actionId) =>
        candidates.some((candidate) => candidate.actionId === actionId),
    );
    const installAvailable = candidates.some((candidate) => {
      if (candidate.semanticActionType !== "install.card") return false;
      if (
        gap.installActionIds !== undefined &&
        !gap.installActionIds.includes(candidate.actionId)
      ) {
        return false;
      }
      const sourceDefinitionId = runnerCandidateSourceDefinitionId(
        input,
        candidate,
      );
      return (
        sourceDefinitionId !== undefined &&
        runnerRolesCoverCoverageGap(
          rolesForDeckDoctrineCard(sourceDefinitionId),
          gap.requiredRole,
        )
      );
    });
    const sameTurnConversionNeedsFunding =
      gap.sameTurnRunConversion !== undefined;
    if (
      !sameTurnConversionNeedsFunding &&
      (preparationAvailable || installAvailable)
    ) {
      continue;
    }
    for (const actionId of gap.fundingActionIds) actionIds.add(actionId);
  }
  if (
    runnerDefenseTagClearFundingIsCurrentPhase({
      actionCandidates: candidates,
      stateVersion,
      signals: domain.defense,
    })
  ) {
    for (const actionId of domain.defense.tagClearFundingNeed?.actionIds ??
      []) {
      actionIds.add(actionId);
    }
  }
  if (
    runnerDefenseReactionReserveIsCurrentPhase({
      actionCandidates: candidates,
      stateVersion,
      signals: domain.defense,
    })
  ) {
    for (const actionId of domain.defense.reactionReserveNeed?.actionIds ??
      []) {
      actionIds.add(actionId);
    }
  }
  if (
    runnerDefensePersistentCounterFundingIsCurrentPhase({
      actionCandidates: candidates,
      stateVersion,
      signals: domain.defense,
    })
  ) {
    for (const actionId of domain.defense.persistentHazardCounterFundingNeed
      ?.actionIds ?? [])
      actionIds.add(actionId);
  }
  return actionIds;
}

function runnerFundingNeedHasMaterialParent(
  domain: Pick<
    RunnerPlanDomain,
    "resourceLifecycle" | "centralPressure" | "remoteContests" | "developments"
  >,
  need: Extract<RunnerFundingNeedSignal, { kind: "parent_plan_support" }>,
): boolean {
  if (need.driver.kind === "development") {
    return domain.developments.some(
      (signal) =>
        signal.developmentId === need.driver.targetId &&
        signal.supportNeedId === need.needId &&
        signal.value > 0,
    );
  }
  if (need.driver.kind === "resource_lifecycle") {
    return (domain.resourceLifecycle ?? []).some(
      (signal) =>
        signal.sourceCardInstanceId === need.driver.targetId &&
        signal.supportNeedId === need.needId &&
        (signal.marginalValue ?? 0) > 0,
    );
  }
  return runnerRunFundingParentHasCurrentNeed(domain, need);
}

function runnerDrawActionHasCurrentPlanPurpose(
  candidate: ActionSemanticCandidate,
  domain: RunnerPlanDomain,
): boolean {
  if (candidate.semanticActionType !== "draw.card") return false;
  return (
    runnerDrawActionHasCurrentCoveragePurpose(candidate, domain) ||
    runnerDrawActionHasCurrentNonCoveragePlanPurpose(candidate, domain)
  );
}

function runnerDrawActionHasCurrentNonCoveragePlanPurpose(
  candidate: ActionSemanticCandidate,
  domain: RunnerPlanDomain,
): boolean {
  if (candidate.semanticActionType !== "draw.card") return false;
  return (
    (domain.defense.handSize < domain.defense.minimumHandBuffer &&
      domain.defense.handBufferActionIds?.includes(candidate.actionId) ===
        true) ||
    domain.developments.some((signal) =>
      signal.actionIds.includes(candidate.actionId),
    ) ||
    (domain.recurringEconomy ?? []).some(
      (signal) =>
        signal.phase === "hold" &&
        signal.actionIds.includes(candidate.actionId),
    ) ||
    domain.centralPressure.some((signal) =>
      signal.preparationActionIds?.includes(candidate.actionId),
    ) ||
    domain.remoteContests.some((signal) =>
      signal.preparationActionIds?.includes(candidate.actionId),
    )
  );
}

import { currentCorpRestrictedInstallSequence } from "../actions/restricted-install-window";
import { corpArchiveServiceRemovalUnpriced } from "../corp/economy/archive-service-removal";
import { corpRemovalWouldLeaveSameTrashShield } from "../runner/defense-recovery/installed-trash-shield";
import { removingAgendaLockWouldGiveRunnerVictory } from "../corp/punish/agenda-lock-removal";
import { currentScoreWouldLoseOnBadPublicity } from "../actions/corp-score-bad-publicity-outcome";
import { assessMaintenancePreparation } from "../corp/defense/maintenance-preparation";
import { maintenanceReceiverSupports } from "../corp/defense/maintenance-current-head";
import { corpMaintenanceAccessDispositionEvidence } from "../corp/ambush/corp-maintenance-access";
import { isRemoteServerId } from "@netgrid/shared";
import { corpPunishPreparationConflictsScoreServer } from "../corp/punish/punish-preparation";
import { corpReservedScoreServerIds } from "../runtime/corp-scoreline/score-hand-support";
import { corpPayoutExpiresUnused } from "../runtime/corp-restricted-credit-reserve";
import { corpEconomyActionIsOwned } from "../corp/economy/economy-routes";
import { corpHostedBankLoadRejectionEvidence } from "../corp/economy/hosted-credit-bank-facts";
import { corpHandArchiveNoNeedDisposition } from "../corp/hand-management/hand-archive-owner";
import { type CorpDefenseSignal } from "./corp-defense-contracts";
import { corpCandidatePreservesVoluntaryDrawHorizon } from "../runtime/corp-draw-action-facts";
import {
  corpScoreClosesBeforeMandatoryDraw,
  type CorpScoreProjectSignal,
} from "./corp-score-contracts";
import {
  corpPunishCampaignOwnsCandidate,
  corpPunishPreparationCustodyRejection,
} from "../corp/punish/punish-plan-support";
import { type CorpPlanDomain } from "./corp-tactical-plan-contracts";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import {
  rootRezCreditOutcomeProjectionStatus,
  corpZoneTransitionProjectionStatus,
} from "../actions/action-economy-projection";
import {
  corpDefenseActionDispositions,
  type CorpDefenseActionDisposition,
  corpDefenseMaterializedActionIds,
  corpDefensePortfolioHasExecutableRoute,
} from "../corp/defense/defense-plan-module";
import {
  corpAmbushAdvanceDispositionEvidence,
} from "../corp/ambush/corp-ambush-plan-signals";
import { corpCandidateIsAmbushInstall } from "../corp/ambush/ambush-install-facts";

import {
  corpExactCurrentBasicLiquidCreditCandidate,
  corpVisibleLiquidityDemandTarget,
} from "../corp/economy/economy-domain-signals";
import {
  corpGlobalDefenseInstallRouteAssessment,
  type CorpDefenseDomainSignalFacts,
} from "../corp/defense/corp-defense-domain-signals";
import { corpIceInstallHasCurrentCompleteRezQuote } from "../corp/defense/ice-install-facts";
import { corpSameTurnScoreConversionPaths } from "./tactical-plan-corp-score-conversion";
import type { PlanActionDisposition } from "./plan-scheduler";
import { planInstanceIdForProposal } from "./plan-instance";
import { corpVoluntaryDrawLeavesUnsafeMandatoryHorizon } from "../runtime/corp-draw-admission";
import { PlanResolutionFailure } from "./plan-resolution-failure";

type CorpRunDefenseAbilityAssessment = Readonly<{
  productive: boolean;
  serverId: string;
  value: number;
  evidenceCode: string;
}>;

type CorpDefensiveUpgradePlacement = Readonly<{
  signal?: CorpDefenseSignal;
  evidenceCode: string;
}>;

export type CorpActionDispositionContributorFacts = Readonly<{
  turnKey: (input: AiDecisionInput) => string;
  candidateTargetIds: (candidate: ActionSemanticCandidate) => string[];
  candidateIsVisibleCorpIceInstall: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
  ) => boolean;
  candidateIsVisibleCorpAgendaInstall: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
  ) => boolean;
  isCorpInstallServerId: (value: string) => boolean;
  corpCandidateIsImmediateRootRezEconomySource: (
    candidate: ActionSemanticCandidate,
  ) => boolean;
  corpCandidateIsScoreAccelerationSupport: (
    candidate: ActionSemanticCandidate,
  ) => boolean;
  corpCandidateProjectsCardDraw: (
    candidate: ActionSemanticCandidate,
  ) => boolean;
  corpConditionalRezSupportWithoutCurrentRouteEvidence: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
    sourceCard: VisibleCard,
    scoreProjects: readonly CorpScoreProjectSignal[],
  ) => string | undefined;
  corpDefenseSignalOwnsAction: (
    signal: CorpDefenseSignal,
    actionId: string,
  ) => boolean;
  corpDefenseMaterializedActionIds: typeof corpDefenseMaterializedActionIds;
  corpDefensiveUpgradePlacement: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
    scoreProjects: readonly CorpScoreProjectSignal[],
  ) => CorpDefensiveUpgradePlacement | undefined;
  corpDefinitionSupportsPunishPlan: (
    definitionId: number | undefined,
  ) => boolean;
  corpConditionalPunishTagSourceHasNoVisiblePayoff: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
  ) => boolean;
  corpPunishQuoteRequestExists: (input: AiDecisionInput) => boolean;
  corpDrawCandidatePreservesHandCapacity: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
  ) => boolean;
  corpEmptyRdDrawOperationDispositionEvidence: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
  ) => string | undefined;
  corpExactExecutableNonEconomyPlanOwnsAction: (
    domain: CorpPlanDomain,
    candidate: ActionSemanticCandidate,
    defenseActions?: ReadonlySet<string>,
  ) => boolean;
  corpExactOverflowHandConversionPlanOwnsCandidate: (
    domain: CorpPlanDomain,
    candidate: ActionSemanticCandidate,
  ) => boolean;
  corpHqOverflowReservedScoreServerDispositionEvidence: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
    scoreProjects: readonly CorpScoreProjectSignal[],
  ) => string | undefined;
  corpHandSignalMatchesCandidate: (
    signal: CorpPlanDomain["handManagement"][number],
    candidate: ActionSemanticCandidate,
  ) => boolean;
  corpOpenEconomyPlanOwnsAction: (
    domain: CorpPlanDomain,
    actionId: string,
  ) => boolean;
  corpRemoteCreationLockRemovalAction: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
  ) => LegalAction | undefined;
  corpRunDefenseAbilityAssessment: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
  ) => CorpRunDefenseAbilityAssessment | undefined;
  corpScoreProjectAssessmentIsUnknown: (
    project: CorpScoreProjectSignal,
  ) => boolean;
  corpScoreProjectId: (
    agendaInstanceOrDefinitionId: number | string,
    serverId: string | undefined,
  ) => string;
  corpScoredAgendaRevealWithoutPurposeDispositionEvidence: (
    input: AiDecisionInput,
    candidate: ActionSemanticCandidate,
  ) => string | undefined;
  visibleKnownCardType: (
    input: AiDecisionInput,
    card: VisibleCard,
  ) => string | undefined;
  defenseDomainSignalFacts: CorpDefenseDomainSignalFacts;
}>;

/**
 * Thin ordered aggregation over one owner-aware contribution pass per action.
 * The contributor preserves the historical first-match ordering exactly.
 */
export function collectCorpActionDispositions(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  domain: CorpPlanDomain,
  facts: CorpActionDispositionContributorFacts,
): PlanActionDisposition[] {
  if (input.side !== "corp") {
    throw new Error(
      `Corp action dispositions require a Corp input, received ${input.side}.`,
    );
  }
  const dispositions: PlanActionDisposition[] = [];
  for (const signal of domain.economyNeeds)
    if (signal.kind === "restore_income" && signal.status === "deferred")
      dispositions.push({
        actionId: signal.actionIds[0],
        disposition: "explicitly_nonproductive",
        ownerModuleId: "corp.economy",
        evidenceCode: signal.evidenceCode,
      });
  const add = (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) => {
    dispositions.push({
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
    dispositions.push({
      actionId,
      disposition: "assessment_unknown",
      ownerModuleId,
      evidenceCode,
    });
  };
  const defenseActionDispositions = new Map(
    corpDefenseActionDispositions(
      {
        input,
        actionCandidates: candidates,
        turnKey: facts.turnKey(input),
        domain,
      },
      domain.defenseNeeds,
      domain.centralDefenseAllocation,
    ).map((disposition) => [disposition.actionId, disposition]),
  );
  const materializedDefenseActionIds = facts.corpDefenseMaterializedActionIds(
    {
      input,
      actionCandidates: candidates,
      turnKey: facts.turnKey(input),
      domain,
    },
    domain.defenseNeeds,
    domain.centralDefenseAllocation,
  );
  const exactBasicCreditActionIds = candidates
    .filter((candidate) =>
      corpExactCurrentBasicLiquidCreditCandidate(input, candidate),
    )
    .map((candidate) => candidate.actionId);
  for (const candidate of candidates) {
    if (
      (candidate.semanticActionType === "tag.trash_runner_resource" ||
        candidate.semanticActionType === "tag.return_runner_resource") &&
      removingAgendaLockWouldGiveRunnerVictory(
        input,
        input.legalActions.find(
          (action) => action.actionId === candidate.actionId,
        ),
        facts.candidateTargetIds(candidate)[0],
      )
    ) {
      add(
        candidate.actionId,
        "corp.punish_campaign",
        "removing_runner_agenda_lock_would_immediately_lose",
      );
      continue;
    }

    if (
      candidate.semanticActionType === "tag.trash_runner_resource" &&
      corpRemovalWouldLeaveSameTrashShield(
        input,
        facts.candidateTargetIds(candidate)[0],
      )
    ) {
      add(
        candidate.actionId,
        "corp.punish_campaign",
        "removing_runner_trash_shield_would_leave_same_protection",
      );
      continue;
    }

    contributeCorpActionDispositionForCandidate(
      input,
      candidates,
      domain,
      candidate,
      defenseActionDispositions,
      materializedDefenseActionIds,
      exactBasicCreditActionIds,
      add,
      addUnknown,
      facts,
    );
  }
  // Forgoing the bound sequence is nonproductive only when an actual
  // competing installation/conversion has a productive current domain route.
  // Unknown or merely legal alternatives do not justify forfeiture.
  const restricted = currentCorpRestrictedInstallSequence(input, candidates);
  if (
    restricted &&
    restricted.alternatives.some(
      (candidate) =>
        !dispositions.some((d) => d.actionId === candidate.actionId) &&
        (facts.candidateIsVisibleCorpIceInstall(input, candidate)
          ? materializedDefenseActionIds.has(candidate.actionId)
          : facts.corpExactExecutableNonEconomyPlanOwnsAction(
              domain,
              candidate,
            ) ||
            facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId)),
    )
  )
    add(
      restricted.stop.actionId,
      "corp.complete_turn",
      "restricted_install_stop_deferred_productive_owner_route",
    );
  return dispositions;
}

function contributeCorpActionDispositionForCandidate(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  domain: CorpPlanDomain,
  candidate: ActionSemanticCandidate,
  defenseActionDispositions: ReadonlyMap<string, CorpDefenseActionDisposition>,
  materializedDefenseActionIds: ReadonlySet<string>,
  exactBasicCreditActionIds: readonly string[],
  add: (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) => void,
  addUnknown: (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) => void,
  facts: CorpActionDispositionContributorFacts,
): void {
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  if (
    corpArchiveServiceRemovalUnpriced(input, candidate) &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    addUnknown(
      candidate.actionId,
      "corp.economy",
      "corp_archive_service_removal_future_trash_denial_unpriced",
    );
    return;
  }

  if (
    (candidate.semanticActionType === "score.agenda" ||
      candidate.semanticActionType === "score.advance_card") &&
    candidate.sourceCardInstanceId !== undefined &&
    currentScoreWouldLoseOnBadPublicity(
      input,
      candidate.sourceCardInstanceId,
    ) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      "corp_score_loses_on_bad_publicity",
    );
    return;
  }
  const handArchiveDisposition =
    action && corpHandArchiveNoNeedDisposition(input, action);
  if (handArchiveDisposition) {
    add(
      candidate.actionId,
      handArchiveDisposition.ownerModuleId,
      handArchiveDisposition.evidenceCode,
    );
    return;
  }
  if (candidate.semanticActionType === "corp.restore_root") {
    if (
      !domain.defenseNeeds.some(
        (signal) =>
          signal.kind === "generic" &&
          signal.actionIds?.includes(candidate.actionId),
      )
    )
      addUnknown(
        candidate.actionId,
        "corp.defend_servers",
        "corp_archives_recovery_has_no_funded_modeled_target_value",
      );
    return;
  }
  if (
    action?.side === "corp" &&
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEconomyKind ===
      "gain_credits_per_advancement_counter_on_source" &&
    (action.payload?.cardImplementationTrashSourceCost === true ||
      action.payload?.cardImplementationTrashesSource === true) &&
    action.payload?.advancementCounterCount === 0 &&
    action.payload?.gainCreditsAmount === 0
  ) {
    add(
      candidate.actionId,
      "corp.economy",
      "corp_counter_cashout_zero_payout_is_nonproductive",
    );
    return;
  }
  if (
    action?.side === "corp" &&
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationAddsHostedCredits === true &&
    !domain.economyNeeds.some((signal) =>
      signal.actionIds.includes(candidate.actionId),
    )
  ) {
    const bankRejection = corpHostedBankLoadRejectionEvidence(input, candidate);
    if (bankRejection) {
      add(candidate.actionId, "corp.economy", bankRejection);
      return;
    }
    if (action.payload?.hostedCreditBankCycleQuoteJson !== undefined) return;
    addUnknown(
      candidate.actionId,
      "corp.economy",
      "corp_hosted_credit_load_has_no_certified_current_liquid_conversion",
    );
    return;
  }
  const maintenancePreparation = assessMaintenancePreparation(
    input,
    candidate,
    domain.scoreProjects,
    domain.centralDefenseAllocation,
    maintenanceReceiverSupports(input, domain),
  );
  if (
    maintenancePreparation &&
    maintenancePreparation.currentHead.status !== "admitted" &&
    // Unknown later protection does not reject a separately certified current
    // HQ conversion. The exact hand route is still checked by its own owner.
    !facts.corpExactOverflowHandConversionPlanOwnsCandidate(domain, candidate)
  ) {
    // A bound current refusal or known conditional comparison can defer this
    // setup bid. Neither classification certifies actual future entry/value.
    (maintenancePreparation.currentHead.status === "unknown"
      ? addUnknown
      : add)(
      candidate.actionId,
      "corp.defend_servers",
      `corp_maintenance_current_head:${maintenancePreparation.currentHead.reason}`,
    );
    return;
  }
  const optionalActionCapacitySignal = domain.economyNeeds.find(
    (signal) =>
      signal.kind === "resolve_optional_action_capacity_offer" &&
      signal.rejectedActionId === candidate.actionId,
  );
  if (optionalActionCapacitySignal) {
    add(
      candidate.actionId,
      "corp.economy",
      "corp_optional_action_capacity_unselected_offer_route_is_nonproductive",
    );
    return;
  }
  const deckoutHorizonDisposition = corpVoluntaryDrawDeckoutHorizonDisposition(
    input,
    candidate,
    domain,
  );
  if (deckoutHorizonDisposition) {
    const record = deckoutHorizonDisposition.unknown ? addUnknown : add;
    record(
      candidate.actionId,
      deckoutHorizonDisposition.ownerModuleId,
      deckoutHorizonDisposition.evidenceCode,
    );
    return;
  }
  if (
    candidate.semanticActionType === "corp_board.return_installed_card_to_hq"
  ) {
    const selectedRecycleRoute = domain.ambushes.find(
      (signal) => signal.recycleRoute?.actionId === candidate.actionId,
    );
    if (selectedRecycleRoute) return;
    if (domain.ambushes.some((signal) => signal.recycleRoute !== undefined)) {
      add(
        candidate.actionId,
        "corp.ambush_and_bluff",
        "corp_board_recycling_target_not_requested_by_ambush_plan",
      );
    } else {
      add(
        candidate.actionId,
        "corp.hand_and_agenda_management",
        "corp_board_recycling_has_no_bound_parent_need",
      );
    }
    return;
  }
  if (
    candidate.planOwnerBinding?.owner === "corp.score_agenda" &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      `capability_plan_owner:${candidate.planOwnerBinding.capabilityKey}`,
    );
    return;
  }
  const fundedTerminalConversion = domain.scoreProjects.find(
    (project) =>
      project.feasible &&
      project.terminalScore &&
      project.sameTurnCloseout &&
      project.sameTurnConversionProof === "engine_quoted_path" &&
      project.sameTurnConversionResourceCost?.stateVersion ===
        input.playerView.stateVersion &&
      project.phase !== "score_agenda" &&
      project.agendaInstanceId === candidate.sourceCardInstanceId &&
      (project.actionIds?.length ?? 0) > 0 &&
      !project.actionIds?.includes(candidate.actionId),
  );
  if (
    candidate.semanticActionType === "score.agenda" &&
    fundedTerminalConversion
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      `corp_immediate_score_rejected_for_funded_terminal_conversion:${fundedTerminalConversion.projectId}`,
    );
    return;
  }
  const exactScoreEffectTargetProject = domain.scoreProjects.find(
    (project) =>
      project.phase === "score_agenda" &&
      project.feasible &&
      project.agendaInstanceId === candidate.sourceCardInstanceId &&
      (project.actionIds?.length ?? 0) > 0,
  );
  if (
    candidate.semanticActionType === "score.agenda" &&
    exactScoreEffectTargetProject &&
    !exactScoreEffectTargetProject.actionIds?.includes(candidate.actionId)
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      `corp_bound_score_effect_target_variant_not_selected:${exactScoreEffectTargetProject.projectId}`,
    );
    return;
  }
  if (materializedDefenseActionIds.has(candidate.actionId)) {
    return;
  }
  const reservedScoreServerOverflowEvidence =
    facts.corpHqOverflowReservedScoreServerDispositionEvidence(
      input,
      candidate,
      domain.scoreProjects,
    );
  if (
    reservedScoreServerOverflowEvidence &&
    !domain.economyNeeds.some(
      (signal) =>
        signal.kind === "develop_campaign" &&
        signal.phase === "install" &&
        signal.cadence.kind === "finite_pool" &&
        signal.actionIds.includes(candidate.actionId),
    ) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.hand_and_agenda_management",
      reservedScoreServerOverflowEvidence,
    );
    return;
  }
  const drawArbitrations = (domain.drawArbitrations ?? []).filter(
    (assessment) => assessment.actionId === candidate.actionId,
  );
  if (
    drawArbitrations.length > 0 &&
    drawArbitrations.every(
      (assessment) => assessment.disposition !== "admitted",
    ) &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    const assessment = drawArbitrations[0]!;
    const evidenceCode = `corp_draw_admission:${assessment.disposition}:${assessment.purpose}`;
    if (assessment.disposition === "blocked_unknown_projection") {
      addUnknown(candidate.actionId, assessment.ownerModuleId, evidenceCode);
    } else {
      add(candidate.actionId, assessment.ownerModuleId, evidenceCode);
    }
    return;
  }
  const emptyRdOperationEvidence =
    facts.corpEmptyRdDrawOperationDispositionEvidence(input, candidate);
  if (emptyRdOperationEvidence) {
    add(candidate.actionId, "corp.economy", emptyRdOperationEvidence);
    return;
  }
  if (
    facts.corpRemoteCreationLockRemovalAction(input, candidate) &&
    !domain.scoreProjects.some(
      (signal) =>
        signal.feasible &&
        signal.actionIds?.includes(candidate.actionId) === true,
    )
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      "corp_remote_creation_lock_removal_has_no_bound_score_parent",
    );
    return;
  }
  if (
    candidate.actionType === "play_operation" &&
    candidate.actionCapacityProjection?.kind === "future_recurring_gain"
  ) {
    add(
      candidate.actionId,
      "corp.economy",
      "corp_future_recurring_action_capacity_has_no_bound_parent_plan",
    );
    return;
  }
  if (
    candidate.sourceKind === "basic_action" &&
    candidate.semanticActionType === "economy.gain_credit" &&
    candidate.actionType === "gain_credit"
  ) {
    if (
      exactBasicCreditActionIds.length !== 1 ||
      exactBasicCreditActionIds[0] !== candidate.actionId
    ) {
      if (
        !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
        !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
      ) {
        addUnknown(
          candidate.actionId,
          "corp.economy",
          "corp_basic_credit_assessment_unknown:incomplete_exact_liquid_projection",
        );
      }
    } else if (
      !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId)
    ) {
      if (
        input.playerView.own.gripOrHq.length > input.playerView.own.maxHandSize
      ) {
        add(
          candidate.actionId,
          "corp.hand_and_agenda_management",
          "corp_basic_credit_rejected_hq_overflow_requires_cleanup",
        );
      } else if (
        input.playerView.own.credits >= corpVisibleLiquidityDemandTarget(input)
      ) {
        add(
          candidate.actionId,
          "corp.economy",
          "corp_basic_credit_rejected_visible_liquidity_demand_satisfied",
        );
      }
    }
    return;
  }
  if (candidate.economyProjection?.kind === "restricted_credit") {
    if (!facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId)) {
      if (action && candidate.economyProjection.restrictedCreditPayout &&
          corpPayoutExpiresUnused(input, action)) {
        add(candidate.actionId, "corp.economy", "corp_restricted_credit_expires_unused");
      } else {
        addUnknown(
          candidate.actionId,
          "corp.economy",
          "corp_restricted_credit_no_admitted_exact_consumer",
        );
      }
    }
    return;
  }
  if (
    corpEconomyActionIsOwned(candidate) &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.economy",
      "corp_immediate_liquid_route_has_no_open_need_or_exact_plan",
    );
    return;
  }
  if (
    candidate.semanticActionType === "corp_window.rez" &&
    facts.corpCandidateIsImmediateRootRezEconomySource(candidate) &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId)
  ) {
    const action = input.legalActions.find(
      (legalAction) => legalAction.actionId === candidate.actionId,
    );
    const outcome = action
      ? rootRezCreditOutcomeProjectionStatus(candidate, action)
      : {
          status: "missing" as const,
          evidenceCode: "corp_root_rez_credit_outcome_quote_missing",
        };
    if (outcome.status !== "guaranteed_positive") {
      add(
        candidate.actionId,
        "corp.economy",
        outcome.status === "not_applicable"
          ? "corp_root_rez_credit_outcome_quote_malformed_or_stale"
          : outcome.evidenceCode,
      );
      return;
    }
  }
  if (
    candidate.semanticActionType === "corp_window.rez" &&
    candidate.actionType === "rez_card" &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.economy",
      "corp_root_rez_has_no_exact_engine_certified_economy_or_defense_route",
    );
    return;
  }
  const punishOwners = domain.punishCampaigns.filter((signal) =>
    corpPunishCampaignOwnsCandidate(signal, candidate),
  );
  if (
    punishOwners.length > 0 &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(
      { ...domain, punishCampaigns: [] },
      candidate,
    )
  ) {
    const punishRejections = punishOwners.map((signal) =>
      corpPunishPreparationCustodyRejection(
        input,
        candidate,
        signal,
        domain.scoreProjects,
        domain,
      ),
    );
    const rejection = punishRejections[0];
    if (rejection && punishRejections.every((reason) => reason === rejection)) {
      add(candidate.actionId, "corp.punish_campaign", rejection);
      return;
    }
  }
  const exactScoreProjectOwnsAdvance =
    candidate.semanticActionType === "score.advance_card" &&
    domain.scoreProjects.some(
      (signal) =>
        signal.feasible &&
        signal.actionIds?.includes(candidate.actionId) === true,
    );
  const maintenanceDisposition = corpMaintenanceAccessDispositionEvidence(
    candidate,
    domain.ambushes,
  );
  if (maintenanceDisposition) {
    add(candidate.actionId, "corp.ambush_and_bluff", maintenanceDisposition);
    return;
  }
  const ambushAdvanceDisposition = exactScoreProjectOwnsAdvance
    ? undefined
    : corpAmbushAdvanceDispositionEvidence(candidate, domain.ambushes);
  if (ambushAdvanceDisposition) {
    add(candidate.actionId, "corp.ambush_and_bluff", ambushAdvanceDisposition);
    return;
  }
  if (
    (candidate.semanticActionType === "corp_window.decline_rez" ||
      candidate.actionType === "decline_rez") &&
    domain.defenseNeeds.some(
      (signal) =>
        signal.phase === "rez_response" &&
        signal.rezWindowVerdict === "productive" &&
        (signal.actionIds?.length ?? 0) > 0,
    )
  ) {
    add(
      candidate.actionId,
      "corp.defend_servers",
      "corp_decline_rez_rejected_for_exact_productive_rez_route",
    );
    return;
  }
  if (candidate.semanticActionType === "corp_window.rez") {
    const rejectedRezSignal = domain.defenseNeeds.find(
      (signal) =>
        signal.kind === "generic" &&
        signal.phase === "rez_response" &&
        signal.rezWindowVerdict === "nonproductive" &&
        facts.corpDefenseSignalOwnsAction(signal, candidate.actionId),
    );
    if (rejectedRezSignal) {
      add(
        candidate.actionId,
        "corp.defend_servers",
        `corp_rez_rejected_by_exact_window_assessment:${rejectedRezSignal.evidenceCode}`,
      );
      return;
    }
  }
  if (
    candidate.actionType === "activated_card_ability" ||
    candidate.semanticActionType === "card_ability.trigger"
  ) {
    const action = input.legalActions.find(
      (entry) => entry.actionId === candidate.actionId,
    );
    if (
      action?.type === "activated_card_ability" &&
      [
        "runner_choose_public_virus_counter",
        "corp_install_hq_in_sequence",
      ].includes(String(action.payload?.cardImplementationEffectKind)) &&
      !domain.punishCampaigns.some((signal) =>
        corpPunishCampaignOwnsCandidate(signal, candidate),
      )
    ) {
      add(
        candidate.actionId,
        "corp.punish_campaign",
        "corp_damage_control_no_qualified_current_benefit",
      );
      return;
    }
    const scoredAgendaRevealDisposition =
      facts.corpScoredAgendaRevealWithoutPurposeDispositionEvidence(
        input,
        candidate,
      );
    if (scoredAgendaRevealDisposition) {
      add(
        candidate.actionId,
        "corp.hand_and_agenda_management",
        scoredAgendaRevealDisposition,
      );
      return;
    }
    const runDefenseAbility = facts.corpRunDefenseAbilityAssessment(
      input,
      candidate,
    );
    if (
      runDefenseAbility &&
      !runDefenseAbility.productive &&
      !domain.defenseNeeds.some((signal) =>
        facts.corpDefenseSignalOwnsAction(signal, candidate.actionId),
      )
    ) {
      add(
        candidate.actionId,
        "corp.defend_servers",
        runDefenseAbility.evidenceCode,
      );
      return;
    }
  }
  const defenseActionDisposition = defenseActionDispositions.get(
    candidate.actionId,
  );
  // A funding request can name an ICE install without offering it. Use
  // Defense's actual heads for this claim, including admitted staging and
  // bluffs. Other owners may still have an executable use of the same card.
  const fundingEvidence =
    defenseActionDisposition?.evidenceCode.startsWith(
      "corp_defense_exact_route_requires_parent_funding:",
    ) && facts.candidateIsVisibleCorpIceInstall(input, candidate)
      ? defenseActionDisposition.evidenceCode
      : undefined;
  if (
    facts.corpExactExecutableNonEconomyPlanOwnsAction(
      domain,
      candidate,
      fundingEvidence ? materializedDefenseActionIds : undefined,
    )
  )
    return;
  if (fundingEvidence) {
    add(candidate.actionId, "corp.defend_servers", fundingEvidence);
    return;
  }
  if (
    defenseActionDisposition &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId)
  ) {
    (defenseActionDisposition.classification === "assessment_unknown"
      ? addUnknown
      : add)(
      candidate.actionId,
      "corp.defend_servers",
      defenseActionDisposition.evidenceCode,
    );
    return;
  }
  if (
    facts.corpExactOverflowHandConversionPlanOwnsCandidate(domain, candidate)
  ) {
    return;
  }
  const globalDefenseServerId = facts.candidateIsVisibleCorpIceInstall(
    input,
    candidate,
  )
    ? facts.candidateTargetIds(candidate).find(facts.isCorpInstallServerId)
    : undefined;
  const globalDefenseInstallAssessment = globalDefenseServerId
    ? corpGlobalDefenseInstallRouteAssessment(
        input,
        candidate,
        globalDefenseServerId,
        domain.centralDefenseAllocation,
        facts.defenseDomainSignalFacts,
      )
    : undefined;
  if (globalDefenseInstallAssessment?.knowledge === "unknown") {
    const allCentralsAlreadyCovered =
      (globalDefenseServerId === "hq" || globalDefenseServerId === "rd") &&
      ["hq", "rd"].every(
        (serverId) =>
          (input.playerView.servers.find((server) => server.id === serverId)
            ?.ice.length ?? 0) > 0,
      );
    if (allCentralsAlreadyCovered) {
      add(
        candidate.actionId,
        "corp.defend_servers",
        `corp_additional_central_ice_deferred_without_exact_route:${globalDefenseServerId}`,
      );
      return;
    }
    const targetRemote = isRemoteServerId(globalDefenseServerId)
      ? input.playerView.servers.find(
          (server) => server.id === globalDefenseServerId,
        )
      : undefined;
    const quotedAdditionalRemoteLayer =
      targetRemote !== undefined &&
      targetRemote.ice.length > 0 &&
      (() => {
        const action = input.legalActions.find(
          (legalAction) => legalAction.actionId === candidate.actionId,
        );
        return (
          action !== undefined &&
          action.source !== "basic_action" &&
          action.source !== "game_rule" &&
          corpIceInstallHasCurrentCompleteRezQuote(
            input,
            action,
            action.source,
            targetRemote.id,
          )
        );
      })();
    if (quotedAdditionalRemoteLayer) {
      add(
        candidate.actionId,
        "corp.defend_servers",
        `corp_additional_remote_ice_deferred_without_exact_route:${globalDefenseServerId}`,
      );
      return;
    }
    const nonAgendaRemoteWithoutCapacityPressure =
      targetRemote !== undefined &&
      !targetRemote.root.some((card) => card.known && card.type === "agenda") &&
      input.playerView.own.gripOrHq.length <=
        input.playerView.own.maxHandSize &&
      (() => {
        const action = input.legalActions.find(
          (legalAction) => legalAction.actionId === candidate.actionId,
        );
        return (
          action !== undefined &&
          action.source !== "basic_action" &&
          action.source !== "game_rule" &&
          corpIceInstallHasCurrentCompleteRezQuote(
            input,
            action,
            action.source,
            targetRemote.id,
          )
        );
      })();
    if (nonAgendaRemoteWithoutCapacityPressure) {
      add(
        candidate.actionId,
        "corp.defend_servers",
        `corp_nonagenda_remote_ice_deferred_without_exact_route:${globalDefenseServerId}`,
      );
      return;
    }
    addUnknown(
      candidate.actionId,
      "corp.defend_servers",
      globalDefenseInstallAssessment.evidenceCode,
    );
    return;
  }
  if (
    facts.candidateIsVisibleCorpIceInstall(input, candidate) &&
    !corpDefensePortfolioHasExecutableRoute(
      { input, actionCandidates: candidates, turnKey: facts.turnKey(input) },
      domain.defenseNeeds.filter((signal) =>
        facts.corpDefenseSignalOwnsAction(signal, candidate.actionId),
      ),
    )
  ) {
    add(
      candidate.actionId,
      "corp.defend_servers",
      "corp_ice_install_has_no_executable_funded_or_project_bound_defense_route",
    );
    return;
  }
  if (
    (candidate.semanticActionType === "counter.purge_virus" ||
      candidate.semanticActionType === "counter.purge_runner_virus") &&
    !domain.virusPressure.some(
      (signal) => signal.actionId === candidate.actionId && signal.purgeUseful,
    )
  ) {
    add(
      candidate.actionId,
      "corp.respond_to_virus_pressure",
      domain.virusPressure.some(
        (signal) =>
          signal.actionId === candidate.actionId &&
          signal.evidenceCode === "virus_removal_spends_mandatory_payment",
      )
        ? "virus_removal_spends_mandatory_payment"
        : "corp_virus_purge_has_no_visible_strategic_pressure",
    );
    return;
  }
  if (
    facts.corpCandidateProjectsCardDraw(candidate) &&
    !facts.corpDrawCandidatePreservesHandCapacity(input, candidate) &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactOverflowHandConversionPlanOwnsCandidate(
      domain,
      candidate,
    ) &&
    !domain.defenseNeeds.some(
      (signal) =>
        (signal.kind === "score_protection_draw" ||
          (signal.kind === "generic" && signal.phase === "draw_for_ice")) &&
        facts.corpDefenseSignalOwnsAction(signal, candidate.actionId),
    )
  ) {
    add(
      candidate.actionId,
      "corp.hand_and_agenda_management",
      "corp_exact_draw_projection_exceeds_hand_capacity",
    );
    return;
  }
  if (candidate.semanticActionType === "score.advance_card") {
    const cashout = domain.scoreProjects.find(
      (signal) =>
        signal.feasible &&
        signal.sameTurnCloseout &&
        signal.agendaInstanceId === candidate.sourceCardInstanceId &&
        signal.sameTurnCounterCashout?.stateVersion ===
          input.playerView.stateVersion &&
        signal.sameTurnCounterCashout.replacedAdvanceActionId ===
          candidate.actionId,
    );
    if (cashout) {
      add(
        candidate.actionId,
        "corp.score_agenda",
        "corp_basic_advance_superseded_by_funded_score_counter_cashout",
      );
      return;
    }
    const exactScorePath = corpSameTurnScoreConversionPaths(
      input,
      candidates,
    ).find(
      (path) =>
        path.agendaCardId === candidate.sourceCardInstanceId &&
        path.sameTurnGuaranteed,
    );
    if (
      exactScorePath?.steps[0]?.kind === "score_ready" &&
      exactScorePath.desiredAdvancementCounters <=
        exactScorePath.advancementRequirement
    ) {
      add(
        candidate.actionId,
        "corp.score_agenda",
        "corp_ready_agenda_advance_rejected_for_exact_score_action",
      );
      return;
    }
    if (
      exactScorePath?.steps[0] &&
      exactScorePath.steps[0].kind !== "basic_advance"
    ) {
      add(
        candidate.actionId,
        "corp.score_agenda",
        `corp_same_turn_score_conversion_requires_committed_first_step:${exactScorePath.steps[0].kind}`,
      );
      return;
    }
    const unfundedContinuation = domain.scoreProjects.find(
      (signal) =>
        signal.phase === "advance_agenda" &&
        signal.feasible &&
        signal.agendaInstanceId === candidate.sourceCardInstanceId &&
        signal.continuationReserve?.agendaCardId ===
          candidate.sourceCardInstanceId &&
        signal.fundingMilestone?.remainingGap !== undefined &&
        signal.fundingMilestone.remainingGap > 0 &&
        signal.actionIds?.includes(candidate.actionId) !== true,
    );
    if (
      unfundedContinuation &&
      !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
    ) {
      add(
        candidate.actionId,
        "corp.score_agenda",
        `corp_score_continuation_advance_waits_for_credit_reserve:${unfundedContinuation.projectId}:${unfundedContinuation.fundingMilestone!.remainingGap}`,
      );
      return;
    }
  }
  if (
    facts.candidateIsVisibleCorpAgendaInstall(input, candidate) &&
    facts.candidateTargetIds(candidate).includes("new_remote") &&
    candidate.sourceCardInstanceId !== undefined &&
    preparedScoreParentSuppressesSiblingRoute(
      domain,
      candidate.sourceCardInstanceId,
    ) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      "corp_prepared_score_parent_dominates_sibling_route",
    );
    return;
  }
  const unknownScoreProject = domain.scoreProjects.find(
    (signal) =>
      !signal.feasible &&
      facts.corpScoreProjectAssessmentIsUnknown(signal) &&
      signal.actionIds?.includes(candidate.actionId) === true,
  );
  if (
    unknownScoreProject &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    if (
      facts.candidateIsVisibleCorpAgendaInstall(input, candidate) &&
      input.playerView.own.clicks <= 1
    ) {
      add(
        candidate.actionId,
        "corp.score_agenda",
        "corp_last_click_score_install_deferred_without_protection_horizon",
      );
    } else {
      addUnknown(
        candidate.actionId,
        "corp.score_agenda",
        unknownScoreProject.evidenceCode,
      );
    }
    return;
  }
  const rejectedCashout = domain.scoreProjects.find(
    ({ rejectedCounterCashout: rejection }) =>
      rejection?.stateVersion === input.playerView.stateVersion &&
      rejection.actionId === candidate.actionId,
  )?.rejectedCounterCashout;
  if (
    rejectedCashout &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(candidate.actionId, "corp.score_agenda", rejectedCashout.evidenceCode);
    return;
  }
  const blockedScoreProject = domain.scoreProjects.find(
    (signal) =>
      !signal.feasible &&
      signal.actionIds?.includes(candidate.actionId) === true,
  );
  if (
    blockedScoreProject &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      blockedScoreProject.evidenceCode,
    );
    return;
  }
  const sameTurnScoreProjectsForAgenda =
    facts.candidateIsVisibleCorpAgendaInstall(input, candidate)
      ? domain.scoreProjects.filter(
          (signal) =>
            signal.feasible &&
            signal.sameTurnCloseout &&
            signal.projectId ===
              facts.corpScoreProjectId(
                candidate.sourceCardInstanceId ??
                  candidate.sourceDefinitionId ??
                  "unbound",
                facts
                  .candidateTargetIds(candidate)
                  .find(facts.isCorpInstallServerId),
              ),
        )
      : [];
  const boundBySameTurnScoreProject = sameTurnScoreProjectsForAgenda.some(
    (signal) => signal.actionIds?.includes(candidate.actionId) === true,
  );
  if (
    sameTurnScoreProjectsForAgenda.length > 0 &&
    !boundBySameTurnScoreProject
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      "corp_same_turn_score_conversion_requires_committed_first_step",
    );
    return;
  }
  if (
    facts.candidateIsVisibleCorpAgendaInstall(input, candidate) &&
    !domain.scoreProjects.some(
      (signal) =>
        signal.feasible &&
        signal.actionIds?.includes(candidate.actionId) === true,
    ) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      "corp_agenda_install_has_no_admitted_score_parent",
    );
    return;
  }
  if (
    candidate.semanticActionType === "draw.card" &&
    !facts.corpDrawCandidatePreservesHandCapacity(input, candidate) &&
    !domain.handManagement.some(
      (signal) => signal.actionIds?.includes(candidate.actionId) === true,
    ) &&
    !domain.defenseNeeds.some(
      (signal) =>
        signal.phase === "draw_for_ice" &&
        facts.corpDefenseSignalOwnsAction(signal, candidate.actionId),
    )
  ) {
    add(
      candidate.actionId,
      "corp.hand_and_agenda_management",
      "corp_draw_exceeds_hand_capacity_without_concrete_search_plan",
    );
    return;
  }
  if (
    corpCandidateIsAmbushInstall(input, candidate) &&
    !domain.ambushes.some((signal) =>
      signal.actionIds.includes(candidate.actionId),
    )
  ) {
    add(
      candidate.actionId,
      "corp.ambush_and_bluff",
      "corp_ambush_install_has_no_bound_preplanning_commitment",
    );
    return;
  }
  const fundingBlockedAmbush = domain.ambushes.find(
    (signal) =>
      signal.phase === "install" &&
      signal.installRoute?.actionId === candidate.actionId &&
      signal.installRoute.fundingGap > 0,
  );
  if (fundingBlockedAmbush) {
    add(
      candidate.actionId,
      "corp.ambush_and_bluff",
      `corp_ambush_exact_install_requires_parent_funding:${fundingBlockedAmbush.sourceInstanceId}`,
    );
    return;
  }
  if (
    facts.corpCandidateIsScoreAccelerationSupport(candidate) &&
    !domain.scoreProjects.some(
      (signal) =>
        signal.feasible &&
        signal.actionIds?.includes(candidate.actionId) === true,
    ) &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId)
  ) {
    add(
      candidate.actionId,
      "corp.score_agenda",
      "corp_score_acceleration_support_has_no_bound_score_project",
    );
    return;
  }
  const visibleSource = candidate.sourceCardInstanceId
    ? [
        ...input.playerView.own.gripOrHq,
        ...(input.playerView.own.rig ?? []),
        ...input.playerView.servers.flatMap((server) => [
          ...server.root,
          ...server.ice,
        ]),
      ].find((card) => card.instanceId === candidate.sourceCardInstanceId)
    : undefined;
  const visibleSourceType =
    candidate.semanticActionType === "corp_window.rez" && visibleSource
      ? facts.visibleKnownCardType(input, visibleSource)
      : undefined;
  const unboundConditionalRezSupportEvidence =
    candidate.semanticActionType === "corp_window.rez" &&
    visibleSource !== undefined &&
    visibleSourceType !== "ice" &&
    !domain.defenseNeeds.some((signal) =>
      facts.corpDefenseSignalOwnsAction(signal, candidate.actionId),
    )
      ? facts.corpConditionalRezSupportWithoutCurrentRouteEvidence(
          input,
          candidate,
          visibleSource,
          domain.scoreProjects,
        )
      : undefined;
  if (unboundConditionalRezSupportEvidence) {
    add(
      candidate.actionId,
      "corp.defend_servers",
      unboundConditionalRezSupportEvidence,
    );
    return;
  }
  const defensiveUpgradePlacement = facts.corpDefensiveUpgradePlacement(
    input,
    candidate,
    domain.scoreProjects,
  );
  if (defensiveUpgradePlacement && !defensiveUpgradePlacement.signal) {
    add(
      candidate.actionId,
      "corp.defend_servers",
      defensiveUpgradePlacement.evidenceCode,
    );
    return;
  }
  if (
    candidate.actionType === "advance_card" &&
    visibleSource?.type === "asset" &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !domain.punishCampaigns.some((signal) =>
      corpPunishCampaignOwnsCandidate(signal, candidate),
    ) &&
    !domain.defenseNeeds.some(
      (s) =>
        s.kind === "generic" &&
        s.phase === "prepare_maintenance" &&
        s.sourceCardInstanceId === candidate.sourceCardInstanceId &&
        s.actionIds?.includes(candidate.actionId),
    ) &&
    !domain.ambushes.some(
      (signal) => signal.sourceInstanceId === candidate.sourceCardInstanceId,
    )
  ) {
    add(
      candidate.actionId,
      "corp.hand_and_agenda_management",
      "corp_visible_asset_advance_has_no_assigned_project",
    );
    return;
  }
  const conditionalPunishAction =
    candidate.semanticActionType.startsWith("trace.") ||
    candidate.semanticActionType.startsWith("tag.") ||
    candidate.semanticActionType.startsWith("damage.") ||
    candidate.semanticActionType === "card_ability.trigger" ||
    candidate.semanticActionType === "play.corp_operation" ||
    (candidate.semanticActionType === "corp_window.rez" &&
      visibleSourceType !== "ice") ||
    candidate.actionType === "activated_card_ability" ||
    candidate.actionType === "trigger_ability" ||
    (candidate.semanticActionType === "install.card" &&
      !facts.candidateIsVisibleCorpIceInstall(input, candidate) &&
      !facts.candidateIsVisibleCorpAgendaInstall(input, candidate));
  if (
    conditionalPunishAction &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    (!(
      candidate.actionType === "activated_card_ability" ||
      candidate.actionType === "trigger_ability"
    ) ||
      candidate.functionalEffects?.some((effect) =>
        ["damage", "trace", "tag_source", "tag_punish_payoff"].includes(
          effect.kind,
        ),
      ) === true) &&
    candidate.sourceDefinitionId &&
    facts.corpDefinitionSupportsPunishPlan(candidate.sourceDefinitionId) &&
    !domain.ambushes.some((signal) =>
      signal.actionIds.includes(candidate.actionId),
    ) &&
    !domain.punishCampaigns.some((signal) =>
      corpPunishCampaignOwnsCandidate(signal, candidate),
    )
  ) {
    if (
      corpPunishPreparationConflictsScoreServer(
        input,
        candidate,
        corpReservedScoreServerIds(input, domain.scoreProjects),
      )
    ) {
      add(
        candidate.actionId,
        "corp.execute_punish_sequence",
        "corp_punish_preparation_conflicts_score_server",
      );
    } else if (candidate.semanticActionType === "install.card") {
      add(
        candidate.actionId,
        "corp.execute_punish_sequence",
        "corp_conditional_punish_setup_has_no_feasible_campaign",
      );
    } else if (
      facts.corpConditionalPunishTagSourceHasNoVisiblePayoff(input, candidate)
    ) {
      add(
        candidate.actionId,
        "corp.execute_punish_sequence",
        "corp_conditional_punish_tag_source_has_no_visible_payoff",
      );
    } else if (!facts.corpPunishQuoteRequestExists(input)) {
      add(
        candidate.actionId,
        "corp.execute_punish_sequence",
        "corp_conditional_punish_action_has_no_engine_quote_request",
      );
    } else if (input.playerView.corpPunishRouteQuoteSet?.complete !== true) {
      addUnknown(
        candidate.actionId,
        "corp.execute_punish_sequence",
        "corp_conditional_punish_action_quote_unknown",
      );
    } else {
      const displaced = domain.punishCampaigns.some((signal) =>
        signal.displacedActionIds?.includes(candidate.actionId),
      );
      add(
        candidate.actionId,
        "corp.execute_punish_sequence",
        displaced
          ? "corp_punish_execution_displaced_by_campaign_priority"
          : action?.payload?.hardwareTrashByCounterTrashCount === 0
            ? "corp_punish_hardware_no_target_selected"
            : "corp_punish_action_without_separate_execution_order",
      );
    }
    return;
  }
  const blockedHandSignal = domain.handManagement.find(
    (signal) =>
      signal.routeAllowed === false &&
      facts.corpHandSignalMatchesCandidate(signal, candidate),
  );
  if (
    blockedHandSignal &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.hand_and_agenda_management",
      blockedHandSignal.evidenceCode,
    );
    return;
  }
  if (
    facts.corpCandidateProjectsCardDraw(candidate) &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.hand_and_agenda_management",
      "corp_draw_has_no_exact_parent_need",
    );
    return;
  }
  if (
    candidate.sourceKind === "card" &&
    [
      "install.card",
      "play.corp_operation",
      "card_ability.trigger",
      "economy.gain_credit",
    ].includes(candidate.semanticActionType) &&
    !facts.corpOpenEconomyPlanOwnsAction(domain, candidate.actionId) &&
    !facts.corpExactExecutableNonEconomyPlanOwnsAction(domain, candidate)
  ) {
    add(
      candidate.actionId,
      "corp.hand_and_agenda_management",
      "corp_card_action_has_no_exact_parent_need",
    );
  }
}

function corpVoluntaryDrawDeckoutHorizonDisposition(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  domain: CorpPlanDomain,
):
  | {
      ownerModuleId: PlanActionDisposition["ownerModuleId"];
      evidenceCode: string;
      unknown?: true;
    }
  | undefined {
  if (candidate.corpDrawHorizonQuote) {
    return corpCandidatePreservesVoluntaryDrawHorizon(input, candidate)
      ? undefined
      : {
          ownerModuleId: "corp.hand_and_agenda_management",
          evidenceCode: "corp_voluntary_draw_blocked_compound_horizon",
          ...(!candidate.corpDrawHorizonQuote.complete
            ? { unknown: true as const }
            : {}),
        };
  }
  const cardsDrawn =
    candidate.semanticActionType === "draw.card"
      ? 1
      : candidate.economyProjection?.cardsDrawn;
  const netDeckConsumption =
    candidate.semanticActionType === "draw.card" &&
    candidate.sourceKind === "basic_action"
      ? 1
      : candidate.economyProjection?.netDrawPileDelta !== undefined
        ? -candidate.economyProjection.netDrawPileDelta
        : undefined;
  if (!Number.isSafeInteger(cardsDrawn) || (cardsDrawn ?? 0) <= 0) {
    return undefined;
  }
  const drawOwner =
    candidate.semanticActionType === "counter.purge_virus" ||
    candidate.semanticActionType === "counter.purge_runner_virus"
      ? ("corp.respond_to_virus_pressure" as const)
      : ("corp.hand_and_agenda_management" as const);
  if (!Number.isSafeInteger(netDeckConsumption)) {
    return {
      ownerModuleId: drawOwner,
      evidenceCode: "corp_draw_net_deck_projection_unknown",
      unknown: true,
    };
  }
  const admitted = domain.drawArbitrations?.filter(
    (a) => a.actionId === candidate.actionId && a.disposition === "admitted",
  );
  const exactTerminalScoreSupport = domain.scoreProjects.some((project) => {
    if (!corpScoreClosesBeforeMandatoryDraw(project)) {
      return false;
    }
    const parentPlanInstanceId = planInstanceIdForProposal({
      moduleId: "corp.score_agenda",
      dedupeKey: project.projectId,
    });
    return domain.economyNeeds.some(
      (signal) =>
        signal.kind === "parent_funding" &&
        signal.parentPlanInstanceId === parentPlanInstanceId &&
        signal.actionIds.includes(candidate.actionId),
    );
  });
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (!action)
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "rules_contract",
      removalCondition:
        "Bind the draw disposition to its actual current LegalAction.",
    });
  const transition = corpZoneTransitionProjectionStatus(candidate, action);
  if (transition.status === "unknown")
    return {
      ownerModuleId: drawOwner,
      evidenceCode: transition.evidenceCode,
      unknown: true,
    };
  if (transition.status === "malformed")
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      owner: "rules_contract",
      unresolvedActionIds: [action.actionId],
      removalCondition:
        "Keep the complete post-effect mandatory-draw facts through draw disposition classification.",
    });
  const removesMandatoryDrawShortfall = domain.virusPressure.some(
    (signal) =>
      signal.stateVersion === input.playerView.stateVersion &&
      signal.actionId === candidate.actionId &&
      signal.removesMandatoryDrawShortfall,
  );
  if (
    !corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
      remainingDeckCardsBeforeDraw: input.playerView.own.stackOrRdCount,
      mandatoryBaseDrawCount:
        transition.status === "guaranteed"
          ? transition.projection.mandatoryBaseDrawCountAfter
          : input.playerView.corpMandatoryBaseDrawQuote?.baseCount,
      mandatoryGrossDrawCount:
        transition.status === "guaranteed"
          ? transition.projection.mandatoryGrossDrawCountAfter
          : input.playerView.corpMandatoryGrossDrawCount,
      netDeckConsumption: netDeckConsumption!,
      possibleMatchpointAfterMandatoryDraw:
        admitted?.some((a) => a.possibleMatchpointAfterMandatoryDraw) === true,
      terminalNeedBeforeMandatoryDraw:
        admitted?.some((a) => a.terminalNeedBeforeMandatoryDraw) === true ||
        exactTerminalScoreSupport ||
        removesMandatoryDrawShortfall,
    })
  ) {
    return undefined;
  }
  const remainingAfterDraw =
    input.playerView.own.stackOrRdCount - netDeckConsumption!;
  const economyOwnsAction =
    candidate.semanticActionType === "economy.gain_credit" ||
    domain.economyNeeds.some((signal) =>
      signal.actionIds.includes(candidate.actionId),
    );
  const arbitrationOwner = (domain.drawArbitrations ?? []).find(
    (assessment) => assessment.actionId === candidate.actionId,
  )?.ownerModuleId;
  return {
    ownerModuleId: economyOwnsAction
      ? "corp.economy"
      : (arbitrationOwner ?? drawOwner),
    evidenceCode: `corp_voluntary_draw_blocked_deckout_horizon:remaining_after:${remainingAfterDraw}`,
  };
}

function preparedScoreParentSuppressesSiblingRoute(
  domain: CorpPlanDomain,
  agendaInstanceId: string,
): boolean {
  const preparedProjects = domain.scoreProjects.filter(
    (project) =>
      project.agendaInstanceId === agendaInstanceId &&
      project.serverId !== undefined &&
      project.serverId !== "new_remote" &&
      project.feasible,
  );
  if (preparedProjects.length === 0) return false;
  const siblingWasAdmitted = domain.scoreProjects.some(
    (project) =>
      project.agendaInstanceId === agendaInstanceId &&
      project.phase === "install_agenda" &&
      project.serverId === "new_remote",
  );
  return !siblingWasAdmitted;
}

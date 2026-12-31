import {
  canDeferSupport,
  reviewClosingRezs,
} from "../../corp/defense/optional-root-rez";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { validatedEconomyNeeds } from "../../corp/economy/funding-validation";
import { economyCandidates } from "../../corp/economy/economy-routes";
import { independentEconomyInstall } from "../../corp/economy/independent-economy-install";
import { independentCorpDraw } from "../../corp/hand-management/independent-draw";
import { independentIceLayer } from "../../corp/defense/ice-layer-review";
import type { DefenseInvestment } from "../../corp/defense/defense-plan-module";
import { isChoiceSourceOf } from "@netgrid/shared";
import { startOverloadAdvanceScoreSignals } from "../../corp/score/start-overload-advance";
import { corpResourceIntelligenceSignals } from "../../corp/hand-management/resource-intelligence-signals";
import { corpRootDepartureDrawSignal } from "../../corp/hand-management/root-departure-draw";
import {
  prepareProtectionOrders,
  bindProtectionPairs,
  type CorpDefenseOrderTrial,
} from "../../plans/corp-protection-order";
import { currentTurnKey as commitmentTurnKey } from "../../plans/corp-turn-planner-cutover";
import { turnKey } from "../runtime-identifiers";
import {
  observeCorpResources,
  serviceClaims,
  type CorpResourceObserver,
} from "../../plans/corp-resource-probe";
import {
  observeCentralAllocation,
  observeScoreClaims,
  observeIceClaims,
  observeLegalIce,
} from "../../plans/corp-strategy-probe";
import {
  observeAgendaSearch,
  type ObservedCorpProbe as CorpStrategyProbe,
} from "../../plans/corp-decision-observation";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import {
  candidateIsVisibleCorpIceInstall,
  candidateIsVisibleCorpAgendaInstall,
  isCorpInstallServerId,
  visibleKnownCardType,
} from "../visible-action-facts";
import {
  corpCandidateIsImmediateRootRezEconomySource,
  corpOpenEconomyPlanOwnsAction,
} from "../../corp/economy/economy-signals";
import {
  corpCandidateIsScoreAccelerationSupport,
  corpRemoteCreationLockRemovalAction,
  corpScoreProjectAssessmentIsUnknown,
  corpScoreProjectId,
  corpScoredAgendaRevealWithoutPurposeDispositionEvidence,
  corpScoreAccelerationSetupBinding,
} from "../../corp/score/score-project-signals";
import { corpCandidateProjectsCardDraw } from "../corp-draw-action-facts";
import {
  corpConditionalRezSupportWithoutCurrentRouteEvidence,
  corpRunDefenseAbilityAssessment,
} from "../../corp/defense/defense-run-response";
import {
  corpDefenseSignalOwnsAction,
  CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
} from "../../corp/defense/defense-discovery-support";
import {
  corpDefenseMaterializedActionIds,
  corpDefenseActionDispositions,
} from "../../corp/defense/defense-plan-module";
import { corpDefensiveUpgradePlacement } from "../../corp/defense/defense-install-discovery";
import {
  corpDefinitionSupportsPunishPlan,
  corpConditionalPunishTagSourceHasNoVisiblePayoff,
  corpPunishQuoteRequestExists,
  punishSignals,
} from "../../corp/punish/punish-signals";
import {
  corpDrawCandidatePreservesHandCapacity,
  corpExactOverflowHandConversionPlanOwnsCandidate,
  corpHqOverflowReservedScoreServerDispositionEvidence,
  corpHandSignalMatchesCandidate,
} from "../../corp/hand-management/hand-overflow";
import { agendaSearchSignals, searchWithoutHqVeto } from "../../corp/hand-management/agenda-search";
import {
  corpEmptyRdDrawOperationDispositionEvidence,
  buildCorpHandManagementSignals,
} from "../../corp/hand-management/hand-development-signals";
import {
  type CorpActionDispositionContributorFacts,
  collectCorpActionDispositions,
} from "../../plans/corp-action-disposition-contributors";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { DiscardKeepScorer } from "../discard-choice-selection";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import { bindCurrentCorpHandArchiveSemantics } from "../../actions/corp-hand-archive-facts";
import { visibleOwnCardByInstanceId } from "../runner-action-source-facts";
import { corpHandArchivePreparationSignals } from "../../corp/hand-management/hand-archive-preparation";
import {
  corpHandArchiveFunctionSignals,
  corpHandArchiveChoiceSignal,
} from "../../corp/hand-management/hand-archive-owner";
import {
  hqUpgradeActivationSignals,
  hqUpgradeChoiceSignal,
} from "../../corp/hand-management/hq-upgrade-install";
import {
  upgradeExchangeSearchSignals,
  upgradeExchangeChoiceSignal,
} from "../../corp/hand-management/upgrade-exchange";
import { prepareCorpHandInventoryFacts } from "../../corp/hand-management/hand-inventory-facts";
import {
  corpHandDomainRouteClaims,
  arbitrateCorpHandConversionBeforeDraw,
} from "../../corp/hand-management/hand-draw-arbitration";
import { corpFortCapacityCleanupSignal } from "../../corp/hand-management/fort-capacity-cleanup";
import { corpUniqueCleanupSignal } from "../../corp/hand-management/unique-cleanup";
import { corpHqRetainPaymentSignal } from "../../corp/hand-management/hq-retain-payment-choice";
import { corpPrintedDrawChoiceSignal } from "../../corp/hand-management/printed-draw-choice";
import { corpScoreBuildChoiceSignal } from "../../corp/hand-management/score-draw-or-install";
import { corpRdReorderChoiceSignal } from "../../corp/hand-management/rd-reorder-choice";
import { corpOptionalStartDrawSignal } from "../../corp/hand-management/hand-start-draw";
import {
  corpStrategicPlanningGroupDrawChoiceSignal,
  corpCorporateShuffleHqChoiceSignal,
  corpDiscardWindowSignal,
} from "../../corp/hand-management/hand-choice-bindings";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import {
  withCorpHostedBankRestTurnDevelopment,
  corpEconomyFundingActionIds,
  buildCorpEconomySignals,
} from "../../corp/economy/economy-discovery";
import {
  type TransientPlanSignal,
  TRANSIENT_PLAN_SIGNAL_SCHEMA_VERSION,
} from "../../plans/transient-plan-signals";
import { corpScorePriorityClass } from "../../corp/score/corp-score-priority";
import { corpScorePlanTarget } from "../../corp/score/score-plan-module";
import { corpPunishCampaignOwnsCandidate } from "../../corp/punish/punish-plan-support";
import {
  prepareCorpDefenseDiscovery,
  buildCorpDefenseProtectionSignals,
  buildCorpDefenseNeeds,
} from "../../corp/defense/defense-discovery";
import { corpScorelineFeasibilityForDecisionInput } from "../corp-scoreline-feasibility";
import {
  discoverCorpDirectScoreProjects,
  reconcileCorpScoreProjects,
} from "../../corp/score/score-discovery";
import { buildCorpAmbushPlanSignals } from "../../corp/ambush/corp-ambush-plan-signals";
import { corpScoreProjectNeedsSlot } from "../corp-scoreline/score-hand-support";
import { corpStartRunRedirectDefenseChoiceSignal } from "../../corp/defense/start-run-redirect-choice";
import { corpClassicDeflectorDefenseChoiceSignal } from "../../corp/defense/defense-choice-signals";
import { buildCorpScoringRemoteDiscovery } from "../../corp/scoring-remote/scoring-remote-discovery";
import { corpAvailableRemoteRezCredits } from "../../corp/defense/corp-defense-remote-rez-budget";
import { uniqueBy } from "../collection";
import { bindAdvanceBeforePurge } from "../../corp/score/score-after-removal";
import {
  buildCorpVirusPressureSignals,
  virusPressureReason,
} from "../../corp/virus-pressure/virus-pressure-signals";
import { maintenanceReceiverSupports } from "../../corp/defense/maintenance-current-head";
import { maintenancePreparationSignal } from "../../corp/defense/maintenance-preparation";
import { scoreNormalAdvanceChoiceSignals } from "../../corp/score/score-normal-advance-choice";
import { ambushNormalAdvanceChoiceSignals } from "../../corp/ambush/ambush-normal-advance-choice";
import { economyNormalAdvanceChoiceSignals } from "../../corp/economy/economy-normal-advance-choice";
import { scorePaidAdvancementChoiceSignals } from "../../corp/score/score-paid-advancement-choice";
import { corpPunishHandDrawSignals } from "../../corp/hand-management/hand-punish-draw";

const CORP_ACTION_DISPOSITION_CONTRIBUTOR_FACTS = {
  turnKey,
  candidateTargetIds,
  candidateIsVisibleCorpIceInstall,
  candidateIsVisibleCorpAgendaInstall,
  isCorpInstallServerId,
  corpCandidateIsImmediateRootRezEconomySource,
  corpCandidateIsScoreAccelerationSupport,
  corpCandidateProjectsCardDraw,
  corpConditionalRezSupportWithoutCurrentRouteEvidence,
  corpDefenseSignalOwnsAction,
  corpDefenseMaterializedActionIds,
  corpDefensiveUpgradePlacement,
  corpDefinitionSupportsPunishPlan,
  corpConditionalPunishTagSourceHasNoVisiblePayoff,
  corpPunishQuoteRequestExists,
  corpDrawCandidatePreservesHandCapacity,
  corpEmptyRdDrawOperationDispositionEvidence,
  corpExactExecutableNonEconomyPlanOwnsAction,
  corpExactOverflowHandConversionPlanOwnsCandidate,
  corpHqOverflowReservedScoreServerDispositionEvidence,
  corpHandSignalMatchesCandidate,
  corpOpenEconomyPlanOwnsAction,
  corpRemoteCreationLockRemovalAction,
  corpRunDefenseAbilityAssessment,
  corpScoreProjectAssessmentIsUnknown,
  corpScoreProjectId,
  corpScoredAgendaRevealWithoutPurposeDispositionEvidence,
  visibleKnownCardType,
  defenseDomainSignalFacts: CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
} satisfies CorpActionDispositionContributorFacts;

import { iceSalePreparations } from "../../corp/economy/ice-sale-preparation";

import { reusableAgendaSite } from "../../plans/corp-strategic-offers";

type StrategicVariant =
  | { alternativeSite: string }
  | { earlyFort: true }
  | { contestedAction: string }
  | {
      developAgenda: true;
      compareDefense: import("../../simulation/corp-funded-window").DefenseComparison | undefined;
    }
  | { newScoreFortFor: string };

export function corpContext(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
  discardKeepScore: DiscardKeepScorer | undefined,
  strategy?: CorpStrategyProbe,
  orderTrial?: CorpDefenseOrderTrial,
  protectionTrial?: import("../../plans/corp-strategy-choice").CorpStrategyRequest["protectionTrial"],
  portfolio = false,
  variant?: StrategicVariant,
): PlanSchedulerContext {
  const context = assembleCorpContext(
    agendaSearchSignals, input, candidates, previous, discardKeepScore,
    strategy, orderTrial, protectionTrial, portfolio, variant,
  );
  // Only a private recorder requests this. Rebuild through draw admission
  // with the same portfolio and limits. Never schedule or select the trial.
  if (
    strategy?.withoutHqVeto &&
    strategy.ownerDecisions?.some(
      (row) =>
        row.assessment?.stage === "need" &&
        (row.reason === "hq_agenda" || row.reason === "hq_and_remote"),
    )
  ) {
    const ownerDecisions: NonNullable<CorpStrategyProbe["ownerDecisions"]> = [];
    assembleCorpContext(
      searchWithoutHqVeto, input, candidates, previous, discardKeepScore,
      { ownerDecisions }, orderTrial, protectionTrial, portfolio, variant,
    );
    strategy.withoutHqVeto.push(
      ...ownerDecisions.filter((row) => row.assessment?.purpose === "agenda_search"),
    );
  }
  return context;
}

/** Optional server opportunity admission, NOT a selector. The ordinary
 * scheduler still decides on the complete native Corp offer set. */
export function lateCorpCampaignRezActions(input: AiDecisionInput) {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.activeSide !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    view.opponent.clicks !== 0 ||
    view.run ||
    view.pendingChoice
  )
    return [];
  const paid = new Set(
    input.legalActions
      .filter(
        (a) =>
          a.side === "corp" &&
          a.type === "rez_card" &&
          a.expiresAtStateVersion === view.stateVersion &&
          a.timingPoint === "runner_action.main" && a.payload?.rootRez === true,
      )
      .map((a) => a.actionId),
  );
  if (!paid.size) return [];
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: view.stateVersion,
    visibleSourceDefinitionsByInstanceId:
      visibleSourceDefinitionsByInstanceId(view),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const context = corpContext(
    input,
    candidates,
    residentPlanPortfolioSnapshot(input),
    undefined,
  );
  return validatedEconomyNeeds(context).economyNeeds.flatMap((signal) =>
    signal.kind === "develop_campaign" &&
    signal.phase === "rez" &&
    signal.cadence.kind === "automatic_start_of_turn" &&
    (signal.deferredStart?.recommendable ||
      (signal.payback.projectedNetCredits > 0 &&
        signal.riskAdjustment?.protectionState ===
          "protected_not_contestable")) &&
    !signal.restrictedCreditNeed &&
    !signal.startRezChoiceBinding
      ? economyCandidates(context, signal)
          .map(({ candidate }) => candidate.actionId)
          .filter((id) => paid.has(id))
      : [],
  );
}

function assembleCorpContext(
  search: typeof agendaSearchSignals,
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
  discardKeepScore: DiscardKeepScorer | undefined,
  strategy?: CorpStrategyProbe,
  orderTrial?: CorpDefenseOrderTrial,
  protectionTrial?: import("../../plans/corp-strategy-choice").CorpStrategyRequest["protectionTrial"],
  portfolio = false,
  variant?: StrategicVariant,
): PlanSchedulerContext {
  const sourceBoundCandidates = bindCurrentCorpHandArchiveSemantics(
    input,
    candidates.map((candidate) => {
      if (candidate.sourceDefinitionId || !candidate.sourceCardInstanceId) {
        return candidate;
      }
      const visibleSource = visibleOwnCardByInstanceId(
        input,
        candidate.sourceCardInstanceId,
      );
      return visibleSource?.definitionId
        ? { ...candidate, sourceDefinitionId: visibleSource.definitionId }
        : candidate;
    }),
  );
  const resources = strategy
    ? observeCorpResources(input, sourceBoundCandidates)
    : undefined;
  const rawDomain = buildCorpDomain(
    search,
    input,
    sourceBoundCandidates,
    previous,
    strategy,
    resources,
    orderTrial,
    protectionTrial,
    variant,
  );
  const discoveredDomain = {
    ...rawDomain,
    ...(portfolio
      ? {
          economyNeeds: [
            ...rawDomain.economyNeeds,
            ...iceSalePreparations(input, sourceBoundCandidates, rawDomain),
          ],
        }
      : {}),
    handManagement: [
      ...corpHandArchivePreparationSignals(
        input,
        sourceBoundCandidates,
        rawDomain.scoreProjects,
        rawDomain.centralDefenseAllocation,
      ),
      ...corpHandArchiveFunctionSignals(
        input,
        sourceBoundCandidates,
        rawDomain.ambushes,
      ),
      ...hqUpgradeActivationSignals(input, sourceBoundCandidates),
      ...upgradeExchangeSearchSignals(input, sourceBoundCandidates),
      ...rawDomain.handManagement,
    ],
  };
  const inventoryFor = prepareCorpHandInventoryFacts(
    input,
    sourceBoundCandidates,
  );
  const preArbitrationHandFacts = inventoryFor(
    corpHandDomainRouteClaims(discoveredDomain),
    [],
  );
  const forcedHandChoiceSignal =
    upgradeExchangeChoiceSignal(
      input,
      sourceBoundCandidates,
      rawDomain.scoreProjects,
      rawDomain.centralDefenseAllocation,
    ) ??
    corpUniqueCleanupSignal(input, sourceBoundCandidates) ??
    corpFortCapacityCleanupSignal(input, sourceBoundCandidates) ??
    corpHqRetainPaymentSignal(input, sourceBoundCandidates, discardKeepScore) ??
    hqUpgradeChoiceSignal(
      input,
      sourceBoundCandidates,
      rawDomain.scoreProjects,
      rawDomain.centralDefenseAllocation,
    ) ??
    corpPrintedDrawChoiceSignal(input, sourceBoundCandidates) ??
    corpScoreBuildChoiceSignal(input, sourceBoundCandidates) ??
    corpHandArchiveChoiceSignal(
      input,
      sourceBoundCandidates,
      discardKeepScore,
      preArbitrationHandFacts,
    ) ??
    corpRdReorderChoiceSignal(input, sourceBoundCandidates, discardKeepScore) ??
    corpOptionalStartDrawSignal(input, sourceBoundCandidates) ??
    corpStrategicPlanningGroupDrawChoiceSignal(
      input,
      sourceBoundCandidates,
      discardKeepScore,
    ) ??
    corpCorporateShuffleHqChoiceSignal(
      input,
      sourceBoundCandidates,
      discardKeepScore,
    ) ??
    corpDiscardWindowSignal(
      input,
      sourceBoundCandidates,
      discardKeepScore,
      discoveredDomain,
      preArbitrationHandFacts,
    );
  const baseDomain: CorpPlanDomain = forcedHandChoiceSignal
    ? {
        ...discoveredDomain,
        handManagement: [
          forcedHandChoiceSignal,
          ...discoveredDomain.handManagement,
        ],
      }
    : discoveredDomain;
  const departureDraw = corpRootDepartureDrawSignal(
    input,
    sourceBoundCandidates,
  );
  if (departureDraw)
    baseDomain.handManagement = [...baseDomain.handManagement, departureDraw];
  const drawAdmittedDomain = arbitrateCorpHandConversionBeforeDraw(
    input,
    sourceBoundCandidates,
    baseDomain,
    preArbitrationHandFacts,
  );
  if (strategy?.ownerDecisions) {
    const observeSearch = observeAgendaSearch(strategy.ownerDecisions);
    for (const draw of drawAdmittedDomain.drawArbitrations ?? []) {
      if (draw.purpose === "agenda_search") {
        // The deckout threshold includes a discretionary three-card buffer.
        observeSearch(
          "admission",
          draw.disposition,
          draw.disposition === "admitted"
            ? null
            : draw.disposition === "blocked_unknown_projection"
              ? "unknown"
              : "not_recommended",
          draw.actionId,
          draw.routeId,
        );
        continue;
      }
      strategy.ownerDecisions.push({
        module: draw.ownerModuleId,
        subject: draw.routeId,
        action: draw.actionId,
        reason: draw.disposition,
        retained: draw.disposition === "admitted",
      });
    }
  }
  const developed = withCorpHostedBankRestTurnDevelopment(
    input,
    sourceBoundCandidates,
    drawAdmittedDomain,
    baseDomain.defenseNeeds,
  );
  const closingRez =
    variant && "developAgenda" in variant
      ? reviewClosingRezs(input, variant.compareDefense)
      : input.profileId === "corp-ai-v0.9-hard"
        ? reviewClosingRezs(input)
        : undefined;
  const arbitratedDomain = closingRez
    ? {
        ...developed,
        closingRez,
        defenseNeeds: developed.defenseNeeds.filter(
          (signal) =>
            signal.kind !== "generic" || !canDeferSupport(signal, closingRez),
        ),
      }
    : developed;
  const actionDispositions = collectCorpActionDispositions(
    input,
    sourceBoundCandidates,
    arbitratedDomain,
    CORP_ACTION_DISPOSITION_CONTRIBUTOR_FACTS,
  );
  const handInventoryFacts = inventoryFor(
    corpHandDomainRouteClaims(arbitratedDomain),
    actionDispositions,
  );
  const domain: CorpPlanDomain = { ...arbitratedDomain, handInventoryFacts };
  if (strategy && resources)
    strategy.resources = resources.finish(
      domain.defenseNeeds,
      domain.economyNeeds,
    );
  if (strategy) {
    strategy.final = observeScoreClaims(
      domain.scoreProjects,
      input.playerView.stateVersion,
      resources?.pressure,
    );
    strategy.defense = observeIceClaims(input, domain.defenseNeeds);
  }
  return {
    input,
    actionCandidates: sourceBoundCandidates,
    actionDispositions,
    transientSignals: corpTransientPlanSignals(input, domain),
    turnKey: turnKey(input),
    domain,
  };
}

// The last live click and its private preview must rediscover the same
// project, with every other constraint still applied by the score owner.
export function contestedScoreFrame(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
  discardKeepScore: DiscardKeepScorer | undefined,
  binding: { actionId: string; projectId: string },
) {
  const strategy = {};
  const variant = corpContext(
    input,
    candidates,
    previous,
    discardKeepScore,
    strategy,
    undefined,
    undefined,
    false,
    {
      contestedAction: binding.actionId,
    },
  );
  const project = (variant.domain as CorpPlanDomain).scoreProjects.find(
    (p) =>
      p.projectId === binding.projectId &&
      p.feasible &&
      ((p.phase === "install_agenda" &&
        p.routeAssessment === "corp_contested_install_trial") ||
        (p.phase === "advance_agenda" &&
          p.routeAssessment === "corp_contested_advance_trial" &&
          corpScorePriorityClass(p) === "P4")) &&
      p.actionIds?.includes(binding.actionId),
  );
  if (project) return { variant, strategy, project };
}

// A pending project on an empty site can have a second, independent
// defense route. A ready install or an existing score commitment cannot.
export function newScoreFortCandidates(
  input: AiDecisionInput,
  domain: CorpPlanDomain,
): Set<string> {
  const agendas = new Set<string>();
  for (const project of domain.scoreProjects) {
    const agenda = project.agendaInstanceId;
    if (
      agenda &&
      project.phase === "install_agenda" &&
      !project.feasible &&
      project.routeAssessment === "corp_score_protection_required" &&
      project.serverId &&
      reusableAgendaSite(input, project.serverId) &&
      domain.defenseNeeds.some(
        (d) =>
          d.kind === "score_protection_install" &&
          d.parentProjectId === project.projectId &&
          d.delegatedPriorityClass === "P4" &&
          d.effect === "satisfied",
      ) &&
      input.legalActions.some(
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.serverId === "new_remote",
      )
    )
      agendas.add(agenda);
  }
  return agendas;
}

export function withStrategicDefense(
  context: PlanSchedulerContext,
  strategy: CorpStrategyProbe,
  { defenseId, actionId, layer, staging }: DefenseInvestment,
): { variant: PlanSchedulerContext; strategy: CorpStrategyProbe } {
  const domain: CorpPlanDomain = {
    ...(context.domain as CorpPlanDomain),
    strategicDefenseId: defenseId,
    ...(layer
      ? {
          defenseNeeds: [
            ...(context.domain as CorpPlanDomain).defenseNeeds.filter(
              (need) => need.defenseId !== layer.defenseId,
            ),
            layer,
          ],
        }
      : {}),
  };
  const variant = {
    ...context,
    domain,
    actionDispositions: collectCorpActionDispositions(
      context.input,
      context.actionCandidates,
      domain,
      CORP_ACTION_DISPOSITION_CONTRIBUTOR_FACTS,
    ),
  };
  return {
    variant,
    strategy: layer
      ? observeStrategicDefense(context.input, strategy, domain, actionId, staging)
      : strategy,
  };
}

// Both strategic investments and independent ICE routes can add a service
// or replace an existing allocation. Observe the actual branch only.
function observeStrategicDefense(
  input: AiDecisionInput,
  strategy: CorpStrategyProbe,
  domain: CorpPlanDomain,
  actionId: string,
  staging: DefenseInvestment["staging"],
) {
  if (!strategy.resources) throw Error("corp_strategy:missing_defense_resources");
  const observed: CorpStrategyProbe = {
    ...strategy,
    resources: {
      ...strategy.resources,
      services: serviceClaims(domain.defenseNeeds),
    },
    defense: observeIceClaims(input, domain.defenseNeeds),
  };
  if (staging && strategy.exclusions) {
    observed.exclusions = strategy.exclusions.map((row) =>
      row.actionId === actionId && row.reason === "no_install_projection"
        ? { ...row, staging }
        : row,
    );
  }
  return observed;
}

function corpTransientPlanSignals(
  input: AiDecisionInput,
  domain: CorpPlanDomain,
): TransientPlanSignal[] {
  return domain.scoreProjects.map((project) => ({
    schemaVersion: TRANSIENT_PLAN_SIGNAL_SCHEMA_VERSION,
    signalId:
      project.phase === "select_agenda"
        ? `corp-score-material:${project.projectId}`
        : `corp-score:${project.projectId}`,
    side: "corp",
    observedAtStateVersion: input.playerView.stateVersion,
    planModuleId: "corp.score_agenda",
    planDedupeKey: project.projectId,
    kind: "goal",
    scope:
      project.phase === "select_agenda" ||
      project.terminalScore ||
      project.sameTurnCloseout ||
      project.deadlinePressure
        ? "tactical"
        : "strategic",
    evidenceCode: project.evidenceCode,
    guarantee: project.terminalScore
      ? "visible_state_forced"
      : "robust_but_reactive",
    target: corpScorePlanTarget(project),
  }));
}

function corpExactExecutableNonEconomyPlanOwnsAction(
  domain: CorpPlanDomain,
  candidate: ActionSemanticCandidate,
): boolean {
  return (
    domain.virusPressure.some(
      (signal) =>
        !signal.fundingNeedId &&
        signal.purgeUseful &&
        signal.stateVersion === candidate.stateVersion &&
        signal.actionId === candidate.actionId,
    ) ||
    domain.defenseNeeds.some((signal) =>
      corpDefenseSignalOwnsAction(signal, candidate.actionId),
    ) ||
    domain.scoreProjects.some(
      (signal) =>
        signal.feasible &&
        signal.actionIds?.includes(candidate.actionId) === true,
    ) ||
    domain.handManagement.some(
      (signal) =>
        signal.routeAllowed !== false &&
        corpHandSignalMatchesCandidate(signal, candidate),
    ) ||
    domain.ambushes.some((signal) =>
      signal.actionIds.includes(candidate.actionId),
    ) ||
    domain.punishCampaigns.some(
      (signal) =>
        signal.feasible && corpPunishCampaignOwnsCandidate(signal, candidate),
    )
  );
}

function buildCorpDomain(
  search: typeof agendaSearchSignals,
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
  strategy?: CorpStrategyProbe,
  resources?: CorpResourceObserver,
  orderTrial?: CorpDefenseOrderTrial,
  protectionTrial?: import("../../plans/corp-strategy-choice").CorpStrategyRequest["protectionTrial"],
  variant?: StrategicVariant,
): CorpPlanDomain {
  const alternativeSite =
    variant && "alternativeSite" in variant
      ? variant.alternativeSite
      : undefined;
  if (strategy) {
    strategy.legalIce = observeLegalIce(input);
    strategy.exclusions = [];
  }
  const {
    centralDefenseAllocation,
    residentDrawAttempt,
    eventDrawAttempted,
    currentTurnKey,
    defenseDrawAttemptConsumed,
    consumedDefenseDrawSignals,
    agendaPurgeDefenseChoice,
    centralDefenseHqHoldCadence,
    centralDefenseHqHoldSelection,
  } = prepareCorpDefenseDiscovery({ input, previous, candidates });
  if (strategy)
    strategy.central = observeCentralAllocation(centralDefenseAllocation);
  const scorelineFeasibility = corpScorelineFeasibilityForDecisionInput(input);
  const {
    directScoreProjects,
    nextTurnScoreContinuationProjects,
    recentlyCompromisedRemoteIds,
    residentScoreDefenseBinding,
    residentScoreAgendaInstanceId,
    residentProjectIdentities,
  } = discoverCorpDirectScoreProjects({
    input,
    candidates,
    previous,
    scorelineFeasibility,
    centralDefenseAllocation,
    ...(strategy?.agendaWindows
      ? {
          agendaWindows: {
            ...strategy.agendaWindows,
            ...(resources ? { pressure: resources.pressure } : {}),
          },
        }
      : {}),
    ...(variant && ("contestedAction" in variant || "developAgenda" in variant)
      ? variant
      : {}),
  });
  if (strategy)
    strategy.direct = observeScoreClaims(
      [...directScoreProjects, ...nextTurnScoreContinuationProjects],
      input.playerView.stateVersion,
    );
  const proposedAmbushes = buildCorpAmbushPlanSignals({
    ...(strategy?.ownerDecisions ? { observe: strategy.ownerDecisions } : {}),
    reservedScoreCredits: Math.max(
      0,
      ...directScoreProjects.map(
        (project) =>
          project.continuationReserve?.requiredCreditsBeforeNextCorpTurn ?? 0,
      ),
    ),
    reservedScoreServerIds: new Set(
      directScoreProjects.flatMap((project) =>
        project.serverId &&
        project.serverId !== "new_remote" &&
        corpScoreProjectNeedsSlot(project)
          ? [project.serverId]
          : [],
      ),
    ),
    input,
    candidates,
    previous,
  });
  const {
    requiredScoreCreditFloor,
    scoreProjects: initialScoreProjects,
    deferredLastClickScoreProject: initialDeferredLastClickScoreProject,
    exactLastClickLiquidityHeadAvailable,
    ownAgendas,
  } = reconcileCorpScoreProjects({
    ...(variant && "newScoreFortFor" in variant ? variant : {}),
    ...(strategy?.agendaWindows ? { agendaWindows: strategy.agendaWindows } : {}),
    ...(strategy
      ? {
          observeAlternatives(rows) {
            const claims = observeScoreClaims(
              rows.map((r) => r.project),
              input.playerView.stateVersion,
            );
            strategy.discovered = claims.map((claim, i) => ({
              ...claim,
              selection: rows[i]!.selection,
            }));
            if (strategy.ownerDecisions)
              for (const [scoreOrigin, { project, selection }] of rows.entries()) {
                const comparison = project.agendaWindowComparison;
                if (!comparison) continue;
                strategy.ownerDecisions.push({
                  module: "corp.score_agenda",
                  scoreOrigin,
                  subject: project.projectId,
                  action: comparison.actionId,
                  ...(project.serverId ? { site: project.serverId } : {}),
                  reason:
                    comparison.knowledge === "unknown"
                      ? comparison.reason
                      : comparison.disposition,
                  retained:
                    selection.via.includes(scoreOrigin) && project.feasible,
                });
              }
          },
        }
      : {}),
    input,
    candidates,
    proposedAmbushes,
    directScoreProjects,
    nextTurnScoreContinuationProjects,
    recentlyCompromisedRemoteIds,
    residentScoreDefenseBinding,
    residentScoreAgendaInstanceId,
    residentProjectIdentities,
    centralDefenseAllocation,
    previous,
  });
  if (strategy)
    strategy.reconciled = observeScoreClaims(
      initialScoreProjects,
      input.playerView.stateVersion,
    );
  const redirectChoiceSignal = isChoiceSourceOf(
    input.playerView.pendingChoice?.source,
    "corp.start_of_run_redirect",
  )
    ? corpStartRunRedirectDefenseChoiceSignal
    : corpClassicDeflectorDefenseChoiceSignal;
  const runRedirectDefenseChoice = redirectChoiceSignal(
    input,
    candidates,
    centralDefenseAllocation,
    requiredScoreCreditFloor,
  );
  const scoreOwnedAgendaInstallInstanceIds = new Set(
    initialScoreProjects.flatMap((project) =>
      project.feasible &&
      project.phase === "install_agenda" &&
      project.agendaInstanceId
        ? [project.agendaInstanceId]
        : [],
    ),
  );
  const ambushes: CorpPlanDomain["ambushes"] = proposedAmbushes.filter(
    (signal) =>
      !scoreOwnedAgendaInstallInstanceIds.has(signal.sourceInstanceId),
  );
  // At turn change the cutover invalidates the old commitment, including
  // its lease. Within the turn only a non-persisting regular search can
  // prove that it already released this exact soft commitment.
  const prior = previous?.turnPlanCommitment;
  const lease = previous?.turnPlanExecutionLease;
  const expired =
    prior &&
    input.playerView.turnSerial !== undefined &&
    prior.turnKey !== commitmentTurnKey(input) &&
    (!lease || lease.commitmentId === prior.commitmentId);
  const allowedTrial =
    !orderTrial && (expired || (prior?.status !== "active" && !lease))
      ? protectionTrial
      : undefined;
  if (
    orderTrial?.mode === "ice_follow_up" &&
    (input.decisionId !== orderTrial.decision ||
      input.playerView.stateVersion !== orderTrial.version ||
      input.playerView.own.clicks !== 1)
  )
    throw Error("corp_ice_destination:follow_up_binding");
  const allowOrder =
    orderTrial &&
    ((prior?.status !== "active" && !lease) ||
      ((orderTrial.mode === "ice_destination" ||
        orderTrial.mode === "ice_follow_up") &&
        (expired ||
          (prior &&
            orderTrial.released === prior.commitmentId &&
            prior.hardPlanCommitmentIds.length === 0 &&
            (!lease || lease.commitmentId === prior.commitmentId)))));
  const {
    allocationOffers,
    scoreProjects,
    terminalRezReserveSignals,
    exactScoreProtectionInstallActionIds,
    selectedScoreProtectionSignals,
    scorePlanPrecedesRedundantCapacityDefense,
    scoreProtectionProjects,
    exactExecutableScoreProjectAvailable,
    defenseDrawSignals,
  } = buildCorpDefenseProtectionSignals({
    ...(variant && "newScoreFortFor" in variant ? variant : {}),
    scoreProjects: initialScoreProjects,
    ...(strategy?.draws ? { drawObservations: strategy.draws } : {}),
    compareOrders: !!allowOrder && orderTrial?.mode !== "ice_follow_up",
    ...(resources ? { resources } : {}),
    input,
    residentScoreAgendaInstanceId,
    candidates,
    centralDefenseAllocation,
    previous,
    residentDrawAttempt,
    eventDrawAttempted,
    currentTurnKey,
    defenseDrawAttemptConsumed,
  });
  const taskTrial: Pick<
    CorpPlanDomain,
    "iceFollowUp" | "iceDestination" | "openingChoice" | "protectionTrial"
  > = {};
  if (allowOrder && orderTrial?.mode === "ice_follow_up") {
    taskTrial.iceFollowUp = orderTrial;
  } else if (allowOrder && orderTrial?.mode === "ice_destination") {
    if (!allocationOffers) throw Error("corp_ice_destination:missing_offers");
    taskTrial.iceDestination = { trial: orderTrial, offers: allocationOffers };
  } else if (allowedTrial && "mode" in allowedTrial) {
    taskTrial.openingChoice = {
      trial: allowedTrial,
      offers: bindProtectionPairs(input, allowedTrial, allocationOffers),
    };
  } else if (allowedTrial) {
    taskTrial.protectionTrial = allowedTrial;
  }
  const protectionOrders =
    allowOrder &&
    (orderTrial?.mode === "reference" || orderTrial?.mode === "deadline")
      ? prepareProtectionOrders(input, orderTrial, allocationOffers)
      : undefined;
  resources?.select(selectedScoreProtectionSignals);
  if (strategy)
    strategy.protection = observeIceClaims(
      input,
      selectedScoreProtectionSignals,
    );
  const deferredLastClickScoreProject = scoreProjects.find(
    (project) =>
      project.projectId === initialDeferredLastClickScoreProject?.projectId,
  );
  const remoteProjects = buildCorpScoringRemoteDiscovery({
    ...(variant && "earlyFort" in variant ? { earlyFort: true } : {}),
    ...(alternativeSite ? { alternativeSite } : {}),
    ...(strategy
      ? {
          observeSites(value) {
            strategy.sites = value;
          },
        }
      : {}),
    input,
    previous,
    scoreProjects,
    ambushes,
    availableRemoteRezCredits: corpAvailableRemoteRezCredits(input),
  });
  const agendaSearch = search(
    input,
    candidates,
    centralDefenseAllocation,
    ownAgendas,
    scoreProjects,
    strategy?.ownerDecisions && observeAgendaSearch(strategy.ownerDecisions),
  );
  let { defenseNeeds } = buildCorpDefenseNeeds({
    input,
    ...(alternativeSite ? { comparisonSite: alternativeSite } : {}),
    ...(resources ? { observeInstallation: resources.installation } : {}),
    ...(strategy?.exclusions ? { exclusions: strategy.exclusions } : {}),
    financedSearch: agendaSearch?.canDeferCentralFunding === true,
    terminalRezReserveSignals,
    candidates,
    scoreProjects,
    centralDefenseAllocation,
    exactScoreProtectionInstallActionIds,
    remoteProjects,
    deferredLastClickScoreProject,
    exactLastClickLiquidityHeadAvailable,
    selectedScoreProtectionSignals,
    scorePlanPrecedesRedundantCapacityDefense,
    scoreProtectionProjects,
    exactExecutableScoreProjectAvailable,
    ambushes,
    defenseDrawSignals,
    consumedDefenseDrawSignals,
    agendaPurgeDefenseChoice,
    runRedirectDefenseChoice,
  });
  const { immediateFundingActionIds, terminalFundingActionIds } =
    corpEconomyFundingActionIds(input, candidates);
  const punishCampaigns = uniqueBy(
    punishSignals(
      input,
      candidates,
      scorelineFeasibility,
      previous,
      scoreProjects,
      strategy?.ownerDecisions,
      defenseNeeds,
    ),
    (signal) => signal.campaignId,
  );
  const paidAdvancement = scorePaidAdvancementChoiceSignals(
    input,
    candidates,
    previous,
  );
  const advanceRewardScore = scoreNormalAdvanceChoiceSignals(
    input,
    candidates,
    scoreProjects,
    previous,
  );
  // A bound advancement choice replaces the ordinary score project for this
  // exact window. Its old funding milestone is not the current choice contract.
  const replacedScoreFundingIds = new Set(
    [...paidAdvancement, ...advanceRewardScore].map(
      (project) => `score-support:${project.projectId}`,
    ),
  );
  const virusPressure = buildCorpVirusPressureSignals(input);
  const economyNeeds = buildCorpEconomySignals({
    virusPressure,
    input,
    ...(resources
      ? { observeFunding: resources.funding, campaignChecks: resources.campaigns,
          compareReserves: strategy?.compareReserves === true,
          refusals: resources.refusals }
      : {}),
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
  }).filter(
    (need) =>
      need.kind !== "parent_funding" ||
      need.parentPlanModuleId !== "corp.score_agenda" ||
      !replacedScoreFundingIds.has(need.needId),
  );
  if (strategy?.ownerDecisions)
    for (const signal of virusPressure)
      strategy.ownerDecisions.push({
        module: "corp.respond_to_virus_pressure",
        action: signal.actionId,
        subject: signal.pressureId,
        reason: virusPressureReason(signal),
        retained: signal.purgeUseful && signal.virusCounters > 0,
      });
  // Recipient support must be an existing current route from the complete
  // ordinary domains, never another Maintenance head witnessing itself.
  const receiverSupports = maintenanceReceiverSupports(input, {
    defenseNeeds,
    economyNeeds,
  });
  defenseNeeds = [
    ...defenseNeeds,
    ...candidates.flatMap((candidate) => {
      const signal = maintenancePreparationSignal(
        input,
        candidate,
        scoreProjects,
        centralDefenseAllocation,
        receiverSupports,
      );
      return signal ? [signal] : [];
    }),
  ];
  const defenseManagedActionIds = new Set([
    ...corpDefenseActionDispositions(
      {
        input,
        actionCandidates: candidates,
        turnKey: currentTurnKey,
        domain: {
          ...taskTrial,
          ...(protectionOrders ? { protectionOrders } : {}),
          scoreProjects,
          defenseNeeds,
          economyNeeds,
          centralDefenseAllocation,
        },
      },
      defenseNeeds,
      centralDefenseAllocation,
    ).map((disposition) => disposition.actionId),
    ...defenseNeeds.flatMap((signal) =>
      signal.kind === "generic" && signal.phase === "activate_run_defense"
        ? (signal.actionIds ?? [])
        : [],
    ),
  ]);
  const scoreSetupBinding = corpScoreAccelerationSetupBinding(
    input,
    candidates,
    scoreProjects,
  );
  if (scoreSetupBinding) {
    scoreSetupBinding.parent.setupNeed = scoreSetupBinding.setupNeed;
  }
  const handManagement = buildCorpHandManagementSignals(
    input,
    candidates,
    ownAgendas,
    economyNeeds,
    defenseManagedActionIds,
    scoreSetupBinding,
    scoreProjects,
    previous,
    agendaSearch?.signals ?? [],
    (candidate) =>
      corpDefensiveUpgradePlacement(input, candidate, scoreProjects) !==
      undefined,
  );
  const advanceRewards = {
    score: advanceRewardScore,
    ambush: ambushNormalAdvanceChoiceSignals(
      input,
      candidates,
      scoreProjects,
      previous,
    ),
    economy: economyNormalAdvanceChoiceSignals(
      input,
      candidates,
      scoreProjects,
      previous,
    ),
  };
  return {
    ...taskTrial,
    ...(protectionOrders ? { protectionOrders } : {}),
    scoreProjects: [
      ...paidAdvancement,
      ...startOverloadAdvanceScoreSignals(input, candidates),
      ...scoreProjects.filter(
        (project) =>
          ![...paidAdvancement, ...advanceRewards.score].some(
            (reward) => reward.projectId === project.projectId,
          ),
      ).map((project) => bindAdvanceBeforePurge(input, project, virusPressure)),
      ...advanceRewards.score,
    ],
    remoteProjects,
    defenseNeeds,
    centralDefenseAllocation,
    centralDefenseHqHoldCadence,
    ...(centralDefenseHqHoldSelection ? { centralDefenseHqHoldSelection } : {}),
    economyNeeds: [
      ...economyNeeds.filter(
        (need) =>
          !advanceRewards.economy.some(
            (reward) => reward.needId === need.needId,
          ),
      ),
      ...advanceRewards.economy,
    ],
    virusPressure,
    punishCampaigns,
    ambushes: [
      ...ambushes.filter(
        (ambush) =>
          !advanceRewards.ambush.some(
            (reward) => reward.ambushId === ambush.ambushId,
          ),
      ),
      ...advanceRewards.ambush,
    ],
    handManagement: [
      ...handManagement,
      ...corpResourceIntelligenceSignals(input),
      ...corpPunishHandDrawSignals(input, punishCampaigns),
    ],
  };
}

// Comparison-only owner-issued frames. No disposition is removed by hand:
// recompute complete domain claims and dispositions for every exact branch.
export function independentCorpActionFrames(
  context: PlanSchedulerContext,
  strategy: CorpStrategyProbe,
  already: ReadonlySet<string>,
) {
  const input = context.input,
    base = context.domain as CorpPlanDomain;
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.pendingChoice
  )
    return [];
  type Owner =
    | "corp.defend_servers"
    | "corp.economy"
    | "corp.hand_and_agenda_management";
  const frames: {
    variant: PlanSchedulerContext;
    strategy: CorpStrategyProbe;
    actionId: string;
    alternativeSite: false;
    scoreVariant: false;
    ownerModuleId: Owner;
  }[] = [];
  const record = (
    actionId: string,
    owner: string,
    status: "existing" | "bound_alternative" | "unknown",
    reason: string,
  ) =>
    strategy.independentActions?.reviews.push({
      actionId,
      owner,
      status,
      reason,
    });
  function branch(
    domain: CorpPlanDomain,
    ownerModuleId: Owner,
    actionId: string,
    staging?: DefenseInvestment["staging"],
  ) {
    const actionDispositions = collectCorpActionDispositions(
      input,
      context.actionCandidates,
      domain,
      CORP_ACTION_DISPOSITION_CONTRIBUTOR_FACTS,
    );
    const handInventoryFacts = prepareCorpHandInventoryFacts(
      input,
      context.actionCandidates,
    )(corpHandDomainRouteClaims(domain), actionDispositions);
    const variant = {
      ...context,
      domain: { ...domain, handInventoryFacts },
      actionDispositions,
      transientSignals: corpTransientPlanSignals(input, domain),
    };
    record(actionId, ownerModuleId, "bound_alternative", "owner_current_route");
    frames.push({
      variant,
      strategy: ownerModuleId === "corp.defend_servers"
        ? observeStrategicDefense(input, strategy, domain, actionId, staging)
        : { ...strategy },
      actionId,
      alternativeSite: false,
      scoreVariant: false,
      ownerModuleId,
    });
  }
  for (const action of input.legalActions) {
    const id = action.actionId;
    if (already.has(id)) {
      record(id, "existing", "existing", "current_or_strategic_owner_route");
      continue;
    }
    if (
      base.scoreProjects.some((p) => p.feasible && p.actionIds?.includes(id))
    ) {
      record(id, "corp.score_agenda", "existing", "current_score_owner_route");
      continue;
    }
    if (
      base.ambushes.some((p) => p.actionIds.includes(id)) ||
      base.punishCampaigns.some((p) => p.feasible && p.actionIds?.includes(id))
    ) {
      record(id, "existing", "existing", "current_tactical_owner_route");
      continue;
    }
    if (action.type === "install_card" && action.payload?.placement === "ice") {
      const review = {
        action: id,
        provider: "defense" as const,
        stage: "owner" as const,
        reason: "independent_staging",
      };
      const service = independentIceLayer(context, review);
      if (service?.layer) {
        branch(
          {
            ...base,
            strategicDefenseId: service.defenseId,
            defenseNeeds: [...base.defenseNeeds, service.layer],
          },
          "corp.defend_servers",
          id,
          service.staging,
        );
      } else record(id, "corp.defend_servers", "unknown", review.reason);
    } else if (action.type === "draw_card") {
      if (
        base.handManagement.some(
          (s) => s.actionIds.includes(id) && s.routeAllowed !== false,
        )
      ) {
        record(
          id,
          "corp.hand_and_agenda_management",
          "existing",
          "current_owner_route",
        );
        continue;
      }
      const reviewed = independentCorpDraw(context, id);
      if ("signal" in reviewed)
        branch(
          {
            ...base,
            handManagement: [...base.handManagement, reviewed.signal],
          },
          "corp.hand_and_agenda_management",
          id,
        );
      else
        record(
          id,
          "corp.hand_and_agenda_management",
          "unknown",
          reviewed.reason,
        );
    } else if (
      action.type === "install_card" &&
      action.payload?.placement === "root"
    ) {
      // A root placement does not imply an asset. Preserve Score's own
      // assessment for both deferred and explicitly rejected agenda sites.
      if (
        action.source &&
        visibleOwnCardByInstanceId(input, action.source)?.type === "agenda"
      ) {
        const assessment = context.actionDispositions?.find(
          (d) => d.actionId === id && d.ownerModuleId === "corp.score_agenda",
        );
        record(
          id,
          "corp.score_agenda",
          "unknown",
          assessment?.evidenceCode ?? "no_current_score_assessment",
        );
        continue;
      }
      if (base.economyNeeds.some((s) => s.actionIds.includes(id))) {
        record(id, "corp.economy", "existing", "current_owner_route");
        continue;
      }
      const reviewed = independentEconomyInstall(context, id);
      if ("signal" in reviewed)
        branch(
          { ...base, economyNeeds: [...base.economyNeeds, reviewed.signal] },
          "corp.economy",
          id,
        );
      else record(id, "corp.economy", "unknown", reviewed.reason);
    } else {
      const disposition = context.actionDispositions?.find(
        (d) => d.actionId === id,
      );
      record(
        id,
        disposition?.ownerModuleId ?? "existing",
        disposition ? "unknown" : "existing",
        disposition?.evidenceCode ?? "normal_owner_or_turn_completion",
      );
    }
  }
  return frames;
}

/** A strictly supported own-stock draw opportunity is an ordinary H Hand
 * proposal before scheduling, not a second choice after portfolio comparison. */
export function withMaestroDrawOpportunity(context: PlanSchedulerContext) {
  const d = context.domain as CorpPlanDomain;
  const action = context.input.legalActions.find((a) => a.type === "draw_card");
  if (
    !action ||
    d.handManagement.some(
      (s) => s.actionIds.includes(action.actionId) && s.routeAllowed !== false,
    )
  )
    return context;
  const review = independentCorpDraw(context, action.actionId);
  if (
    !("signal" in review) ||
    review.signal.phase !== "independent_draw" ||
    !review.signal.independentDraw.preference
  )
    return context;
  const domain = { ...d, handManagement: [...d.handManagement, review.signal] };
  const actionDispositions = collectCorpActionDispositions(
    context.input,
    context.actionCandidates,
    domain,
    CORP_ACTION_DISPOSITION_CONTRIBUTOR_FACTS,
  );
  const handInventoryFacts = prepareCorpHandInventoryFacts(
    context.input,
    context.actionCandidates,
  )(corpHandDomainRouteClaims(domain), actionDispositions);
  return {
    ...context,
    domain: { ...domain, handInventoryFacts },
    actionDispositions,
    transientSignals: corpTransientPlanSignals(context.input, domain),
  };
}

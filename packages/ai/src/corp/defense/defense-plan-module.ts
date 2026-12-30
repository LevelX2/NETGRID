import { prepareDiscount } from "./optional-root-rez";
import { legalActionResourceCost } from "../../runtime/action-cost";
import {
  currentCorpIceStagingQuote,
  knownExactInstallRouteCreditCost,
} from "./ice-install-facts";
import { assessPaidFortIceStrength } from "./paid-fort-ice-strength-plan";
import { selectiveVirusRemovalPlan } from "./selective-virus-removal";
import { reviewIceLayer, centralCover } from "./ice-layer-review";
import { innermostHqIceOperationDefenseSignal } from "./innermost-hq-ice-operation";
import { normalMaintenanceSupportSignal } from "./normal-maintenance-reserve";
import { corpMaintenanceChoiceSignal } from "./corp-maintenance-choice";
import { corpStrengthCounterTransferSignal } from "./strength-counter-transfer";
import { corpEncounterAugmentationSignal } from "./encounter-augmentation";
import { corpDefenseCandidateProjectsCardDraw } from "./defense-discovery-support";
import {
  corpRootToHqPreparationSignal,
  corpRootToHqRepairDisposition,
  isCorpRootToHqSource,
} from "./root-to-hq-preparation";
import {
  iceReserveProfile,
  corpIceReservePreparationSignal,
  reserveMeetsScoreDrawObjective,
  corpIceReserveChoiceSignal,
} from "./ice-reserve";
import { corpRootToHqSignal } from "./root-to-hq";
import { corpMaintenancePairStrainRepairSignal } from "./maintenance-pair-strain-repair";
import { corpStartSubtypeStrainRepairSignal } from "./start-subtype-strain-repair";
import { corpSuccessfulRunIceStrainSignal } from "./successful-run-ice-strain";
import { corpSuccessfulRunGripShuffleSignal } from "./successful-run-grip-shuffle";
import {
  isStoredAccessLimitSource,
  storedAccessLimitPreparationSignal,
} from "./stored-access-limit";
import { corpTraceStartBoostSignal } from "./trace-start-boost";
import { corpRezSubtypeChoiceSignal } from "./rez-subtype";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import { corpIceRezPaymentChoiceSignal } from "./ice-rez-payment";
import {
  corpIceRezReservePreparationAssessment,
  corpIceRezReserveSupportSignals,
} from "./ice-rez-reserve-preparation";
import { validateCorpIceRezReservePreparation } from "../../actions/corp-ice-rez-reserve-preparation-facts";
import { assessMaintenancePreparation } from "./maintenance-preparation";
import { partitionTrashProtectionSignal } from "./partition-trash-protection";
import {
  assessIceMaintenanceRepair,
  iceMaintenanceRepairSignal,
} from "./ice-maintenance-repair";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  assessIceCounterRepair,
  iceCounterRepairSignal,
} from "./ice-counter-repair";
import {
  maintenanceCurrentDomainFacts,
  maintenanceReceiverSupports,
} from "./maintenance-current-head";
import { corpIceRezSupportEmptyTargetDispositionEvidence } from "./corp-defense-rez-support-facts";
import { corpArchivesAgendaRelocationSignal } from "./archives-agenda-relocation";
import { corpPaidMulticompileSignal } from "./multicompile-signal";
import { corpCriticalPathPreparationSignal } from "./critical-path-signal";
import { corpMainSysopRootSupportSignal } from "./sysop-root-support-signal";
import { corpArchivesRootRecoverySignal } from "./archives-root-recovery";
import { assessCorpTerminalAgendaDefense } from "./corp-terminal-agenda-defense";
import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import { decisionDerivedValue } from "../../decision-derived-cache";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  CORP_DEFENSE_PORTFOLIO,
  CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
} from "../../plans/compact-plan-identity";
import {
  assessment,
  corpDomainIfAvailable,
  domain,
  proposal,
  state,
} from "../../plans/corp-core-module-support";
import {
  DefenseState,
  type CorpCorePlanDomain,
} from "../../plans/corp-core-plan-contracts";
import type {
  CorpDefenseSignal,
  CorpGenericDefenseSignal,
  CorpScoreProtectionDrawSignal,
  CorpScoreProtectionInstallSignal,
  CorpScoreProtectionStagingInstallSignal,
  CorpTerminalProtectionInstallSignal,
} from "../../plans/corp-defense-contracts";
import {
  corpGenericDefensePriorityClass,
  genericDefenseFundingRequirement,
  genericDefenseFundingRequirementIsCurrent,
} from "../../plans/corp-defense-funding-contract";
import { CorpScorePriorityClass } from "../../plans/corp-score-contracts";
import {
  PLAN_PRIORITY_RANK,
  type PriorityClass,
  type ResourceGap,
} from "../../plans/plan-assessment";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import { type CorpExactIceRezRouteProjection } from "../../runtime/corp-exact-ice-rez-route";
import {
  assessBestFundedCorpScoreProtection,
  type KnownCorpFundedIceInstallRouteProjection,
} from "../../runtime/corp-funded-score-protection";
import { compareExactProbabilities } from "../../runtime/corp-score-protection-assessment";
import {
  corpEconomyCandidateHasExecutablePayload,
  economyCandidates,
} from "../economy/economy-routes";
import {
  planCorpProtection,
  planCorpCentralPlacement,
  isDefensePlacementPhase,
  type CorpProtectionDecision,
  type SelectedScoreProtectionRoute,
} from "../../plans/corp-protection-allocation";
import { corpScorePriorityClass } from "../score/corp-score-priority";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { readCorpTerminalEntrances } from "./corp-central-defense-facts-adapter";
import { assessGlobalDefenseEntrance } from "./corp-defense-domain-signals";
import {
  strongerFundedTerminalEntry,
  type TerminalEntryProtection,
} from "./terminal-entry-protection";
import {
  assessFundingOnlyIceStaging,
  isFundedTerminalClosure,
} from "./corp-defense-staging-policy";
import { prepareSelectedCorpIceInstallation } from "./corp-ice-install-cost-support";
import {
  exactIceRezRouteIsCurrent,
  exactInstallProjectionMatchesSignal,
  exactInstallProjectionIsCurrent,
} from "./defense-current-route-quotes";
import { corpPostPassIceLifecycleComponent } from "./post-pass-ice-lifecycle";
import {
  isGenericDefenseSignal,
  isScoreProtectionDrawSignal,
  isScoreProtectionInstallSignal,
  isScoreProtectionStagingInstallSignal,
  isTerminalProtectionInstallSignal,
  isValidDefenseSignal,
  knownNonNegativeInteger,
  technicalCompare,
  validDefenseSignals,
} from "./defense-validation";

export function defenseModule(): PlanModule {
  return {
    moduleId: CORP_DEFENSE_PORTFOLIO.moduleId,
    side: "corp",
    discover: (context) => {
      const currentDomain = domain(context);
      const { signals, selectedBand } = evaluateDefensePortfolio(
        context,
        currentDomain.defenseNeeds,
        currentDomain.centralDefenseAllocation,
      );
      if (signals.length === 0) return [];
      const candidates = selectedBand.candidates;
      const priorityClass = selectedBand.priorityClass;
      const scoreProtectionRoute =
        selectedBand.kind === "score" ? selectedBand.route : undefined;
      const remoteProtectionRoute = selectedRemoteProtectionRoute(selectedBand);
      const ownPriorityClass: PriorityClass = scoreProtectionRoute
        ? "P5"
        : priorityClass;
      const parentNeedId = scoreProtectionRoute
        ? exactScoreProtectionParentNeedId(context, scoreProtectionRoute.signal)
        : undefined;
      const resourceGaps = defenseResourceGaps(selectedBand);
      return [
        proposal({
          ...CORP_DEFENSE_PORTFOLIO,
          moduleState: {
            kind: "defense",
            signals,
            ...(currentDomain.centralDefenseAllocation
              ? {
                  centralAllocation: currentDomain.centralDefenseAllocation,
                }
              : {}),
            ...(currentDomain.centralDefenseHqHoldCadence
              ? {
                  hqHoldCadence: currentDomain.centralDefenseHqHoldCadence,
                }
              : {}),
            ...(currentDomain.centralDefenseHqHoldSelection
              ? {
                  hqHoldSelection: currentDomain.centralDefenseHqHoldSelection,
                }
              : {}),
          } satisfies DefenseState,
          priorityClass: ownPriorityClass,
          target: { kind: "capability", id: "allocate_server_defense" },
          routeExists: candidates.length > 0,
          supportable: resourceGaps.length > 0,
          evidenceCode: defensePortfolioEvidenceCode(context, selectedBand),
          ...(scoreProtectionRoute
            ? {
                parentInstanceId: planInstanceIdForProposal({
                  moduleId: "corp.score_agenda",
                  dedupeKey: scoreProtectionRoute.signal.parentProjectId,
                }),
                parentNeedId: parentNeedId!,
              }
            : remoteProtectionRoute
              ? {
                  parentInstanceId: planInstanceIdForProposal({
                    moduleId: "corp.establish_scoring_remote",
                    dedupeKey: remoteProtectionRoute.parentProjectId!,
                  }),
                  parentNeedId: exactRemoteProtectionParentNeedId(
                    context,
                    remoteProtectionRoute,
                  ),
                }
              : {}),
          persistencePolicy:
            priorityClass === "P2" || priorityClass === "P3"
              ? "locked_sequence"
              : scoreProtectionRoute
                ? "flexible_support"
                : remoteProtectionRoute
                  ? "flexible_support"
                  : "sticky_goal",
        }),
      ];
    },
    assess: (instance, context, portfolio) => {
      state<DefenseState>(instance);
      const currentDomain = domain(context);
      const { selectedBand } = evaluateDefensePortfolio(
        context,
        currentDomain.defenseNeeds,
        currentDomain.centralDefenseAllocation,
      );
      const priorityClass: PriorityClass =
        selectedBand.kind === "score" ? "P5" : selectedBand.priorityClass;
      const candidates = selectedBand.candidates;
      const resourceGaps = defenseResourceGaps(selectedBand);
      return {
        ...assessment(
          instance,
          priorityClass,
          resourceGaps.length === 0 && candidates.length > 0,
          defensePortfolioAssessmentValue(context, selectedBand),
          portfolio.executorInstanceId,
          resourceGaps,
        ),
        evidenceCodes: [defensePortfolioEvidenceCode(context, selectedBand)],
      };
    },
    materialize: (instance, _assessment, context) => {
      state<DefenseState>(instance);
      const currentDomain = domain(context);
      const { selectedBand } = evaluateDefensePortfolio(
        context,
        currentDomain.defenseNeeds,
        currentDomain.centralDefenseAllocation,
      );
      const scoreProtectionRoute =
        selectedBand.kind === "score" ? selectedBand.route : undefined;
      const remoteProtectionRoute = selectedRemoteProtectionRoute(selectedBand);
      const candidates = selectedBand.candidates;
      const engineRandomizedIceInstallNearTie =
        engineRandomizedCentralIceInstallNearTie(
          context,
          candidates,
          currentDomain.centralDefenseAllocation,
        );
      const semanticActionTypes = [
        ...new Set(
          candidates.map((entry) => entry.candidate.semanticActionType),
        ),
      ];
      return {
        step: {
          stepId: `${instance.instanceId}:${
            scoreProtectionRoute
              ? "develop_score_protection"
              : remoteProtectionRoute
                ? "improve_remote_protection_path"
                : "allocate"
          }`,
          capability: {
            capabilityId: scoreProtectionRoute
              ? "develop_score_protection"
              : remoteProtectionRoute
                ? "improve_remote_protection_path"
                : "allocate_server_defense",
            semanticActionTypes,
          },
          ...(remoteProtectionRoute
            ? {
                target: {
                  kind: "server" as const,
                  id: remoteProtectionRoute.serverId,
                },
              }
            : scoreProtectionRoute?.signal.kind ===
                  "score_protection_terminal_install" ||
                scoreProtectionRoute?.signal.kind ===
                  "score_protection_install" ||
                scoreProtectionRoute?.signal.kind ===
                  "score_protection_staging_install"
              ? {
                  target: {
                    kind: "server" as const,
                    id: scoreProtectionRoute.signal.serverId,
                  },
                }
              : {}),
          purpose: scoreProtectionRoute
            ? `Develop exact current protection for resident score project ${scoreProtectionRoute.signal.parentProjectId}, then observe and revalidate its next route.`
            : remoteProtectionRoute
              ? `Improve the exact ordered protection path for resident remote project ${remoteProtectionRoute.parentProjectId}, then re-quote maturity.`
              : "Allocate the best currently available defense resource across all visible server needs.",
        },
        candidates,
        ...(engineRandomizedIceInstallNearTie
          ? { engineRandomizedIceInstallNearTie }
          : {}),
      };
    },
  };
}

function engineRandomizedCentralIceInstallNearTie(
  context: PlanSchedulerContext,
  candidates: PlanMaterialization["candidates"],
  allocation: CorpCentralDefenseAllocation | undefined,
): PlanMaterialization["engineRandomizedIceInstallNearTie"] | undefined {
  if (
    allocation?.status !== "known" ||
    allocation.canonicalNearTieCandidateServerIds.length !== 2 ||
    allocation.canonicalNearTieCandidateServerIds[0] !== "hq" ||
    allocation.canonicalNearTieCandidateServerIds[1] !== "rd"
  ) {
    return undefined;
  }
  const candidateForServer = (
    serverId: "hq" | "rd",
  ): PlanMaterialization["candidates"][number] | undefined =>
    candidates
      .filter(({ candidate }) => {
        if (
          candidate.semanticActionType !== "install.card" ||
          !candidateTargetIds(candidate).includes(serverId)
        ) {
          return false;
        }
        const action = context.input.legalActions.find(
          (legalAction) => legalAction.actionId === candidate.actionId,
        );
        return (
          action?.type === "install_card" &&
          action.side === "corp" &&
          action.expiresAtStateVersion ===
            context.input.playerView.stateVersion &&
          action.payload?.placement === "ice" &&
          action.payload.serverId === serverId &&
          (action.choiceRequirements?.length ?? 0) === 0 &&
          action.targetRequirements.length === 0
        );
      })
      .sort((left, right) =>
        left.candidate.actionId.localeCompare(right.candidate.actionId),
      )[0];
  const hq = candidateForServer("hq");
  const rd = candidateForServer("rd");
  if (!hq || !rd || hq.candidate.actionId === rd.candidate.actionId) {
    return undefined;
  }
  return {
    kind: "engine_randomized_ice_install_selection",
    candidates: [
      { actionId: hq.candidate.actionId, targetServerId: "hq" },
      { actionId: rd.candidate.actionId, targetServerId: "rd" },
    ],
  };
}

function defensePortfolioEvidenceCode(
  context: PlanSchedulerContext,
  selectedBand: SelectedDefensePortfolioBand,
): string {
  if (selectedBand.kind === "score") {
    return selectedBand.route.signal.evidenceCode;
  }
  const selectedActionId = selectedBand.candidates[0]?.candidate.actionId;
  if (!selectedActionId) return "visible_server_defense_portfolio";
  return (
    [...selectedBand.eligibleSignals]
      .filter((signal) =>
        defenseCandidates(context, signal).some(
          (route) => route.candidate.actionId === selectedActionId,
        ),
      )
      .sort(
        (left, right) =>
          right.value - left.value ||
          left.defenseId.localeCompare(right.defenseId),
      )[0]?.evidenceCode ?? "visible_server_defense_portfolio"
  );
}

function defenseCandidates(
  context: PlanSchedulerContext,
  signal: CorpDefenseSignal,
): PlanMaterialization["candidates"] {
  const cache = defenseEvaluationFrame(context).routes;
  const cached = cache.get(signal);
  if (cached) return cached;
  const routes = bindDefenseCandidates(context, signal);
  cache.set(signal, routes);
  return routes;
}

function bindDefenseCandidates(
  context: PlanSchedulerContext,
  signal: CorpDefenseSignal,
): PlanMaterialization["candidates"] {
  if (!isValidDefenseSignal(signal)) return [];
  if (signal.kind === "score_protection_terminal_install") {
    const parent = corpDomainIfAvailable(context)?.scoreProjects.find(
      (project) => project.projectId === signal.parentProjectId,
    );
    const quote = assessCorpTerminalAgendaDefense(
      context.input,
      signal.serverId,
      signal.parentProjectId,
    );
    const install = quote?.install;
    if (
      (parent &&
        (!parent.terminalDefense ||
          parent.protectionNeed?.needId !== signal.parentNeedId)) ||
      quote?.observedAtStateVersion !== context.input.playerView.stateVersion ||
      install?.actionId !== signal.actionId ||
      install.sourceCardInstanceId !== signal.sourceCardInstanceId ||
      install.sourceDefinitionId !== signal.sourceDefinitionId ||
      signal.phase !==
        (install.placement === "ice"
          ? "install_ice"
          : "install_defense_support")
    )
      return [];
    return context.actionCandidates
      .filter(
        (candidate) =>
          candidate.actionId === signal.actionId &&
          candidate.semanticActionType === "install.card" &&
          candidate.sourceCardInstanceId === signal.sourceCardInstanceId &&
          candidate.sourceDefinitionId === signal.sourceDefinitionId &&
          candidateTargetIds(candidate).includes(signal.serverId),
      )
      .map((candidate) => ({ candidate, stepValue: 1 }));
  }
  if (signal.kind === "score_protection_staging_install") {
    return context.actionCandidates
      .filter((candidate) => {
        if (
          candidate.actionId !== signal.actionId ||
          candidate.semanticActionType !== "install.card" ||
          candidate.sourceCardInstanceId !== signal.sourceCardInstanceId ||
          candidate.sourceDefinitionId !== signal.sourceDefinitionId ||
          !candidateTargetIds(candidate).includes(signal.serverId)
        ) {
          return false;
        }
        return (
          currentCorpIceStagingQuote(
            context.input,
            candidate,
            signal.serverId,
          ) !== undefined
        );
      })
      .map((candidate) => ({ candidate, stepValue: 1 }));
  }
  if (signal.kind === "score_protection_install") {
    if (
      signal.projection.actionId !== signal.actionId ||
      signal.projection.sourceCardInstanceId !== signal.sourceCardInstanceId ||
      signal.projection.sourceDefinitionId !== signal.sourceDefinitionId ||
      signal.projection.targetServerId !== signal.serverId ||
      signal.projection.effect !== signal.effect ||
      !exactInstallProjectionIsCurrent(context, signal.projection)
    ) {
      return [];
    }
    return context.actionCandidates
      .filter(
        (candidate) =>
          candidate.actionId === signal.actionId &&
          candidate.semanticActionType === "install.card" &&
          candidate.sourceCardInstanceId === signal.sourceCardInstanceId &&
          candidate.sourceDefinitionId === signal.sourceDefinitionId &&
          candidateTargetIds(candidate).includes(signal.serverId) &&
          scoreProtectionInstallActionMatches(context, candidate, signal),
      )
      .map((candidate) => ({ candidate, stepValue: 1 }));
  }
  if (signal.kind === "score_protection_draw") {
    return context.actionCandidates
      .filter(
        (candidate) =>
          candidate.actionId === signal.actionId &&
          context.input.legalActions.some(
            (action) => action.actionId === candidate.actionId,
          ) &&
          corpDefenseCandidateProjectsCardDraw(candidate),
      )
      .map((candidate) => ({ candidate, stepValue: 1 }));
  }
  if (signal.phase === "fund_rez_reserve") return [];
  if (signal.iceRezReserveSourceSupport) {
    const facts = context.domain as
      | Partial<Pick<CorpCorePlanDomain, "scoreProjects" | "defenseNeeds">>
      | undefined;
    if (
      !facts ||
      !Array.isArray(facts.scoreProjects) ||
      !Array.isArray(facts.defenseNeeds)
    )
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: context.input.side,
        stateVersion: context.input.playerView.stateVersion,
        timingPoint: context.input.playerView.timingPoint,
        legalActionTypes: context.input.legalActions.map((a) => a.type),
        owner: "plan_module",
        removalCondition:
          "Provide actual current Score reserves and Defense needs before materializing finite ICE-rez reserve support.",
      });
    const current = corpIceRezReserveSupportSignals(
      context.input,
      context.actionCandidates,
      facts.scoreProjects,
      facts.defenseNeeds,
    ).find((s) => s.defenseId === signal.defenseId);
    if (
      !current ||
      JSON.stringify(current.iceRezReserveSourceSupport) !==
        JSON.stringify(signal.iceRezReserveSourceSupport)
    )
      return [];
    return context.actionCandidates
      .filter((c) => current.actionIds?.includes(c.actionId))
      .map((candidate) => ({ candidate, stepValue: 1 }));
  }
  if (
    signal.phase === "resolve_trace_boost" ||
    signal.phase === "resolve_rez_subtype" ||
    signal.phase === "resolve_encounter_augmentation" ||
    signal.phase === "resolve_root_to_hq" ||
    signal.phase === "resolve_global_ice_strain" ||
    signal.phase === "resolve_successful_run_grip_shuffle" ||
    signal.phase === "resolve_maintenance_pair_strain_repair" ||
    signal.phase === "resolve_start_subtype_strain_repair" ||
    signal.phase === "resolve_corp_maintenance" ||
    signal.phase === "resolve_ice_reserve"
  ) {
    const current = (
      signal.phase === "resolve_maintenance_pair_strain_repair"
        ? corpMaintenancePairStrainRepairSignal
        : signal.phase === "resolve_trace_boost"
        ? corpTraceStartBoostSignal
        : signal.phase === "resolve_rez_subtype"
          ? corpRezSubtypeChoiceSignal
          : signal.phase === "resolve_start_subtype_strain_repair"
            ? corpStartSubtypeStrainRepairSignal
          : signal.phase === "resolve_successful_run_grip_shuffle"
            ? corpSuccessfulRunGripShuffleSignal
          : signal.phase === "resolve_global_ice_strain"
            ? corpSuccessfulRunIceStrainSignal
            : signal.phase === "resolve_root_to_hq"
              ? corpRootToHqSignal
            : signal.phase === "resolve_corp_maintenance"
              ? corpMaintenanceChoiceSignal
              : signal.phase === "resolve_ice_reserve"
                ? corpIceReserveChoiceSignal
                : corpEncounterAugmentationSignal
    )(context.input, context.actionCandidates);
    if (
      !current ||
      JSON.stringify(current.choiceResolution) !==
        JSON.stringify(signal.choiceResolution)
    )
      return [];
    return context.actionCandidates
      .filter((c) => current.actionIds?.includes(c.actionId))
      .map((candidate) => ({ candidate, stepValue: signal.value }));
  }
  if (signal.phase === "resolve_ice_rez_payment") {
    const current = corpIceRezPaymentChoiceSignal(
      context.input,
      context.actionCandidates,
    );
    if (
      !current ||
      JSON.stringify(current.choiceResolution) !==
        JSON.stringify(signal.choiceResolution)
    )
      return [];
    return context.actionCandidates
      .filter((c) => current.actionIds?.includes(c.actionId))
      .map((candidate) => ({ candidate, stepValue: 1 }));
  }
  if (signal.phase === "recover_exposed_agenda") {
    return context.actionCandidates
      .filter((candidate) => {
        if (signal.actionIds?.includes(candidate.actionId) !== true)
          return false;
        const current = corpArchivesAgendaRelocationSignal(
          context.input,
          candidate,
        );
        return (
          current?.defenseId === signal.defenseId &&
          current.archivesRecovery?.stateVersion ===
            signal.archivesRecovery?.stateVersion &&
          current.archivesRecovery?.sourceCardId ===
            signal.archivesRecovery?.sourceCardId &&
          current.archivesRecovery?.recoveredCardId ===
            signal.archivesRecovery?.recoveredCardId
        );
      })
      .map((candidate) => ({ candidate, stepValue: signal.value }));
  }
  if (signal.phase === "install_ice") {
    const route = signal.installRoute;
    const exactCandidates = exactGenericDefenseInstallCandidates(
      context,
      signal,
    );
    const stagingAssessment = assessFundingOnlyIceStaging({
      input: context.input,
      signal,
      productiveAlternativeExists: genericDefenseProductiveAlternativeExists(
        context,
        signal,
      ),
      fundingAlternativeExists: genericDefenseFundingAlternativeExists(
        context,
        signal,
      ),
    });
    if (
      !route ||
      (route.disposition === "productive" &&
        (!route.projection.funded || !!signal.centralPair?.gap) &&
        genericDefenseFundingAlternativeExists(context, signal)) ||
      (route.disposition !== "productive" && !stagingAssessment.admissible) ||
      !exactInstallProjectionMatchesSignal(context, signal, route.projection)
    ) {
      return [];
    }
    return exactCandidates.map((candidate) => ({ candidate, stepValue: 1 }));
  }
  if (signal.phase === "rez_response" && signal.rezRoute) {
    if (!exactIceRezRouteIsCurrent(context, signal, signal.rezRoute)) {
      return [];
    }
    return context.actionCandidates
      .filter(
        (candidate) =>
          candidate.actionId === signal.rezRoute!.actionId &&
          candidate.semanticActionType === "corp_window.rez" &&
          candidate.sourceCardInstanceId ===
            signal.rezRoute!.sourceCardInstanceId &&
          candidate.sourceDefinitionId === signal.rezRoute!.sourceDefinitionId,
      )
      .map((candidate) => ({ candidate, stepValue: 1 }));
  }
  if (
    (signal.phase === "resolve_install_targets" ||
      signal.phase === "resolve_archives_root_rez" ||
      signal.phase === "resolve_sysop_root_support" ||
      signal.phase === "resolve_multicompile" ||
      signal.phase === "resolve_critical_path" ||
      signal.phase === "resolve_run_redirect" ||
      signal.phase === "resolve_rez_or_trash" ||
      signal.phase === "resolve_temporary_named_ice_rez" ||
      signal.phase === "resolve_program_trash" ||
      signal.phase === "resolve_breaker_counter" ||
      signal.phase === "resolve_subroutine_mode" ||
      signal.phase === "resolve_paid_break_countertrace" ||
      signal.phase === "resolve_marker_order" ||
      signal.phase === "resolve_aardvark_interception" ||
      signal.phase === "resolve_runner_bad_publicity" ||
      signal.phase === "resolve_ice_protection_or_recovery" ||
      signal.phase === "resolve_scored_ice_install" ||
      signal.phase === "resolve_hardware_trash") &&
    signal.choiceResolution
  ) {
    const resolution = signal.choiceResolution;
    return context.actionCandidates
      .filter(
        (candidate) =>
          signal.actionIds?.includes(candidate.actionId) === true &&
          candidate.semanticActionType === "choice.resolve" &&
          context.input.legalActions.some(
            (action) =>
              action.actionId === candidate.actionId &&
              action.side === "corp" &&
              action.type === "resolve_choice" &&
              action.timingPoint === context.input.playerView.timingPoint &&
              action.expiresAtStateVersion ===
                context.input.playerView.stateVersion &&
              action.choiceRequirements?.length === 1 &&
              action.choiceRequirements[0]?.choiceId === resolution.choiceId,
          ),
      )
      .map((candidate) => ({ candidate, stepValue: signal.value }));
  }
  if (signal.phase === "resolve_strength_counter_transfer") {
    return context.actionCandidates
      .filter(
        (candidate) =>
          signal.actionIds?.includes(candidate.actionId) &&
          corpStrengthCounterTransferSignal(context.input, candidate)
            ?.defenseId === signal.defenseId,
      )
      .map((candidate) => ({ candidate, stepValue: signal.value }));
  }
  if (signal.phase === "resolve_post_pass_ice_lifecycle") {
    const routes = context.actionCandidates
      .filter((candidate) => {
        if (signal.actionIds?.includes(candidate.actionId) !== true) {
          return false;
        }
        const action = context.input.legalActions.find(
          (entry) => entry.actionId === candidate.actionId,
        );
        const sourceDefinitionId = signal.sourceDefinitionIds[0];
        const creditCost = action
          ? legalActionResourceCost(action, "credits")
          : undefined;
        const decision = action?.payload?.decision;
        const paymentAmount = action?.payload?.paymentAmount;
        return (
          signal.sourceDefinitionIds.length === 1 &&
          signal.targetIceInstanceId !== undefined &&
          candidate.actionType === "continue_run" &&
          candidate.semanticActionType === "run.continue" &&
          action?.type === "continue_run" &&
          action.side === "corp" &&
          action.expiresAtStateVersion ===
            context.input.playerView.stateVersion &&
          action.source === signal.targetIceInstanceId &&
          action.payload?.corpPostPassIceAbility ===
            "return_passed_ice_to_hq" &&
          typeof action.payload.postPassIceTrashedUnlessReturned ===
            "boolean" &&
          action.payload.sourceDefinitionId === sourceDefinitionId &&
          action.payload.serverId === signal.serverId &&
          ((decision === "pay" &&
            knownNonNegativeInteger(paymentAmount) &&
            paymentAmount > 0 &&
            creditCost === paymentAmount) ||
            (decision === "return_to_hq" &&
              paymentAmount === undefined &&
              creditCost === 0) ||
            (decision === "decline" &&
              paymentAmount === undefined &&
              creditCost === 0))
        );
      })
      .map((candidate) => ({ candidate, stepValue: signal.value }));
    return routes.map(({ candidate }) => ({
      candidate,
      stepValue: corpPostPassIceLifecycleComponent(
        context.input.legalActions.find(
          (action) => action.actionId === candidate.actionId,
        )!,
      )!.value,
    }));
  }
  return context.actionCandidates
    .filter((candidate) => {
      if (
        signal.actionIds !== undefined &&
        !signal.actionIds.includes(candidate.actionId)
      ) {
        return false;
      }
      if (
        signal.sourceDefinitionIds.length > 0 &&
        (candidate.sourceDefinitionId === undefined ||
          !signal.sourceDefinitionIds.includes(candidate.sourceDefinitionId))
      )
        return false;
      if (signal.independentIceComparison) {
        const q = signal.independentIceComparison;
        const actual = currentCorpIceStagingQuote(
          context.input,
          candidate,
          signal.serverId,
        );
        return (
          candidate.sourceCardInstanceId === q.sourceCardInstanceId &&
          candidate.actionId === q.actionId &&
          q.stateVersion === context.input.playerView.stateVersion &&
          !!actual &&
          actual.installCredits === q.installCredits &&
          actual.rezCredits === q.conditionalRezCredits
        );
      }
      if (signal.phase === "purchase_paid_fort_ice_strength") {
        const facts = maintenanceCurrentDomainFacts(context.input, context.domain);
        const current = assessPaidFortIceStrength(
          context.input, candidate, facts.scoreProjects, facts.centralDefenseAllocation,
        )?.signal;
        return current?.defenseId === signal.defenseId && current.value === signal.value;
      }
      if (signal.phase === "repair_ice_counters") {
        const facts = maintenanceCurrentDomainFacts(
          context.input,
          context.domain,
        );
        return (
          iceCounterRepairSignal(
            context.input,
            candidate,
            facts.scoreProjects,
            facts.centralDefenseAllocation,
          )?.defenseId === signal.defenseId
        );
      }
      if (signal.phase === "prepare_maintenance") {
        const facts = maintenanceCurrentDomainFacts(
          context.input,
          context.domain,
        );
        const active = normalMaintenanceSupportSignal(
          context.input,
          candidate,
          facts.scoreProjects,
          facts.centralDefenseAllocation,
        );
        return (
          active?.defenseId === signal.defenseId &&
          active.value === signal.value
        );
      }
      if (signal.phase === "repair_ice_maintenance") {
        const facts = maintenanceCurrentDomainFacts(
          context.input,
          context.domain,
        );
        return (
          iceMaintenanceRepairSignal(
            context.input,
            candidate,
            facts.scoreProjects,
            facts.centralDefenseAllocation,
          )?.defenseId === signal.defenseId
        );
      }
      if (signal.phase === "prepare_access_protection") {
        if (signal.defenseId.startsWith("partition-trash-protection:"))
          return (
            partitionTrashProtectionSignal(context.input, candidate)
              ?.defenseId === signal.defenseId
          );
        if (signal.defenseId.startsWith("innermost-hq-ice-operation:"))
          return (
            innermostHqIceOperationDefenseSignal(context.input, candidate)
              ?.defenseId === signal.defenseId
          );
        const facts = maintenanceCurrentDomainFacts(
          context.input,
          context.domain,
        );
        if (iceReserveProfile(candidate.sourceDefinitionId)) {
          return (
            corpIceReservePreparationSignal(
              context.input,
              candidate,
              facts.scoreProjects,
              facts.centralDefenseAllocation,
            )?.defenseId === signal.defenseId
          );
        }
        if (isStoredAccessLimitSource(candidate.sourceDefinitionId)) {
          const actual = storedAccessLimitPreparationSignal(
            context.input,
            candidate,
            facts.scoreProjects,
            facts.centralDefenseAllocation,
          );
          return (
            actual?.defenseId === signal.defenseId &&
            actual.value === signal.value
          );
        }
        if (isCorpRootToHqSource(candidate.sourceDefinitionId)) {
          const actual = corpRootToHqPreparationSignal(
            context.input,
            candidate,
            facts.scoreProjects,
            facts.centralDefenseAllocation,
          );
          return (
            actual?.defenseId === signal.defenseId &&
            actual.serverId === signal.serverId &&
            actual.sourceCardInstanceId === signal.sourceCardInstanceId &&
            actual.value === signal.value
          );
        }
        const actual = assessMaintenancePreparation(
          context.input,
          candidate,
          facts.scoreProjects,
          facts.centralDefenseAllocation,
          maintenanceReceiverSupports(context.input, facts),
        );
        return (
          actual?.currentHead.status === "admitted" &&
          actual.quote.actionId === candidate.actionId &&
          actual.quote.targetServerId === signal.serverId &&
          candidate.sourceCardInstanceId === signal.sourceCardInstanceId
        );
      }
      if (signal.phase === "install_defense_support")
        return candidate.semanticActionType === "corp.restore_root"
          ? corpArchivesRootRecoverySignal(
              context.input,
              candidate,
              corpDomainIfAvailable(context)?.centralDefenseAllocation,
            )?.defenseId === signal.defenseId
          : candidate.semanticActionType === "install.card" &&
              candidateTargetIds(candidate).includes(signal.serverId);
      if (signal.phase === "recover_defense_card_from_archives")
        return context.input.legalActions.some(
          (a) =>
            a.actionId === candidate.actionId &&
            a.type === "trigger_ability" &&
            a.payload?.installedArchivesRecovery === true &&
            a.side === "corp" &&
            a.expiresAtStateVersion === context.input.playerView.stateVersion,
        );
      if (signal.phase === "draw_for_ice")
        return corpDefenseCandidateProjectsCardDraw(candidate);
      if (signal.phase === "pass_encounter")
        return (
          candidate.semanticActionType === "run.continue" &&
          context.input.playerView.timingPoint === "run.encounter_ice" &&
          context.input.legalActions.some(
            (action) =>
              action.actionId === candidate.actionId &&
              action.side === "corp" &&
              action.source === "game_rule" &&
              action.expiresAtStateVersion ===
                context.input.playerView.stateVersion,
          )
        );
      if (signal.phase==="remove_selective_virus")
        return selectiveVirusRemovalPlan(context.input,candidate)?.defenseId===signal.defenseId;
      if (signal.phase === "prepare_critical_path")
        return corpCriticalPathPreparationSignal(context.input, candidate)?.defenseId === signal.defenseId;
      if (signal.phase === "deploy_multicompile")
        return corpPaidMulticompileSignal(context.input, candidate)?.defenseId === signal.defenseId;
      if (signal.phase === "deploy_sysop_root_support")
        return corpMainSysopRootSupportSignal(context.input, candidate)?.defenseId === signal.defenseId;
      if (signal.phase === "activate_run_defense")
        return (
          candidate.actionType === "activated_card_ability" ||
          candidate.semanticActionType === "card_ability.trigger" ||
          candidate.semanticActionType === "run.end_by_corp" ||
          candidate.semanticActionType === "play.corp_operation"
        );
      return (
        candidate.semanticActionType ===
          (signal.phase === "decline_rez"
            ? "corp_window.decline_rez"
            : "corp_window.rez") &&
        (!signal.targetIceInstanceId ||
          candidate.sourceCardInstanceId === signal.targetIceInstanceId ||
          candidateTargetIds(candidate).includes(signal.targetIceInstanceId))
      );
    })
    .map((candidate) => ({ candidate, stepValue: signal.value }));
}

function exactGenericDefenseInstallCandidates(
  context: PlanSchedulerContext,
  signal: CorpGenericDefenseSignal,
): ActionSemanticCandidate[] {
  const route = signal.installRoute;
  if (
    signal.phase !== "install_ice" ||
    !route ||
    !exactInstallProjectionMatchesSignal(context, signal, route.projection)
  ) {
    return [];
  }
  return context.actionCandidates.filter(
    (candidate) =>
      candidate.actionId === route.projection.actionId &&
      candidate.semanticActionType === "install.card" &&
      candidate.sourceCardInstanceId ===
        route.projection.sourceCardInstanceId &&
      candidate.sourceDefinitionId === route.projection.sourceDefinitionId &&
      candidateTargetIds(candidate).includes(route.projection.targetServerId) &&
      scoreProtectionInstallActionMatches(context, candidate, route.projection),
  );
}

function genericDefenseProductiveAlternativeExists(
  context: PlanSchedulerContext,
  fundingOnlySignal: CorpGenericDefenseSignal,
): boolean {
  const currentDomain = corpDomainIfAvailable(context);
  return (
    currentDomain?.defenseNeeds.some(
      (signal) =>
        signal !== fundingOnlySignal &&
        signal.kind === "generic" &&
        signal.phase === "install_ice" &&
        signal.installRoute?.disposition === "productive" &&
        exactGenericDefenseInstallCandidates(context, signal).length > 0,
    ) === true
  );
}

function genericDefenseFundingAlternativeExists(
  context: PlanSchedulerContext,
  signal: CorpGenericDefenseSignal,
): boolean {
  if (signal.restrictedRezFunding) {
    const provider = corpDomainIfAvailable(context)?.economyNeeds.find(
      (need) =>
        need.kind === "parent_funding" &&
        need.parentNeedId === signal.defenseId &&
        need.parentPlanInstanceId === CORP_DEFENSE_PORTFOLIO_INSTANCE_ID &&
        need.restrictedCreditFunding !== undefined,
    );
    return (
      provider !== undefined && economyCandidates(context, provider).length > 0
    );
  }
  const requirement = genericDefenseFundingRequirement(
    signal,
    context.input.playerView.own.credits,
  );
  if (
    !requirement ||
    !genericDefenseFundingRequirementIsCurrent(context, signal, requirement)
  )
    return false;
  const expectedNeedId = `defense-reserve:${signal.serverId}:${requirement.iceInstanceId}`;
  const need = corpDomainIfAvailable(context)?.economyNeeds.find(
    (candidate) =>
      candidate.kind === "parent_funding" &&
      candidate.needId === expectedNeedId &&
      candidate.parentNeedId === signal.defenseId &&
      candidate.immediateDefenseConversion === true &&
      candidate.gap === requirement.gap &&
      candidate.incrementalDefenseReserve?.targetCredits ===
        requirement.targetCredits &&
      candidate.incrementalDefenseReserve?.serverId === signal.serverId &&
      candidate.incrementalDefenseReserve?.iceInstanceId ===
        requirement.iceInstanceId,
  );
  return (
    need !== undefined &&
    economyCandidates(context, need).some(
      ({ candidate }) =>
        need.actionIds.includes(candidate.actionId) &&
        corpEconomyCandidateHasExecutablePayload(context.input, candidate),
    )
  );
}

function scoreProtectionInstallActionMatches(
  context: PlanSchedulerContext,
  candidate: ActionSemanticCandidate,
  signal:
    | CorpScoreProtectionInstallSignal
    | KnownCorpFundedIceInstallRouteProjection,
): boolean {
  const source = authoritativeDefensePlacementSource(context, candidate);
  if (!source) return false;
  const payload = source.action.payload;
  const targetServerId =
    "serverId" in signal ? signal.serverId : signal.targetServerId;
  return (
    payload?.placement === "ice" &&
    payload.cardId === signal.sourceCardInstanceId &&
    (payload.sourceDefinitionId === undefined ||
      payload.sourceDefinitionId === signal.sourceDefinitionId) &&
    payload.serverId === targetServerId
  );
}

// Keep the owner's order before installation preparation, P3 expansion and
// turn search. Retain the already sorted routes, without a second selection.
type DefenseRoutes = PlanMaterialization["candidates"];
type PlacementOrder = Readonly<{
  basis: "support" | "exact" | "central_pair" | "stronger_entry" | "maintenance";
  ranked: readonly (DefenseRoutes[number] | GenericIceInstallRoute)[];
  selected: DefenseRoutes;
}>;
type DefensePick = Readonly<{
  candidates: DefenseRoutes;
  placement?: PlacementOrder;
}>;

function placementPick(
  basis: PlacementOrder["basis"],
  ranked: PlacementOrder["ranked"],
  candidates: DefenseRoutes,
): DefensePick {
  return { candidates, placement: { basis, ranked, selected: candidates } };
}

type SelectedDefensePortfolioBand =
  | Readonly<{
      kind: "score";
      route: SelectedScoreProtectionRoute;
      eligibleSignals: readonly SelectedScoreProtectionRoute["signal"][];
      decision?: CorpProtectionDecision;
      priorityClass: CorpScorePriorityClass;
      candidates: PlanMaterialization["candidates"];
    }>
  | Readonly<{
      kind: "generic";
      decision?: CorpProtectionDecision;
      eligibleSignals: readonly CorpGenericDefenseSignal[];
      centralOptions?: readonly CentralInstallOption[];
      placement?: PlacementOrder;
      priorityClass: "P2" | "P3" | "P5" | "P6";
      candidates: PlanMaterialization["candidates"];
    }>;

type DefensePortfolioEvaluation = Readonly<{
  signals: readonly CorpDefenseSignal[];
  selectedBand: SelectedDefensePortfolioBand;
  materializedActionIds: ReadonlySet<string>;
}>;

type DefenseEvaluationFrame = {
  domain: PlanSchedulerContext["domain"];
  actionCandidates: PlanSchedulerContext["actionCandidates"];
  legalActions: AiDecisionInput["legalActions"];
  turnKey: string;
  routes: Map<CorpDefenseSignal, PlanMaterialization["candidates"]>;
  portfolios: Map<
    readonly CorpDefenseSignal[],
    Map<CorpCentralDefenseAllocation | undefined, DefensePortfolioEvaluation>
  >;
};

const defenseFrames = Symbol("corp defense planning facts");

function defenseEvaluationFrame(
  context: PlanSchedulerContext,
): DefenseEvaluationFrame {
  // The incomplete discovery domain and each projected decision use their own
  // frame. Executor and parent admission still use the current portfolio.
  const frames = decisionDerivedValue(
    context.input,
    defenseFrames,
    (): DefenseEvaluationFrame[] => [],
  );
  const frame = frames.find(
    (entry) =>
      entry.domain === context.domain &&
      entry.actionCandidates === context.actionCandidates &&
      entry.legalActions === context.input.legalActions &&
      entry.turnKey === context.turnKey,
  );
  if (frame) return frame;
  const next: DefenseEvaluationFrame = {
    domain: context.domain,
    actionCandidates: context.actionCandidates,
    legalActions: context.input.legalActions,
    turnKey: context.turnKey,
    routes: new Map(),
    portfolios: new Map(),
  };
  frames.push(next);
  return next;
}

function evaluateDefensePortfolio(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
  centralAllocation?: CorpCentralDefenseAllocation,
): DefensePortfolioEvaluation {
  const frame = defenseEvaluationFrame(context);
  const proposals = frame.portfolios.get(signals) ?? new Map();
  const existing = proposals.get(centralAllocation);
  if (existing) return existing;
  const valid = validDefenseSignals(signals, context, centralAllocation);
  const proposal = (
    context.domain as
      | import("../../plans/corp-tactical-plan-contracts").CorpPlanDomain
      | undefined
  )?.strategicDefenseId;
  const selectedBand = selectedDefensePortfolioBand(
    context,
    proposal ? valid.filter((s) => s.defenseId === proposal) : valid,
    centralAllocation,
  );
  const evaluation = {
    signals: valid,
    selectedBand,
    materializedActionIds: new Set(
      selectedBand.candidates.map(({ candidate }) => candidate.actionId),
    ),
  };
  proposals.set(centralAllocation, evaluation);
  frame.portfolios.set(signals, proposals);
  return evaluation;
}

export type DefenseInvestment = {
  defenseId: string;
  actionId: string;
  layer?: CorpGenericDefenseSignal;
  staging?: import("../../plans/corp-defense-contracts").CorpIceStagingReview;
};

// Enumerate executable investments before the single portfolio instance
// commits to a parent. Every variant still goes through ordinary discovery,
// assessment, materialization, scheduling and turn search with that parent.
export function strategicDefenseInvestments(
  context: PlanSchedulerContext,
  remoteOnly: boolean,
  review?: import("../../plans/corp-installation-review").InstallationReview,
  cover?: "opening" | "expanded",
  centralDefense = false,
  scoreFort?: "opening" | "reuse" | "project" | { newScoreFortFor: string },
): DefenseInvestment[] {
  const d = domain(context);
  const { signals, selectedBand, materializedActionIds } =
    evaluateDefensePortfolio(
      context,
      d.defenseNeeds,
      d.centralDefenseAllocation,
    );
  const allocation = d.centralDefenseAllocation;
  // A central instruction may hide the prepared score offer. A fresh
  // portfolio also needs its own materialized offer, since only the
  // incumbent's actions have already been passed to turn search.
  const projects: DefenseInvestment[] = [];
  const fresh = typeof scoreFort === "object";
  const project = scoreFort === "project" || fresh;
  if (
    scoreFort &&
    !remoteOnly &&
    allocation?.status === "known" &&
    !engineRandomizedCentralIceInstallNearTie(
      context,
      selectedBand.candidates,
      allocation,
    ) &&
    ((fresh && !["P1", "P2", "P3"].includes(selectedBand.priorityClass)) ||
      (selectedBand.kind === "generic" &&
        (project || selectedBand.candidates.length === 1) &&
        ((project && selectedBand.priorityClass === "P2") ||
          (selectedBand.priorityClass === "P3" &&
            (project || allocation.selectedServerId === "hq")))))
  ) {
    for (const signal of signals) {
      if (
        signal.kind !== "score_protection_install" ||
        signal.delegatedPriorityClass !== "P4" ||
        (fresh &&
          (signal.serverId !== "new_remote" ||
            signal.effect !== "satisfied" ||
            !d.scoreProjects.some(
              (p) =>
                p.projectId === signal.parentProjectId &&
                p.agendaInstanceId === scoreFort.newScoreFortFor,
            ))) ||
        (signal.serverId === "new_remote"
          ? scoreFort === "reuse"
          : !isRemoteServerId(signal.serverId))
      )
        continue;
      const band = selectedDefensePortfolioBand(context, [signal], allocation);
      if (
        band.candidates.some(
          ({ candidate }) => candidate.actionId === signal.actionId,
        )
      )
        projects.push({
          defenseId: signal.defenseId,
          actionId: signal.actionId,
        });
    }
  }
  if (fresh) return projects;
  if (
    centralDefense &&
    !remoteOnly &&
    selectedBand.kind === "generic" &&
    selectedBand.priorityClass === "P3" &&
    selectedBand.candidates.length === 1 &&
    allocation?.status === "known" &&
    allocation.evidence.hq.threat === "material" &&
    allocation.evidence.rd.threat === "material"
  ) {
    // First coverage normally strips pressure from a second layer on
    // the other central. Restore the measured threat only in that
    // branch. Both sides must pass the same funded, exact route gate.
    const routes = fundedCentralInstallRoutes(
      context,
      signals
        .filter(isGenericDefenseSignal)
        .map((s) =>
          (s.serverId === "hq" || s.serverId === "rd") &&
          s.centralPressure === undefined &&
          s.phase === "install_ice"
            ? { ...s, centralPressure: "material" as const }
            : s,
        ),
      allocation,
    );
    const primary = routes.find((r) =>
      materializedActionIds.has(r.candidate.actionId),
    );
    if (!primary || primary.signal.serverId !== allocation.selectedServerId)
      return projects;
    return projects.concat(
      routes.flatMap(({ signal, candidate }) =>
        signal.serverId !== primary.signal.serverId
          ? [
              {
                actionId: candidate.actionId,
                defenseId: signal.defenseId,
                layer: signal,
              },
            ]
          : [],
      ),
    );
  }
  if (
    ["P1", "P2", "P3"].includes(selectedBand.priorityClass) ||
    engineRandomizedCentralIceInstallNearTie(
      context,
      selectedBand.candidates,
      d.centralDefenseAllocation,
    )
  )
    return projects;
  const offers: DefenseInvestment[] = signals.flatMap((s) => {
    if (remoteOnly && !(s.kind === "generic" && s.parentKind === "remote"))
      return [];
    if (s.kind === "generic") {
      if (
        s.urgent ||
        !["install_ice", "install_defense_support"].includes(s.phase) ||
        (s.installRoute?.disposition !== "productive" &&
          !(
            s.parentKind === "remote" &&
            s.immediateInstallSupport &&
            !s.installRoute
          )) ||
        s.iceInstallCostSupportActionId ||
        !["P5", "P6"].includes(corpGenericDefensePriorityClass([s]))
      )
        return [];
    } else if (
      s.kind !== "score_protection_install" ||
      !["P4", "P5", "P6"].includes(s.delegatedPriorityClass)
    )
      return [];
    const band = selectedDefensePortfolioBand(
      context,
      [s],
      d.centralDefenseAllocation,
    );
    return band.candidates.flatMap(({ candidate }) => {
      const actionId = candidate.actionId;
      if (
        !context.input.legalActions.some(
          (a) =>
            a.actionId === actionId &&
            a.type === "install_card" &&
            a.payload?.placement === "ice" &&
            a.payload.serverId === s.serverId,
        ) ||
        (!remoteOnly && materializedActionIds.has(actionId)) ||
        !(s.kind === "generic"
          ? s.actionIds?.includes(actionId)
          : actionId === s.actionId)
      )
        return [];
      return [{ defenseId: s.defenseId, actionId }];
    });
  });
  if (
    review &&
    !remoteOnly &&
    !offers.some((x) => x.actionId === review.action)
  ) {
    const reviewed = reviewIceLayer(context, review);
    if (reviewed)
      offers.push({
        defenseId: reviewed.layer.defenseId,
        actionId: review.action,
        ...reviewed,
      });
  }
  if (cover && !remoteOnly) {
    for (const x of centralCover(context, cover === "expanded"))
      if (
        !materializedActionIds.has(x.actionId) &&
        !offers.some((y) => y.actionId === x.actionId)
      )
        offers.push(x);
  }
  return offers;
}

function exactScoreProtectionParentNeedId(
  context: PlanSchedulerContext,
  signal: Exclude<CorpDefenseSignal, CorpGenericDefenseSignal>,
): string {
  const project = domain(context).scoreProjects.find(
    (candidate) => candidate.projectId === signal.parentProjectId,
  );
  const protectionNeed = project?.protectionNeed;
  if (
    !signal.parentNeedId.trim() ||
    (project !== undefined &&
      (!protectionNeed ||
        protectionNeed.needId !== signal.parentNeedId ||
        protectionNeed.parentProjectId !== project.projectId ||
        protectionNeed.targetServerId !== signal.serverId ||
        signal.delegatedPriorityClass !== corpScorePriorityClass(project) ||
        protectionNeed.observedAtStateVersion !==
          context.input.playerView.stateVersion))
  ) {
    throw new PlanResolutionFailure("invalid_support_graph", {
      side: context.input.side,
      stateVersion: context.input.playerView.stateVersion,
      timingPoint: context.input.playerView.timingPoint,
      legalActionTypes: context.input.legalActions.map((action) => action.type),
      unresolvedActionIds: [signal.actionId],
      owner: "support_graph",
      planInstanceId: CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
      removalCondition:
        "Bind the global defense provider to the exact current protection need of its score parent.",
    });
  }
  return signal.parentNeedId;
}

function selectedRemoteProtectionRoute(
  selectedBand: SelectedDefensePortfolioBand,
): CorpGenericDefenseSignal | undefined {
  if (selectedBand.kind !== "generic" || selectedBand.candidates.length === 0) {
    return undefined;
  }
  const selectedActionIds = new Set(
    selectedBand.candidates.map(({ candidate }) => candidate.actionId),
  );
  const routes = selectedBand.eligibleSignals.filter(
    (signal) =>
      signal.parentKind === "remote" &&
      signal.parentProjectId !== undefined &&
      signal.parentNeedId !== undefined &&
      signal.actionIds?.some((actionId) => selectedActionIds.has(actionId)),
  );
  return routes.length === 1 ? routes[0] : undefined;
}

function exactRemoteProtectionParentNeedId(
  context: PlanSchedulerContext,
  signal: CorpGenericDefenseSignal,
): string {
  const project = domain(context).remoteProjects.find(
    (candidate) => candidate.projectId === signal.parentProjectId,
  );
  const need = project?.need;
  if (
    signal.parentKind !== "remote" ||
    !signal.parentProjectId ||
    !signal.parentNeedId ||
    !need ||
    need.needId !== signal.parentNeedId ||
    need.parentProjectId !== project.projectId ||
    need.targetServerId !== signal.serverId ||
    need.observedAtStateVersion !== context.input.playerView.stateVersion ||
    need.capability !== "improve_remote_protection_path"
  ) {
    throw new PlanResolutionFailure("invalid_support_graph", {
      side: context.input.side,
      stateVersion: context.input.playerView.stateVersion,
      timingPoint: context.input.playerView.timingPoint,
      legalActionTypes: context.input.legalActions.map((action) => action.type),
      unresolvedActionIds: signal.actionIds ?? [],
      owner: "support_graph",
      planInstanceId: CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
      removalCondition:
        "Bind remote-defense support only to the exact current state-bound protection need of the resident scoring-remote parent.",
    });
  }
  return signal.parentNeedId;
}

function defenseResourceGaps(
  selectedBand: SelectedDefensePortfolioBand,
): ResourceGap[] {
  if (selectedBand.kind !== "generic" || selectedBand.candidates.length > 0)
    return [];
  return selectedBand.eligibleSignals.flatMap((signal) => {
    if (signal.restrictedRezFunding)
      return [
        {
          needId: signal.defenseId,
          capability: "fund_corp_install_or_rez",
          minimum: signal.restrictedRezFunding.gap,
          available: 0,
          deadline: "current_turn",
        } satisfies ResourceGap,
      ];
    const requirement = genericDefenseFundingRequirement(signal);
    if (!requirement) return [];
    return [
      {
        needId: signal.defenseId,
        capability: signal.rezReserveNeed ? "fund_corp_rez_reserve" : "credits",
        minimum: requirement.gap,
        available: 0,
        deadline:
          signal.urgent || signal.centralPair ? "current_turn" : "multi_turn",
      } satisfies ResourceGap,
    ];
  });
}

function selectedDefensePortfolioBand(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
  centralAllocation?: CorpCentralDefenseAllocation,
): SelectedDefensePortfolioBand {
  const genericSignals = signals.filter(isGenericDefenseSignal);
  const selectedGenericBand = selectedGenericDefensePortfolioBand(
    context,
    genericSignals,
    centralAllocation,
  );
  const scoreRoutes = selectedScoreProtectionRoutes(context, signals);
  const scoreProtectionRoute = scoreRoutes[0];
  if (scoreProtectionRoute?.signal.kind === "score_protection_draw") {
    const taxSignals = genericSignals.filter(
      (signal) =>
        signal.phase === "install_ice" &&
        signal.installRoute?.progressKind ===
          "scoreline_central_tax_allocation",
    );
    if (taxSignals.length > 0) {
      const withSupport = [
        ...taxSignals,
        ...genericSignals.filter((signal) => {
          const actionId = signal.iceInstallCostSupportActionId;
          return (
            actionId !== undefined &&
            taxSignals.some((install) => install.actionIds?.includes(actionId))
          );
        }),
      ];
      const pick = genericDefensePortfolioCandidates(
        context,
        withSupport,
        centralAllocation,
      );
      if (pick.candidates.length > 0)
        return {
          kind: "generic",
          eligibleSignals: withSupport,
          priorityClass: "P3",
          ...pick,
        };
    }
    // Do not spend a click searching for ICE when the exact, funded
    // reserve route already meets this agenda's access objective.
    if (
      selectedGenericBand.priorityClass !== "P2" &&
      selectedGenericBand.priorityClass !== "P3"
    ) {
      const draw = scoreProtectionRoute.signal;
      const reserves = genericSignals.filter(
        (s) =>
          s.phase === "prepare_access_protection" &&
          reserveMeetsScoreDrawObjective(
            context.input,
            s,
            draw,
            maintenanceCurrentDomainFacts(context.input, context.domain)
              .scoreProjects,
          ),
      );
      if (reserves.length) {
        const pick = genericDefensePortfolioCandidates(
          context,
          reserves,
          centralAllocation,
        );
        if (pick.candidates.length)
          return {
            kind: "generic",
            eligibleSignals: reserves,
            priorityClass: corpGenericDefensePriorityClass(reserves),
            ...pick,
          };
      }
    }
  }
  const genericPriority = selectedGenericBand.priorityClass;
  const genericCandidates = selectedGenericBand.candidates;
  const genericBandAvailable =
    genericCandidates.length > 0 || selectedGenericBand.supportable;
  // Bind the sole portfolio instance only after the plan comparison.
  const decision =
    scoreProtectionRoute && genericBandAvailable
      ? planCorpProtection(
          context,
          scoreProtectionRoute,
          selectedGenericBand,
          centralAllocation,
        )
      : undefined;
  if (
    scoreProtectionRoute &&
    (!genericBandAvailable || decision?.kind === "score")
  ) {
    return {
      kind: "score",
      route: scoreProtectionRoute,
      eligibleSignals: scoreRoutes.map(({ signal }) => signal),
      ...(decision ? { decision } : {}),
      priorityClass: scoreProtectionRoute.signal.delegatedPriorityClass,
      candidates: scoreRoutes.map(({ candidate, signal }, index) => ({
        candidate,
        bindingPreference: scoreRoutes.length - index,
        stepValue:
          signal.kind === "score_protection_install" &&
          signal.effect === "satisfied"
            ? 2
            : 1,
      })),
    };
  }
  const alternatives =
    genericPriority === "P3"
      ? centralInstallAlternatives(selectedGenericBand, centralAllocation)
      : undefined;
  return {
    kind: "generic",
    ...(decision ? { decision } : {}),
    eligibleSignals: selectedGenericBand.eligibleSignals,
    priorityClass: genericPriority,
    candidates: genericCandidates,
    ...(selectedGenericBand.placement ? { placement: selectedGenericBand.placement } : {}),
    ...alternatives,
  };
}

function selectedGenericDefensePortfolioBand(
  context: PlanSchedulerContext,
  signals: readonly CorpGenericDefenseSignal[],
  centralAllocation?: CorpCentralDefenseAllocation,
): Readonly<{
  eligibleSignals: readonly CorpGenericDefenseSignal[];
  priorityClass: "P2" | "P3" | "P5" | "P6";
  candidates: DefenseRoutes;
  placement?: PlacementOrder;
  supportable: boolean;
  centralRoutes: readonly GenericIceInstallRoute[];
}> {
  const windowSignals = urgentDefenseBand(
    context,
    signals.filter(
      (signal) => signal.iceInstallCostSupportActionId === undefined,
    ),
  );
  // Capture funded alternatives before the ordinary single-target policy.
  // The common planner receives these alongside the executable primary route.
  const centralRoutes = fundedCentralInstallRoutes(
    context,
    windowSignals,
    centralAllocation,
  );
  const windowEligibleSignals = planCorpCentralPlacement(
    windowSignals,
    centralAllocation,
    (signal) =>
      defenseCandidates(context, signal).length > 0 ||
      genericDefenseFundingAlternativeExists(context, signal),
  );
  const priorityClasses = ["P2", "P3", "P5", "P6"] as const;
  for (const priorityClass of priorityClasses) {
    const prioritySignals = windowEligibleSignals.filter(
      (signal) => corpGenericDefensePriorityClass([signal]) === priorityClass,
    );
    const urgentPlacementOrReserve = prioritySignals.some(
      (signal) =>
        signal.urgent &&
        (signal.phase === "fund_rez_reserve" ||
          ((signal.phase === "install_ice" ||
            signal.phase === "install_defense_support") &&
            defenseCandidates(context, signal).length > 0)),
    );
    // Relocation complements the portfolio; it never consumes the action of
    // an already executable urgent installation or its exact reserve funding.
    const eligiblePrioritySignals = urgentPlacementOrReserve
      ? prioritySignals.filter(
          (signal) => signal.phase !== "recover_exposed_agenda",
        )
      : prioritySignals;
    if (prioritySignals.length === 0) continue;
    const prioritySignalsWithSupport = [
      ...eligiblePrioritySignals,
      ...signals.filter(
        (signal) =>
          signal.iceInstallCostSupportActionId !== undefined &&
          eligiblePrioritySignals.some((install) =>
            install.actionIds?.includes(signal.iceInstallCostSupportActionId!),
          ),
      ),
    ];
    const pick = genericDefensePortfolioCandidates(
      context,
      prioritySignalsWithSupport,
      centralAllocation,
    );
    const supportable = genericDefenseBandHasExactFundingSupport(
      context,
      eligiblePrioritySignals,
    );
    if (pick.candidates.length > 0 || supportable) {
      return {
        eligibleSignals: prioritySignalsWithSupport,
        priorityClass,
        ...pick,
        supportable,
        centralRoutes,
      };
    }
  }
  const priorityClass = corpGenericDefensePriorityClass(windowEligibleSignals);
  return {
    eligibleSignals: windowEligibleSignals.filter(
      (signal) => corpGenericDefensePriorityClass([signal]) === priorityClass,
    ),
    priorityClass,
    candidates: [],
    supportable: false,
    centralRoutes: [],
  };
}

export function corpDefensePlanningSignals(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): readonly CorpDefenseSignal[] {
  return corpDefensePlanningPortfolio(context, signals, allocation).signals;
}

export function corpDefensePlanningPortfolio(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
) {
  const { selectedBand, materializedActionIds } = evaluateDefensePortfolio(
    context,
    signals,
    allocation,
  );
  const planningSignals =
    selectedBand.kind === "score"
      ? selectedBand.eligibleSignals
      : selectedBand.eligibleSignals.filter(
          (signal) =>
            defenseCandidates(context, signal).some(({ candidate }) =>
              materializedActionIds.has(candidate.actionId),
            ) || genericDefenseFundingAlternativeExists(context, signal),
        );
  return {
    signals: planningSignals,
    band: selectedBand,
    actions: materializedActionIds,
  };
}

function genericDefenseBandHasExactFundingSupport(
  context: PlanSchedulerContext,
  signals: readonly CorpGenericDefenseSignal[],
): boolean {
  return signals.some((signal) =>
    genericDefenseFundingAlternativeExists(context, signal),
  );
}

function genericDefensePortfolioCandidates(
  context: PlanSchedulerContext,
  eligibleSignals: readonly CorpGenericDefenseSignal[],
  centralAllocation?: CorpCentralDefenseAllocation,
): DefensePick {
  const pick = genericDefensePortfolioWithoutInstallPreparation(
    context,
    eligibleSignals.filter(
      (signal) => signal.iceInstallCostSupportActionId === undefined,
    ),
    centralAllocation,
  );
  if (
    !eligibleSignals.some((signal) => signal.iceInstallCostSupportActionId) ||
    engineRandomizedCentralIceInstallNearTie(
      context,
      pick.candidates,
      centralAllocation,
    )
  )
    return pick;
  return {
    ...pick,
    candidates: prepareSelectedCorpIceInstallation(context, pick.candidates, eligibleSignals),
  };
}

function genericDefensePortfolioWithoutInstallPreparation(
  context: PlanSchedulerContext,
  eligibleSignals: readonly CorpGenericDefenseSignal[],
  centralAllocation?: CorpCentralDefenseAllocation,
): DefensePick {
  const targetChoiceSignals = eligibleSignals.filter(
    (signal) =>
      signal.phase === "resolve_install_targets" ||
      signal.phase === "resolve_rez_or_trash" ||
      signal.phase === "resolve_temporary_named_ice_rez",
  );
  if (targetChoiceSignals.length > 0) {
    return { candidates: selectedDirectDefenseRoute(context, targetChoiceSignals) };
  }
  const urgentRezSignals = eligibleSignals.filter(
    (signal) => signal.urgent && !isDefensePlacementPhase(signal.phase),
  );
  if (urgentRezSignals.length > 0) {
    const urgentRezCandidates = selectedDirectDefenseRoute(
      context,
      urgentRezSignals,
    );
    if (urgentRezCandidates.length > 0) return { candidates: urgentRezCandidates };
  }
  if (eligibleSignals.some((signal) => signal.urgent)) {
    return selectedExactGenericDefenseRoutes(
      context,
      eligibleSignals,
      centralAllocation,
    );
  }
  const lockedInstallSequenceSignals = eligibleSignals.filter(
    (signal) => signal.immediateInstallSupport === true,
  );
  if (lockedInstallSequenceSignals.length > 0) {
    const rezHeads = lockedInstallSequenceSignals.filter(
      (signal) => signal.phase === "rez_response",
    );
    if (rezHeads.length > 0) {
      return { candidates: selectedDirectDefenseRoute(context, rezHeads) };
    }
    return selectedExactGenericDefenseRoutes(
      context,
      lockedInstallSequenceSignals,
      centralAllocation,
    );
  }

  const allocatedPlacements = selectedExactGenericDefenseRoutes(
    context,
    eligibleSignals.filter((signal) => isDefensePlacementPhase(signal.phase)),
    centralAllocation,
  );
  const rezCandidates = selectedDirectDefenseRoute(
    context,
    eligibleSignals.filter((signal) => !isDefensePlacementPhase(signal.phase)),
  );
  // A funded support action already in hand precedes a speculative ICE
  // draw in the same discretionary band. Retain all urgent routes above.
  if (
    allocatedPlacements.candidates.length &&
    eligibleSignals
      .filter((s) => !isDefensePlacementPhase(s.phase))
      .every((s) => s.phase === "draw_for_ice") &&
    eligibleSignals.some(
      (s) =>
        s.phase === "prepare_maintenance" &&
        allocatedPlacements.candidates.some((p) =>
          s.actionIds?.includes(p.candidate.actionId),
        ),
    )
  )
    return allocatedPlacements;
  return rezCandidates.length > 0 ? { candidates: rezCandidates } : allocatedPlacements;
}

function selectedDirectDefenseRoute(
  context: PlanSchedulerContext,
  signals: readonly CorpGenericDefenseSignal[],
): PlanMaterialization["candidates"] {
  const exactRezRoutes = signals
    .filter(
      (
        signal,
      ): signal is CorpGenericDefenseSignal & {
        rezRoute: CorpExactIceRezRouteProjection;
      } => signal.phase === "rez_response" && signal.rezRoute !== undefined,
    )
    .flatMap((signal) =>
      defenseCandidates(context, signal).map((route) => ({
        ...route,
        projection: signal.rezRoute,
      })),
    )
    .sort((left, right) => compareExactIceRezRoutes(context, left, right));
  const terminalStealBlock = signals.find(
    (signal) => signal.blocksCurrentTerminalSteal === true,
  );
  if (
    terminalStealBlock &&
    exactRezRoutes[0]?.projection.effect !== "satisfied"
  ) {
    const taxRez = defenseCandidates(context, terminalStealBlock);
    if (taxRez.length > 0) return taxRez;
  }
  if (exactRezRoutes[0]) {
    const access = signals.find(
      (s) =>
        s.phase === "decline_rez" &&
        s.rezWindowVerdict === "productive" &&
        s.serverId === exactRezRoutes[0]!.projection.targetServerId,
    );
    if (!access) {
      const ice = exactRezRoutes[0].projection;
      const preparation = signals
        .filter(
          (s) =>
            s.phase === "rez_response" &&
            s.rezWindowVerdict === "productive" &&
            !s.rezRoute,
        )
        .flatMap((s) => defenseCandidates(context, s))
        .filter((r) =>
          prepareDiscount(context.input, ice, r.candidate.actionId),
        );
      if (preparation.length === 1) return preparation;
    }
    return [
      ...(access ? defenseCandidates(context, access) : []),
      {
        candidate: exactRezRoutes[0].candidate,
        stepValue: exactRezRoutes[0].stepValue,
      },
    ];
  }
  return dedupeDefenseCandidates(context, signals)
    .sort(
      (left, right) =>
        right.stepValue - left.stepValue ||
        (corpDefenseCandidateProjectsCardDraw(left.candidate) &&
        corpDefenseCandidateProjectsCardDraw(right.candidate)
          ? compareDefenseDrawRoutes(left, right)
          : 0) ||
        technicalCompare(left.candidate.actionId, right.candidate.actionId),
    )
    .slice(0, 1);
}

function compareExactIceRezRoutes(
  context: PlanSchedulerContext,
  left: {
    candidate: ActionSemanticCandidate;
    projection: CorpExactIceRezRouteProjection;
  },
  right: {
    candidate: ActionSemanticCandidate;
    projection: CorpExactIceRezRouteProjection;
  },
): number {
  if (left.projection.effect !== right.projection.effect) {
    return left.projection.effect === "satisfied" ? -1 : 1;
  }
  const probabilityComparison =
    left.projection.after && right.projection.after
      ? compareExactProbabilities(
          left.projection.after.runnerAccessSuccessProbability,
          right.projection.after.runnerAccessSuccessProbability,
        )
      : undefined;
  if (probabilityComparison !== undefined && probabilityComparison !== 0) {
    return probabilityComparison;
  }
  // Compare lifetime only for the same exact current ICE and target. Public
  // remaining Runner clicks bound a possible repeat-run investment horizon;
  // this valuation does not certify that those future runs will occur.
  const sameIce =
    probabilityComparison === 0 &&
    left.projection.sourceCardInstanceId ===
      right.projection.sourceCardInstanceId &&
    left.projection.targetServerId === right.projection.targetServerId;
  if (
    left.projection.sourceCardInstanceId ===
      right.projection.sourceCardInstanceId &&
    left.projection.targetServerId === right.projection.targetServerId &&
    (probabilityComparison === 0 || probabilityComparison === undefined)
  ) {
    const leftAdditional =
      left.projection.iceRezPayment?.quote.derezDiscount !== undefined;
    const rightAdditional =
      right.projection.iceRezPayment?.quote.derezDiscount !== undefined;
    // An already admitted cash route retains the active donor and operational
    // source. The optional state-cost route fills a real funding/reserve gap;
    // a smaller credit figure alone does not make those state costs free.
    if (leftAdditional !== rightAdditional)
      return Number(leftAdditional) - Number(rightAdditional);
  }
  const recurringCost = (route: typeof left) => {
    const action = context.input.legalActions.find(
      (a) => a.actionId === route.candidate.actionId,
    );
    if (
      !action ||
      action.expiresAtStateVersion !== context.input.playerView.stateVersion
    ) {
      throw new PlanResolutionFailure("step_target_mismatch", {
        side: context.input.side,
        stateVersion: context.input.playerView.stateVersion,
        timingPoint: context.input.playerView.timingPoint,
        legalActionTypes: context.input.legalActions.map((a) => a.type),
        owner: "plan_module",
        removalCondition:
          "Bind the exact current ICE rez route before valuing its paid lifetime.",
      });
    }
    const activations =
      sameIce && action.payload?.temporaryDerezAfterRun === true
        ? 1 + Math.max(0, context.input.playerView.opponent.clicks)
        : 1;
    return route.projection.totalRezCredits * activations;
  };
  return (
    (left.projection.stateCostOpportunity?.exposureLoss ?? 0) -
      (right.projection.stateCostOpportunity?.exposureLoss ?? 0) ||
    recurringCost(left) - recurringCost(right) ||
    left.projection.totalRezCredits - right.projection.totalRezCredits ||
    technicalCompare(left.candidate.actionId, right.candidate.actionId)
  );
}

function exactGenericIceRoutes(
  context: PlanSchedulerContext,
  signals: readonly CorpGenericDefenseSignal[],
): GenericIceInstallRoute[] {
  return signals
    .filter(
      (
        signal,
      ): signal is CorpGenericDefenseSignal & {
        phase: "install_ice";
        installRoute: {
          disposition: "productive" | "funding_only";
          projection: KnownCorpFundedIceInstallRouteProjection;
        };
      } =>
        signal.phase === "install_ice" &&
        (signal.installRoute?.disposition === "productive" ||
          signal.installRoute?.disposition === "funding_only"),
    )
    .flatMap((signal) =>
      defenseCandidates(context, signal).map((route) => ({
        ...route,
        signal,
        projection: signal.installRoute.projection,
        urgency: genericDefenseRouteUrgencyRank(signal),
      })),
    );
}

export type CentralInstallOption = Readonly<{
  actionId: string;
  defenseId: string;
  ice: string;
  fort: string;
  installClicks: number;
  installCredits: number;
  rezCredits: number;
  scoreReserveCredits: number;
  hardClickReserve: number;
  preferredFort: boolean;
  preferredIce: boolean;
  previousSelection: "preferred" | "other_central" | "other_ice";
}>;

function fundedCentralInstallRoutes(
  context: PlanSchedulerContext,
  signals: readonly CorpGenericDefenseSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): GenericIceInstallRoute[] {
  const { own } = context.input.playerView;
  if (
    context.input.playerView.timingPoint !== "corp_action.main" ||
    allocation?.status !== "known" ||
    allocation.canonicalNearTieCandidateServerIds.length ||
    allocation.hqHold.status !== "ineligible" ||
    own.installRezOnlyCredits ||
    [allocation.evidence.hq, allocation.evidence.rd].some(
      (e) => e.threat === "acute" || e.threat === "terminal",
    )
  )
    return [];
  return exactGenericIceRoutes(
    context,
    signals.filter(
      (s) =>
        (s.serverId === "hq" || s.serverId === "rd") &&
        s.centralPressure === "material" &&
        !s.urgent &&
        !s.parentKind &&
        !s.immediateInstallSupport &&
        !s.iceInstallCostSupportActionId &&
        s.installRoute?.disposition === "productive" &&
        s.installRoute.projection.effect === "satisfied" &&
        s.installRoute.projection.funded &&
        s.installRoute.projection.preservesReserves &&
        !s.installRoute.projection.after.rezSearchIncomplete &&
        s.installRoute.projection.after.totalSelectedAgendaPointCost === 0 &&
        s.installRoute.projection.after.protection
          .runnerAccessSuccessProbability.numerator === 0,
    ),
  )
    .filter(
      ({ projection: p }) =>
        p.creditsAfterDefense ===
          own.credits - p.installCredits - p.after.totalSelectedRezCost &&
        p.clicksAfterDefense === own.clicks - p.installClicks &&
        p.selectedRezCosts.some(
          (cost) => cost.iceInstanceId === p.sourceCardInstanceId,
        ),
    )
    .sort(compareGenericExactInstallRoutes);
}

function centralInstallAlternatives(
  band: ReturnType<typeof selectedGenericDefensePortfolioBand>,
  allocation: CorpCentralDefenseAllocation | undefined,
) {
  const { candidates, eligibleSignals, centralRoutes: routes } = band;
  if (allocation?.status !== "known" || candidates.length !== 1)
    return undefined;
  const primary = routes.find(
    (r) => r.candidate.actionId === candidates[0]!.candidate.actionId,
  );
  if (
    !primary ||
    primary.signal.serverId !== allocation.selectedServerId ||
    !routes.some((r) => r.candidate.actionId !== primary.candidate.actionId)
  )
    return undefined;
  const ordered = [primary, ...routes.filter((r) => r !== primary)];
  const centralOptions: CentralInstallOption[] = ordered.map(
    ({ signal, projection }) => ({
      actionId: projection.actionId,
      defenseId: signal.defenseId,
      ice: projection.sourceCardInstanceId,
      fort: signal.serverId,
      installClicks: projection.installClicks,
      installCredits: projection.installCredits,
      rezCredits: projection.after.totalSelectedRezCost,
      scoreReserveCredits: projection.after.totalScoreReserveCredits,
      hardClickReserve: projection.after.hardClickReserve,
      preferredFort: signal.serverId === allocation.selectedServerId,
      preferredIce:
        routes.find((r) => r.signal.serverId === signal.serverId)?.signal ===
        signal,
      previousSelection:
        signal === primary.signal
          ? "preferred"
          : signal.serverId === allocation.selectedServerId
            ? "other_ice"
            : "other_central",
    }),
  );
  return {
    eligibleSignals: [
      ...new Set([...eligibleSignals, ...ordered.map(({ signal }) => signal)]),
    ],
    candidates: ordered.map(({ candidate, stepValue }) => ({
      candidate,
      stepValue,
    })),
    centralOptions,
  };
}

function selectedExactGenericDefenseRoutes(
  context: PlanSchedulerContext,
  signals: readonly CorpGenericDefenseSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): DefensePick {
  const exactIceRoutes = exactGenericIceRoutes(context, signals);
  const supportRoutes = dedupeDefenseCandidates(
    context,
    signals.filter(
      (signal) =>
        signal.phase === "install_defense_support" ||
        signal.phase === "deploy_sysop_root_support" ||
        signal.phase === "deploy_multicompile" ||
        signal.phase === "prepare_critical_path" ||
        signal.phase === "prepare_access_protection" ||
        signal.phase === "repair_ice_counters" ||
        signal.phase === "prepare_maintenance" ||
        signal.phase === "repair_ice_maintenance",
    ),
  );
  if (exactIceRoutes.length === 0) {
    supportRoutes.sort(
      (left, right) =>
        right.stepValue - left.stepValue ||
        technicalCompare(left.candidate.actionId, right.candidate.actionId),
    );
    return supportRoutes.length
      ? placementPick("support", supportRoutes, supportRoutes.slice(0, 1))
      : { candidates: supportRoutes };
  }
  const centralServerForRoute = (
    route: (typeof exactIceRoutes)[number],
  ): "hq" | "rd" | undefined =>
    route.projection.targetServerId === "hq" ||
    route.projection.targetServerId === "rd"
      ? route.projection.targetServerId
      : undefined;
  const hqRoutes = exactIceRoutes.filter(
    (route) => centralServerForRoute(route) === "hq",
  );
  const rdRoutes = exactIceRoutes.filter(
    (route) => centralServerForRoute(route) === "rd",
  );
  const boundedUnknownAllocationCentralRoutes = exactIceRoutes.filter(
    (route) =>
      centralServerForRoute(route) !== undefined &&
      (route.signal.installRoute?.progressKind ===
        "score_material_capacity_release" ||
        route.signal.installRoute?.progressKind ===
          "agenda_capacity_defense_conversion" ||
        route.signal.installRoute?.progressKind ===
          "funded_structured_central_defense"),
  );
  let eligibleRoutes = exactIceRoutes;
  if (hqRoutes.length > 0 || rdRoutes.length > 0) {
    if (
      allocation?.status !== "known" &&
      hqRoutes.length > 0 &&
      rdRoutes.length > 0
    ) {
      eligibleRoutes = [
        ...exactIceRoutes.filter(
          (route) => centralServerForRoute(route) === undefined,
        ),
        ...boundedUnknownAllocationCentralRoutes,
      ];
    } else if (
      allocation?.status === "known" &&
      allocation.canonicalNearTieCandidateServerIds.length !== 2
    ) {
      const selectedCentralRoutes =
        allocation.selectedServerId === "hq" ? hqRoutes : rdRoutes;
      const fallbackCentralRoutes =
        allocation.selectedServerId === "hq" ? rdRoutes : hqRoutes;
      const fallbackServerId =
        allocation.selectedServerId === "hq" ? "rd" : "hq";
      const selectedPressure =
        allocation.evidence[allocation.selectedServerId].threat;
      const allocationLocked =
        (selectedPressure === "acute" || selectedPressure === "terminal") &&
        selectedCentralAccessRiskRemains(context, allocation);
      const fallbackServer = context.input.playerView.servers.find(
        (server) => server.id === fallbackServerId,
      );
      const knownCorpHandOverflow =
        Number.isSafeInteger(context.input.playerView.own.gripOrHq.length) &&
        Number.isSafeInteger(context.input.playerView.own.maxHandSize) &&
        context.input.playerView.own.gripOrHq.length >
          context.input.playerView.own.maxHandSize;
      const fallbackHasIndependentValue =
        fallbackServer?.ice.length === 0 ||
        allocation.evidence[fallbackServerId].threat !== "none" ||
        knownCorpHandOverflow;
      // Central risk ordering cannot bind Defense to an unavailable route
      // while an independently quoted terminal closure is executable now.
      // Keep the allocated route first when it actually has a legal head.
      const independentTerminalClosures = fallbackCentralRoutes.filter(
        (route) => isFundedTerminalClosure(route.signal),
      );
      const allocatedClosure = selectedCentralRoutes.some((route) =>
        isFundedTerminalClosure(route.signal),
      );
      const allocatedCentralRoutes =
        independentTerminalClosures.length > 0 && !allocatedClosure
          ? independentTerminalClosures
          : selectedCentralRoutes.length > 0
            ? selectedCentralRoutes
            : !allocationLocked && fallbackHasIndependentValue
              ? fallbackCentralRoutes
              : [];
      // The allocation orders HQ against R&D. It must not remove an exact
      // route for Archives or another independently assessed server.
      eligibleRoutes = [
        ...exactIceRoutes.filter(
          (route) =>
            centralServerForRoute(route) === undefined &&
            (!allocationLocked ||
              route.signal.urgent ||
              isVisibleAgendaExposureDefense(route.signal)),
        ),
        ...allocatedCentralRoutes,
      ];
    }
  }
  const sorted = [...eligibleRoutes].sort(compareGenericExactInstallRoutes);
  const selected =
    strongerTerminalEntryProtection(context.input, sorted[0], exactIceRoutes) ??
    sorted[0];
  if (
    selected === sorted[0] &&
    selected &&
    centralServerForRoute(selected) !== undefined &&
    allocation?.status === "known" &&
    allocation.canonicalNearTieCandidateServerIds.length === 2
  ) {
    const hq = sorted.find((route) => centralServerForRoute(route) === "hq");
    const rd = sorted.find((route) => centralServerForRoute(route) === "rd");
    if (
      hq &&
      rd &&
      compareGenericExactInstallOutcome(hq, rd) === 0 &&
      knownExactInstallRouteCreditCost(hq.projection) ===
        knownExactInstallRouteCreditCost(rd.projection) &&
      hq.projection.after.totalSelectedAgendaPointCost ===
        rd.projection.after.totalSelectedAgendaPointCost
    )
      return placementPick("central_pair", sorted, [hq, rd].map(({ candidate, stepValue }) => ({
        candidate,
        stepValue,
      })));
  }
  // Compare a funded restoration on the same fort before discarding every
  // support route. Preserve concrete denial, urgent routes and central ties.
  if (
    selected &&
    !selected.signal.urgent &&
    !selected.signal.immediateInstallSupport
  ) {
    const access =
      selected.projection.after.protection.runnerAccessSuccessProbability;
    if (access.numerator === access.denominator) {
      const repair = supportRoutes
        .filter(
          (route) =>
            route.stepValue > selected.stepValue &&
            signals.some(
              (s) =>
                s.phase === "repair_ice_maintenance" &&
                s.serverId === selected.projection.targetServerId &&
                genericDefenseRouteUrgencyRank(s) >= selected.urgency &&
                s.actionIds?.includes(route.candidate.actionId),
            ),
        )
        .sort(
          (a, b) =>
            b.stepValue - a.stepValue ||
            technicalCompare(a.candidate.actionId, b.candidate.actionId),
        )[0];
      if (repair) return placementPick("maintenance", sorted, [repair]);
    }
  }
  return selected
    ? placementPick(selected === sorted[0] ? "exact" : "stronger_entry", sorted,
        [{ candidate: selected.candidate, stepValue: selected.stepValue }])
    : { candidates: supportRoutes };
}

type GenericIceInstallRoute = {
  candidate: ActionSemanticCandidate;
  signal: CorpGenericDefenseSignal;
  projection: KnownCorpFundedIceInstallRouteProjection;
  urgency: number;
  stepValue: number;
};

function strongerTerminalEntryProtection(
  input: AiDecisionInput,
  primary: GenericIceInstallRoute | undefined,
  routes: readonly GenericIceInstallRoute[],
): GenericIceInstallRoute | undefined {
  if (
    !primary ||
    primary.signal.centralPressure !== "terminal" ||
    primary.projection.before.knowledge !== "known"
  )
    return undefined;

  const primaryEntry = primary.projection.targetServerId;
  const entries = readCorpTerminalEntrances(input, primaryEntry);
  if (entries.length < 2) return undefined;

  const protection = new Map<string, TerminalEntryProtection>();
  for (const entry of entries) {
    const before =
      entry.id === primaryEntry
        ? primary.projection.before
        : (routes.find(
            (route) =>
              route.projection.targetServerId === entry.id &&
              route.projection.before.knowledge === "known",
          )?.projection.before ?? assessGlobalDefenseEntrance(input, entry));
    if (before.knowledge !== "known") return undefined;
    protection.set(entry.id, {
      access: before.protection,
      rezCredits: before.totalSelectedRezCost,
      rezAgendaPoints: before.totalSelectedAgendaPointCost,
    });
  }

  const alternatives = routes
    .filter(
      ({ signal, projection }) =>
        protection.has(projection.targetServerId) &&
        signal.installRoute?.disposition === "productive" &&
        signal.installRoute.progressKind === "engine_certified_access" &&
        signal.installRoute.rezFundingGap === 0 &&
        projection.preservesReserves &&
        projection.selectedRezCosts.some(
          (cost) => cost.iceInstanceId === projection.sourceCardInstanceId,
        ),
    )
    .sort(compareGenericExactInstallRoutes);
  const installation = (route: GenericIceInstallRoute) => ({
    route,
    serverId: route.projection.targetServerId,
    access: route.projection.after.protection,
    creditsAfterDefense: route.projection.creditsAfterDefense,
    agendaPointsAfterDefense: route.projection.after.agendaPointsAfterDefense,
    scoreReserveCredits: route.projection.after.totalScoreReserveCredits,
  });
  return strongerFundedTerminalEntry(
    protection,
    installation(primary),
    alternatives.filter((route) => route !== primary).map(installation),
  )?.route;
}

function selectedCentralAccessRiskRemains(
  context: PlanSchedulerContext,
  allocation: Extract<CorpCentralDefenseAllocation, { status: "known" }>,
): boolean {
  const server = context.input.playerView.servers.find(
    (candidate) => candidate.id === allocation.selectedServerId,
  );
  if (!server) return true;
  const assessment = assessBestFundedCorpScoreProtection({
    serverIce: server.ice,
    runnerRig: context.input.playerView.opponent.rig ?? [],
    runnerSetAside: context.input.playerView.specialZones?.setAside ?? [],
    ...(context.input.playerView.opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: context.input.playerView.opponent.memoryUsed }
      : {}),
    ...(context.input.playerView.opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: context.input.playerView.opponent.memoryLimit }
      : {}),
    runnerCredits: context.input.playerView.opponent.credits,
    targetServerId: allocation.selectedServerId,
    observedAtStateVersion: context.input.playerView.stateVersion,
    availableCorpCredits: context.input.playerView.own.credits,
    availableCorpClicks: context.input.playerView.own.clicks,
    availableCorpAgendaPoints: context.input.playerView.own.agendaPoints,
    scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
    maximumRunnerAccessSuccessProbability: {
      numerator: 0,
      denominator: 1,
    },
  });
  if (assessment.knowledge === "unknown") return true;
  return (
    compareExactProbabilities(
      assessment.protection.runnerAccessSuccessProbability,
      { numerator: 0, denominator: 1 },
    ) !== 0
  );
}

function compareGenericExactInstallRoutes(
  left: GenericIceInstallRoute,
  right: GenericIceInstallRoute,
): number {
  return (
    right.urgency - left.urgency ||
    compareGenericExactInstallOutcome(left, right) ||
    knownExactInstallRouteCreditCost(left.projection) -
      knownExactInstallRouteCreditCost(right.projection) ||
    Number(isRemoteServerId(left.signal.serverId)) -
      Number(isRemoteServerId(right.signal.serverId)) ||
    technicalCompare(left.candidate.actionId, right.candidate.actionId)
  );
}

function compareGenericExactInstallOutcome(
  left: GenericIceInstallRoute,
  right: GenericIceInstallRoute,
): number {
  if (
    left.signal.installRoute?.disposition !==
    right.signal.installRoute?.disposition
  ) {
    return left.signal.installRoute?.disposition === "productive" ? -1 : 1;
  }
  const fundingComparison =
    Number(right.projection.funded) - Number(left.projection.funded);
  if (fundingComparison !== 0) return fundingComparison;
  const effectRank = { satisfied: 0, progress: 1, no_progress: 2 };
  const effectComparison =
    effectRank[left.projection.effect] - effectRank[right.projection.effect];
  if (effectComparison !== 0) return effectComparison;
  const probabilityComparison = compareExactProbabilities(
    left.projection.after.protection.runnerAccessSuccessProbability,
    right.projection.after.protection.runnerAccessSuccessProbability,
  );
  if (probabilityComparison !== undefined && probabilityComparison !== 0) {
    return probabilityComparison;
  }
  return (
    left.projection.after.protection.runnerCreditsRemainingOnBestAccessPath -
    right.projection.after.protection.runnerCreditsRemainingOnBestAccessPath
  );
}

function genericDefenseRouteUrgencyRank(
  signal: CorpGenericDefenseSignal,
): number {
  if (isVisibleAgendaExposureDefense(signal)) return 600;
  if (signal.centralPressure === "terminal") return 500;
  if (signal.centralPressure === "acute") return 400;
  if (signal.urgent) return 300;
  if (signal.centralPressure === "material") return 200;
  return 0;
}

function isVisibleAgendaExposureDefense(
  signal: CorpGenericDefenseSignal,
): boolean {
  return signal.visibleAgendaExposureDefense === true;
}

export function corpDefensePortfolioHasExecutableRoute(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
  centralAllocation?: CorpCentralDefenseAllocation,
): boolean {
  return (
    evaluateDefensePortfolio(context, signals, centralAllocation).selectedBand
      .candidates.length > 0
  );
}

function selectedScoreProtectionRoutes(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
): SelectedScoreProtectionRoute[] {
  const scoreSignals = signals.filter(
    (
      signal,
    ): signal is
      | CorpScoreProtectionInstallSignal
      | CorpScoreProtectionStagingInstallSignal
      | CorpTerminalProtectionInstallSignal
      | CorpScoreProtectionDrawSignal =>
      isTerminalProtectionInstallSignal(signal) ||
      isScoreProtectionInstallSignal(signal) ||
      isScoreProtectionStagingInstallSignal(signal) ||
      isScoreProtectionDrawSignal(signal),
  );
  const byParent = new Map<string, typeof scoreSignals>();
  for (const signal of scoreSignals) {
    const group = byParent.get(signal.parentProjectId);
    if (group) group.push(signal);
    else byParent.set(signal.parentProjectId, [signal]);
  }
  function bind<S extends SelectedScoreProtectionRoute["signal"]>(signal: S) {
    return defenseCandidates(context, signal).map(({ candidate }) => ({
      signal,
      candidate,
    }));
  }
  const parentRoutes: SelectedScoreProtectionRoute[][] = [];
  for (const parentSignals of byParent.values()) {
    const terminal = parentSignals
      .filter(isTerminalProtectionInstallSignal)
      .flatMap(bind)[0];
    if (terminal) {
      parentRoutes.push([terminal]);
      continue;
    }
    const direct = parentSignals
      .filter(isScoreProtectionInstallSignal)
      .flatMap(bind)
      .sort(compareScoreProtectionInstallRoutes);
    if (direct.length) {
      parentRoutes.push(direct);
      continue;
    }
    // Discovery has already ordered staging by the complete install and rez price.
    const staging = parentSignals
      .filter(isScoreProtectionStagingInstallSignal)
      .flatMap(bind);
    if (staging.length) {
      parentRoutes.push(staging);
      continue;
    }
    const draw = parentSignals
      .filter(isScoreProtectionDrawSignal)
      .flatMap(bind)
      .sort(compareDefenseDrawRoutes)[0];
    if (draw) parentRoutes.push([draw]);
  }
  const routes = parentRoutes.sort(
    (left, right) =>
      PLAN_PRIORITY_RANK[left[0]!.signal.delegatedPriorityClass] -
        PLAN_PRIORITY_RANK[right[0]!.signal.delegatedPriorityClass] ||
      technicalCompare(
        left[0]!.signal.parentProjectId,
        right[0]!.signal.parentProjectId,
      ),
  )[0];
  const primary = routes?.[0]?.signal;
  if (!routes || !primary) return [];
  return routes.filter(
    ({ signal }) =>
      signal.parentNeedId === primary.parentNeedId &&
      signal.serverId === primary.serverId &&
      signal.delegatedPriorityClass === primary.delegatedPriorityClass,
  );
}

function compareDefenseDrawRoutes(
  left: { candidate: ActionSemanticCandidate },
  right: { candidate: ActionSemanticCandidate },
): number {
  const leftProjection = exactScoreProtectionDrawProjection(left.candidate);
  const rightProjection = exactScoreProtectionDrawProjection(right.candidate);
  if (leftProjection && rightProjection) {
    const densityComparison =
      rightProjection.cardsDrawn * leftProjection.clickCost -
      leftProjection.cardsDrawn * rightProjection.clickCost;
    if (densityComparison !== 0) return densityComparison;
    const cardsDrawnComparison =
      rightProjection.cardsDrawn - leftProjection.cardsDrawn;
    if (cardsDrawnComparison !== 0) return cardsDrawnComparison;
    const creditCostComparison =
      leftProjection.creditCost - rightProjection.creditCost;
    if (creditCostComparison !== 0) return creditCostComparison;
    const handDeltaComparison =
      leftProjection.netHandDelta - rightProjection.netHandDelta;
    if (handDeltaComparison !== 0) return handDeltaComparison;
  } else if (leftProjection || rightProjection) {
    return leftProjection ? -1 : 1;
  }
  return technicalCompare(left.candidate.actionId, right.candidate.actionId);
}

function exactScoreProtectionDrawProjection(
  candidate: ActionSemanticCandidate,
):
  | {
      cardsDrawn: number;
      clickCost: number;
      creditCost: number;
      netHandDelta: number;
    }
  | undefined {
  if (
    candidate.semanticActionType === "draw.card" &&
    candidate.sourceKind === "basic_action"
  ) {
    return { cardsDrawn: 1, clickCost: 1, creditCost: 0, netHandDelta: 1 };
  }
  const cardsDrawn = candidate.economyProjection?.cardsDrawn;
  const clickCost = candidate.costProfile.clickCost;
  const creditCost = candidate.costProfile.creditCost;
  const netHandDelta = candidate.economyProjection?.netHandDelta;
  return Number.isSafeInteger(cardsDrawn) &&
    (cardsDrawn ?? 0) > 0 &&
    Number.isSafeInteger(clickCost) &&
    (clickCost ?? 0) > 0 &&
    Number.isSafeInteger(creditCost) &&
    (creditCost ?? -1) >= 0 &&
    Number.isSafeInteger(netHandDelta)
    ? {
        cardsDrawn: cardsDrawn!,
        clickCost: clickCost!,
        creditCost: creditCost!,
        netHandDelta: netHandDelta!,
      }
    : undefined;
}

function compareScoreProtectionInstallRoutes(
  left: SelectedScoreProtectionRoute & {
    signal: CorpScoreProtectionInstallSignal;
  },
  right: SelectedScoreProtectionRoute & {
    signal: CorpScoreProtectionInstallSignal;
  },
): number {
  const leftProjection = left.signal.projection;
  const rightProjection = right.signal.projection;
  if (leftProjection.effect !== rightProjection.effect) {
    return leftProjection.effect === "satisfied" ? -1 : 1;
  }
  const probabilityComparison = compareExactProbabilities(
    leftProjection.after.protection.runnerAccessSuccessProbability,
    rightProjection.after.protection.runnerAccessSuccessProbability,
  );
  if (probabilityComparison !== undefined && probabilityComparison !== 0) {
    return probabilityComparison;
  }
  const runnerCreditTaxComparison =
    leftProjection.after.protection.runnerCreditsRemainingOnBestAccessPath -
    rightProjection.after.protection.runnerCreditsRemainingOnBestAccessPath;
  if (runnerCreditTaxComparison !== 0) return runnerCreditTaxComparison;
  const costDifference =
    left.signal.totalInstallAndRezCredits -
    right.signal.totalInstallAndRezCredits;
  if (costDifference !== 0) return costDifference;
  return technicalCompare(left.candidate.actionId, right.candidate.actionId);
}

export type CorpDefenseActionDisposition = {
  actionId: string;
  classification?: "explicitly_nonproductive" | "assessment_unknown";
  evidenceCode: string;
};

export type CorpDefensePlacementDisposition = CorpDefenseActionDisposition;

export function corpDefenseMaterializedActionIds(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
  centralAllocation?: CorpCentralDefenseAllocation,
): ReadonlySet<string> {
  return evaluateDefensePortfolio(context, signals, centralAllocation)
    .materializedActionIds;
}

export function corpDefenseActionDispositions(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
  centralAllocation?: CorpCentralDefenseAllocation,
): CorpDefenseActionDisposition[] {
  const {
    signals: validSignals,
    selectedBand,
    materializedActionIds,
  } = evaluateDefensePortfolio(context, signals, centralAllocation);
  const materializedRoutes = selectedBand.candidates;
  const eligibleSignals =
    selectedBand.kind === "generic" ? selectedBand.eligibleSignals : [];
  const scoreProtectionSignals = validSignals.filter(
    (
      signal,
    ): signal is
      | CorpScoreProtectionInstallSignal
      | CorpScoreProtectionStagingInstallSignal
      | CorpTerminalProtectionInstallSignal
      | CorpScoreProtectionDrawSignal => signal.kind !== "generic",
  );
  const selectedAllocation = materializedRoutes
    .flatMap((route) =>
      validSignals
        .filter((signal) =>
          defenseCandidates(context, signal).some(
            (candidate) =>
              candidate.candidate.actionId === route.candidate.actionId,
          ),
        )
        .map((signal) => ({ route, signal })),
    )
    .sort(
      (left, right) =>
        right.route.stepValue - left.route.stepValue ||
        defenseSignalOrderingValue(right.signal) -
          defenseSignalOrderingValue(left.signal) ||
        technicalCompare(left.signal.defenseId, right.signal.defenseId) ||
        technicalCompare(
          left.route.candidate.actionId,
          right.route.candidate.actionId,
        ),
    )[0];
  const placementSignals = validSignals
    .filter(isGenericDefenseSignal)
    .filter((signal) => isDefensePlacementPhase(signal.phase));
  const byActionId = new Map<string, CorpDefenseActionDisposition>();
  for (const candidate of context.actionCandidates) {
    const sourceAction = context.input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    const strength = assessPaidFortIceStrength(
      context.input,
      candidate,
      corpDomainIfAvailable(context)?.scoreProjects ?? [],
      centralAllocation,
    );
    if (strength && !strength.signal) {
      byActionId.set(candidate.actionId, {
        actionId: candidate.actionId,
        evidenceCode: strength.evidenceCode,
      });
      continue;
    }
    const repairFacts = context.domain as
      | { scoreProjects?: readonly CorpScoreProjectSignal[] }
      | undefined;
    if (
      candidate.actionType === "repair_card" &&
      isCorpRootToHqSource(candidate.sourceDefinitionId)
    ) {
      const facts = maintenanceCurrentDomainFacts(
        context.input,
        context.domain,
      );
      const disposition = corpRootToHqRepairDisposition(
        context.input,
        candidate,
        facts.scoreProjects,
        centralAllocation,
      );
      if (disposition) {
        byActionId.set(candidate.actionId, {
          actionId: candidate.actionId,
          ...disposition,
        });
        continue;
      }
    }
    const maintenanceRepair = assessIceMaintenanceRepair(
      context.input,
      candidate,
      repairFacts?.scoreProjects,
      centralAllocation,
    );
    if (maintenanceRepair && !maintenanceRepair.signal) {
      byActionId.set(candidate.actionId, {
        actionId: candidate.actionId,
        evidenceCode: maintenanceRepair.evidenceCode,
      });
      continue;
    }
    const repair = assessIceCounterRepair(
      context.input,
      candidate,
      repairFacts?.scoreProjects,
      centralAllocation,
    );
    if (repair && !repair.signal) {
      byActionId.set(candidate.actionId, {
        actionId: candidate.actionId,
        evidenceCode: repair.evidenceCode,
      });
      continue;
    }
    const quotedSource =
      sourceAction && validateCorpIceRezReservePreparation(sourceAction);
    const sourceServer = context.input.playerView.servers.find((s) =>
      s.root.some((c) => c.instanceId === candidate.sourceCardInstanceId),
    );
    const reservePreparation =
      (quotedSource || sourceServer) &&
      corpIceRezReservePreparationAssessment(
        context.input,
        candidate,
        quotedSource?.sourceServerId ?? sourceServer!.id,
      );
    if (
      quotedSource?.context === "install_then_rez" &&
      !validSignals.some(
        (s) =>
          s.kind === "generic" &&
          s.iceRezReserveSourceSupport &&
          s.actionIds?.includes(candidate.actionId),
      )
    ) {
      byActionId.set(candidate.actionId, {
        actionId: candidate.actionId,
        evidenceCode:
          "corp_ice_rez_reserve_install_has_no_bound_current_defense_need_future_unknown",
      });
      continue;
    }
    if (reservePreparation?.productive === false) {
      byActionId.set(candidate.actionId, {
        actionId: candidate.actionId,
        evidenceCode: reservePreparation.evidenceCode,
      });
      continue;
    }
    const emptyRezTargetEvidence =
      corpIceRezSupportEmptyTargetDispositionEvidence(context.input, candidate);
    if (emptyRezTargetEvidence) {
      byActionId.set(candidate.actionId, {
        actionId: candidate.actionId,
        evidenceCode: emptyRezTargetEvidence,
      });
      continue;
    }
    if (materializedActionIds.has(candidate.actionId)) {
      continue;
    }
    if (isSharedCorpSupportBasicAction(candidate)) {
      continue;
    }
    const rejectedScoreProtectionSignal = scoreProtectionSignals.find(
      (signal) =>
        defenseCandidates(context, signal).some(
          (route) => route.candidate.actionId === candidate.actionId,
        ),
    );
    if (rejectedScoreProtectionSignal && selectedAllocation) {
      byActionId.set(candidate.actionId, {
        actionId: candidate.actionId,
        evidenceCode: `corp_score_protection_route_rejected:${rejectedScoreProtectionSignal.parentProjectId}:selected:${selectedAllocation.route.candidate.actionId}`,
      });
      continue;
    }
    if (candidate.semanticActionType !== "install.card") {
      const matchingSignals = validSignals
        .filter(isGenericDefenseSignal)
        .filter((signal) =>
          defenseCandidates(context, signal).some(
            (route) => route.candidate.actionId === candidate.actionId,
          ),
        )
        .sort(
          (left, right) =>
            Number(right.urgent) - Number(left.urgent) ||
            right.value - left.value ||
            technicalCompare(left.defenseId, right.defenseId),
        );
      if (matchingSignals.length === 0 || !selectedAllocation) continue;
      const rejectedSignal = matchingSignals[0]!;
      const remainsInPriorityBand = matchingSignals.some((signal) =>
        eligibleSignals.includes(signal),
      );
      byActionId.set(candidate.actionId, {
        actionId: candidate.actionId,
        evidenceCode: `${
          remainsInPriorityBand
            ? "corp_defense_global_allocation_rejected"
            : "corp_defense_global_priority_band_rejected"
        }:${rejectedSignal.serverId}:${rejectedSignal.defenseId}:selected:${selectedAllocation.signal.serverId}:${selectedAllocation.signal.defenseId}:${selectedAllocation.route.candidate.actionId}`,
      });
      continue;
    }
    const fundingOnlyInstall = placementSignals.find(
      (signal) =>
        signal.phase === "install_ice" &&
        (signal.installRoute?.disposition === "funding_only" ||
          (signal.installRoute?.disposition === "productive" &&
            (!signal.installRoute.projection.funded ||
              !!signal.centralPair?.gap) &&
            genericDefenseFundingAlternativeExists(context, signal))) &&
        signal.installRoute.projection.actionId === candidate.actionId,
    );
    if (fundingOnlyInstall) {
      byActionId.set(candidate.actionId, {
        actionId: candidate.actionId,
        evidenceCode: `corp_defense_exact_route_requires_parent_funding:${fundingOnlyInstall.serverId}:${fundingOnlyInstall.defenseId}`,
      });
      continue;
    }
    const matchingPlacements = placementSignals
      .filter(
        (signal) =>
          (signal.phase === "install_ice" &&
            signal.installRoute?.projection.actionId === candidate.actionId) ||
          (signal.phase !== "install_ice" &&
            defenseCandidates(context, signal).some(
              (route) => route.candidate.actionId === candidate.actionId,
            )),
      )
      .sort(
        (left, right) =>
          defenseSignalOrderingValue(right) -
            defenseSignalOrderingValue(left) ||
          technicalCompare(left.serverId, right.serverId),
      );
    if (matchingPlacements.length === 0) continue;
    const selected = matchingPlacements[0]!;
    byActionId.set(candidate.actionId, {
      actionId: candidate.actionId,
      evidenceCode: selectedAllocation
        ? `corp_defense_global_allocation_rejected:${selected.serverId}:${selected.defenseId}:reason:${defenseAlternativeSelectionReason(selected, selectedAllocation.signal)}:selected:${selectedAllocation.signal.serverId}:${selectedAllocation.signal.defenseId}:${selectedAllocation.route.candidate.actionId}`
        : `corp_defense_global_allocation_rejected:${selected.serverId}:${selected.defenseId}:reason:no_executable_selected_route:${candidate.actionId}`,
    });
  }
  return [...byActionId.values()];
}

function defenseAlternativeSelectionReason(
  rejected: CorpGenericDefenseSignal,
  selected: CorpDefenseSignal,
): string {
  if (selected.kind !== "generic") return "bound_score_protection_priority";
  const selectedPriority =
    PLAN_PRIORITY_RANK[corpGenericDefensePriorityClass([selected])];
  const rejectedPriority =
    PLAN_PRIORITY_RANK[corpGenericDefensePriorityClass([rejected])];
  if (selectedPriority < rejectedPriority) return "higher_priority_band";
  const urgencyDifference =
    genericDefenseRouteUrgencyRank(selected) -
    genericDefenseRouteUrgencyRank(rejected);
  if (urgencyDifference > 0) return "higher_state_bound_urgency";
  const selectedProjection =
    selected.phase === "install_ice"
      ? selected.installRoute?.projection
      : undefined;
  const rejectedProjection =
    rejected.phase === "install_ice"
      ? rejected.installRoute?.projection
      : undefined;
  if (selectedProjection && rejectedProjection) {
    if (selectedProjection.effect !== rejectedProjection.effect) {
      return "greater_exact_need_reduction";
    }
    const probabilityComparison = compareExactProbabilities(
      selectedProjection.after.protection.runnerAccessSuccessProbability,
      rejectedProjection.after.protection.runnerAccessSuccessProbability,
    );
    if (probabilityComparison !== undefined && probabilityComparison < 0) {
      return "lower_engine_quoted_access_probability";
    }
    if (
      selectedProjection.after.protection
        .runnerCreditsRemainingOnBestAccessPath <
      rejectedProjection.after.protection.runnerCreditsRemainingOnBestAccessPath
    ) {
      return "higher_engine_quoted_run_credit_tax";
    }
    if (
      knownExactInstallRouteCreditCost(selectedProjection) <
      knownExactInstallRouteCreditCost(rejectedProjection)
    ) {
      return "lower_exact_install_and_rez_cost";
    }
  }
  if (selected.value > rejected.value)
    return "higher_state_bound_defense_value";
  return "equal_state_bound_value_canonical_order";
}

export function corpDefensePlacementDispositions(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
  centralAllocation?: CorpCentralDefenseAllocation,
): CorpDefensePlacementDisposition[] {
  return corpDefenseActionDispositions(context, signals, centralAllocation);
}

function isSharedCorpSupportBasicAction(
  candidate: ActionSemanticCandidate,
): boolean {
  return (
    candidate.sourceKind === "basic_action" &&
    (candidate.semanticActionType === "draw.card" ||
      candidate.semanticActionType === "economy.gain_credit")
  );
}

function dedupeDefenseCandidates(
  context: PlanSchedulerContext,
  signals: readonly CorpDefenseSignal[],
): PlanMaterialization["candidates"] {
  const byActionId = new Map<
    string,
    PlanMaterialization["candidates"][number]
  >();
  for (const signal of signals) {
    for (const candidate of defenseCandidates(context, signal)) {
      const previous = byActionId.get(candidate.candidate.actionId);
      if (!previous || candidate.stepValue > previous.stepValue) {
        byActionId.set(candidate.candidate.actionId, candidate);
      }
    }
  }
  return [...byActionId.values()];
}

function authoritativeDefensePlacementSource(
  context: PlanSchedulerContext,
  candidate: ActionSemanticCandidate,
):
  | {
      action: AiDecisionInput["legalActions"][number];
      sourceCardInstanceId: string;
    }
  | undefined {
  const sourceCardInstanceId = candidate.sourceCardInstanceId;
  if (!sourceCardInstanceId || candidate.sourceKind !== "card") {
    return undefined;
  }
  const action = context.input.legalActions.find(
    (candidateAction) => candidateAction.actionId === candidate.actionId,
  );
  if (!action || action.source !== sourceCardInstanceId) {
    return undefined;
  }
  if (
    typeof action.payload?.cardId === "string" &&
    action.payload.cardId !== sourceCardInstanceId
  ) {
    return undefined;
  }
  if (
    candidate.sourceDefinitionId !== undefined &&
    typeof action.payload?.sourceDefinitionId === "number" &&
    action.payload.sourceDefinitionId !== candidate.sourceDefinitionId
  ) {
    return undefined;
  }
  return { action, sourceCardInstanceId };
}

function defenseSignalOrderingValue(signal: CorpDefenseSignal): number {
  if (signal.kind === "generic") return signal.value;
  if (signal.kind === "score_protection_install") {
    return signal.effect === "satisfied" ? 2 : 1;
  }
  if (signal.kind === "score_protection_staging_install") return 1;
  return 0;
}

function defensePortfolioAssessmentValue(
  context: PlanSchedulerContext,
  selectedBand: SelectedDefensePortfolioBand,
): number {
  if (selectedBand.kind === "score") {
    return selectedBand.route.signal.kind === "score_protection_install" &&
      selectedBand.route.signal.effect === "satisfied"
      ? 2
      : 1;
  }
  const selectedCandidate = selectedBand.candidates[0];
  if (!selectedCandidate) return 0;
  const selectedSignal = selectedBand.eligibleSignals.find((signal) =>
    defenseCandidates(context, signal).some(
      ({ candidate }) =>
        candidate.actionId === selectedCandidate.candidate.actionId,
    ),
  );
  if (selectedSignal?.phase === "install_ice") {
    return selectedSignal.installRoute?.projection.effect === "satisfied"
      ? 2
      : 1;
  }
  return Math.max(1, selectedCandidate.stepValue);
}

function dedupeRouteCandidates(
  candidates: PlanMaterialization["candidates"],
): PlanMaterialization["candidates"] {
  const byActionId = new Map<
    string,
    PlanMaterialization["candidates"][number]
  >();
  for (const candidate of candidates) {
    const previous = byActionId.get(candidate.candidate.actionId);
    if (!previous || candidate.stepValue > previous.stepValue) {
      byActionId.set(candidate.candidate.actionId, candidate);
    }
  }
  return [...byActionId.values()];
}

function urgentDefenseBand(
  context: PlanSchedulerContext,
  signals: readonly CorpGenericDefenseSignal[],
): readonly CorpGenericDefenseSignal[] {
  const exactWindowSignals = exactRezWindowAlternatives(signals);
  const urgentWindowSignals = exactWindowSignals.filter(
    (signal) =>
      signal.urgent &&
      (signal.phase === "rez_response" ||
        signal.phase === "decline_rez" ||
        signal.phase === "activate_run_defense" ||
        signal.phase === "pass_encounter" ||
        signal.phase === "resolve_post_pass_ice_lifecycle" ||
        signal.phase === "resolve_strength_counter_transfer") &&
      defenseCandidates(context, signal).length > 0,
  );
  if (urgentWindowSignals.length > 0) return urgentWindowSignals;
  return exactWindowSignals;
}

function exactRezWindowAlternatives(
  signals: readonly CorpGenericDefenseSignal[],
): readonly CorpGenericDefenseSignal[] {
  const productiveRezExists = signals.some(
    (signal) =>
      signal.phase === "rez_response" &&
      signal.rezWindowVerdict === "productive",
  );
  return signals.filter((signal) => {
    if (
      signal.phase === "rez_response" &&
      signal.rezWindowVerdict === "nonproductive"
    ) {
      return false;
    }
    if (
      signal.phase === "decline_rez" &&
      productiveRezExists &&
      signal.rezWindowVerdict !== "productive"
    ) {
      return false;
    }
    return true;
  });
}

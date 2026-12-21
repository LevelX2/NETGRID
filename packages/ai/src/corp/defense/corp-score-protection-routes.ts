import { visibleCorpIceDefenseProfile } from "../../runtime/semantic-runtime-corp-effective-defense";
import { isRemoteServerId } from "@netgrid/shared";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import { type AiDecisionInput, type LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import {
  corpEconomyActionIsOwned,
  corpEconomyCandidateHasExecutablePayload,
  immediateCorpLiquidCreditGain,
} from "../economy/economy-routes";
import {
  corpImmediateOperationEconomyConversions,
  corpVisibleCardEconomyWithdrawals,
} from "../economy/economy-signals";
import { corpHandDuplicateCount } from "../hand-management/hand-inventory-facts";
import { corpScorePriorityClass } from "../score/corp-score-priority";
import { corpScoreHorizonCertificationIsCurrent } from "../score/score-project-signals";
import {
  corpScoreProjectNeedsProtectionMaturity,
  corpScoreProtectionIsSatisfied,
  corpScoreRemainingAdvancementClicks,
} from "../score/score-protection-needs";
import { type CorpDefenseSignal } from "../../plans/corp-defense-contracts";
import {
  corpIceInstallDefenseProfile,
  corpIceInstallHasCurrentCompleteRezQuote,
  corpIceInstallPositionEffect,
  corpSpendConsumesKnownCentralRezReserve,
  knownInstallRouteHasUsefulEffectBlockedByFunding,
} from "./corp-defense-domain-signals";
import type { CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";
import { type CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  projectCorpFundedIceInstallRoute,
  type CorpFundedIceInstallRouteProjection,
  type CorpFundedRemoteAccessRiskNeed,
  type KnownCorpFundedIceInstallRouteProjection,
} from "../../runtime/corp-funded-score-protection";
import { assessCorpScoreRushRisk } from "../../runtime/corp-score-rush-risk";
import { finiteNonNegativeIntegerOrResolutionFailure } from "../../runtime/exact-action-cost-facts";
import { visibleOwnCardByInstanceId } from "../../runtime/runner-action-source-facts";
import { candidateIsVisibleCorpIceInstall } from "../../runtime/visible-action-facts";
import { readPostInstallFortRunQuote } from "./post-install-fort-run-quote";
import { readPostInstallSourceRezBranches } from "./post-install-source-rez-branches";
type CorpProductiveScoreProtectionInstallRoute = Readonly<{
  project: CorpScoreProjectSignal;
  candidate: ActionSemanticCandidate;
  projection: KnownCorpFundedIceInstallRouteProjection & {
    effect: "progress" | "satisfied";
  };
}>;

function isProductiveKnownScoreProtectionInstallProjection(
  projection: CorpFundedIceInstallRouteProjection,
): projection is KnownCorpFundedIceInstallRouteProjection & {
  effect: "progress" | "satisfied";
} {
  return (
    projection.knowledge === "known" &&
    (projection.effect === "progress" || projection.effect === "satisfied")
  );
}

type CorpScoreProtectionInstallRouteScan = Readonly<{
  productiveRoutes: readonly CorpProductiveScoreProtectionInstallRoute[];
  boundedInstallPreparations: readonly Readonly<{
    actionId: string;
    sourceCardInstanceId: string;
    targetServerId: string;
    stateVersion: number;
    concealedRig: boolean;
  }>[];
  fundingGap?: number;
  directInstallRouteState:
    | Readonly<{
        knowledge: "known";
        disposition: "productive" | "effect_missing" | "funding_only";
      }>
    | Readonly<{ knowledge: "unknown" }>;
}>;

export function corpScoreProtectionInstallRouteScan(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  project: CorpScoreProjectSignal,
  observe?: (
    project: CorpScoreProjectSignal,
    p: CorpFundedIceInstallRouteProjection,
  ) => void,
): CorpScoreProtectionInstallRouteScan {
  const need = project.protectionNeed;
  if (
    !need ||
    corpScoreHorizonCertificationIsCurrent(input, project) ||
    (corpScoreProtectionIsSatisfied(input, project) &&
      !corpScoreProjectNeedsProtectionMaturity(project))
  ) {
    return {
      productiveRoutes: [],
      boundedInstallPreparations: [],
      directInstallRouteState: {
        knowledge: "known",
        disposition: "effect_missing",
      },
    };
  }
  if (need.baseline.knowledge === "unknown") {
    return {
      productiveRoutes: [],
      boundedInstallPreparations: [],
      directInstallRouteState: { knowledge: "unknown" },
    };
  }
  const currentServer =
    need.targetServerId === "new_remote"
      ? undefined
      : input.playerView.servers.find(
          (server) => server.id === need.targetServerId,
        );
  if (need.targetServerId !== "new_remote" && !currentServer) {
    throw new PlanResolutionFailure("step_target_mismatch", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "plan_module",
      removalCondition: `Bind score protection route ${need.needId} to its visible target server.`,
    });
  }
  const evaluatedRoutes = candidates.flatMap((candidate) => {
    if (!candidateIsVisibleCorpIceInstall(input, candidate)) return [];
    const action = input.legalActions.find(
      (legalAction) => legalAction.actionId === candidate.actionId,
    );
    if (
      !actionMatchesCurrentDecision(input, action) ||
      action.payload?.serverId !== need.targetServerId
    )
      return [];
    const projectedInstallCredits = finiteNonNegativeIntegerOrResolutionFailure(
      input,
      candidate.costProfile.creditCost,
      `Provide exact ICE-install credits for ${candidate.actionId}.`,
    );
    const projectedInstallClicks = finiteNonNegativeIntegerOrResolutionFailure(
      input,
      candidate.costProfile.clickCost,
      `Provide exact ICE-install clicks for ${candidate.actionId}.`,
    );
    const source = action.source
      ? visibleOwnCardByInstanceId(input, action.source)
      : undefined;
    // A current after-install board can certify bounded installation staging
    // without certifying any composition of future rez branches. Keep this
    // admission separate from the complete funded-protection route below.
    const snapshotBinding = source
      ? {
          action,
          source,
          currentIce: currentServer?.ice ?? [],
          targetServerId: need.targetServerId,
          stateVersion: input.playerView.stateVersion,
        }
      : undefined;
    const installSnapshot = snapshotBinding
      ? action.payload?.postInstallRezQuoteCostKind === "variable"
        ? readPostInstallSourceRezBranches({
            ...snapshotBinding,
            availableCreditsAfterInstall:
              input.playerView.own.credits - projectedInstallCredits,
          })
        : readPostInstallFortRunQuote(snapshotBinding)
      : undefined;
    // A concealed rig invalidates the run forecast. A first, paid layer
    // can still create an empty scoring site and release one slot in HQ.
    const concealedRig =
      need.targetServerId === "new_remote" &&
      installSnapshot?.status === "unknown" &&
      installSnapshot.reason === "post_install_fort_quote_incomplete" &&
      installSnapshot.engineReason === "hidden_background_source" &&
      action.payload?.postInstallRezQuoteCostKind === "fixed" &&
      action.payload.postInstallRezQuoteMandatoryAgendaPointCost === 0 &&
      action.payload.postInstallRezQuoteMandatoryAdditionalCostKind ===
        undefined &&
      action.payload.postInstallRezQuoteDomain === "single_source_rez";
    const boundedInstallPreparation =
      source && (installSnapshot?.status === "known" || concealedRig)
        ? {
            concealedRig,
            actionId: action.actionId,
            sourceCardInstanceId: source.instanceId,
            targetServerId: need.targetServerId,
            stateVersion: input.playerView.stateVersion,
          }
        : undefined;
    const projection = projectCorpFundedIceInstallRoute({
      need,
      action,
      currentStateVersion: input.playerView.stateVersion,
      currentCorpCredits: input.playerView.own.credits,
      currentCorpClicks: input.playerView.own.clicks,
      currentCorpAgendaPoints: input.playerView.own.agendaPoints,
      visibleCorpHand: input.playerView.own.gripOrHq,
      ...(currentServer ? { currentServer } : {}),
      runnerRig: input.playerView.opponent.rig ?? [],
      runnerSetAside: input.playerView.specialZones?.setAside ?? [],
      ...(input.playerView.opponent.memoryUsed !== undefined
        ? { runnerMemoryUsed: input.playerView.opponent.memoryUsed }
        : {}),
      ...(input.playerView.opponent.memoryLimit !== undefined
        ? { runnerMemoryLimit: input.playerView.opponent.memoryLimit }
        : {}),
      runnerCredits: input.playerView.opponent.credits,
      runnerRunOnlyCredits:
        input.playerView.runnerNextRunBadPublicityCredits ?? 0,
      ...(input.playerView.activeSide === "corp" &&
      input.playerView.phase !== "run"
        ? {
            runnerCreditPoolHorizon: "next_runner_turn" as const,
            runnerPublicPreparedBreakers:
              visibleRunnerHeapBreakerPreparations(input),
          }
        : {}),
      ...(input.playerView.activeSide === "corp" &&
      input.playerView.runnerNextTurnCreditClicks !== undefined
        ? {
            runnerPreparationCreditClicks:
              visibleRunnerNextTurnPreparationCreditGain(
                input.playerView.opponent.rig ?? [],
                input.playerView.runnerNextTurnCreditClicks,
              ),
          }
        : {}),
      projectedInstallCredits,
      projectedInstallClicks,
    });
    observe?.(project, projection);
    return [
      {
        candidate,
        projection,
        boundedInstallPreparation,
      },
    ];
  });
  const anyUnknown = evaluatedRoutes.some(
    ({ projection }) => projection.knowledge === "unknown",
  );
  const exactFundingGaps = evaluatedRoutes.flatMap(({ projection }) => {
    if (
      projection.knowledge !== "known" ||
      !knownInstallRouteHasUsefulEffectBlockedByFunding(projection)
    ) {
      return [];
    }
    const gap = projection.after.minimumAdditionalCreditsToSatisfy;
    return typeof gap === "number" && Number.isSafeInteger(gap) && gap > 0
      ? [gap]
      : [];
  });
  const productiveRoutes: CorpProductiveScoreProtectionInstallRoute[] =
    evaluatedRoutes.flatMap(({ candidate, projection }) => {
      if (!isProductiveKnownScoreProtectionInstallProjection(projection)) {
        return [];
      }
      return [
        {
          project,
          candidate,
          projection,
        },
      ];
    });
  return {
    productiveRoutes,
    boundedInstallPreparations: evaluatedRoutes.flatMap(
      ({ boundedInstallPreparation }) =>
        boundedInstallPreparation ? [boundedInstallPreparation] : [],
    ),
    ...(exactFundingGaps.length > 0
      ? { fundingGap: Math.min(...exactFundingGaps) }
      : {}),
    directInstallRouteState: anyUnknown
      ? { knowledge: "unknown" }
      : {
          knowledge: "known",
          disposition:
            productiveRoutes.length > 0
              ? "productive"
              : need.baseline.protection.protectsScore ||
                  evaluatedRoutes.some(({ projection }) =>
                    knownInstallRouteHasUsefulEffectBlockedByFunding(
                      projection,
                    ),
                  )
                ? "funding_only"
                : "effect_missing",
        },
  };
}

export function corpScoreProtectionStagingInstallSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  project: CorpScoreProjectSignal,
  scan: CorpScoreProtectionInstallRouteScan,
  allCandidates: readonly ActionSemanticCandidate[],
  centralAllocation: CorpCorePlanDomain["centralDefenseAllocation"],
):
  | Extract<CorpDefenseSignal, { kind: "score_protection_staging_install" }>
  | undefined {
  const need = project.protectionNeed;
  const serverId = project.serverId;
  const existingRemote =
    isRemoteServerId(serverId) === true
      ? input.playerView.servers.find((server) => server.id === serverId)
      : undefined;
  const boundedStagingLayerLimitReached =
    (existingRemote !== undefined && existingRemote.ice.length >= 2) ||
    (serverId === "new_remote" &&
      input.playerView.servers.some(
        (server) =>
          isRemoteServerId(server.id) &&
          server.root.length === 0 &&
          server.ice.length >= 2,
      ));
  if (
    !need ||
    !serverId ||
    (serverId !== "new_remote" && !isRemoteServerId(serverId)) ||
    (serverId !== "new_remote" && existingRemote === undefined) ||
    // Productive routes were already admitted by the exact route scan. This
    // backstop may stage the first two layers, but it must not manufacture an
    // unbounded third-or-later protection lifecycle from an unknown quote.
    boundedStagingLayerLimitReached ||
    need.targetServerId !== serverId ||
    !scoreProtectionStagingMayBackstopDirectRoute(
      input,
      project,
      need,
      scan,
      candidate,
    ) ||
    !candidateIsVisibleCorpIceInstall(input, candidate) ||
    !candidate.sourceCardInstanceId ||
    !candidate.sourceDefinitionId
  ) {
    return undefined;
  }
  const source = visibleOwnCardByInstanceId(
    input,
    candidate.sourceCardInstanceId,
  );
  const definition = planningCardFactsByDefinitionId(
    candidate.sourceDefinitionId,
  );
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const concealedRig = scan.boundedInstallPreparations.some(
    (entry) => entry.actionId === candidate.actionId && entry.concealedRig,
  );
  const startsFirstScoreProtectionLayer =
    serverId === "new_remote" || existingRemote?.ice.length === 0;
  if (
    source?.definitionId !== candidate.sourceDefinitionId ||
    definition?.type !== "ice"
  )
    return undefined;
  // With the match at risk on a central, leave extra speculative staging
  // to a later decision. Defense still verifies the actual payment route.
  if (
    serverId === "new_remote" &&
    centralAllocation?.status === "known" &&
    centralAllocation.evidence[centralAllocation.selectedServerId].threat ===
      "terminal" &&
    input.playerView.servers.some(
      (s) => isRemoteServerId(s.id) && s.root.length === 0 && s.ice.length > 0,
    )
  )
    return undefined;
  if (concealedRig) {
    // Printed stopping potential is a reason to prepare, never a forecast of the encounter.
    if (!visibleCorpIceDefenseProfile(source).hasImmediateStop)
      return undefined;
    if (
      serverId !== "new_remote" ||
      project.phase !== "install_agenda" ||
      !input.playerView.own.gripOrHq.some(
        (card) => card.instanceId === source.instanceId,
      ) ||
      input.playerView.servers.some(
        (server) =>
          isRemoteServerId(server.id) &&
          server.root.length === 0 &&
          server.ice.length > 0,
      ) ||
      !corpScorePreparationPressure(input, project)
    )
      return undefined;
  } else {
    const sourceDefense = corpIceInstallDefenseProfile(
      input,
      action,
      source,
      serverId,
    );
    if (!sourceDefense) return undefined;
    const reinforcesExistingIceRole =
      corpHandDuplicateCount(input, candidate.sourceDefinitionId) > 1 ||
      existingRemote?.ice.some(
        (ice) => ice.definitionId === candidate.sourceDefinitionId,
      ) === true;
    const boundedConditionalDeterrence =
      source !== undefined &&
      (sourceDefense.hasDirectEncounterCostOrDamage ||
        sourceDefense.hasEncounterDisruption ||
        ((startsFirstScoreProtectionLayer || reinforcesExistingIceRole) &&
          sourceDefense.hasMeaningfulTaxOrDamage));
    if (
      // An additional conditional layer must not spend the funding reserved for
      // a certified stopping route. The existing layer already supplies staging;
      // the unresolved need is now money for effective protection.
      (!startsFirstScoreProtectionLayer &&
        !sourceDefense.hasImmediateStop &&
        scan.directInstallRouteState.knowledge === "known" &&
        scan.directInstallRouteState.disposition === "funding_only" &&
        typeof scan.fundingGap === "number" &&
        scan.fundingGap > 0) ||
      (!sourceDefense.hasImmediateStop && !boundedConditionalDeterrence)
    ) {
      return undefined;
    }
  }
  if (
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "install_card" ||
    action.source !== candidate.sourceCardInstanceId ||
    action.payload?.placement !== "ice" ||
    action.payload.serverId !== serverId ||
    action.targetRequirements.length > 0 ||
    (action.choiceRequirements?.length ?? 0) > 0 ||
    !corpIceInstallHasCurrentCompleteRezQuote(
      input,
      action,
      candidate.sourceCardInstanceId,
      serverId,
    )
  ) {
    return undefined;
  }
  if (
    !concealedRig &&
    corpIceInstallPositionEffect(input, action, source, serverId) !==
      "not_excluded_by_position"
  ) {
    return undefined;
  }
  const totalClicks = actionClickCost(action);
  const totalCredits = actionCreditCost(action);
  if (
    totalClicks !== 1 ||
    !Number.isSafeInteger(totalCredits) ||
    totalCredits < 0 ||
    totalCredits > input.playerView.own.credits ||
    candidate.costProfile.clickCost !== totalClicks ||
    candidate.costProfile.creditCost !== totalCredits ||
    candidate.costProfile.additionalCosts.length > 0
  ) {
    return undefined;
  }
  if (!corpScoreProtectionStagingPairFitsCurrentTurn(input, project, action)) {
    return undefined;
  }
  // Delegation does not release an independently known central rez reserve.
  // The prepared-parent admission must consume this same staging decision.
  if (
    corpSpendConsumesKnownCentralRezReserve(
      input,
      centralAllocation,
      input.playerView.own.credits - totalCredits,
      input.playerView.own.clicks - totalClicks,
    )
  ) {
    return undefined;
  }
  if (
    concealedRig &&
    !corpScoreProtectionStagingRezPortfolioIsNearTermFundable(
      input,
      project,
      action,
      0,
    )
  )
    return undefined;
  const completesBoundedScoreProtectionMaturity =
    existingRemote?.ice.length === 1 &&
    corpScoreProjectNeedsProtectionMaturity(project);
  const boundedStagingLayerWithoutCurrentFunding =
    (startsFirstScoreProtectionLayer ||
      completesBoundedScoreProtectionMaturity) &&
    corpBoundedScoreProtectionLayerCanPrecedeFunding(
      input,
      project,
      action,
      allCandidates,
    );
  if (
    startsFirstScoreProtectionLayer &&
    !boundedStagingLayerWithoutCurrentFunding &&
    corpScoreProtectionHasMaterialImmediateLiquidityAlternative(
      input,
      allCandidates,
    )
  ) {
    return undefined;
  }
  if (
    !boundedStagingLayerWithoutCurrentFunding &&
    !corpScoreProtectionStagingRezPortfolioIsNearTermFundable(
      input,
      project,
      action,
    )
  ) {
    return undefined;
  }
  const remainingAdvancementClicks = corpScoreRemainingAdvancementClicks(
    input,
    project,
  );
  if (remainingAdvancementClicks === undefined || !source) return undefined;
  const projectedServer = {
    id: serverId,
    ice: [...(existingRemote?.ice ?? []), source],
    root: existingRemote?.root ?? [],
  };
  const rushRisk = concealedRig
    ? undefined
    : assessCorpScoreRushRisk({
        input,
        server: projectedServer,
        agendaPoints: project.agendaPoints,
        remainingAdvancementClicks,
      });
  return {
    kind: "score_protection_staging_install",
    defenseId: `score-protection-staging-install:${project.projectId}:${candidate.actionId}`,
    serverId,
    phase: "install_ice",
    parentProjectId: project.projectId,
    parentNeedId: need.needId,
    delegatedPriorityClass: corpScorePriorityClass(project),
    actionId: candidate.actionId,
    sourceCardInstanceId: candidate.sourceCardInstanceId,
    sourceDefinitionId: candidate.sourceDefinitionId,
    ...(!rushRisk || rushRisk.reason === "unmodeled_access_path"
      ? { developmentRisk: "unmodeled_access_path" as const }
      : {}),
    evidenceCode: rushRisk
      ? `score_protection_staging_install:${project.projectId}:${serverId}:development_risk_${rushRisk.reason}`
      : `score_protection_staging_install:${project.projectId}:${serverId}:concealed_rig_access_unknown`,
  };
}

export function corpPreparedScoreProjectHasExecutableCurrentStep(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  project: CorpScoreProjectSignal,
  centralAllocation: CorpCorePlanDomain["centralDefenseAllocation"],
  allowStaging: boolean,
): boolean {
  if (
    project.feasible &&
    project.actionIds?.some(
      (actionId) =>
        candidates.some((candidate) => candidate.actionId === actionId) &&
        input.legalActions.some(
          (action) =>
            action.actionId === actionId &&
            actionMatchesCurrentDecision(input, action),
        ),
    ) === true
  ) {
    return true;
  }
  if (!project.protectionNeed) return false;
  const scan = corpScoreProtectionInstallRouteScan(input, candidates, project);
  return (
    scan.productiveRoutes.length > 0 ||
    (allowStaging &&
      candidates.some(
        (candidate) =>
          corpScoreProtectionStagingInstallSignal(
            input,
            candidate,
            project,
            scan,
            candidates,
            centralAllocation,
          ) !== undefined,
      ))
  );
}

export function corpPreparedScoreProjectHasImmediateFundingSupport(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  project: CorpScoreProjectSignal,
): boolean {
  if (
    project.serverId === undefined ||
    project.serverId === "new_remote" ||
    project.phase !== "install_agenda"
  ) {
    return false;
  }
  const preparedRemote = input.playerView.servers.find(
    (server) => server.id === project.serverId,
  );
  if (
    !preparedRemote ||
    preparedRemote.root.length > 0 ||
    preparedRemote.ice.length === 0
  ) {
    return false;
  }
  const scan = corpScoreProtectionInstallRouteScan(input, candidates, project);
  return (
    scan.directInstallRouteState.knowledge === "known" &&
    scan.directInstallRouteState.disposition === "funding_only" &&
    typeof scan.fundingGap === "number" &&
    scan.fundingGap > 0 &&
    candidates.some(
      (candidate) =>
        corpEconomyActionIsOwned(candidate) &&
        immediateCorpLiquidCreditGain(candidate) > 0 &&
        corpEconomyCandidateHasExecutablePayload(input, candidate),
    )
  );
}

function corpBoundedScoreProtectionLayerCanPrecedeFunding(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  action: LegalAction,
  candidates: readonly ActionSemanticCandidate[],
): boolean {
  const agendaDefinition = project.agendaDefinitionId
    ? planningCardFactsByDefinitionId(project.agendaDefinitionId)
    : undefined;
  const advancementRequirement = agendaDefinition?.advancementRequirement;
  const centralsHaveInitialCoverage = ["hq", "rd"].every(
    (serverId) =>
      (input.playerView.servers.find((server) => server.id === serverId)?.ice
        .length ?? 0) > 0,
  );
  const immediateLiquidAlternativeExists =
    corpScoreProtectionHasMaterialImmediateLiquidityAlternative(
      input,
      candidates,
    );
  const installCredits = actionCreditCost(action);
  const rezCredits = action.payload?.postInstallRezQuoteFinalCredits;
  const stagingLayerCanBeRezzedFromCurrentLiquidity =
    project.terminalScore &&
    Number.isSafeInteger(installCredits) &&
    installCredits >= 0 &&
    typeof rezCredits === "number" &&
    Number.isSafeInteger(rezCredits) &&
    rezCredits >= 0 &&
    installCredits + rezCredits <= input.playerView.own.credits;
  return (
    stagingLayerCanBeRezzedFromCurrentLiquidity ||
    (typeof advancementRequirement === "number" &&
      advancementRequirement >= 4 &&
      input.playerView.own.credits >= 5 &&
      input.playerView.own.stackOrRdCount > 1 &&
      input.playerView.opponent.credits <= input.playerView.own.credits + 2 &&
      centralsHaveInitialCoverage &&
      !immediateLiquidAlternativeExists)
  );
}

export function corpScoreProtectionHasMaterialImmediateLiquidityAlternative(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): boolean {
  return (
    corpImmediateOperationEconomyConversions(input, candidates).length > 0 ||
    corpVisibleCardEconomyWithdrawals(input, candidates).length > 0 ||
    candidates.some((candidate) => {
      const projection = candidate.economyProjection;
      return (
        candidate.semanticActionType === "economy.gain_credit" &&
        projection?.kind === "immediate_liquid" &&
        projection.timing === "immediate" &&
        projection.creditRestriction === "general" &&
        projection.reliability === "guaranteed" &&
        (projection.netLiquidCreditGain ?? 0) >= 2 &&
        candidate.costProfile.additionalCosts.length === 0 &&
        !candidate.hardGates.some((gate) => gate.status === "block")
      );
    })
  );
}

function corpScoreProtectionStagingRezPortfolioIsNearTermFundable(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  action: LegalAction,
  creditCapacity = 3,
): boolean {
  const need = project.protectionNeed;
  if (!need) return false;
  const reserveIds = need.scoreReserve.creditBreakdown.map(
    (entry) => entry.reserveId,
  );
  if (new Set(reserveIds).size !== reserveIds.length) return false;
  const scoreReserveCredits = need.scoreReserve.creditBreakdown.reduce(
    (sum, entry) =>
      Number.isSafeInteger(entry.credits) && entry.credits >= 0
        ? sum + entry.credits
        : Number.NaN,
    0,
  );
  const installCredits = actionCreditCost(action);
  const installClicks = actionClickCost(action);
  const sourceRezCredits = action.payload?.postInstallRezQuoteFinalCredits;
  if (
    !Number.isSafeInteger(scoreReserveCredits) ||
    !Number.isSafeInteger(installCredits) ||
    installCredits < 0 ||
    !Number.isSafeInteger(installClicks) ||
    installClicks < 0 ||
    typeof sourceRezCredits !== "number" ||
    !Number.isSafeInteger(sourceRezCredits) ||
    sourceRezCredits < 0 ||
    !Number.isSafeInteger(need.scoreReserve.hardClickReserve) ||
    need.scoreReserve.hardClickReserve < 0
  ) {
    return false;
  }
  // The current-turn pair contract already proves that installing this ICE
  // and its agenda fits now. Advancement and scoring clicks are a multi-turn
  // reserve; requiring all of them in the current turn would erase the exact
  // staging route that this near-term portfolio represents.
  // Existing unrezzed ICE are alternative encounter responses, not a debt
  // that must be funded together with every later layer. The staging route
  // binds and funds its newly installed source; the exact protection quote
  // can still select additional existing ICE when that is actually needed.
  const pendingRezCredits = sourceRezCredits;
  const nearTermFundingGap = Math.max(
    0,
    installCredits +
      scoreReserveCredits +
      pendingRezCredits -
      input.playerView.own.credits,
  );
  return nearTermFundingGap <= creditCapacity;
}

function corpScorePreparationPressure(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
): boolean {
  const { own, servers } = input.playerView;
  const remaining = corpScoreRemainingAdvancementClicks(input, project);
  if (
    remaining === undefined ||
    !project.agendaInstanceId ||
    !own.gripOrHq.some((card) => card.instanceId === project.agendaInstanceId)
  )
    return false;
  const archive = servers.find((server) => server.id === "archives");
  const exposedOverflow =
    own.gripOrHq.length > own.maxHandSize &&
    archive?.ice.length === 0 &&
    !archive.statuses?.some((status) => status.kind === "run_prohibited");
  const cards = own.stackOrRdCount;
  const draw = input.playerView.corpMandatoryBaseDrawQuote?.baseCount;
  const future = own.corpFutureFlexibleClicks;
  if (
    cards === undefined ||
    draw === undefined ||
    draw <= 0 ||
    !Number.isSafeInteger(cards) ||
    !Number.isSafeInteger(draw)
  )
    return false;
  const windows = Math.floor(cards / draw);
  if (windows <= 0) return false;
  if (!future || windows > future.length) return exposedOverflow;
  // A basic credit now leaves one fewer click for both installations
  // and advancement before the last known mandatory draw window.
  const available = future
    .slice(0, windows)
    .reduce((sum, n) => sum + n, own.clicks);
  const required = remaining + 2;
  return available >= required && (exposedOverflow || available === required);
}

function scoreProtectionStagingMayBackstopDirectRoute(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  need: CorpFundedRemoteAccessRiskNeed,
  scan: CorpScoreProtectionInstallRouteScan,
  candidate: ActionSemanticCandidate,
): boolean {
  if (scan.productiveRoutes.length > 0) return false;
  return (
    need.baseline.knowledge === "known" &&
    (need.baseline.protection.protectsScore === false ||
      corpScoreProjectNeedsProtectionMaturity(project)) &&
    scan.boundedInstallPreparations.some(
      (preparation) =>
        preparation.actionId === candidate.actionId &&
        preparation.sourceCardInstanceId === candidate.sourceCardInstanceId &&
        preparation.targetServerId === need.targetServerId &&
        preparation.stateVersion === input.playerView.stateVersion,
    )
  );
}

function corpScoreProtectionStagingPairFitsCurrentTurn(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  iceAction: LegalAction,
): boolean {
  const agendaAction = input.legalActions.find(
    (action) =>
      project.actionIds?.includes(action.actionId) === true &&
      actionMatchesCurrentDecision(input, action) &&
      action.type === "install_card" &&
      action.source === project.agendaInstanceId &&
      action.payload?.placement === "root" &&
      action.payload.serverId === project.serverId,
  );
  if (!agendaAction) return false;
  return (
    actionClickCost(agendaAction) + actionClickCost(iceAction) <=
      input.playerView.own.clicks &&
    actionCreditCost(agendaAction) + actionCreditCost(iceAction) <=
      input.playerView.own.credits
  );
}

import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { isRemoteServerId } from "@netgrid/shared";
import { visibleBreakerCoverageQuote } from "@netgrid/engine";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { readPostInstallEffectiveRunQuote } from "../../runtime/post-install-ice-run-quote";
import {
  readPostInstallFortForRezPlanning,
  readPostInstallRezQuoteDomain,
} from "./post-install-fort-run-quote";
import { readPostInstallSourceRezBranches } from "./post-install-source-rez-branches";
import { visibleIcePathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import type { CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";
import type {
  CorpDefenseSignal,
  CorpGenericDefenseSignal,
} from "../../plans/corp-defense-contracts";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
  VisibleCorpRezCostQuote,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { costProfileForAction } from "../../actions/action-cost-timing";

import {
  assessBestFundedCorpScoreProtection,
  projectCorpFundedIceInstallRoute,
  type CorpFundedIceInstallRouteProjection,
  type CorpFundedRemoteAccessRiskNeed,
  type CorpScoreReserve,
  type KnownCorpFundedIceInstallRouteProjection,
} from "../../runtime/corp-funded-score-protection";
import { corpHandDuplicateCount } from "../hand-management/hand-inventory-facts";
import { corpKnownAgendaInventory } from "../../runtime/corp-known-agenda-inventory";
import {
  readKnownCorpCentralAgendaThreat,
  readCorpPublicOffServerAccessThreat,
} from "./corp-central-defense-facts-adapter";
import { compareExactProbabilities } from "../../runtime/corp-score-protection-assessment";
import { scorePreservesHqAccessProtection } from "./score-hq-access-protection";
import { corpServerProtectionClaims } from "./corp-server-protection-reserve";
import { terminalOffServerTraceBudget } from "./terminal-off-server-trace";
import {
  corpIceEffectsOnlyReachFutureEncounters,
  visibleCorpIceDefenseProfile,
} from "../../runtime/semantic-runtime-corp-effective-defense";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import {
  quoteCorpRemotePath,
  remoteProtectionPathImproves,
  type CorpRemotePathQuote,
} from "../../runtime/corp-remote-maturity-assessment";

export type CorpDefenseDomainSignalFacts = Readonly<{
  hasExactNonNegativeCostProfile: (
    candidate: ActionSemanticCandidate,
  ) => boolean;
  archivesHasVisibleKnownAgenda: (input: AiDecisionInput) => boolean;
}>;

export type CorpLayeredIceStagingParent = Readonly<{
  kind: "score" | "remote";
  parentProjectId: string;
  parentNeedId?: string;
  targetRecoveryTurns?: number;
}>;

/**
 * Defense-owned target service for a score effect that strengthens and
 * repeats one already-rezzed ICE. The score plan remains the action owner;
 * this service only compares the complete side-safe ICE allocation before
 * that action opens its controlled Engine choice.
 */
export function corpScoredAgendaIceMarkDefenseTarget(params: {
  input: AiDecisionInput;
  sourceAgendaId: string;
  targetPurpose: "strengthen_and_repeat_best_ice_subroutine";
  targetPreferences: readonly [
    "multi_subroutine_ice",
    "blocks_relevant_run_path",
  ];
}): VisibleCard | undefined {
  if (
    params.targetPurpose !== "strengthen_and_repeat_best_ice_subroutine" ||
    params.targetPreferences[0] !== "multi_subroutine_ice" ||
    params.targetPreferences[1] !== "blocks_relevant_run_path"
  ) {
    return undefined;
  }
  return params.input.playerView.servers
    .flatMap((server) =>
      server.ice
        .filter(
          (ice) =>
            ice.known === true &&
            ice.type === "ice" &&
            ice.rezzed === true &&
            typeof ice.definitionId === "number" &&
            ice.definitionId > 0,
        )
        .map((ice) => {
          const defense = visibleCorpIceDefenseProfile(ice);
          const subroutineCount =
            ice.effectiveRunQuote?.subroutines.length ?? 0;
          const serverHasPostScoreRoot = server.root.some(
            (card) => card.instanceId !== params.sourceAgendaId,
          );
          const relevantRunPath =
            server.id === "hq" || server.id === "rd" || serverHasPostScoreRoot;
          return {
            ice,
            subroutineCount,
            relevantRunPath,
            hasImmediateStop: defense.hasImmediateStop,
            hasMeaningfulTaxOrDamage: defense.hasMeaningfulTaxOrDamage,
            hasEncounterDisruption: defense.hasEncounterDisruption,
            effectiveStrength:
              ice.effectiveRunQuote?.effectiveStrength ?? ice.strength ?? 0,
          };
        }),
    )
    .sort(
      (left, right) =>
        right.subroutineCount - left.subroutineCount ||
        Number(right.relevantRunPath) - Number(left.relevantRunPath) ||
        Number(right.hasImmediateStop) - Number(left.hasImmediateStop) ||
        Number(right.hasMeaningfulTaxOrDamage) -
          Number(left.hasMeaningfulTaxOrDamage) ||
        Number(right.hasEncounterDisruption) -
          Number(left.hasEncounterDisruption) ||
        right.effectiveStrength - left.effectiveStrength ||
        left.ice.instanceId.localeCompare(right.ice.instanceId),
    )[0]?.ice;
}

export function corpIceInstallHasCurrentCompleteRezQuote(
  input: AiDecisionInput,
  action: LegalAction,
  sourceCardInstanceId: string,
  targetServerId: string,
): boolean {
  const payload = action.payload;
  return (
    payload?.postInstallRezQuoteComplete === true &&
    payload.postInstallRezQuoteCardId === sourceCardInstanceId &&
    payload.postInstallRezQuoteTargetServerId === targetServerId &&
    payload.postInstallRezQuoteExpiresAtStateVersion ===
      input.playerView.stateVersion &&
    typeof payload.postInstallRezQuoteFinalCredits === "number" &&
    Number.isSafeInteger(payload.postInstallRezQuoteFinalCredits) &&
    payload.postInstallRezQuoteFinalCredits >= 0
  );
}

/** Position facts only; the existing defense owner still admits and selects routes. */
export function corpIceInstallPositionEffect(
  input: AiDecisionInput,
  action: LegalAction,
  sourceCard: VisibleCard | undefined,
  serverId: string,
): "not_excluded_by_position" | "untargeted_future_only" | "unknown" {
  const server = input.playerView.servers.find(
    (entry) => entry.id === serverId,
  );
  if (
    !sourceCard ||
    sourceCard.type !== "ice" ||
    sourceCard.known === false ||
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.source !== sourceCard.instanceId ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.payload?.placement !== "ice" ||
    action.payload.serverId !== serverId ||
    (serverId !== "new_remote" && !server) ||
    !corpIceInstallHasCurrentCompleteRezQuote(
      input,
      action,
      sourceCard.instanceId,
      serverId,
    ) ||
    (serverId === "new_remote"
      ? typeof action.payload.postInstallRezQuoteProjectedServerId !==
          "string" ||
        !isRemoteServerId(action.payload.postInstallRezQuoteProjectedServerId)
      : action.payload.postInstallRezQuoteProjectedServerId !== serverId)
  )
    return "unknown";
  const quote = currentPostInstallEffectiveRunQuote(
    input,
    action,
    sourceCard,
    serverId,
  );
  if (!quote) return "unknown";
  const conditional = quote.conditionalEncounterEffects;
  if (conditional !== undefined && !Array.isArray(conditional))
    return "unknown";
  if (
    conditional?.some(
      (effect) =>
        !effect ||
        typeof effect !== "object" ||
        (effect.kind === "corp_paid_add_end_the_run_subroutine" &&
          (!Number.isSafeInteger(effect.creditCost) || effect.creditCost < 0)),
    )
  )
    return "unknown";
  const hasQuotedCurrentPaidStop =
    conditional?.some(
      (effect) => effect.kind === "corp_paid_add_end_the_run_subroutine",
    ) === true;
  return (server?.ice.length ?? 0) === 0 &&
    !hasQuotedCurrentPaidStop &&
    corpIceEffectsOnlyReachFutureEncounters(
      quote.subroutines.map((subroutine) => subroutine.type),
    )
    ? "untargeted_future_only"
    : "not_excluded_by_position";
}

/** Current, bound Engine effects supply qualitative installation value.
 * Printed future potential never adds a missing current subroutine. An explicit
 * conditional paid stop remains potential for the existing funding assessment.
 */
export function corpIceInstallDefenseProfile(
  input: AiDecisionInput,
  action: LegalAction | undefined,
  source: VisibleCard | undefined,
  serverId: string,
) {
  if (
    !action ||
    !source ||
    corpIceInstallPositionEffect(input, action, source, serverId) !==
      "not_excluded_by_position"
  )
    return undefined;
  const quote = currentPostInstallEffectiveRunQuote(
    input,
    action,
    source,
    serverId,
  );
  if (!quote) return undefined;
  const profile = visibleCorpIceDefenseProfile(source, quote.subroutines);
  return {
    ...profile,
    hasImmediateStop:
      profile.hasImmediateStop ||
      quote.conditionalEncounterEffects?.some(
        (effect) =>
          effect.kind === "corp_paid_add_end_the_run_subroutine" ||
          effect.kind === "random_encounter_run_end",
      ) === true,
  };
}

export function knownInstallRouteHasUsefulEffectBlockedByFunding(
  projection: CorpFundedIceInstallRouteProjection,
): boolean {
  if (
    projection.knowledge !== "known" ||
    projection.funded ||
    projection.before.knowledge !== "known"
  ) {
    return false;
  }
  const minimumSatisfyingRezCosts = projection.after.minimumSatisfyingRezCosts;
  const minimumSatisfyingProtection =
    projection.after.minimumSatisfyingProtection;
  const sourceContributesToMinimumSatisfyingSelection =
    minimumSatisfyingRezCosts?.some(
      (cost) => cost.iceInstanceId === projection.sourceCardInstanceId,
    ) === true;
  const riskComparison = compareExactProbabilities(
    minimumSatisfyingProtection?.runnerAccessSuccessProbability ??
      projection.after.protection.runnerAccessSuccessProbability,
    projection.before.protection.runnerAccessSuccessProbability,
  );
  const exactFundingGap = projection.after.minimumAdditionalCreditsToSatisfy;
  const exactSatisfyingRezCost = projection.after.minimumSatisfyingRezCost;
  return (
    sourceContributesToMinimumSatisfyingSelection &&
    (riskComparison === -1 ||
      (projection.before.protection.protectsScore === false &&
        minimumSatisfyingProtection?.protectsScore === true)) &&
    typeof exactFundingGap === "number" &&
    Number.isSafeInteger(exactFundingGap) &&
    exactFundingGap > 0 &&
    typeof exactSatisfyingRezCost === "number" &&
    Number.isSafeInteger(exactSatisfyingRezCost) &&
    exactSatisfyingRezCost >= 0
  );
}

export type CorpGlobalDefenseInstallRouteAssessment =
  | Readonly<{
      knowledge: "known";
      disposition: "productive" | "funding_only";
      progressKind:
        | "engine_certified_access"
        | "funded_structured_central_defense"
        | "scoreline_central_tax_allocation"
        | "staged_central_defense"
        | "score_material_capacity_release"
        | "agenda_capacity_defense_conversion"
        | "funding_required";
      rezFundingGap: number;
      projection: KnownCorpFundedIceInstallRouteProjection;
    }>
  | Readonly<{
      knowledge: "known";
      disposition: "effect_missing";
      evidenceCode: string;
    }>
  | Readonly<{
      knowledge: "unknown";
      evidenceCode: string;
    }>;

/**
 * Admits a non-score ICE install when the Engine-quoted route improves the
 * exact visible access path. First-layer central coverage and structured,
 * visible ICE defense semantics may also establish qualitative progress when
 * the exact run quote cannot yet express the hidden ICE's encounter effect.
 */
export function corpGlobalDefenseInstallRoute(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
  centralAllocation: CorpCorePlanDomain["centralDefenseAllocation"],
  facts: CorpDefenseDomainSignalFacts,
  observe?: (
    actionId: string,
    fort: string,
    a: CorpGlobalDefenseInstallRouteAssessment,
  ) => void,
):
  | Readonly<{
      disposition: "productive" | "funding_only";
      progressKind:
        | "engine_certified_access"
        | "funded_structured_central_defense"
        | "scoreline_central_tax_allocation"
        | "staged_central_defense"
        | "score_material_capacity_release"
        | "agenda_capacity_defense_conversion"
        | "funding_required";
      rezFundingGap: number;
      projection: KnownCorpFundedIceInstallRouteProjection;
    }>
  | undefined {
  const assessment = corpGlobalDefenseInstallRouteAssessment(
    input,
    candidate,
    serverId,
    centralAllocation,
    facts,
  );
  observe?.(candidate.actionId, serverId, assessment);
  return assessment.knowledge === "known" &&
    assessment.disposition !== "effect_missing"
    ? {
        disposition: assessment.disposition,
        progressKind: assessment.progressKind,
        rezFundingGap: assessment.rezFundingGap,
        projection: assessment.projection,
      }
    : undefined;
}

export function corpQualitativeIceStagingSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
  centralAllocation: CorpCorePlanDomain["centralDefenseAllocation"],
  facts: CorpDefenseDomainSignalFacts,
  layeredParent?: CorpLayeredIceStagingParent,
  paymentBudget?: Readonly<{ credits: number; clicks: number }>,
  requestedLayer?: string,
): CorpDefenseSignal | undefined {
  const isCentral = serverId === "hq" || serverId === "rd";
  const isExistingRemote = isRemoteServerId(serverId);
  const isBoundNewRemote =
    serverId === "new_remote" && layeredParent?.kind === "remote";
  if (!isCentral && !isExistingRemote && !isBoundNewRemote) return undefined;
  const available = paymentBudget ?? input.playerView.own;
  const server = input.playerView.servers.find(
    (candidateServer) => candidateServer.id === serverId,
  );
  if (!server && !isBoundNewRemote) return undefined;
  const serverIce = server?.ice ?? [];
  const serverRoot = visibleInstalledRoot(server);
  const terminalCentralAdditionalLayer =
    isCentral &&
    serverIce.length >= 1 &&
    serverIce.length < 3 &&
    readKnownCorpCentralAgendaThreat({
      input,
      serverId: serverId as "hq" | "rd",
    })?.threat === "terminal";
  const extraCentral =
    isCentral &&
    requestedLayer === candidate.actionId &&
    centralAllocation?.status === "known";
  if (
    serverIce.length > 0 &&
    !extraCentral &&
    !terminalCentralAdditionalLayer &&
    !(isExistingRemote && layeredParent)
  ) {
    return undefined;
  }
  const bothCentralsEmpty = ["hq", "rd"].every(
    (centralServerId) =>
      input.playerView.servers.find(
        (candidateServer) => candidateServer.id === centralServerId,
      )?.ice.length === 0,
  );
  if (isCentral) {
    if (
      !terminalCentralAdditionalLayer &&
      !extraCentral &&
      (centralAllocation?.status === "known"
        ? centralAllocation.selectedServerId !== serverId
        : !bothCentralsEmpty)
    ) {
      return undefined;
    }
  } else {
    const handOverflow =
      input.playerView.own.gripOrHq.length > input.playerView.own.maxHandSize;
    const bothCentralsCovered = ["hq", "rd"].every(
      (centralServerId) =>
        (input.playerView.servers.find(
          (candidateServer) => candidateServer.id === centralServerId,
        )?.ice.length ?? 0) > 0,
    );
    if (
      !layeredParent &&
      (!handOverflow || serverRoot.length === 0 || !bothCentralsCovered)
    ) {
      return undefined;
    }
  }
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  const sourceCard = input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === action?.source,
  );
  const sourceDefense = corpIceInstallDefenseProfile(
    input,
    action,
    sourceCard,
    serverId,
  );
  if (
    !action ||
    !sourceCard ||
    !sourceDefense ||
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.payload?.placement !== "ice" ||
    action.payload.serverId !== serverId ||
    action.targetRequirements.length > 0 ||
    (action.choiceRequirements?.length ?? 0) > 0 ||
    !candidate.sourceDefinitionId ||
    !sourceDefense.isVisibleIce ||
    (!sourceDefense.hasImmediateStop &&
      !sourceDefense.hasMeaningfulTaxOrDamage &&
      !sourceDefense.hasEncounterDisruption) ||
    !facts.hasExactNonNegativeCostProfile(candidate) ||
    candidate.costProfile.clickCost !== 1 ||
    candidate.costProfile.creditCost === undefined ||
    candidate.costProfile.creditCost > available.credits ||
    !corpIceInstallHasCurrentCompleteRezQuote(
      input,
      action,
      action.source,
      serverId,
    ) ||
    typeof action.payload.postInstallRezQuoteFinalCredits !== "number"
  ) {
    return undefined;
  }
  if (
    isBoundNewRemote &&
    (typeof action.payload.postInstallRezQuoteProjectedServerId !== "string" ||
      !isRemoteServerId(action.payload.postInstallRezQuoteProjectedServerId))
  ) {
    return undefined;
  }
  if (
    corpIceInstallPositionEffect(input, action, sourceCard, serverId) !==
    "not_excluded_by_position"
  ) {
    return undefined;
  }
  const rezCredits = action.payload.postInstallRezQuoteFinalCredits;
  if (
    layeredParent?.kind === "remote" &&
    !orderedRemotePathImproves(input, serverIce, sourceCard, action)
  ) {
    return undefined;
  }
  const creditsAfterInstall =
    available.credits - candidate.costProfile.creditCost;
  const rezFundingGap = Math.max(0, rezCredits - creditsAfterInstall);
  // An added layer cannot answer the terminal access before the next Runner
  // turn when its installation consumes the last click and leaves rez unfunded.
  // Earlier staging retains its funding-prefix contract; funded layers remain
  // independently eligible for the existing protection assessment.
  if (
    (extraCentral ||
      (terminalCentralAdditionalLayer &&
        available.clicks === candidate.costProfile.clickCost)) &&
    rezFundingGap > 0
  ) {
    return undefined;
  }
  const boundedRemoteFundingHorizon =
    layeredParent?.kind === "remote" &&
    Number.isSafeInteger(layeredParent.targetRecoveryTurns) &&
    (layeredParent.targetRecoveryTurns ?? 0) > 0 &&
    rezFundingGap <= (layeredParent.targetRecoveryTurns ?? 0) * 3;
  if (rezFundingGap > 3 && !boundedRemoteFundingHorizon) return undefined;
  if (
    corpSpendConsumesKnownCentralRezReserve(
      input,
      centralAllocation,
      creditsAfterInstall,
      available.clicks - candidate.costProfile.clickCost,
    )
  ) {
    return undefined;
  }
  const unrezzedLayerCount = serverIce.filter(
    (ice) => ice.rezzed !== true,
  ).length;
  const layeredRemoteValue = layeredParent
    ? (sourceDefense.hasImmediateStop ? 12 : 9) +
      6 -
      serverIce.length * 2 -
      unrezzedLayerCount * 2 -
      rezFundingGap
    : undefined;
  if (layeredRemoteValue !== undefined && layeredRemoteValue < 6) {
    return undefined;
  }
  const centralPressure = terminalCentralAdditionalLayer
    ? "terminal"
    : isCentral && centralAllocation?.status === "known"
      ? centralAllocation.evidence[serverId].threat
      : undefined;
  return {
    kind: "generic",
    defenseId: `qualitative-ice-staging:${serverId}:${candidate.actionId}`,
    serverId,
    phase: "install_defense_support",
    sourceDefinitionIds: [candidate.sourceDefinitionId],
    actionIds: [candidate.actionId],
    ...(layeredParent?.kind === "remote" && layeredParent.parentNeedId
      ? {
          parentKind: "remote" as const,
          parentProjectId: layeredParent.parentProjectId,
          parentNeedId: layeredParent.parentNeedId,
          sourceCardInstanceId: sourceCard.instanceId,
        }
      : {}),
    urgent: centralPressure === "terminal",
    ...(centralPressure && centralPressure !== "none"
      ? { centralPressure }
      : {}),
    // A discretionary central investment does not continue a locked payment sequence.
    immediateInstallSupport: !extraCentral,
    value: terminalCentralAdditionalLayer
      ? 18
      : layeredRemoteValue !== undefined
        ? layeredRemoteValue
        : sourceDefense.hasImmediateStop
          ? 11
          : 9,
    evidenceCode: terminalCentralAdditionalLayer
      ? `corp_terminal_central_additional_layer_staging:${serverId}:${candidate.actionId}:rez_gap_${rezFundingGap}`
      : layeredParent
        ? `corp_layered_remote_ice_staging:${layeredParent.kind}:${layeredParent.parentProjectId}:${serverId}:${candidate.actionId}:layers_${serverIce.length}:unrezzed_${unrezzedLayerCount}:rez_gap_${rezFundingGap}`
        : `corp_qualitative_ice_staging:${serverId}:${candidate.actionId}:rez_gap_${rezFundingGap}`,
  };
}

function orderedRemotePathImproves(
  input: AiDecisionInput,
  currentIce: readonly VisibleCard[],
  sourceIce: VisibleCard,
  action: LegalAction,
): boolean {
  const comparison = corpOrderedRemoteInstallPathAssessment(
    input,
    currentIce,
    sourceIce,
    action,
  );
  return comparison.knowledge === "known" && comparison.improves;
}

/** The same Defense path comparison serves staging and its funding window.
 * A missing quote remains unknown rather than certifying idle capacity.
 */
export function corpOrderedRemoteInstallPathAssessment(
  input: AiDecisionInput,
  currentIce: readonly VisibleCard[],
  sourceIce: VisibleCard,
  action: LegalAction,
):
  | { knowledge: "unknown"; reason: string }
  | {
      knowledge: "known";
      improves: boolean;
      before: CorpRemotePathQuote;
      after: CorpRemotePathQuote;
    } {
  const opponent = input.playerView.opponent;
  if (!opponent)
    return { knowledge: "unknown", reason: "missing_visible_runner" };
  const targetServerId = action.payload?.serverId;
  if (typeof targetServerId !== "string")
    return { knowledge: "unknown", reason: "missing_install_target" };
  if (!actionMatchesCurrentDecision(input, action))
    return { knowledge: "unknown", reason: "install_action_binding_drift" };
  const quoteInput = {
    action,
    source: sourceIce,
    currentIce,
    targetServerId,
    stateVersion: input.playerView.stateVersion,
  };
  const domain = readPostInstallRezQuoteDomain(action, currentIce);
  if (domain.status === "unknown")
    return { knowledge: "unknown", reason: domain.reason };
  let afterPaths: VisibleCard[][];
  if (domain.domain === "single_source_rez") {
    const sourceBranches = readPostInstallSourceRezBranches({
      ...quoteInput,
      availableCreditsAfterInstall:
        input.playerView.own.credits -
        action.costs.reduce((total, cost) => total + (cost.credits ?? 0), 0),
    });
    if (sourceBranches.status === "unknown")
      return { knowledge: "unknown", reason: sourceBranches.reason };
    afterPaths = sourceBranches.quote.branches.map((branch) => branch.ice);
  } else {
    const fort = readPostInstallFortForRezPlanning(quoteInput);
    if (fort.status === "unknown")
      return { knowledge: "unknown", reason: fort.reason };
    afterPaths = [
      fort.quote.ice.map((ice) => ({
        ...ice,
        rezzed: true,
        effectiveRunQuote: ice.rezzed
          ? ice.effectiveRunQuote
          : ice.effectivePostRezRunQuote.effectiveRunQuote,
      })),
    ];
  }
  const stagedIce = currentIce.flatMap((ice) => {
    const quote =
      ice.rezzed === true
        ? ice.effectiveRunQuote
        : completeCurrentPostRezRunQuote(
            ice,
            targetServerId,
            input.playerView.stateVersion,
          );
    return quote ? [{ ...ice, rezzed: true, effectiveRunQuote: quote }] : [];
  });
  if (stagedIce.length !== currentIce.length)
    return { knowledge: "unknown", reason: "incomplete_existing_path_quote" };
  const runnerRig = opponent.rig ?? [];
  const runnerCreditBudget = runnerRunPathCreditBudgetWithVisiblePools(
    opponent.credits,
    runnerRig,
  );
  // Structural staging compares both paths before any Trace bid is funded.
  const traceContext = visibleIcePathTraceContext(input);
  const before = quoteCorpRemotePath({
    assessment: assessKnownRezzedIcePath(
      stagedIce,
      runnerRig,
      runnerCreditBudget,
      [],
      0,
      traceContext,
    ),
    expectedKnownIceCount: stagedIce.length,
    runnerCreditBudgetBefore: runnerCreditBudget,
  });
  const afterQuotes = afterPaths.map((ice) =>
    quoteCorpRemotePath({
      assessment: assessKnownRezzedIcePath(
        ice,
        runnerRig,
        runnerCreditBudget,
        [],
        0,
        traceContext,
      ),
      expectedKnownIceCount: stagedIce.length + 1,
      runnerCreditBudgetBefore: runnerCreditBudget,
    }),
  );
  if (
    before.accessStatus === "unknown" ||
    afterQuotes.some((quote) => quote.accessStatus === "unknown")
  )
    return { knowledge: "unknown", reason: "path_assessment_unknown" };
  let after = afterQuotes[0]!;
  for (const quote of afterQuotes)
    if (remoteProtectionPathImproves(after, quote)) after = quote;
  return {
    knowledge: "known",
    improves: remoteProtectionPathImproves(before, after),
    before,
    after,
  };
}

function completeCurrentPostRezRunQuote(
  ice: VisibleCard,
  targetServerId: string,
  observedAtStateVersion: number,
): VisibleEffectiveIceRunQuote | undefined {
  const wrapper = ice.effectivePostRezRunQuote;
  if (
    wrapper?.context !== "installed_post_rez" ||
    wrapper.complete !== true ||
    wrapper.cardId !== ice.instanceId ||
    wrapper.iceDefinitionId !== ice.definitionId ||
    wrapper.targetServerId !== targetServerId ||
    wrapper.projectedServerId !== targetServerId ||
    wrapper.expiresAtStateVersion !== observedAtStateVersion
  ) {
    return undefined;
  }
  const quote = wrapper.effectiveRunQuote;
  return quote.iceInstanceId === ice.instanceId &&
    quote.iceDefinitionId === ice.definitionId
    ? quote
    : undefined;
}

function currentPostInstallEffectiveRunQuote(
  input: AiDecisionInput,
  action: LegalAction,
  sourceIce: VisibleCard,
  targetServerId: string,
): VisibleEffectiveIceRunQuote | undefined {
  if (
    !sourceIce.definitionId ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "install_card" ||
    action.source !== sourceIce.instanceId ||
    action.payload?.placement !== "ice" ||
    action.payload.serverId !== targetServerId ||
    !isInstallQuoteTarget(targetServerId)
  )
    return undefined;
  const result = readPostInstallEffectiveRunQuote(
    action,
    sourceIce.instanceId,
    sourceIce.definitionId,
    targetServerId,
    input.playerView.stateVersion,
  );
  return result?.status === "known" ? result.quote : undefined;
}

function isInstallQuoteTarget(
  value: string,
): value is VisibleCorpRezCostQuote["targetServerId"] {
  return (
    value === "hq" ||
    value === "rd" ||
    value === "archives" ||
    value === "new_remote" ||
    /^r[0-9]+$/.test(value)
  );
}

function noVisibleBreakerAnswerForInstall(
  input: AiDecisionInput,
  action: LegalAction,
  source: VisibleCard | undefined,
  serverId: string,
): boolean {
  const rig = input.playerView.opponent.rig;
  if (!source?.definitionId || !rig) return false;
  const encounter = currentPostInstallEffectiveRunQuote(
    input,
    action,
    source,
    serverId,
  );
  if (!encounter) return false;
  return rig.every((breaker) => {
    if (
      !breaker.known ||
      !breaker.definitionId ||
      !planningCardFactsByDefinitionId(breaker.definitionId)
    )
      return false;
    if (breaker.maintenance) return true;
    const coverage = visibleBreakerCoverageQuote({
      breakerDefinitionId: breaker.definitionId,
      ...(breaker.selectedSubtype
        ? { selectedSubtype: breaker.selectedSubtype }
        : {}),
      iceDefinitionId: encounter.iceDefinitionId,
      ...(source.subtypes ? { iceSubtypes: source.subtypes } : {}),
      subroutines: encounter.subroutines,
    });
    return coverage === undefined || coverage.coverageStatus === "none";
  });
}

export function corpSpendConsumesKnownCentralRezReserve(
  input: AiDecisionInput,
  centralAllocation: CorpCorePlanDomain["centralDefenseAllocation"],
  creditsAfterInstall: number,
  clicksAfterInstall: number,
  claimScope?:
    | {
        kind: "funded_terminal_score_admission";
        leavingHqCardId?: string;
        securedAgendaPoints?: number;
      }
    | {
        /** Already paid in this exact profile's expense, not a second reserve. */
        kind: "bound_fixed_rez_profile";
        paidIceInstanceId: string;
      },
): boolean {
  return (
    centralRezReserveConsumedBySpend(
      input,
      centralAllocation,
      creditsAfterInstall,
      clicksAfterInstall,
      claimScope,
    ) !== undefined
  );
}

function centralRezReserveConsumedBySpend(
  input: AiDecisionInput,
  centralAllocation: CorpCorePlanDomain["centralDefenseAllocation"],
  creditsAfterInstall: number,
  clicksAfterInstall: number,
  claimScope?: Parameters<typeof corpSpendConsumesKnownCentralRezReserve>[4],
): "hq" | "rd" | undefined {
  const { credits, clicks } = input.playerView.own;
  // Keep the currently funded portfolio available throughout this step. Check
  // additional, reachable reserve separately using the remaining normal clicks.
  const currentLoss = centralProtectionClaimLost(
    input,
    centralAllocation,
    credits,
    creditsAfterInstall,
    claimScope,
  );
  if (currentLoss || claimScope?.kind === "funded_terminal_score_admission")
    return currentLoss;
  const basicFunding = input.legalActions.flatMap((action) => {
    if (
      action.side !== "corp" ||
      action.type !== "gain_credit" ||
      action.source !== "basic_action" ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      action.payload?.effectKind !== "gain_credits"
    )
      return [];
    const gain = action.payload.gainCreditsAmount;
    const costs = costProfileForAction(action);
    if (
      typeof gain !== "number" ||
      !Number.isSafeInteger(gain) ||
      gain <= 0 ||
      costs.costKnownStatus !== "known" ||
      costs.additionalCosts.length !== 0 ||
      costs.creditCost !== 0 ||
      typeof costs.clickCost !== "number" ||
      !Number.isSafeInteger(costs.clickCost) ||
      costs.clickCost <= 0
    )
      return [];
    return [{ gain, clicks: costs.clickCost }];
  });

  function fundedCredits(balance: number, remainingClicks: number) {
    const additional = Math.max(
      0,
      ...basicFunding.map(
        (funding) =>
          Math.floor(Math.max(0, remainingClicks) / funding.clicks) *
          funding.gain,
      ),
    );
    return balance + additional;
  }
  const availableBefore = fundedCredits(credits, clicks);
  const availableAfter = fundedCredits(creditsAfterInstall, clicksAfterInstall);
  if (availableBefore === credits && availableAfter === creditsAfterInstall)
    return undefined;
  return centralProtectionClaimLost(
    input,
    centralAllocation,
    availableBefore,
    availableAfter,
    claimScope,
  );
}

function centralProtectionClaimLost(
  input: AiDecisionInput,
  centralAllocation: CorpCorePlanDomain["centralDefenseAllocation"],
  availableBefore: number,
  availableAfter: number,
  claimScope: Parameters<typeof corpSpendConsumesKnownCentralRezReserve>[4],
): "hq" | "rd" | undefined {
  if (availableAfter >= availableBefore) return undefined;
  const liquidTerminalScore =
    claimScope?.kind === "funded_terminal_score_admission";
  const { claims, unknownServerIds } = corpServerProtectionClaims(
    input,
    liquidTerminalScore ? claimScope.leavingHqCardId : undefined,
    {
      centralOnly: true,
      availableCorpCredits: availableBefore,
      includeMaterialTax: true,
      terminalOnly: liquidTerminalScore,
    },
  );
  const preferredServer =
    centralAllocation?.status === "known"
      ? centralAllocation.selectedServerId
      : undefined;
  const orderedClaims =
    preferredServer === undefined
      ? claims
      : [...claims].sort(
          (left, right) =>
            Number(right.terminal) - Number(left.terminal) ||
            right.expectedPoints - left.expectedPoints ||
            Number(right.serverId === preferredServer) -
              Number(left.serverId === preferredServer) ||
            left.credits - right.credits,
        );
  for (const claim of orderedClaims) {
    if (
      (claim.serverId !== "hq" && claim.serverId !== "rd") ||
      claim.credits > availableBefore
    )
      continue;
    if (
      liquidTerminalScore &&
      claim.serverId === "hq" &&
      claim.credits > availableAfter &&
      claims.length === 1 &&
      unknownServerIds.length === 0 &&
      claimScope.leavingHqCardId !== undefined &&
      claimScope.securedAgendaPoints !== undefined &&
      scorePreservesHqAccessProtection(input, claim, {
        agendaId: claimScope.leavingHqCardId,
        points: claimScope.securedAgendaPoints,
        endCredits: availableAfter,
      })
    )
      return undefined;
    availableBefore -= claim.credits;
    const prepaidIceId =
      claimScope?.kind === "bound_fixed_rez_profile"
        ? claimScope.paidIceInstanceId
        : undefined;
    const prepaidCost =
      prepaidIceId !== undefined && claim.iceIds.includes(prepaidIceId)
        ? input.playerView.servers
            .find((server) => server.id === claim.serverId)
            ?.ice.find((ice) => ice.instanceId === prepaidIceId)
            ?.effectiveRezCostQuote
        : undefined;
    const prepaidCredits =
      prepaidCost?.complete && prepaidCost.costKind === "fixed"
        ? prepaidCost.finalCredits
        : 0;
    availableAfter -= claim.credits - prepaidCredits;
    if (availableAfter < 0) return claim.serverId;
  }
  return undefined;
}

const GLOBAL_DEFENSE_SCORE_RESERVE: CorpScoreReserve = {
  creditBreakdown: [],
  hardClickReserve: 0,
};
const GLOBAL_DEFENSE_ACCESS_TARGET = { numerator: 1, denominator: 2 };

export function assessGlobalDefenseEntrance(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  available: Readonly<{ credits: number; clicks: number }> = input.playerView
    .own,
) {
  const view = input.playerView;
  return assessBestFundedCorpScoreProtection({
    serverIce: server.ice,
    serverRoot: visibleInstalledRoot(server),
    runnerRig: view.opponent.rig ?? [],
    runnerSetAside: view.specialZones?.setAside ?? [],
    ...(view.opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: view.opponent.memoryUsed }
      : {}),
    ...(view.opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: view.opponent.memoryLimit }
      : {}),
    runnerCredits: view.opponent.credits,
    targetServerId: server.id,
    observedAtStateVersion: view.stateVersion,
    availableCorpCredits: available.credits,
    availableCorpClicks: available.clicks,
    availableCorpAgendaPoints: view.own.agendaPoints,
    scoreReserve: GLOBAL_DEFENSE_SCORE_RESERVE,
    maximumRunnerAccessSuccessProbability: GLOBAL_DEFENSE_ACCESS_TARGET,
  });
}

/** Budget for a second central, conditional on keeping the first available.
 * The two individual quotes stay in the current Engine credit frame. */
export function centralPairBudget(
  input: AiDecisionInput,
  serverId: string,
  allocation: CorpCorePlanDomain["centralDefenseAllocation"],
  route: NonNullable<CorpGenericDefenseSignal["installRoute"]>,
) {
  const { own, servers, stateVersion } = input.playerView;
  const p = route.projection;
  if (
    (serverId !== "hq" && serverId !== "rd") ||
    allocation?.status !== "known" ||
    allocation.selectedServerId === serverId ||
    allocation.canonicalNearTieCandidateServerIds.length ||
    allocation.hqHold.status !== "ineligible" ||
    allocation.evidence[allocation.selectedServerId].threat !== "material" ||
    allocation.evidence[serverId].threat !== "none" ||
    !servers.some((s) => s.id === serverId && s.ice.length === 0) ||
    own.installRezOnlyCredits ||
    route.disposition !== "productive" ||
    route.progressKind !== "engine_certified_access" ||
    !p.funded ||
    !p.preservesReserves ||
    p.effect !== "satisfied" ||
    p.targetServerId !== serverId ||
    p.after.rezSearchIncomplete ||
    p.after.totalSelectedAgendaPointCost !== 0 ||
    p.after.protection.runnerAccessSuccessProbability.numerator !== 0 ||
    p.selectedRezCosts.length !== 1 ||
    p.selectedRezCosts[0]!.iceInstanceId !== p.sourceCardInstanceId ||
    p.creditsAfterDefense !==
      own.credits - p.installCredits - p.after.totalSelectedRezCost ||
    p.clicksAfterDefense !== own.clicks - p.installClicks
  )
    return;
  const fort = allocation.selectedServerId;
  const claim = corpServerProtectionClaims(input, undefined, {
    centralOnly: true,
    includeMaterialTax: true,
  }).claims.find((c) => c.serverId === fort && !c.terminal);
  if (
    !claim ||
    claim.observedAtStateVersion !== stateVersion ||
    claim.credits <= 0 ||
    claim.credits > own.credits ||
    claim.iceIds.length !== 1
  )
    return;
  const ice = servers
    .find((s) => s.id === fort)
    ?.ice.find((c) => c.instanceId === claim.iceIds[0]);
  const q = ice?.effectiveRezCostQuote;
  if (
    !ice ||
    ice.rezzed !== false ||
    !q?.complete ||
    q.costKind !== "fixed" ||
    q.context !== "installed" ||
    q.expiresAtStateVersion !== stateVersion ||
    q.cardId !== ice.instanceId ||
    q.targetServerId !== fort ||
    q.projectedServerId !== fort ||
    q.mandatoryAdditionalCosts.agendaPoints !== 0 ||
    q.finalCredits !== claim.credits
  )
    return;
  const target =
    claim.credits +
    p.installCredits +
    p.after.totalSelectedRezCost +
    p.after.totalScoreReserveCredits;
  return {
    fort,
    ice: ice.instanceId,
    credits: claim.credits,
    target,
    gap: Math.max(0, target - own.credits),
    stateVersion,
  };
}

export function corpGlobalDefenseInstallRouteAssessment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
  centralAllocation: CorpCorePlanDomain["centralDefenseAllocation"],
  facts: CorpDefenseDomainSignalFacts,
  paymentBudget?: Readonly<{ credits: number; clicks: number }>,
): CorpGlobalDefenseInstallRouteAssessment {
  if (serverId === "new_remote") {
    return {
      knowledge: "known",
      disposition: "effect_missing",
      evidenceCode:
        "corp_global_defense_cannot_invent_an_unbound_new_remote_objective",
    };
  }
  const available = paymentBudget ?? input.playerView.own;
  if (
    serverId === "archives" &&
    !input.playerView.own.heapOrArchives.some(
      (card) => card.known && card.type === "agenda",
    )
  ) {
    const offServerAccess = readCorpPublicOffServerAccessThreat(
      input,
      serverId,
    );
    if (offServerAccess === undefined)
      return {
        knowledge: "unknown",
        evidenceCode: "corp_off_server_access_threat_current_facts_unknown",
      };
    if (offServerAccess.threat === "none")
      return {
        knowledge: "known",
        disposition: "effect_missing",
        evidenceCode:
          "corp_archives_ice_install_has_no_visible_agenda_pressure",
      };
  }
  if (!facts.hasExactNonNegativeCostProfile(candidate)) {
    return {
      knowledge: "unknown",
      evidenceCode:
        "corp_ice_install_assessment_unknown:install_cost_semantics_unknown",
    };
  }
  const projectedInstallCredits = candidate.costProfile.creditCost;
  const projectedInstallClicks = candidate.costProfile.clickCost;
  if (
    projectedInstallCredits === undefined ||
    projectedInstallClicks === undefined
  ) {
    return {
      knowledge: "unknown",
      evidenceCode:
        "corp_ice_install_assessment_unknown:install_cost_semantics_unknown",
    };
  }
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  const server = input.playerView.servers.find(
    (candidateServer) => candidateServer.id === serverId,
  );
  if (!action || !server) {
    return {
      knowledge: "unknown",
      evidenceCode:
        "corp_ice_install_assessment_unknown:action_or_server_binding_unknown",
    };
  }
  const sourceCard = input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === action.source,
  );
  const sourceDefense = corpIceInstallDefenseProfile(
    input,
    action,
    sourceCard,
    serverId,
  );
  const positionEffect = corpIceInstallPositionEffect(
    input,
    action,
    sourceCard,
    serverId,
  );
  if (!sourceDefense || positionEffect !== "not_excluded_by_position") {
    return positionEffect === "unknown" ||
      (positionEffect === "not_excluded_by_position" && !sourceDefense)
      ? {
          knowledge: "unknown",
          evidenceCode: "corp_ice_install_position_effect_quote_unknown",
        }
      : {
          knowledge: "known",
          disposition: "effect_missing",
          evidenceCode:
            "corp_ice_install_future_effect_has_no_following_encounter",
        };
  }
  const threatenedCentralWithLostReserve =
    (server?.ice.length ?? 0) > 0
      ? centralRezReserveConsumedBySpend(
          input,
          centralAllocation,
          available.credits - projectedInstallCredits,
          available.clicks - projectedInstallClicks,
        )
      : undefined;
  if (threatenedCentralWithLostReserve !== undefined) {
    return {
      knowledge: "known",
      disposition: "effect_missing",
      evidenceCode: `corp_additional_ice_install_consumes_known_central_rez_reserve:${threatenedCentralWithLostReserve}`,
    };
  }
  const centralIceCounts = ["hq", "rd"].map(
    (centralServerId) =>
      input.playerView.servers.find(
        (candidateServer) => candidateServer.id === centralServerId,
      )?.ice.length ?? Number.MAX_SAFE_INTEGER,
  );
  const structurallyLeastProtectedCentral =
    (serverId === "hq" || serverId === "rd") &&
    (server?.ice.length ?? Number.MAX_SAFE_INTEGER) ===
      Math.min(...centralIceCounts);
  const boundedUnknownCentralCoverage =
    (serverId === "hq" || serverId === "rd") &&
    centralAllocation?.status !== "known" &&
    server?.ice.length === 0 &&
    available.clicks >= 1 &&
    sourceDefense.isVisibleIce &&
    (sourceDefense.hasImmediateStop ||
      sourceDefense.hasMeaningfulTaxOrDamage ||
      sourceDefense.hasEncounterDisruption) &&
    action.source !== "basic_action" &&
    action.source !== "game_rule" &&
    corpIceInstallHasCurrentCompleteRezQuote(
      input,
      action,
      action.source,
      serverId,
    );
  const scoreMaterialCapacityRelease =
    input.playerView.own.gripOrHq.length > input.playerView.own.maxHandSize &&
    !input.playerView.own.gripOrHq.some(
      (card) => card.known && card.type === "agenda",
    ) &&
    available.clicks >= 2 &&
    (() => {
      const inventory = corpKnownAgendaInventory(input);
      return (
        inventory !== undefined &&
        inventory.remainingStealableAgendaPoints !== 0
      );
    })() &&
    input.legalActions.some(
      (legalAction) =>
        legalAction.side === "corp" &&
        legalAction.type === "draw_card" &&
        legalAction.source === "basic_action" &&
        legalAction.expiresAtStateVersion === input.playerView.stateVersion,
    ) &&
    sourceDefense.isVisibleIce &&
    (sourceDefense.hasImmediateStop ||
      sourceDefense.hasMeaningfulTaxOrDamage ||
      sourceDefense.hasEncounterDisruption) &&
    (facts.archivesHasVisibleKnownAgenda(input)
      ? serverId === "archives"
      : (centralAllocation?.status === "known" &&
          centralAllocation.selectedServerId === serverId) ||
        (centralAllocation?.status !== "known" &&
          structurallyLeastProtectedCentral)) &&
    action.source !== "basic_action" &&
    action.source !== "game_rule" &&
    corpIceInstallHasCurrentCompleteRezQuote(
      input,
      action,
      action.source,
      serverId,
    );
  const agendaCapacityDefenseConversion =
    (serverId === "hq" || serverId === "rd") &&
    input.playerView.own.gripOrHq.length >= input.playerView.own.maxHandSize &&
    input.playerView.own.gripOrHq.some(
      (card) => card.known && card.type === "agenda",
    ) &&
    available.clicks >= 1 &&
    sourceDefense.isVisibleIce &&
    (sourceDefense.hasImmediateStop ||
      sourceDefense.hasMeaningfulTaxOrDamage ||
      sourceDefense.hasEncounterDisruption) &&
    (centralAllocation?.status === "known"
      ? centralAllocation.selectedServerId === serverId &&
        centralDefenseAllocationHasMaterialPressure(centralAllocation, serverId)
      : boundedUnknownCentralCoverage) &&
    action.source !== "basic_action" &&
    action.source !== "game_rule" &&
    corpIceInstallHasCurrentCompleteRezQuote(
      input,
      action,
      action.source,
      serverId,
    );
  if (
    (serverId === "hq" || serverId === "rd") &&
    centralAllocation?.status !== "known" &&
    !scoreMaterialCapacityRelease &&
    !agendaCapacityDefenseConversion &&
    !boundedUnknownCentralCoverage
  ) {
    return {
      knowledge: "unknown",
      evidenceCode:
        "corp_ice_install_assessment_unknown:central_defense_allocation_unknown",
    };
  }
  if (
    isRemoteServerId(serverId) &&
    server?.root.length === 0 &&
    server.ice.length >= 2
  ) {
    return {
      knowledge: "known",
      disposition: "effect_missing",
      evidenceCode:
        "corp_global_defense_cannot_overlayer_an_unbound_empty_remote",
    };
  }
  const serverIce = server.ice;
  const unrealizedCentralLayersLackObservedPressure =
    (serverId === "hq" || serverId === "rd") &&
    serverIce.length >= 3 &&
    serverIce.every((ice) => ice.rezzed !== true) &&
    centralAllocation?.status === "known" &&
    centralAllocation.evidence[serverId].isMultiaccess === false &&
    centralAllocation.evidence[serverId].recentRunOrAccessEvents === 0 &&
    centralAllocation.evidence[serverId].recentSuccessfulAccessRunnerTurns ===
      0 &&
    centralAllocation.evidence[serverId].serverBoundEffectIds.length === 0;
  if (unrealizedCentralLayersLackObservedPressure) {
    return {
      knowledge: "known",
      disposition: "effect_missing",
      evidenceCode:
        "corp_central_unrealized_layers_require_observed_access_pressure",
    };
  }
  const hasResidentRemoteAgenda = input.playerView.servers.some(
    (candidateServer) =>
      isRemoteServerId(candidateServer.id) &&
      candidateServer.root.some((card) => card.known && card.type === "agenda"),
  );
  const scorelineCentralTaxAllocation =
    (serverId === "hq" || serverId === "rd") &&
    centralAllocation?.status === "known" &&
    centralAllocation.selectedServerId === serverId &&
    serverIce.length > 0 &&
    hasResidentRemoteAgenda &&
    projectedInstallClicks === available.clicks &&
    candidate.sourceDefinitionId !== undefined &&
    corpHandDuplicateCount(input, candidate.sourceDefinitionId) > 1 &&
    sourceDefense.isVisibleIce &&
    !sourceDefense.hasImmediateStop &&
    (sourceDefense.hasMeaningfulTaxOrDamage ||
      sourceDefense.hasEncounterDisruption) &&
    noVisibleBreakerAnswerForInstall(input, action, sourceCard, serverId) &&
    action.source !== "basic_action" &&
    action.source !== "game_rule" &&
    corpIceInstallHasCurrentCompleteRezQuote(
      input,
      action,
      action.source,
      serverId,
    );
  const baseline = assessGlobalDefenseEntrance(input, server, available);
  if (baseline.knowledge === "unknown") {
    return {
      knowledge: "unknown",
      evidenceCode: `corp_ice_install_assessment_unknown:${baseline.unknownReason}`,
    };
  }
  if (
    compareExactProbabilities(
      baseline.protection.runnerAccessSuccessProbability,
      { numerator: 0, denominator: 1 },
    ) === 0 &&
    !scorelineCentralTaxAllocation &&
    !scoreMaterialCapacityRelease
  ) {
    // Hand pressure does not establish additional defense value when the
    // current funded route already prevents access. In particular it must
    // not spend a score project's developing budget merely to empty HQ.
    return {
      knowledge: "known",
      disposition: "effect_missing",
      evidenceCode:
        "corp_ice_install_cannot_reduce_engine_certified_zero_access_probability",
    };
  }
  const need: CorpFundedRemoteAccessRiskNeed = {
    needId: `global-defense-access:${serverId}`,
    parentProjectId: `defend_servers:${serverId}`,
    targetServerId:
      serverId as CorpFundedRemoteAccessRiskNeed["targetServerId"],
    observedAtStateVersion: input.playerView.stateVersion,
    objective: {
      kind: "funded_remote_access_risk",
      maximumRunnerAccessSuccessProbability: GLOBAL_DEFENSE_ACCESS_TARGET,
      policySource: "corp_global_defense_visible_access_risk",
    },
    scoreReserve: GLOBAL_DEFENSE_SCORE_RESERVE,
    baseline,
  };
  const isEmptyCentral =
    (serverId === "hq" || serverId === "rd") && serverIce.length === 0;
  const targetCentralEvidence =
    centralAllocation?.status === "known" &&
    (serverId === "hq" || serverId === "rd")
      ? centralAllocation.evidence[serverId]
      : undefined;
  const selectedCentralEvidence =
    centralAllocation?.status === "known" &&
    centralAllocation.selectedServerId === serverId
      ? targetCentralEvidence
      : undefined;
  const otherCentralAlreadyProtected =
    serverId === "hq" || serverId === "rd"
      ? (input.playerView.servers.find(
          (candidateServer) =>
            candidateServer.id === (serverId === "hq" ? "rd" : "hq"),
        )?.ice.length ?? 0) > 0
      : false;
  const hasSelectedCentralPressure =
    targetCentralEvidence !== undefined &&
    (targetCentralEvidence.recentRunOrAccessEvents > 0 ||
      targetCentralEvidence.recentSuccessfulAccessRunnerTurns > 0 ||
      targetCentralEvidence.serverBoundEffectIds.length > 0) &&
    (selectedCentralEvidence !== undefined || otherCentralAlreadyProtected);
  const hasStructuredDefenseValue =
    sourceDefense.hasImmediateStop ||
    sourceDefense.hasMeaningfulTaxOrDamage ||
    sourceDefense.hasEncounterDisruption;
  const establishesMissingCentralCoverage =
    isEmptyCentral &&
    otherCentralAlreadyProtected &&
    sourceDefense.isVisibleIce &&
    hasStructuredDefenseValue;
  const preferQualitativeSourceProgress =
    scorelineCentralTaxAllocation ||
    scoreMaterialCapacityRelease ||
    agendaCapacityDefenseConversion ||
    boundedUnknownCentralCoverage ||
    (isEmptyCentral &&
      !hasResidentRemoteAgenda &&
      (establishesMissingCentralCoverage ||
        (hasSelectedCentralPressure && hasStructuredDefenseValue)));
  const offServerTraceBudget =
    server?.ice.length === 0 &&
    !server.statuses?.some((status) => status.kind === "run_prohibited") &&
    readCorpPublicOffServerAccessThreat(input, serverId)?.threat === "terminal"
      ? terminalOffServerTraceBudget(input.playerView)
      : undefined;
  const projection = projectCorpFundedIceInstallRoute({
    need,
    action,
    currentStateVersion: input.playerView.stateVersion,
    currentCorpCredits: available.credits,
    currentCorpClicks: available.clicks,
    currentCorpAgendaPoints: input.playerView.own.agendaPoints,
    visibleCorpHand: input.playerView.own.gripOrHq,
    ...(server ? { currentServer: server } : {}),
    runnerRig: input.playerView.opponent.rig ?? [],
    runnerSetAside: input.playerView.specialZones?.setAside ?? [],
    ...(input.playerView.opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: input.playerView.opponent.memoryUsed }
      : {}),
    ...(input.playerView.opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: input.playerView.opponent.memoryLimit }
      : {}),
    runnerCredits: input.playerView.opponent.credits,
    projectedInstallCredits,
    projectedInstallClicks,
    ...(offServerTraceBudget
      ? { terminalOffServerTraceBudget: offServerTraceBudget }
      : {}),
    ...(preferQualitativeSourceProgress
      ? { preferPostInstallSourceProgress: true }
      : {}),
  });
  if (projection.knowledge !== "known") {
    return {
      knowledge: "unknown",
      evidenceCode: `corp_ice_install_assessment_unknown:${projection.unknownReason}`,
    };
  }
  if (
    projection.certifiedZeroBidTraceStopId &&
    corpSpendConsumesKnownCentralRezReserve(
      input,
      centralAllocation,
      projection.creditsAfterDefense,
      projection.clicksAfterDefense,
    )
  )
    return {
      knowledge: "known",
      disposition: "effect_missing",
      evidenceCode: "corp_off_server_ice_install_consumes_central_rez_reserve",
    };
  if (
    projection.preservesReserves &&
    (projection.effect === "progress" || projection.effect === "satisfied")
  ) {
    return {
      knowledge: "known",
      disposition: "productive",
      progressKind: "engine_certified_access",
      rezFundingGap: 0,
      projection,
    };
  }
  const sourceRezCredits =
    action.payload?.postInstallRezQuoteComplete === true &&
    typeof action.payload.postInstallRezQuoteFinalCredits === "number" &&
    Number.isSafeInteger(action.payload.postInstallRezQuoteFinalCredits) &&
    action.payload.postInstallRezQuoteFinalCredits >= 0
      ? action.payload.postInstallRezQuoteFinalCredits
      : undefined;
  if (sourceRezCredits === undefined) {
    return {
      knowledge: "unknown",
      evidenceCode:
        "corp_ice_install_assessment_unknown:post_install_rez_quote_missing_after_known_projection",
    };
  }
  const sourceRezFundingGap = Math.max(
    0,
    sourceRezCredits - (available.credits - projectedInstallCredits),
  );
  const minimumSatisfyingRezCredits = projection.after.minimumSatisfyingRezCost;
  const postInstallRezCredits =
    typeof minimumSatisfyingRezCredits === "number" &&
    Number.isSafeInteger(minimumSatisfyingRezCredits) &&
    minimumSatisfyingRezCredits >= 0
      ? minimumSatisfyingRezCredits
      : undefined;
  const creditsAfterInstall = available.credits - projectedInstallCredits;
  const rezFundingGap =
    postInstallRezCredits === undefined
      ? undefined
      : Math.max(0, postInstallRezCredits - creditsAfterInstall);
  const selectedCentralThreat = targetCentralEvidence?.threat ?? "none";
  const routeRezFundingGap = rezFundingGap ?? sourceRezFundingGap;
  const qualitativeProgressHasNoKnownFundingGap =
    sourceRezFundingGap === 0 &&
    (projection.after.minimumAdditionalCreditsToSatisfy ?? 0) === 0 &&
    (projection.after.minimumAdditionalClicksToSatisfy ?? 0) === 0;
  const fundedStructuredCentralProgress =
    preferQualitativeSourceProgress &&
    projection.preservesReserves &&
    qualitativeProgressHasNoKnownFundingGap;
  const stagedCentralProgress =
    preferQualitativeSourceProgress &&
    projection.preservesReserves &&
    (selectedCentralThreat === "acute" ||
      selectedCentralThreat === "terminal") &&
    projectedInstallClicks === available.clicks &&
    routeRezFundingGap > 0 &&
    routeRezFundingGap <= 3;
  const scorelineCentralTaxProgress =
    scorelineCentralTaxAllocation &&
    projection.preservesReserves &&
    sourceRezFundingGap <= 3;
  const scoreMaterialCapacityProgress =
    scoreMaterialCapacityRelease &&
    projection.preservesReserves &&
    sourceRezFundingGap <= 3;
  const agendaCapacityDefenseProgress =
    agendaCapacityDefenseConversion &&
    projection.preservesReserves &&
    // Existing unfunded options already release HQ capacity. Without new
    // observed pressure, staging more of them does not advance this goal.
    !(
      serverIce.filter((ice) => ice.rezzed !== true).length >= 2 &&
      targetCentralEvidence?.recentRunOrAccessEvents === 0 &&
      targetCentralEvidence.recentSuccessfulAccessRunnerTurns === 0 &&
      targetCentralEvidence.isMultiaccess === false &&
      targetCentralEvidence.serverBoundEffectIds.length === 0 &&
      selectedCentralThreat !== "acute" &&
      selectedCentralThreat !== "terminal"
    ) &&
    corpAgendaCapacityIceStagingHasProportionateOpportunityCost({
      serverIce,
      sourceRezCredits,
      creditsAfterInstall,
      projectedInstallCredits,
      selectedCentralThreat,
    });
  if (
    fundedStructuredCentralProgress ||
    scorelineCentralTaxProgress ||
    scoreMaterialCapacityProgress ||
    agendaCapacityDefenseProgress ||
    stagedCentralProgress
  ) {
    return {
      knowledge: "known",
      disposition: "productive",
      progressKind: scorelineCentralTaxProgress
        ? "scoreline_central_tax_allocation"
        : scoreMaterialCapacityProgress
          ? "score_material_capacity_release"
          : agendaCapacityDefenseProgress
            ? "agenda_capacity_defense_conversion"
            : fundedStructuredCentralProgress
              ? "funded_structured_central_defense"
              : "staged_central_defense",
      rezFundingGap: routeRezFundingGap,
      projection,
    };
  }
  const usefulEffectFundingGap =
    projection.after.minimumAdditionalCreditsToSatisfy;
  return knownInstallRouteHasUsefulEffectBlockedByFunding(projection) &&
    typeof usefulEffectFundingGap === "number"
    ? {
        knowledge: "known",
        disposition: "funding_only",
        progressKind: "funding_required",
        rezFundingGap: usefulEffectFundingGap,
        projection,
      }
    : {
        knowledge: "known",
        disposition: "effect_missing",
        evidenceCode:
          "corp_ice_install_has_no_executable_funded_or_project_bound_defense_route",
      };
}

/**
 * Hand relief may justify staging ICE before it can be rezzed, especially for
 * the first few layers. It is not, however, a blank cheque for spending the
 * whole credit pool on another unfunded outer layer while several inner
 * layers are still unrezzed. Exact access improvement remains admitted by the
 * primary projection above; this only bounds the qualitative
 * agenda-capacity conversion route.
 */
function corpAgendaCapacityIceStagingHasProportionateOpportunityCost(params: {
  serverIce: readonly Readonly<{ rezzed?: boolean }>[];
  sourceRezCredits: number;
  creditsAfterInstall: number;
  projectedInstallCredits: number;
  selectedCentralThreat: string;
}): boolean {
  const rezFundingGap = Math.max(
    0,
    params.sourceRezCredits - params.creditsAfterInstall,
  );
  const unrezzedLayerCount = params.serverIce.filter(
    (ice) => ice.rezzed === false,
  ).length;

  return (
    rezFundingGap <= 3 ||
    params.serverIce.length < 3 ||
    params.projectedInstallCredits === 0 ||
    ((params.selectedCentralThreat === "acute" ||
      params.selectedCentralThreat === "terminal") &&
      unrezzedLayerCount === 0)
  );
}

function centralDefenseAllocationHasMaterialPressure(
  allocation: Extract<
    NonNullable<CorpCorePlanDomain["centralDefenseAllocation"]>,
    { status: "known" }
  >,
  serverId: "hq" | "rd",
): boolean {
  const evidence = allocation.evidence[serverId];
  return (
    evidence.threat !== "none" ||
    evidence.expectedAgendaLoss.numerator > 0 ||
    evidence.expectedTrashableLoss.numerator > 0 ||
    evidence.isMultiaccess ||
    evidence.recentRunOrAccessEvents > 0 ||
    evidence.recentSuccessfulAccessRunnerTurns > 0 ||
    evidence.serverBoundEffectIds.length > 0
  );
}

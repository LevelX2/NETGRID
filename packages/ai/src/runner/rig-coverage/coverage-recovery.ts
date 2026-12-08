import {
  currentRunnerProgramSwapInstallProjection,
  hasCurrentDirectProgramInstallAlternative,
} from "../../actions/runner-program-swap-facts";
import { runnerInstallTargetDefinitionId } from "../../runtime/runner-action-source-facts";
import { RUNNER_BREAKER_COVERAGE_ROLES } from "../../plans/runner-coverage-contracts";
import {
  runnerCandidateSourceDefinitionId,
  runnerInstallSourceInstanceId,
} from "../../runtime/runner-action-source-facts";
import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import type {
  BreakerCapability,
  DeckCapabilityProfile,
} from "../../deck-capabilities";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";
import { runnerInstallDefinitionCoversCoverageGap } from "./coverage-plan-module";
import {
  runnerRolesCoverCoverageGap,
  type RunnerCoverageGapSignal,
} from "../../plans/runner-coverage-contracts";
import { visibleCardCoversRequiredCoverage } from "./runner-search-coverage-need";
import {
  assessKnownRezzedIcePath,
  runnerKnownPathAssessmentIsCostNoAccess,
} from "../../visible-run-analysis";
import { runnerDrawProjectionFor } from "../../actions/action-economy-projection";
import {
  mergedPublicHistory,
  serverIdFromEvent,
} from "../../public-event-history";
import { visibleIcePathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import {
  runnerVisibleBreakerUpgradeInstallRoute,
  runnerVisibleBreakerUpgradeMemoryBlockedInstallRoute,
} from "./coverage-breaker-upgrades";
import {
  runnerBreakerCapabilityCoversRole,
  runnerVisibleDeckBreaker,
} from "./coverage-card-facts";
import { RUNNER_BREAKER_UPGRADE_CLICK_VALUE } from "./runner-breaker-upgrade-economics";
import { projectRunnerRigForKnownPath } from "./projected-rig-path";
export type RunnerCostEffectiveCoverageRecovery = Readonly<{
  requiredRole: RunnerCoverageGapSignal["requiredRole"];
  totalRecoveryCost: number;
  sameTurnPreparation?: true;
  sameTurnRunConversion?: RunnerCoverageGapSignal["sameTurnRunConversion"];
  visibleAnswer?: VisibleCard;
  installActionId?: string;
  deckHasAlternative: boolean;
  targetDefinitionId?: number;
  recoveryMode:
    | "install_visible_answer"
    | "search_known_alternative"
    | "draw_for_known_role";
  evidenceCodes: string[];
}>;

export function runnerCostEffectiveCoverageRecovery(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  evaluation: RunnerRunTargetEvaluation,
  deckCapabilities: DeckCapabilityProfile,
  minimumHandBuffer: number,
): RunnerCostEffectiveCoverageRecovery | undefined {
  // Missing coverage identifies one blocking role. Cost recovery instead
  // compares every role against the entire known path: a cheaper answer to
  // another ICE can make that same path payable. Preserve the existing
  // visible-answer/search/draw order, then compare the complete cost.
  const modeOrder = {
    install_visible_answer: 0,
    search_known_alternative: 1,
    draw_for_known_role: 2,
  };
  return RUNNER_BREAKER_COVERAGE_ROLES.flatMap((role) => {
    const recovery = runnerCostEffectiveCoverageRecoveryForRole(
      input,
      candidates,
      evaluation,
      role,
      deckCapabilities,
      minimumHandBuffer,
    );
    return recovery ? [recovery] : [];
  }).sort(
    (left, right) =>
      modeOrder[left.recoveryMode] - modeOrder[right.recoveryMode] ||
      left.totalRecoveryCost - right.totalRecoveryCost ||
      RUNNER_BREAKER_COVERAGE_ROLES.findIndex(
        (role) => role === left.requiredRole,
      ) -
        RUNNER_BREAKER_COVERAGE_ROLES.findIndex(
          (role) => role === right.requiredRole,
        ),
  )[0];
}

export function runnerCostEffectiveCoverageRecoveryForRole(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  evaluation: RunnerRunTargetEvaluation,
  role: RunnerCoverageGapSignal["requiredRole"],
  deckCapabilities: DeckCapabilityProfile,
  minimumHandBuffer: number,
): RunnerCostEffectiveCoverageRecovery | undefined {
  const reserveDefersFundedCentralRun =
    (evaluation.targetKind === "hq" || evaluation.targetKind === "rd") &&
    evaluation.targetServerId === evaluation.accessServerId &&
    evaluation.runActionProjection.sourceKind === "basic_action" &&
    evaluation.pathPassability === "reachable" &&
    evaluation.recommendation === "gain_credits_first" &&
    evaluation.fundingNeed.reason === "post_run_floor_gap" &&
    evaluation.routeQuote?.reachability === "guaranteed_access" &&
    evaluation.routeQuote.fundingGap === 0 &&
    evaluation.routeQuote.effects.length === 0 &&
    (evaluation.routeQuote.conditionalRiskReasons?.length ?? 0) === 0 &&
    evaluation.prerunReserveQuote?.status === "not_required" &&
    evaluation.score > 0;
  if (
    (evaluation.pathPassability !== "blocked_unpayable" &&
      !reserveDefersFundedCentralRun) ||
    evaluation.pathCost <= 0 ||
    !Number.isSafeInteger(evaluation.pathCost) ||
    evaluation.knownAccessState === "known_no_current_payoff" ||
    evaluation.accessPayoff === "known_low_value" ||
    (evaluation.accessPayoffContestable === false &&
      evaluation.accessPayoffRequiresFunding !== true)
  ) {
    return undefined;
  }
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === evaluation.targetServerId,
  );
  if (
    !server ||
    server.ice.length === 0 ||
    server.ice.some((ice) => !ice.known || ice.rezzed !== true)
  ) {
    return undefined;
  }
  // Compare the current and prospective rig under the same funded path budget.
  // A cash-poor trace quote may otherwise add both break and bid reserves,
  // while the prospective path chooses the cheaper funded avoidance route.
  const comparisonBudget = Math.max(
    evaluation.pathCost,
    input.playerView.own.credits,
  );
  const currentPath = assessKnownRezzedIcePath(
    server.ice,
    input.playerView.own.rig ?? [],
    comparisonBudget,
    server.root,
    input.playerView.opponent.credits,
    visibleIcePathTraceContext(input),
  );
  const currentOperatingCost = currentPath.visibleBreakCost;
  if (
    currentOperatingCost === undefined ||
    (reserveDefersFundedCentralRun &&
      currentOperatingCost !== evaluation.pathCost) ||
    (!currentPath.canReachAccess &&
      !runnerKnownPathAssessmentIsCostNoAccess(currentPath))
  ) {
    return undefined;
  }
  const installedDefinitionIds = new Set(
    (input.playerView.own.rig ?? [])
      .filter((card) =>
        runnerRolesCoverCoverageGap(
          rolesForDeckDoctrineCard(card.definitionId),
          role,
        ),
      )
      .flatMap((card) => (card.definitionId ? [card.definitionId] : [])),
  );
  if (installedDefinitionIds.size === 0) return undefined;

  const expectedRunUses =
    reserveDefersFundedCentralRun &&
    input.playerView.opponent.agendaPoints <
      input.playerView.agendaPointsToWin - 2 &&
    hasRepeatedCentralRunPressure(input, evaluation.targetServerId)
      ? 2
      : 1;
  const visibleOptions = input.playerView.own.gripOrHq
    .filter(
      (card) =>
        card.known &&
        // An unaffordable visible answer may still create its existing
        // fund-install need. Once affordable, bind only a legal installation.
        ((card.installCost ?? 0) > input.playerView.own.credits ||
          candidates.some(
            (candidate) =>
              candidate.semanticActionType === "install.card" &&
              candidate.costProfile.costKnownStatus === "known" &&
              input.legalActions.some(
                (action) =>
                  action.actionId === candidate.actionId &&
                  runnerInstallSourceInstanceId(candidate, action) ===
                    card.instanceId,
              ),
          )) &&
        Number.isSafeInteger(card.installCost) &&
        (card.installCost ?? -1) >= 0 &&
        visibleCardCoversRequiredCoverage(card, role, (definitionId) =>
          rolesForDeckDoctrineCard(definitionId),
        ),
    )
    .flatMap((card) => {
      const knownCandidates = candidates.filter(
        (c) => c.costProfile.costKnownStatus === "known",
      );
      // Both are real current offers. Prefer the non-destructive variant when
      // available; otherwise retain the existing legal memory-replacement route.
      const currentOffers = [
        runnerVisibleBreakerUpgradeInstallRoute(input, knownCandidates, card),
        runnerVisibleBreakerUpgradeMemoryBlockedInstallRoute(
          input,
          knownCandidates,
          card,
        ),
      ].filter(
        (route): route is NonNullable<typeof route> => route !== undefined,
      );
      const currentInstall = currentOffers[0];
      const preparation = reserveDefersFundedCentralRun
        ? runnerReserveDeferredBreakerInstall(
            input,
            candidates,
            card,
            deckCapabilities,
            minimumHandBuffer,
          )
        : undefined;
      if (reserveDefersFundedCentralRun && !preparation) return [];
      // VisibleCard carries the printed base price. An offered installation
      // must use its exact current LegalAction price, including modifiers.
      // A currently unaffordable hand answer remains only the existing future
      // funding estimate; it does not certify an executable installation.
      const installCost = preparation
        ? preparation.creditCost
        : currentInstall
          ? currentInstall.creditCost
          : card.installCost !== undefined &&
              card.installCost > input.playerView.own.credits
            ? card.installCost
            : undefined;
      if (installCost === undefined) return [];
      const projection = projectRunnerRigForKnownPath(input, [
        ...(input.playerView.own.rig ?? []),
        card,
      ]);
      if (projection.status === "unknown") return [];
      const path = assessKnownRezzedIcePath(
        projection.input.playerView.servers.find((s) => s.id === server.id)!
          .ice,
        projection.input.playerView.own.rig!,
        comparisonBudget,
        server.root,
        input.playerView.opponent.credits,
        visibleIcePathTraceContext(input),
      );
      const breakCost = path.visibleBreakCost;
      if (
        breakCost === undefined ||
        (reserveDefersFundedCentralRun &&
          (!path.canReachAccess ||
            path.blocked ||
            (path.futureClicksLost ?? 0) > 0)) ||
        (!path.canReachAccess && !runnerKnownPathAssessmentIsCostNoAccess(path))
      ) {
        return [];
      }
      const totalRecoveryCost = installCost + breakCost;
      const savingsAfterSetup = preparation
        ? expectedRunUses * (currentOperatingCost - breakCost) -
          installCost -
          (preparation.clickCost + preparation.handRecoveryClicks) *
            RUNNER_BREAKER_UPGRADE_CLICK_VALUE
        : undefined;
      return totalRecoveryCost < currentOperatingCost &&
        (savingsAfterSetup === undefined || savingsAfterSetup > 0)
        ? [
            {
              card: { ...card, installCost },
              totalRecoveryCost,
              breakCost,
              installActionId:
                preparation?.actionId ?? currentInstall?.actionId,
              costSource: currentInstall
                ? "current_legal_action"
                : "unfunded_visible_base_estimate",
              handRecoveryClicks: preparation?.handRecoveryClicks,
              savingsAfterSetup,
            },
          ]
        : [];
    })
    .sort(
      (left, right) =>
        left.totalRecoveryCost - right.totalRecoveryCost ||
        left.card.instanceId.localeCompare(right.card.instanceId),
    );
  const visibleAnswer = visibleOptions[0];
  // A funded path justifies this preparation only with a proven hand answer.
  const deckAlternative = reserveDefersFundedCentralRun
    ? undefined
    : runnerCostEffectiveDeckCoverageAlternative(
        input,
        server,
        deckCapabilities,
        role,
        installedDefinitionIds,
        currentOperatingCost,
        comparisonBudget,
      );
  if (!visibleAnswer && !deckAlternative) return undefined;

  const searchToolIds = new Set(
    (deckCapabilities.runner?.searchAccess.tools ?? [])
      .filter(
        (tool) =>
          tool.canSearchBreakers && tool.legalNow && tool.status !== "in_deck",
      )
      .map((tool) => tool.cardId),
  );
  const searchRouteAvailable =
    deckAlternative !== undefined &&
    candidates.some((candidate) => {
      const sourceDefinitionId = runnerCandidateSourceDefinitionId(
        input,
        candidate,
      );
      return (
        sourceDefinitionId !== undefined &&
        searchToolIds.has(sourceDefinitionId) &&
        candidate.semanticActionType !== "install.card"
      );
    });
  const recoveryMode = visibleAnswer
    ? "install_visible_answer"
    : searchRouteAvailable
      ? "search_known_alternative"
      : "draw_for_known_role";
  const deckAlternativeOperatingCost = deckAlternative?.breakCost;
  return {
    requiredRole: role,
    totalRecoveryCost:
      visibleAnswer?.totalRecoveryCost ?? deckAlternative!.totalCost,
    ...(visibleAnswer ? { visibleAnswer: visibleAnswer.card } : {}),
    ...(visibleAnswer?.installActionId
      ? { installActionId: visibleAnswer.installActionId }
      : {}),
    deckHasAlternative: deckAlternative !== undefined,
    ...(deckAlternative
      ? { targetDefinitionId: deckAlternative.breaker.cardId }
      : {}),
    recoveryMode,
    evidenceCodes: [
      `coverage_efficiency_target:${evaluation.targetServerId}`,
      `coverage_efficiency_current_known_path_cost:${evaluation.pathCost}`,
      `coverage_efficiency_comparison_budget:${comparisonBudget}`,
      `coverage_efficiency_current_operating_cost:${currentOperatingCost}`,
      `coverage_efficiency_current_funding_gap:${Math.max(0, evaluation.routeQuote?.fundingGap ?? 0)}`,
      `coverage_efficiency_installed_definition_count:${installedDefinitionIds.size}`,
      ...(visibleAnswer
        ? [
            `coverage_efficiency_visible_answer:${visibleAnswer.card.instanceId}`,
            `coverage_efficiency_visible_answer_install_cost:${visibleAnswer.card.installCost}`,
            `coverage_efficiency_visible_answer_install_cost_source:${visibleAnswer.costSource}`,
            `coverage_efficiency_visible_answer_break_cost:${visibleAnswer.breakCost}`,
            `coverage_efficiency_visible_answer_total_cost:${visibleAnswer.totalRecoveryCost}`,
            ...(visibleAnswer.savingsAfterSetup === undefined
              ? []
              : [
                  `coverage_efficiency_plausible_accesses:${expectedRunUses}`,
                  `coverage_efficiency_hand_recovery_clicks:${visibleAnswer.handRecoveryClicks}`,
                  `coverage_efficiency_savings_after_setup_clicks:${visibleAnswer.savingsAfterSetup}`,
                ]),
          ]
        : []),
      ...(deckAlternative && deckAlternativeOperatingCost !== undefined
        ? [
            `coverage_efficiency_deck_alternative:${deckAlternative.breaker.cardId}`,
            `coverage_efficiency_deck_alternative_operating_cost:${deckAlternativeOperatingCost}`,
            `coverage_efficiency_deck_alternative_total_known_cost:${deckAlternative.totalCost}`,
          ]
        : []),
      ...(reserveDefersFundedCentralRun
        ? ["coverage_efficiency_funded_path_deferred_by_reserve"]
        : []),
      `coverage_efficiency_recovery_mode:${recoveryMode}`,
    ],
  };
}

function hasRepeatedCentralRunPressure(
  input: AiDecisionInput,
  serverId: string,
): boolean {
  const observedTurns = new Set<number>();
  for (const event of mergedPublicHistory(input)) {
    if (
      event.publicPayload.actor !== "runner" ||
      event.turnSerial === undefined
    )
      continue;
    const convertedRun = event.publicPayload.resolvedEffects?.some(
      (effect) =>
        effect.kind === "start_run" && effect.accessServerId === serverId,
    );
    const directRun =
      (event.type === "start_run" ||
        event.publicPayload.actionType === "start_run") &&
      serverIdFromEvent(event) === serverId;
    if (!convertedRun && !directRun) continue;
    observedTurns.add(event.turnSerial);
    if (observedTurns.size >= 2) return true;
  }
  return false;
}

function runnerReserveDeferredBreakerInstall(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  card: VisibleCard,
  deckCapabilities: DeckCapabilityProfile,
  minimumHandBuffer: number,
) {
  const own = input.playerView.own;
  const breaker = deckCapabilities.runner?.breakerInventory.find(
    (candidate) => candidate.cardId === card.definitionId,
  );
  const install = runnerVisibleBreakerUpgradeInstallRoute(
    input,
    candidates.filter(
      (candidate) => candidate.costProfile.costKnownStatus === "known",
    ),
    card,
  );
  if (
    !breaker ||
    breaker.confidence !== "high" ||
    breaker.restrictions.length > 0 ||
    breaker.risks.length > 0 ||
    !install ||
    !input.legalActions.some(
      (action) =>
        action.actionId === install.actionId &&
        action.side === "runner" &&
        action.expiresAtStateVersion === input.playerView.stateVersion,
    ) ||
    !Number.isSafeInteger(own.memoryUsed) ||
    !Number.isSafeInteger(own.memoryLimit) ||
    !Number.isSafeInteger(card.memoryCost) ||
    own.memoryUsed! + card.memoryCost! > own.memoryLimit! ||
    own.clicks <= install.clickCost
  )
    return undefined;

  const protectedHand = Math.min(own.gripOrHq.length, minimumHandBuffer);
  // An install-only preparation is re-evaluated before its run. Keep room
  // to restore the current damage buffer before ending the turn.
  const handAfterInstall = own.gripOrHq.length - 1;
  if (handAfterInstall >= protectedHand)
    return { ...install, handRecoveryClicks: 0 };

  const handRecoveryCosts = input.legalActions.flatMap((action) => {
    if (
      action.side !== "runner" ||
      action.type !== "draw_card" ||
      action.source !== "basic_action" ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      action.costs.some((cost) => (cost.credits ?? 0) > 0)
    )
      return [];
    const clickCost = action.costs.reduce(
      (clicks, cost) => clicks + (cost.clicks ?? 0),
      0,
    );
    const draw = runnerDrawProjectionFor(action);
    return clickCost < own.clicks - install.clickCost &&
      draw !== undefined &&
      draw.projectedNetHandDelta >= protectedHand - handAfterInstall
      ? [clickCost]
      : [];
  });
  return handRecoveryCosts.length > 0
    ? { ...install, handRecoveryClicks: Math.min(...handRecoveryCosts) }
    : undefined;
}

export function runnerCostEffectiveDeckCoverageAlternative(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  deckCapabilities: DeckCapabilityProfile,
  role: RunnerCoverageGapSignal["requiredRole"],
  installedDefinitionIds: ReadonlySet<number>,
  currentKnownPathCost: number,
  comparisonBudget: number,
):
  | { breaker: BreakerCapability; breakCost: number; totalCost: number }
  | undefined {
  const inventory = deckCapabilities.runner?.breakerInventory ?? [];
  return inventory
    .flatMap((breaker) => {
      const projectedBreaker = runnerVisibleDeckBreaker(breaker);
      if (!projectedBreaker) return [];
      const projection = projectRunnerRigForKnownPath(input, [
        ...(input.playerView.own.rig ?? []),
        projectedBreaker,
      ]);
      if (projection.status === "unknown") return [];
      const path = assessKnownRezzedIcePath(
        projection.input.playerView.servers.find((s) => s.id === server.id)!
          .ice,
        projection.input.playerView.own.rig!,
        comparisonBudget,
        server.root,
        input.playerView.opponent.credits,
        visibleIcePathTraceContext(input),
      );
      const breakCost = path.visibleBreakCost;
      const eligible =
        breaker.confidence === "high" &&
        breaker.quantityKnownInDeck > 0 &&
        breaker.locations.includes("in_deck") &&
        !installedDefinitionIds.has(breaker.cardId) &&
        runnerBreakerCapabilityCoversRole(breaker, role) &&
        Number.isSafeInteger(breaker.installCost) &&
        (breaker.installCost ?? -1) >= 0 &&
        breakCost !== undefined &&
        path.canReachAccess &&
        (breaker.installCost ?? 0) + breakCost < currentKnownPathCost;
      return eligible
        ? [
            {
              breaker,
              breakCost,
              totalCost: (breaker.installCost ?? 0) + breakCost,
            },
          ]
        : [];
    })
    .sort(
      (left, right) =>
        left.totalCost - right.totalCost ||
        left.breaker.cardId - right.breaker.cardId,
    )[0];
}

export function runnerCoverageInstallActionValues(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  serverId: string | undefined,
  role: RunnerCoverageGapSignal["requiredRole"],
): Record<string, number> {
  const values: Record<string, number> = {};
  for (const candidate of candidates) {
    if (candidate.semanticActionType !== "install.card") continue;
    const action = input.legalActions.find(
      (entry) => entry.actionId === candidate.actionId,
    );
    if (!action) continue;
    const definitionId = runnerInstallTargetDefinitionId(input, candidate);
    if (
      !definitionId ||
      !runnerInstallDefinitionCoversCoverageGap(
        definitionId,
        rolesForDeckDoctrineCard(definitionId),
        role,
        action.payload?.selectedSubtype,
      )
    )
      continue;
    const swap =
      action.runnerProgramSwapQuote !== undefined
        ? currentRunnerProgramSwapInstallProjection(input, action)
        : undefined;
    if (action.runnerProgramSwapQuote !== undefined && !swap) continue;
    if (
      swap &&
      hasCurrentDirectProgramInstallAlternative(
        input,
        action,
        swap.target.instanceId,
        swap.cost,
      )
    )
      continue;
    const sourceInstanceId = runnerInstallSourceInstanceId(candidate, action);
    const card = input.playerView.own.gripOrHq.find(
      (entry) => entry.instanceId === sourceInstanceId,
    );
    const cost =
      candidate.costProfile.costKnownStatus === "known"
        ? (candidate.costProfile.creditCost ?? 0)
        : 0;
    if (!card || cost > input.playerView.own.credits) {
      values[candidate.actionId] = 100 - cost;
      continue;
    }
    const targetId = swap
      ? undefined
      : candidate.targetContext?.selectedTargets?.[0]?.targetId;
    const projectedCard = {
      ...card,
      ...(typeof action.payload?.selectedSubtype === "string"
        ? { selectedSubtype: action.payload.selectedSubtype }
        : {}),
      ...(typeof targetId === "string"
        ? { selectedTargetCardId: targetId }
        : {}),
    };
    const eligibleServers = input.playerView.servers.filter(
      (server) =>
        (serverId === undefined || server.id === serverId) &&
        server.ice.every((ice) => ice.known && ice.rezzed) &&
        (targetId === undefined ||
          server.ice.some((ice) => ice.instanceId === targetId)),
    );
    if (eligibleServers.length === 0) {
      values[candidate.actionId] = 100 - cost;
      continue;
    }
    const projection = projectRunnerRigForKnownPath(
      input,
      swap?.rigAfter ?? [...(input.playerView.own.rig ?? []), projectedCard],
    );
    if (projection.status === "unknown") continue;
    values[candidate.actionId] = Math.max(
      ...eligibleServers.map((server) => {
        const path = assessKnownRezzedIcePath(
          projection.input.playerView.servers.find((s) => s.id === server.id)!
            .ice,
          projection.input.playerView.own.rig!,
          input.playerView.own.credits - cost,
          server.root,
          input.playerView.opponent.credits,
          visibleIcePathTraceContext(input),
        );
        if (path.canReachAccess) {
          return 300 - cost - (path.visibleBreakCost ?? 0);
        }
        if (runnerKnownPathAssessmentIsCostNoAccess(path)) {
          return 200 - cost - (path.visibleBreakCost ?? 0);
        }
        return 10 - cost;
      }),
    );
  }
  return values;
}

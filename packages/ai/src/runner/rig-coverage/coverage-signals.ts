import { isCurrentProgramInstallGrantAction } from "../../actions/action-capacity-projection";
import { coverageKindForAssessment } from "../../plans/tactical-plan-coverage-kinds";
import {
  runnerCostlyCentralRunIsBelowHandBuffer,
  runPurposeForEvaluation,
  runnerInformationProbeCanUseQuotedPath,
  runnerTerminalRemoteUnreachableCentralLastChance,
} from "../../plans/runner-run-purpose";
import {
  runnerCandidateSourceDefinitionId,
  runnerInstallSourceInstanceId,
} from "../../runtime/runner-action-source-facts";
import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { DeckCapabilityProfile } from "../../deck-capabilities";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import { type RunnerHandRotationAssessment } from "../../runtime/runner-hand-rotation-assessment";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import { type PriorityClass } from "../../plans/plan-assessment";
import {
  runnerRolesCoverCoverageGap,
  type RunnerCoverageGapSignal,
} from "../../plans/runner-coverage-contracts";
import { runnerCardRunHasVisibleDifferentialPayoff } from "../../plans/runner-run-payoff";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import {
  missingBreakerCoverageKind,
  runnerHandBreakerForCoverage,
} from "../../plans/tactical-plan-breaker-coverage";
import { runnerTerminalContestThreat } from "../../runtime/runner-terminal-contest-threat";
import { mergedPublicHistory } from "../../public-event-history";
import { runnerBreakerCoverageUpgrade } from "./coverage-breaker-upgrades";
import { runnerSameTurnBreakerPreparation } from "./coverage-same-turn-breaker-preparation";
import { runnerBreakerUpgradeSupportActions } from "./coverage-breaker-upgrades";
import { runnerBreakerUpgradeSignalQuote } from "./coverage-breaker-upgrades";
import { runnerCostEffectiveCoverageRecovery } from "./coverage-recovery";
import { runnerCoverageHeapPreparation } from "./coverage-heap-preparation";
import { runnerCoverageInstallActionValues } from "./coverage-recovery";
import { runnerCoverageGapIsTerminalRemoteThreat } from "./coverage-support";
import { runnerUrgentRemoteCoverageConversionQuote } from "./coverage-support";
import { runnerCoverageFundingActionIds } from "./coverage-support";
import { coverageSupportActionIds } from "./coverage-support";
import { runnerCoverageSearchLifecycleBinding } from "./coverage-support";
import { runnerTemporaryCoverageSearchHorizonBinding } from "./coverage-temporary-search";
import { runnerDeckHasCoverageAnswer } from "./coverage-support";
import { planFirstCoverageRole } from "./coverage-card-facts";
import type { RunnerCoverageServices } from "./coverage-services";
import { runnerCoverageInstallCreditPreparation } from "./coverage-install-credit-preparation";
import { runnerCoveragePreInstallIncome } from "./coverage-pre-install-income";
import { runnerPendingFreeSubtypeCoverageRole } from "./coverage-pending-subtype";
import { runnerDefenseHandBufferFacts } from "../defense-recovery/defense-signals";
import { runnerFundedKnownCoverageRecoveryDraw } from "./coverage-recovery-draw";
import { runnerVisibleCoverageDemand } from "./coverage-visible-demand";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
export type RunnerCoverageDrawCadence = Readonly<{
  drawAvailable: boolean;
  evidenceCode: string;
}>;

export function runnerCoverageDrawCadence(
  input: AiDecisionInput,
): RunnerCoverageDrawCadence {
  const turnSerial = input.playerView.turnSerial;
  if (!Number.isSafeInteger(turnSerial) || (turnSerial ?? -1) < 0) {
    return {
      drawAvailable: false,
      evidenceCode: "runner_coverage_draw_cadence_turn_invalid",
    };
  }
  const currentTurnSerial = turnSerial as number;
  const drawObserved = mergedPublicHistory(input).some((event) => {
    if (
      event.turnSerial !== currentTurnSerial ||
      event.stateVersionAfter > input.playerView.stateVersion ||
      event.publicPayload.actor !== "runner"
    ) {
      return false;
    }
    const actionType =
      typeof event.publicPayload.actionType === "string"
        ? event.publicPayload.actionType
        : event.type;
    if (actionType === "draw_card") return true;
    const resolvedEffects = Array.isArray(event.publicPayload.resolvedEffects)
      ? event.publicPayload.resolvedEffects
      : [];
    return resolvedEffects.some(
      (effect) =>
        effect.kind === "draw_cards" &&
        typeof effect.amount === "number" &&
        effect.amount > 0,
    );
  });
  return drawObserved
    ? {
        drawAvailable: false,
        evidenceCode: `runner_coverage_draw_cadence_consumed:${currentTurnSerial}`,
      }
    : {
        drawAvailable: true,
        evidenceCode: `runner_coverage_draw_cadence_available:${currentTurnSerial}`,
      };
}

function rankedCoverageInstalls(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  installActionValues: Record<string, number>,
) {
  const legalCoverageInstallActionIds = Object.keys(installActionValues).sort(
    (left, right) =>
      (installActionValues[right] ?? Number.NEGATIVE_INFINITY) -
        (installActionValues[left] ?? Number.NEGATIVE_INFINITY) ||
      left.localeCompare(right),
  );
  const bestLegalCoverageCandidate = candidates.find(
    (candidate) => candidate.actionId === legalCoverageInstallActionIds[0],
  );
  const bestLegalCoverageCard = bestLegalCoverageCandidate
    ? [
        ...input.playerView.own.gripOrHq,
        ...(input.playerView.specialZones?.setAside ?? []),
      ].find(
        (card) =>
          card.instanceId ===
          runnerInstallSourceInstanceId(
            bestLegalCoverageCandidate,
            input.legalActions.find(
              (action) =>
                action.actionId === bestLegalCoverageCandidate.actionId,
            ),
          ),
      )
    : undefined;
  return {
    legalCoverageInstallActionIds,
    bestLegalCoverageCandidate,
    bestLegalCoverageCard,
  };
}

export function uniqueCoverageGaps(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  runFacts:
    | {
        runTargets: readonly RunnerRunTargetEvaluation[];
        economy: RunnerEconomyPosture;
      }
    | undefined,
  installedRoles: ReadonlySet<string>,
  deckCapabilities: DeckCapabilityProfile,
  strategicIntent: RunnerStrategicIntentProfile,
  handRotation: Pick<
    RunnerHandRotationAssessment,
    "exactKnownNeedDrawAdmissible" | "stackHasCards"
  >,
  services: RunnerCoverageServices,
): RunnerCoverageGapSignal[] {
  // Development owns the whole committed grant, including alternatives and stop.
  if (
    input.legalActions.length > 0 &&
    input.legalActions.every((action) =>
      isCurrentProgramInstallGrantAction(input, action),
    )
  )
    return [];
  const result = new Map<string, RunnerCoverageGapSignal>();
  const runTargets = runFacts?.runTargets ?? [];
  const runEntries = runFacts
    ? runTargets.flatMap((evaluation) => {
        if (
          !runnerCoverageRunTargetHasDifferentialPayoff(
            input,
            candidates,
            evaluation,
            runTargets,
          ) ||
          (evaluation.targetKind === "remote" &&
            (!services.runnerRemoteHasCurrentContestMaterial(
              input,
              evaluation.targetServerId,
            ) ||
              services.runnerRemoteHasKnownIceScheduledForRunnerTurnEndTrash(
                input,
                evaluation.targetServerId,
              )))
        )
          return [];
        return [{ evaluation, economy: runFacts.economy }];
      })
    : [];
  const coverageDrawCadence = runnerCoverageDrawCadence(input);
  const coverageSearchInterrupt = runTargets.some((evaluation) => {
    if (
      (evaluation.pathPassability !== "blocked_missing_coverage" &&
        evaluation.pathPassability !== "blocked_unbreakable") ||
      !evaluation.missingCoverage?.length
    ) {
      return false;
    }
    const preciseCoverage =
      coverageKindForAssessment(evaluation) ??
      missingBreakerCoverageKind(input.playerView, evaluation.targetServerId);
    const role = planFirstCoverageRole(preciseCoverage);
    return (
      runnerDeckHasCoverageAnswer(deckCapabilities, role) &&
      coverageSupportActionIds(input, candidates, deckCapabilities, role, {
        handRotation,
      }).searchEngineSetupActionIds.length > 0
    );
  });
  const terminalContestThreat = runnerTerminalContestThreat(input);
  const handBuffer = runnerDefenseHandBufferFacts(input, runTargets, (target) =>
    services.runnerRunTargetCanConvertNow(
      input,
      runFacts!.economy,
      target,
      candidates,
    ),
  );
  for (const { evaluation, economy } of runEntries) {
    const preparation = evaluation.routeQuote?.preRunPreparation;
    if (
      !preparation?.subtypeChanges?.length ||
      (evaluation.recommendation !== "run_now" &&
        evaluation.recommendation !== "run_if_free" &&
        !evaluation.scoreThreat &&
        !runnerTerminalRemoteUnreachableCentralLastChance(
          input,
          evaluation,
          runTargets,
        ))
    ) {
      continue;
    }
    // A coverage child may prepare only a route its parent would admit.
    // Reject a blocked route reserve unless the parent admits an exact
    // terminal exception. Generic economy floors do not revoke an access
    // route already admitted by its parent's recommendation.
    const preparedEvaluation = {
      ...evaluation,
      pathCost: Math.max(0, evaluation.pathCost - preparation.credits),
    };
    if (
      evaluation.targetKind !== "remote" &&
      runnerCostlyCentralRunIsBelowHandBuffer(
        handBuffer.handSize,
        handBuffer.minimumHandBuffer,
        preparedEvaluation,
      ) &&
      !runnerTerminalRemoteUnreachableCentralLastChance(
        input,
        evaluation,
        runTargets,
      )
    ) {
      continue;
    }
    if (
      evaluation.prerunReserveQuote?.status === "blocked" &&
      !services.runnerRunTargetCanConvertNow(
        input,
        economy,
        evaluation,
        candidates,
      )
    ) {
      continue;
    }
    if (
      runPurposeForEvaluation(evaluation) === "information" &&
      !runnerInformationProbeCanUseQuotedPath(
        preparedEvaluation,
        services.runnerRunTargetCanConvertNow(
          input,
          economy,
          evaluation,
          candidates,
        ),
        evaluation.targetKind !== "remote" &&
          input.playerView.own.agendaPoints >=
            input.playerView.agendaPointsToWin - 1,
      )
    ) {
      continue;
    }
    const requesterModuleId =
      evaluation.targetKind === "remote"
        ? ("runner.contest_remote" as const)
        : ("runner.pressure_central" as const);
    const requesterDedupeKey =
      evaluation.targetKind === "remote"
        ? `remote:${evaluation.targetServerId}`
        : `central:${evaluation.targetServerId}`;
    for (const change of preparation.subtypeChanges) {
      const requiredRole =
        change.selectedSubtype === "wall"
          ? ("breaker_wall" as const)
          : change.selectedSubtype === "code_gate"
            ? ("breaker_code_gate" as const)
            : change.selectedSubtype === "sentry"
              ? ("breaker_sentry" as const)
              : undefined;
      if (!requiredRole) continue;
      const preparationActionIds = candidates.flatMap((candidate) => {
        const action = input.legalActions.find(
          (entry) => entry.actionId === candidate.actionId,
        );
        return action?.side === "runner" &&
          action.type === "trigger_ability" &&
          action.source === change.sourceCardInstanceId &&
          runnerCandidateSourceDefinitionId(input, candidate) ===
            change.sourceDefinitionId &&
          action.payload?.runnerAbility === "change_icebreaker_subtype" &&
          action.payload.selectedSubtype === change.selectedSubtype
          ? [candidate.actionId]
          : [];
      });
      if (preparationActionIds.length === 0) continue;
      const gapId = `coverage:${requiredRole}:prepare-run:${encodeURIComponent(evaluation.actionId)}:${encodeURIComponent(change.sourceCardInstanceId)}`;
      result.set(`${requesterModuleId}:${requesterDedupeKey}:${gapId}`, {
        gapId,
        needKind: "missing_coverage",
        requiredRole,
        targetServerId: evaluation.targetServerId,
        targetRunActionId: evaluation.actionId,
        requesterModuleId,
        requesterPlanInstanceId: planInstanceIdForProposal({
          moduleId: requesterModuleId,
          dedupeKey: requesterDedupeKey,
        }),
        requesterNeedId: gapId,
        priorityClass: evaluation.scoreThreat ? "P2" : "P4",
        evidenceCode: `pre_run_coverage_preparation:${evaluation.targetServerId}:${change.selectedSubtype}`,
        deckHasAnswer: true,
        answerInHand: true,
        preparationActionIds,
        fundingActionIds: [],
        directSearchActionIds: [],
        searchEngineSetupActionIds: [],
        drawForAnswerActionIds: [],
      });
    }
  }
  for (const { evaluation, economy } of runEntries.sort(
    (left, right) =>
      right.evaluation.score - left.evaluation.score ||
      left.evaluation.actionId.localeCompare(right.evaluation.actionId),
  )) {
    const outsideMissingCoverageScope =
      evaluation.recommendation !== "find_breaker_first" &&
      evaluation.pathPassability !== "blocked_missing_coverage" &&
      evaluation.pathPassability !== "blocked_unbreakable";
    // A terminal contest needs the existing path funded before it needs a
    // cheaper future breaker. Check every exact same-server run, since an
    // expensive event can otherwise hide a feasible basic-run setup.
    if (
      outsideMissingCoverageScope &&
      runnerCoverageGapIsTerminalRemoteThreat(input, evaluation) &&
      runTargets.some(
        (target) =>
          target.targetServerId === evaluation.targetServerId &&
          target.routeQuote?.unknownIceCount === 0 &&
          target.routeQuote.conditionalReasons.length === 0 &&
          (target.unavoidableVisibleIceHazardCount ?? 0) === 0 &&
          !target.visibleTraceTagHazardUnavoidable &&
          (services.runnerRunTargetCanConvertNow(
            input,
            economy,
            target,
            candidates,
          ) ||
            (services.runnerRunFundingSupport(
              input,
              economy,
              target,
              runTargets,
              candidates,
            )?.routeActionIds.length ?? 0) > 0),
      )
    )
      continue;
    const preciseCoverage =
      coverageKindForAssessment(evaluation) ??
      missingBreakerCoverageKind(input.playerView, evaluation.targetServerId);
    const role = planFirstCoverageRole(preciseCoverage);
    const roleInstalled = runnerRolesCoverCoverageGap([...installedRoles], role);
    const costRecovery =
      runnerSameTurnBreakerPreparation(
        input,
        candidates,
        evaluation,
        deckCapabilities,
        services,
        roleInstalled,
      ) ??
      runnerCostEffectiveCoverageRecovery(
        input,
        candidates,
        evaluation,
        deckCapabilities,
        handBuffer.minimumHandBuffer,
      );
    const coverageUpgrade = costRecovery
      ? undefined
      : runnerBreakerCoverageUpgrade(
          input,
          candidates,
          evaluation,
          deckCapabilities,
          economy,
          services,
        );
    const coverageDevelopment = costRecovery ?? coverageUpgrade;
    if (outsideMissingCoverageScope && !coverageDevelopment) {
      continue;
    }
    const requiredRole = coverageDevelopment?.requiredRole ?? role;
    const opensBlockedPath =
      costRecovery?.sameTurnPreparation === true &&
      evaluation.pathPassability === "blocked_missing_coverage";
    const terminalRemoteCoverageThreat =
      runnerCoverageGapIsTerminalRemoteThreat(input, evaluation);
    const terminalRemotePatternThreat =
      terminalContestThreat?.remoteServerIds.includes(
        evaluation.targetServerId,
      ) === true;
    // A nominal role (for example a single-use universal breaker) cannot
    // disprove an explicit gap on the complete visible remote path.
    const missingOnRemote =
      evaluation.targetKind === "remote" &&
      evaluation.pathPassability === "blocked_missing_coverage" &&
      coverageKindForAssessment(evaluation) !== undefined;
    if (roleInstalled && !missingOnRemote && !coverageDevelopment) continue;
    const installActionValues = runnerCoverageInstallActionValues(
      input,
      candidates,
      evaluation.targetServerId,
      requiredRole,
    );
    const {
      legalCoverageInstallActionIds,
      bestLegalCoverageCandidate,
      bestLegalCoverageCard,
    } = rankedCoverageInstalls(input, candidates, installActionValues);
    const visibleAnswer = coverageDevelopment
      ? coverageDevelopment.visibleAnswer
      : (bestLegalCoverageCard ??
        runnerHandBreakerForCoverage(input.playerView, preciseCoverage));
    const answerInstallCost = coverageDevelopment
      ? visibleAnswer?.installCost
      : bestLegalCoverageCandidate?.costProfile.costKnownStatus === "known"
        ? (bestLegalCoverageCandidate.costProfile.creditCost ?? 0)
        : visibleAnswer?.installCost;
    const fundedKnownCoverageRecovery =
      !visibleAnswer &&
      runnerFundedKnownCoverageRecoveryDraw(
        input,
        deckCapabilities,
        requiredRole,
        evaluation,
        economy.minimumCreditFloor,
      );
    const baseSupportActions = coverageSupportActionIds(
      input,
      candidates,
      deckCapabilities,
      requiredRole,
      {
        ...(coverageDevelopment?.deckHasAlternative !== undefined
          ? {
              deckHasStackAnswerOverride:
                coverageDevelopment.deckHasAlternative,
            }
          : {}),
        ...(coverageDevelopment?.targetDefinitionId
          ? {
              targetDefinitionIdOverride:
                coverageDevelopment.targetDefinitionId,
            }
          : {}),
        handRotation,
        terminalRemoteCoverageThreat,
        fundedKnownCoverageRecovery,
      },
    );
    const supportActionsBeforeCadence = coverageUpgrade
      ? runnerBreakerUpgradeSupportActions(
          baseSupportActions,
          coverageUpgrade.searchActionId,
        )
      : baseSupportActions;
    const supportActions =
      terminalRemoteCoverageThreat || coverageDrawCadence.drawAvailable
        ? supportActionsBeforeCadence
        : {
            ...supportActionsBeforeCadence,
            drawForAnswerActionIds: [],
          };
    if (
      coverageUpgrade?.recoveryMode === "search_known_upgrade" &&
      supportActions.directSearchActionIds.length === 0
    ) {
      continue;
    }
    const deckHasAnswer =
      visibleAnswer !== undefined ||
      (coverageDevelopment
        ? coverageDevelopment.deckHasAlternative
        : runnerDeckHasCoverageAnswer(deckCapabilities, requiredRole)) ||
      supportActions.directSearchActionIds.length > 0 ||
      supportActionsBeforeCadence.drawForAnswerActionIds.length > 0;
    const heapRecoveryPreparation =
      !visibleAnswer && supportActions.directSearchActionIds.length === 0
        ? runnerCoverageHeapPreparation(
            input,
            candidates,
            evaluation,
            requiredRole,
          )
        : undefined;
    // No selected hand answer means no current installation. An open set
    // would admit unrelated or already installed breakers, then change the
    // phase when their later disposition rejects them.
    const installActionIds = costRecovery?.installActionId
      ? [costRecovery.installActionId]
      : visibleAnswer
        ? coverageDevelopment
          ? candidates
              .filter((candidate) => {
                const action = input.legalActions.find(
                  (legalAction) => legalAction.actionId === candidate.actionId,
                );
                return (
                  candidate.semanticActionType === "install.card" &&
                  runnerInstallSourceInstanceId(candidate, action) ===
                    visibleAnswer.instanceId
                );
              })
              .map((candidate) => candidate.actionId)
          : legalCoverageInstallActionIds
        : [];
    const sameTurnRunConversion =
      costRecovery?.sameTurnRunConversion ??
      runnerUrgentRemoteCoverageConversionQuote(
        input,
        candidates,
        evaluation,
        visibleAnswer,
        answerInstallCost,
        installActionIds,
        services,
      );
    const fundingTargetCredits =
      sameTurnRunConversion?.requiredCredits ?? answerInstallCost;
    const fundingGap =
      fundingTargetCredits === undefined
        ? undefined
        : Math.max(0, fundingTargetCredits - input.playerView.own.credits);
    const baseGapId = coverageUpgrade
      ? `coverage:${requiredRole}:upgrade:${evaluation.targetServerId}`
      : costRecovery && !opensBlockedPath
        ? `coverage:${requiredRole}:efficiency:${evaluation.targetServerId}`
        : `coverage:${requiredRole}`;
    const requesterModuleId =
      evaluation.targetKind === "remote"
        ? ("runner.contest_remote" as const)
        : ("runner.pressure_central" as const);
    const requesterDedupeKey =
      evaluation.targetKind === "remote"
        ? `remote:${evaluation.targetServerId}`
        : `central:${evaluation.targetServerId}`;
    const remoteServer = input.playerView.servers.find(
      (server) => server.id === evaluation.targetServerId,
    );
    const knownRemoteCoverageProject =
      requesterModuleId === "runner.contest_remote" &&
      !outsideMissingCoverageScope &&
      deckHasAnswer &&
      remoteServer?.root.some(
        (card) => !card.known || card.type === "agenda",
      ) === true &&
      remoteServer.ice.some(
        (ice) => ice.known && ice.rezzed && ice.effectiveRunQuote !== undefined,
      );
    const knownPathCoverageProject =
      !outsideMissingCoverageScope &&
      (evaluation.missingCoverage?.length ?? 0) > 0 &&
      deckHasAnswer;
    const bindToRequester =
      coverageUpgrade !== undefined ||
      costRecovery?.sameTurnPreparation === true ||
      knownRemoteCoverageProject ||
      terminalRemotePatternThreat ||
      sameTurnRunConversion !== undefined ||
      heapRecoveryPreparation !== undefined ||
      (requesterModuleId === "runner.pressure_central" &&
        evaluation.score > 0 &&
        evaluation.knownAccessState !== "known_no_current_payoff" &&
        evaluation.accessPayoff !== "known_low_value");
    const needKind = coverageUpgrade
      ? ("coverage_upgrade" as const)
      : costRecovery && !opensBlockedPath
        ? ("cost_ineffective_coverage" as const)
        : ("missing_coverage" as const);
    const gapId =
      bindToRequester &&
      (!terminalRemotePatternThreat ||
        costRecovery?.sameTurnPreparation === true)
        ? `${baseGapId}:run:${encodeURIComponent(evaluation.actionId)}`
        : baseGapId;
    if (result.has(gapId)) continue;
    result.set(gapId, {
      gapId,
      needKind,
      requiredRole,
      targetServerId: evaluation.targetServerId,
      targetRunActionId: evaluation.actionId,
      ...(bindToRequester
        ? {
            requesterModuleId,
            requesterPlanInstanceId: planInstanceIdForProposal({
              moduleId: requesterModuleId,
              dedupeKey: requesterDedupeKey,
            }),
            requesterNeedId: gapId,
          }
        : {}),
      priorityClass:
        (sameTurnRunConversion !== undefined && !opensBlockedPath) ||
        heapRecoveryPreparation !== undefined ||
        terminalRemoteCoverageThreat
          ? "P2"
          : coverageUpgrade
            ? "P5"
            : knownRemoteCoverageProject || knownPathCoverageProject
              ? "P4"
              : visibleAnswer
                ? "P4"
                : "P5",
      evidenceCode: terminalRemoteCoverageThreat
        ? `terminal_remote_coverage:${evaluation.targetServerId}`
        : knownRemoteCoverageProject
          ? `runner_known_remote_coverage_project:${evaluation.targetServerId}`
          : knownPathCoverageProject
            ? `runner_known_path_coverage_project:${evaluation.targetServerId}`
            : coverageUpgrade
              ? `coverage_upgrade:${evaluation.targetServerId}:${coverageUpgrade.targetDefinitionId}`
              : costRecovery
                ? `cost_ineffective_coverage:${evaluation.targetServerId}:${evaluation.pathCost}`
                : (evaluation.evidence[0] ?? `missing_${requiredRole}`),
      deckHasAnswer,
      answerInHand: visibleAnswer !== undefined,
      ...(visibleAnswer
        ? { handAnswerDefinitionId: visibleAnswer.definitionId }
        : {}),
      ...(answerInstallCost !== undefined ? { answerInstallCost } : {}),
      installActionIds,
      ...(fundingGap !== undefined ? { fundingGap } : {}),
      ...(sameTurnRunConversion ? { sameTurnRunConversion } : {}),
      ...(coverageDevelopment
        ? {
            currentKnownPathCost: evaluation.pathCost,
            currentPathFundingGap: Math.max(
              0,
              evaluation.routeQuote?.fundingGap ?? 0,
            ),
            recoveryMode: coverageDevelopment.recoveryMode,
            recoveryEvidenceCodes: [
              ...coverageDevelopment.evidenceCodes,
              ...(fundedKnownCoverageRecovery
                ? ["runner_funded_known_coverage_recovery_draw"]
                : []),
              ...(!terminalRemoteCoverageThreat &&
              !coverageDrawCadence.drawAvailable
                ? [coverageDrawCadence.evidenceCode]
                : []),
            ],
          }
        : fundedKnownCoverageRecovery
          ? {
              recoveryEvidenceCodes: [
                "runner_funded_known_coverage_recovery_draw",
                ...(!terminalRemoteCoverageThreat &&
                !coverageDrawCadence.drawAvailable
                  ? [coverageDrawCadence.evidenceCode]
                  : []),
              ],
            }
          : !terminalRemoteCoverageThreat && !coverageDrawCadence.drawAvailable
            ? {
                recoveryEvidenceCodes: [coverageDrawCadence.evidenceCode],
              }
            : {}),
      ...(coverageUpgrade
        ? {
            upgradeQuote: runnerBreakerUpgradeSignalQuote(coverageUpgrade),
            ...(coverageUpgrade.memorySupportActionId
              ? {
                  memorySupportActionIds: [
                    coverageUpgrade.memorySupportActionId,
                  ],
                  preparationActionIds: [coverageUpgrade.memorySupportActionId],
                }
              : {}),
          }
        : {}),
      fundingActionIds: runnerCoverageFundingActionIds(
        input,
        candidates,
        gapId,
        fundingTargetCredits,
        fundingGap,
        false,
        sameTurnRunConversion?.requiredClicksAfterFunding ?? 1,
        services,
        bindToRequester
          ? undefined
          : Math.min(handBuffer.handSize, handBuffer.minimumHandBuffer),
      ),
      installActionValues,
      ...supportActions,
      ...(heapRecoveryPreparation
        ? {
            heapRecoveryPreparation,
            preparationActionIds: [heapRecoveryPreparation.actionId],
            deckHasAnswer: true,
            recoveryEvidenceCodes: [
              `coverage_heap_preparation_target:${heapRecoveryPreparation.targetCardInstanceId}`,
              `coverage_heap_preparation_recoveries:${heapRecoveryPreparation.recoveryCount}`,
              `coverage_heap_preparation_clicks:${heapRecoveryPreparation.requiredClicks}`,
              `coverage_heap_preparation_upfront_credits:${heapRecoveryPreparation.upfrontCredits}`,
            ],
          }
        : {}),
    });
  }
  if (
    (strategicIntent.setupEngine ?? []).includes("runner.rig_first") ||
    (strategicIntent.setupEngine ?? []).includes(
      "runner.search_breaker_setup",
    ) ||
    strategicIntent.planContributions?.some(
      (contribution) =>
        contribution.ownerModuleId === "runner.rig_and_coverage" &&
        contribution.objective === "maintain_required_coverage",
    ) === true ||
    strategicIntent.executionStyle === "runner.setup_first" ||
    coverageSearchInterrupt
  ) {
    const matrix = deckCapabilities.runner?.breakerCoverageMatrix;
    const visibleDemand = runnerVisibleCoverageDemand(input);
    const currentRunNeedsFunding = runTargets.some(
      (target) =>
        target.score > 0 &&
        target.knownAccessState !== "known_no_current_payoff" &&
        target.recommendation === "gain_credits_first" &&
        (target.fundingNeed.routeFundingGap > 0 ||
          target.fundingNeed.postRunFloorGap > 0 ||
          (target.prerunReserveQuote?.creditGap ?? 0) > 0),
    );
    const pendingSelectionRole = runnerPendingFreeSubtypeCoverageRole(
      input,
      deckCapabilities,
    );
    for (const [coverage, role] of [
      ["wall", "breaker_wall"],
      ["code_gate", "breaker_code_gate"],
      ["sentry", "breaker_sentry"],
    ] as const) {
      const state = matrix?.[coverage];
      if (
        !state ||
        state.installed ||
        runnerRolesCoverCoverageGap([...installedRoles], role) ||
        pendingSelectionRole === role ||
        (!state.inDeckKnown && !state.inHand)
      ) {
        continue;
      }
      const existing = [...result.entries()].filter(
        ([, gap]) => gap.requiredRole === role,
      );
      if (existing.length > 0) {
        if (state.inHand) {
          for (const [key, gap] of existing) {
            if (gap.priorityClass === "P5") {
              result.set(key, { ...gap, priorityClass: "P4" });
            }
          }
        }
        continue;
      }
      // At the opponent's public matchpoint, an unobserved standard role
      // cannot justify a speculative search/install campaign. Concrete run
      // projects above retain their own current path and urgency contracts.
      if (
        input.playerView.opponent.agendaPoints >=
        input.playerView.agendaPointsToWin - 1
      )
        continue;
      if (
        (visibleDemand.knownIceCount > 0 &&
          visibleDemand.unknownIceCount === 0 &&
          !visibleDemand.knownKinds.has(coverage)) ||
        currentRunNeedsFunding
      )
        continue;
      const supportActions = coverageSupportActionIds(
        input,
        candidates,
        deckCapabilities,
        role,
        { handRotation },
      );
      const cadenceBoundSupportActions = coverageDrawCadence.drawAvailable
        ? supportActions
        : {
            ...supportActions,
            drawForAnswerActionIds: [],
          };
      const deckHasAnswer =
        state.inDeckKnown ||
        state.inHand ||
        cadenceBoundSupportActions.directSearchActionIds.length > 0;
      const installActionValues = runnerCoverageInstallActionValues(
        input,
        candidates,
        undefined,
        role,
      );
      const reserveRejectedInstallActionIds: string[] = [];
      if (runFacts) {
        for (const actionId of Object.keys(installActionValues)) {
          const candidate = candidates.find(
            (entry) => entry.actionId === actionId,
          );
          const creditCost = candidate?.costProfile.creditCost;
          if (
            !candidate ||
            candidate.costProfile.costKnownStatus !== "known" ||
            typeof creditCost !== "number" ||
            !Number.isSafeInteger(creditCost) ||
            creditCost < 0
          ) {
            throw new PlanResolutionFailure("engine_quote_contract_failed", {
              side: input.side,
              stateVersion: input.playerView.stateVersion,
              timingPoint: input.playerView.timingPoint,
              legalActionTypes: input.legalActions.map((action) => action.type),
              unresolvedActionIds: [actionId],
              owner: "plan_module",
              removalCondition:
                "Bind the current speculative Coverage install cost before comparing its remaining reserve.",
            });
          }
          if (
            input.playerView.own.credits - creditCost <
            runFacts.economy.minimumCreditFloor
          ) {
            reserveRejectedInstallActionIds.push(actionId);
            delete installActionValues[actionId];
          }
        }
      }
      // A speculative gap must name the same answer it can still install
      // after reserving credits. Hand order is not an installation quote.
      const { bestLegalCoverageCandidate, bestLegalCoverageCard } =
        rankedCoverageInstalls(input, candidates, installActionValues);
      if (bestLegalCoverageCandidate && !bestLegalCoverageCard)
        throw new PlanResolutionFailure("engine_quote_contract_failed", {
          side: input.side,
          stateVersion: input.playerView.stateVersion,
          timingPoint: input.playerView.timingPoint,
          legalActionTypes: input.legalActions.map((action) => action.type),
          unresolvedActionIds: [bestLegalCoverageCandidate.actionId],
          owner: "plan_module",
          removalCondition:
            "Bind the ranked speculative breaker install to its visible source.",
        });
      const visibleAnswer = bestLegalCoverageCandidate
        ? bestLegalCoverageCard
        : runnerHandBreakerForCoverage(input.playerView, role);
      const answerInstallCost =
        bestLegalCoverageCandidate?.costProfile.costKnownStatus === "known"
          ? bestLegalCoverageCandidate.costProfile.creditCost
          : visibleAnswer?.installCost;
      const fundingGap =
        answerInstallCost === undefined
          ? undefined
          : Math.max(0, answerInstallCost - input.playerView.own.credits);
      if (runFacts && visibleAnswer && !bestLegalCoverageCandidate) continue;
      result.set(role, {
        gapId: `coverage:${role}`,
        requiredRole: role,
        priorityClass:
          coverageSearchInterrupt && state.searchableNow ? "P4" : "P5",
        evidenceCode:
          coverageSearchInterrupt && state.searchableNow
            ? `visible_${coverage}_coverage_search_interrupt`
            : `deck_strategy_open_${coverage}_coverage`,
        deckHasAnswer,
        answerInHand: visibleAnswer !== undefined,
        ...(visibleAnswer
          ? { handAnswerDefinitionId: visibleAnswer.definitionId }
          : {}),
        ...(answerInstallCost !== undefined ? { answerInstallCost } : {}),
        ...(fundingGap !== undefined ? { fundingGap } : {}),
        fundingActionIds: runnerCoverageFundingActionIds(
          input,
          candidates,
          `coverage:${role}`,
          answerInstallCost,
          fundingGap,
          true,
          undefined,
          services,
          Math.min(handBuffer.handSize, handBuffer.minimumHandBuffer),
        ),
        installActionValues,
        installActionIds: Object.keys(installActionValues),
        ...(reserveRejectedInstallActionIds.length
          ? { reserveRejectedInstallActionIds }
          : {}),
        ...(!coverageDrawCadence.drawAvailable
          ? {
              recoveryEvidenceCodes: [coverageDrawCadence.evidenceCode],
            }
          : {}),
        ...cadenceBoundSupportActions,
      });
    }
  }
  return dedupeCoverageGapsByGapId([...result.values()]).map((gap) =>
    runnerCoveragePreInstallIncome(
      input,
      candidates,
      runnerCoverageInstallCreditPreparation(
        input,
        runnerTemporaryCoverageSearchHorizonBinding(
          input,
          runnerCoverageSearchLifecycleBinding(gap, candidates),
          candidates,
          deckCapabilities,
          services,
          strategicIntent,
        ),
      ),
      handBuffer.minimumHandBuffer,
    ),
  );
}

export function dedupeCoverageGapsByGapId(
  gaps: readonly RunnerCoverageGapSignal[],
): RunnerCoverageGapSignal[] {
  const byGapId = new Map<string, RunnerCoverageGapSignal>();
  for (const gap of gaps) {
    const current = byGapId.get(gap.gapId);
    if (!current || coverageGapPrecedes(gap, current)) {
      byGapId.set(gap.gapId, gap);
    }
  }
  return [...byGapId.values()];
}

export function coverageGapPrecedes(
  candidate: RunnerCoverageGapSignal,
  current: RunnerCoverageGapSignal,
): boolean {
  const priorityRank = (priority: PriorityClass) =>
    ({ P1: 1, P2: 2, P3: 3, P4: 4, P5: 5, P6: 6 })[priority];
  const candidateRank = priorityRank(candidate.priorityClass);
  const currentRank = priorityRank(current.priorityClass);
  if (candidateRank !== currentRank) return candidateRank < currentRank;

  const requesterRank = (gap: RunnerCoverageGapSignal) =>
    gap.requesterModuleId === "runner.contest_remote" ? 0 : 1;
  const candidateRequesterRank = requesterRank(candidate);
  const currentRequesterRank = requesterRank(current);
  if (candidateRequesterRank !== currentRequesterRank)
    return candidateRequesterRank < currentRequesterRank;

  return (
    [candidate.targetServerId ?? "", candidate.targetRunActionId ?? ""].join(
      ":",
    ) <
    [current.targetServerId ?? "", current.targetRunActionId ?? ""].join(":")
  );
}

export function runnerCoverageRunTargetHasDifferentialPayoff(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  evaluation: RunnerRunTargetEvaluation,
  runTargets: readonly RunnerRunTargetEvaluation[],
): boolean {
  const candidate = candidates.find(
    (entry) => entry.actionId === evaluation.actionId,
  );
  if (candidate?.semanticActionType !== "play.runner_event") return true;
  const directRunAvailable = candidates.some(
    (entry) =>
      entry.semanticActionType === "run.start" &&
      entry.runProjectionSummary?.serverId === evaluation.targetServerId,
  );
  return (
    !directRunAvailable ||
    runnerCardRunHasVisibleDifferentialPayoff(
      input,
      candidate,
      evaluation.targetServerId,
      runTargets,
    )
  );
}

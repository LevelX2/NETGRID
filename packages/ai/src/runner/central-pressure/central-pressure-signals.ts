import { runnerSurplusProbeReserve } from "./surplus-probe-reserve";
import { prepareHardwareTrashRun } from "./prepare-hardware-trash-run";
import { archiveServiceDevelopmentValue } from "../../run-target/archive-service-payoff";
import { deckTactic } from "../../deck-tactics";
import { runnerLastCentralCounterConversion } from "./last-central-counter-conversion";
import { exactBasicLiquidCreditCandidate } from "../../actions/action-candidate-facts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { centralInformationValue, centralRunMarginalValue } from "./central-information-value";
import { runnerRunProjectionPreservesNormalAccess } from "../../actions/run-action-projection";
import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { type ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { type RunnerCorePlanDomain } from "../../plans/runner-core-plan-contracts";
import { ActiveRunnerRunRoot } from "../../plans/runner-run-origin-contract";
import { runnerCardRunHasVisibleDifferentialPayoff } from "../../plans/runner-run-payoff";
import { compareRunnerCentralAccessRoutes } from "../../run-analysis/runner-central-access-comparison";
import {
  INFORMATION_PROBE_KNOWN_PATH_CREDIT_BUDGET,
  runnerCentralProbeLiquidCost,
  runnerCostlyCentralRunIsBelowHandBuffer,
  runnerFinalClickCentralAccessBeforeTerminalScore,
  runnerInformationProbeCanUseQuotedPath,
  runnerInformationProbeKnownPathIsAdmitted,
  runnerTerminalCentralAccess,
  runnerSurplusProbeHasCoveredTagPath,
  runnerTerminalRemoteUnreachableCentralLastChance,
  runPurposeForEvaluation,
} from "../../plans/runner-run-purpose";
import {
  type RunnerPlanDomain,
  type RunnerPressureSignal,
} from "../../plans/runner-tactical-plan-contracts";
import {
  bestRunTargetsByServer,
  runnerRunFundingSupport,
  runnerRunTargetCanConvertNow,
} from "../../run-analysis/runner-plan-run-funding";
import {
  accessCommitmentForEvaluation,
  planSafeRunExclusionEvidence,
  runRiskContractForEvaluation,
  sourceDefinitionForEvaluation,
  witnessedRunActionIds,
} from "../../run-analysis/runner-plan-run-route-facts";
import {
  runnerRunLockPreferredServerIds,
  runnerRunLockReleaseRoutes,
} from "../../run-analysis/runner-run-lock-release-routes";
import {
  runnerRezOrTrashPreparationBeatsImmediateRun,
  runnerSameTurnAccessPreparationSourceDefinitionId,
  runnerSameTurnAccessPreparationFitsTarget,
  runnerHasExpiringAgendaAccessPayoff,
  runnerRunCanConsumeAgendaAccessPayoff,
  runnerTargetedBypassPayoffValue,
  runnerTargetedIceTrashPayoffValue,
} from "../../run-analysis/runner-run-preparation";
import { runnerRecentFutureEncounterDamageSafetyAbort } from "../../runner-damage-threat-assessment";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import {
  runnerRunTargetMultiRunPayoffClass,
  runnerRunTargetPlausibleForMultiRun,
} from "../../runner-run-target-guidance";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import { uniqueBy } from "../../runtime/collection";
import {
  mergedPublicHistory,
  previousRunnerLiquidityTurn,
  runStartServerIdFromEvent,
  serverIdFromEvent,
} from "../../public-event-history";
import {
  runnerArchivesHasQualifiedHiddenPayoff,
  runnerVisibleArchivesWinningRun,
} from "../../runtime/runner-archives-score";
import {
  runnerMultiRunEventAssessment,
  type RunnerMultiRunEventAssessment,
} from "../../runtime/runner-multi-run-event-assessment";
import { runnerMultiRunEventScoreValue } from "../../runtime/runner-multi-run-event-score";
import { runnerHqSuccessWindowSetupAssessment } from "../../runtime/runner-start-run-score";
import {
  runnerActionRequiresTargetedBypassPlan,
  runnerDefinitionRequiresTargetedBypassPlan,
  runnerTargetedBypassPlanCommitment,
} from "../run-window/runner-targeted-bypass-plan";
import {
  runnerActionRequiresTargetedIceTrashPlan,
  runnerTargetedIceTrashPlanCommitment,
  runnerTargetedIceTrashState,
  runnerUnrezzedIceTrashRouteOpeningPayoff,
} from "../../runtime/runner-targeted-ice-trash-plan";
import { runnerTerminalContestThreat } from "../../runtime/runner-terminal-contest-threat";
import {
  archivesHasVisibleKnownAgenda,
  archivesIsKnownWithoutAgenda,
} from "../../runtime/visible-server-agenda-facts";
import { runnerDefenseHandBufferFacts } from "../defense-recovery/defense-signals";
import type { RunnerHandDevelopmentEvaluation } from "../hand-development/hand-development-evaluation";
import {
  runnerPostBreakTrashPreparationSignals,
  type DeferredPostBreakTrashRun,
} from "./post-break-trash-preparation";
import { runnerRepeatedFreeStopProbeEvidence } from "./central-probe-outcome";
import { runnerHasCurrentBasicProbeAction } from "../../run-analysis/runner-free-stop-observation";
import { runnerAgendaStealCreditRequirement } from "../../run-analysis/runner-agenda-steal-cost";
import { lastCentralBreakerConservationEvidence } from "./last-central-breaker-conservation";
import { runnerImmediateExposedIceSafetyExit } from "../run-window/run-window-expose-viewing";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { reconstructBeliefState } from "../../belief-state";
function runnerAccumulatedCentralPressureConversionSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  pressureSignals: RunnerPlanDomain["centralPressure"],
  previous: ResidentPlanPortfolio | undefined,
  strategyLineIds: string[],
): RunnerPlanDomain["centralPressure"] {
  const conversions = candidates.filter(
    (candidate) =>
      candidate.actorSide === "runner" &&
      candidate.actionType === "activated_card_ability" &&
      candidate.abilityBindingMethod === "canonical_capability_id" &&
      candidate.sourceCardInstanceId !== undefined &&
      candidate.sourceDefinitionId !== undefined &&
      candidate.functionalEffects?.some(
        (effect) =>
          effect.kind === "persistent_counter_effect" &&
          effect.scope === "corp" &&
          effect.timing === "action" &&
          effect.resource === "actions" &&
          effect.target === "virus.corp_action_denial" &&
          Number.isFinite(effect.amount) &&
          effect.amount! > 0,
      ) === true,
  );
  if (conversions.length === 0) return [];
  const residentOwner = runnerRunLockPreferredServerIds(previous)
    .flatMap((serverId) =>
      pressureSignals.filter((signal) => signal.serverId === serverId),
    )
    .find((signal) => signal !== undefined);
  const owner =
    residentOwner ??
    [...pressureSignals].sort(
      (left, right) =>
        runnerCentralPressurePriorityOrder(left.priorityClass) -
          runnerCentralPressurePriorityOrder(right.priorityClass) ||
        right.marginalValue - left.marginalValue ||
        left.serverId.localeCompare(right.serverId),
    )[0];
  // No new run evaluation exists after the last click. Reuse only the
  // Central identity and bind the current facts to the offered conversion.
  const resident = (previous?.instances ?? [])
    .filter(
      (i) =>
        i.moduleId === "runner.pressure_central" &&
        i.target?.kind === "server" &&
        ["hq", "rd", "archives"].includes(i.target.id) &&
        i.viability !== "completed" &&
        i.viability !== "abandoned",
    )
    .sort(
      (a, b) =>
        Number(b.instanceId === previous?.rootForegroundInstanceId) -
          Number(a.instanceId === previous?.rootForegroundInstanceId) ||
        a.instanceId.localeCompare(b.instanceId),
    )[0];
  const publicCounterServer = [...mergedPublicHistory(input)]
    .reverse()
    .flatMap((event) =>
      (event.publicPayload.resolvedEffects ?? []).flatMap((effect) =>
        effect.kind === "counter_change" &&
        typeof effect.amount === "number" &&
        effect.amount > 0 &&
        effect.sourceDefinitionId !== undefined &&
        conversions.some(
          (c) => c.sourceDefinitionId === effect.sourceDefinitionId,
        ) &&
        typeof effect.serverId === "string" &&
        ["hq", "rd", "archives"].includes(effect.serverId)
          ? [effect.serverId]
          : [],
      ),
    )[0];
  const serverId =
    owner?.serverId ?? resident?.target?.id ?? publicCounterServer;
  if (serverId !== "hq" && serverId !== "rd" && serverId !== "archives")
    return [];
  const currentOwner: RunnerPressureSignal = owner ?? {
    pressureId: resident?.dedupeKey ?? "central:" + serverId,
    serverId,
    purpose: "access",
    strategyLineIds: resident?.strategyLineIds ?? strategyLineIds,
    priorityClass: "P3",
    reachable: true,
    marginalValue: 1,
    evidenceCode: "runner_current_legal_central_counter_conversion",
  };
  return [
    {
      pressureId: currentOwner.pressureId,
      serverId: currentOwner.serverId,
      purpose: "access",
      strategyLineIds: currentOwner.strategyLineIds,
      priorityClass: "P3",
      reachable: true,
      marginalValue: Math.max(1, currentOwner.marginalValue),
      evidenceCode:
        "runner_accumulated_central_pressure_conversion_is_currently_legal",
      sourceDefinitionIds: [
        ...new Set(
          conversions.flatMap((candidate) =>
            candidate.sourceDefinitionId ? [candidate.sourceDefinitionId] : [],
          ),
        ),
      ],
      preparationActionIds: conversions.map((candidate) => candidate.actionId),
      routePreparation: "convert_accumulated_pressure",
    },
  ];
}

function runnerCentralPressurePriorityOrder(
  priorityClass: RunnerPressureSignal["priorityClass"],
): number {
  return priorityClass === "P2"
    ? 0
    : priorityClass === "P3"
      ? 1
      : priorityClass === "P4"
        ? 2
        : priorityClass === "P5"
          ? 3
          : 4;
}

function centralRunSpendsBelowCreditFloor(
  input: AiDecisionInput,
  economy: RunnerEconomyPosture,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  return (
    evaluation.fundingNeed.reason === "post_run_floor_gap" &&
    evaluation.creditsAfterRun < input.playerView.own.credits &&
    evaluation.creditsAfterRun < economy.minimumCreditFloor
  );
}

function runnerTargetedIceTrashCentralPreparationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  pressureSignals: RunnerPlanDomain["centralPressure"],
  runTargets: readonly RunnerRunTargetEvaluation[],
): RunnerPlanDomain["centralPressure"] {
  const currentTurnDeadline =
    (runnerTerminalContestThreat(input)?.remoteServerIds.length ?? 0) > 0;
  const eligiblePlans = pressureSignals.filter(
    (signal) => signal.routePreparation === undefined,
  );
  return candidates
    .filter(runnerActionRequiresTargetedIceTrashPlan)
    .sort((left, right) => left.actionId.localeCompare(right.actionId))
    .flatMap((candidate) => {
      const targetIceState = runnerTargetedIceTrashState(candidate);
      const planTargets = eligiblePlans.flatMap((signal) => {
        if (currentTurnDeadline) {
          const preparation = input.legalActions.find(
            (a) => a.actionId === candidate.actionId,
          );
          // A future route has no conversion value after the public losing
          // deadline. At least one offered normal-access run must still fit
          // after this preparation; opponent response is revalidated later.
          const runFits =
            preparation &&
            runTargets.some((target) => {
              if (
                target.targetServerId !== signal.serverId ||
                !runnerRunProjectionPreservesNormalAccess(
                  input,
                  target.runActionProjection,
                )
              )
                return false;
              const run = input.legalActions.find(
                (a) => a.actionId === target.actionId,
              );
              return (
                run &&
                actionClickCost(preparation) + actionClickCost(run) <=
                  input.playerView.own.clicks
              );
            });
          if (!runFits) return [];
        }
        const payoffValue = Math.max(
          runnerTargetedIceTrashPayoffValue(
            signal.serverId,
            signal.marginalValue,
            runTargets,
          ),
          targetIceState === "unrezzed" || targetIceState === "rez_or_trash"
            ? runnerUnrezzedIceTrashRouteOpeningPayoff(input, signal.serverId)
            : 0,
          (targetIceState === "unrezzed" ||
            targetIceState === "rez_or_trash") &&
            signal.serverId === "rd" &&
            input.playerView.own.agendaPoints >=
              input.playerView.agendaPointsToWin - 1
            ? 1_000
            : 0,
        );
        if (
          payoffValue <= 0 ||
          !runnerRezOrTrashPreparationBeatsImmediateRun({
            input,
            targetIceState,
            serverId: signal.serverId,
            payoffValue,
            runTargets,
          })
        )
          return [];
        return [
          {
            ownerModuleId: "runner.pressure_central" as const,
            ownerDedupeKey: signal.pressureId,
            serverId: signal.serverId,
            payoffValue,
          },
        ];
      });
      const commitment = runnerTargetedIceTrashPlanCommitment({
        input,
        candidate,
        planTargets,
      });
      if (!commitment) return [];
      const owner = eligiblePlans.find(
        (signal) => signal.pressureId === commitment.ownerDedupeKey,
      );
      if (!owner) return [];
      const { supportNeedId: _supersededSupportNeed, ...preparedOwner } = owner;
      const payoffValue =
        planTargets.find(
          (target) =>
            target.ownerDedupeKey === commitment.ownerDedupeKey &&
            target.serverId === commitment.serverId,
        )?.payoffValue ?? 0;
      return [
        {
          ...preparedOwner,
          reachable: true,
          marginalValue: payoffValue,
          evidenceCode: `runner_targeted_ice_trash_preflight:${commitment.serverId}:${commitment.targetIceInstanceId}`,
          sourceDefinitionIds: [commitment.sourceDefinitionId],
          preparationActionIds: [commitment.sourceActionId],
          routePreparation: "targeted_ice_trash" as const,
          targetedIceTrashCommitment: commitment,
        },
      ];
    })
    .slice(0, 1);
}

function runnerTargetedBypassCentralPreparationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  pressureSignals: RunnerPlanDomain["centralPressure"],
  runTargets: readonly RunnerRunTargetEvaluation[],
): RunnerPlanDomain["centralPressure"] {
  const eligiblePlans = pressureSignals.filter(
    (signal) =>
      signal.routePreparation === undefined &&
      !runnerCentralPressureHasExecutableEventRun(
        signal,
        candidates,
        runTargets,
      ),
  );
  return candidates
    .filter(runnerActionRequiresTargetedBypassPlan)
    .sort((left, right) => left.actionId.localeCompare(right.actionId))
    .flatMap((candidate) => {
      const planTargets = eligiblePlans.flatMap((signal) => {
        const payoffValue = runnerTargetedBypassPayoffValue(
          signal.serverId,
          runTargets,
        );
        if (payoffValue <= 0) return [];
        return [
          {
            ownerModuleId: "runner.pressure_central" as const,
            ownerDedupeKey: signal.pressureId,
            serverId: signal.serverId,
            payoffValue,
          },
        ];
      });
      const commitment = runnerTargetedBypassPlanCommitment({
        input,
        candidate,
        planTargets,
      });
      if (!commitment) return [];
      const owner = eligiblePlans.find(
        (signal) => signal.pressureId === commitment.ownerDedupeKey,
      );
      if (!owner) return [];
      const { supportNeedId: _supersededSupportNeed, ...preparedOwner } = owner;
      const payoffValue =
        planTargets.find(
          (target) =>
            target.ownerDedupeKey === commitment.ownerDedupeKey &&
            target.serverId === commitment.serverId,
        )?.payoffValue ?? 0;
      return [
        {
          ...preparedOwner,
          reachable: true,
          marginalValue: payoffValue,
          evidenceCode: `runner_targeted_bypass_preflight:${commitment.serverId}:${commitment.icePosition}`,
          sourceDefinitionIds: [commitment.sourceDefinitionId],
          preparationActionIds: [commitment.sourceActionId],
          routePreparation: "targeted_bypass" as const,
          targetedBypassCommitment: commitment,
        },
      ];
    })
    .slice(0, 1);
}

export function runnerCentralPressureHasExecutableEventRun(
  signal: RunnerPlanDomain["centralPressure"][number],
  candidates: readonly ActionSemanticCandidate[],
  runTargets: readonly RunnerRunTargetEvaluation[],
): boolean {
  if (!signal.reachable || signal.marginalValue <= 0) return false;
  const ownedActionIds = new Set(signal.runActionIds ?? []);
  return candidates.some(
    (candidate) =>
      ownedActionIds.has(candidate.actionId) &&
      (signal.runActionExclusions?.[candidate.actionId]?.length ?? 0) === 0 &&
      candidate.semanticActionType === "play.runner_event" &&
      candidate.runProjectionSummary?.serverId === signal.serverId &&
      runTargets.some(
        (evaluation) =>
          evaluation.actionId === candidate.actionId &&
          evaluation.targetServerId === signal.serverId &&
          evaluation.pathPassability === "reachable" &&
          (evaluation.recommendation === "run_now" ||
            evaluation.recommendation === "run_if_free") &&
          evaluation.score > 0 &&
          evaluation.knownAccessState !== "known_no_current_payoff",
      ),
  );
}

function runnerSameTurnAccessCentralPreparationSignals(
  admittedParents: RunnerPlanDomain["centralPressure"],
  input: AiDecisionInput,
  economy: RunnerEconomyPosture,
  minimumHandBuffer: number,
  candidates: readonly ActionSemanticCandidate[],
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[],
  runTargets: readonly RunnerRunTargetEvaluation[],
  strategicIntent: RunnerStrategicIntentProfile,
): RunnerPlanDomain["centralPressure"] {
  if (input.playerView.own.clicks < 2) return [];
  const target = [...runTargets]
    .filter(
      (evaluation) =>
        (evaluation.targetServerId === "hq" ||
          evaluation.targetServerId === "rd" ||
          evaluation.targetServerId === "archives") &&
        admittedParents.some(
          (parent) =>
            parent.serverId === evaluation.targetServerId &&
            parent.reachable &&
            parent.routePreparation === undefined &&
            parent.runActionIds?.includes(evaluation.actionId) &&
            (parent.runActionExclusions?.[evaluation.actionId]?.length ?? 0) ===
              0,
        ) &&
        runnerRunCanConsumeAgendaAccessPayoff(input, evaluation) &&
        evaluation.pathPassability === "reachable" &&
        evaluation.recommendation === "run_now" &&
        evaluation.score > 0 &&
        evaluation.knownAccessState !== "known_no_current_payoff",
    )
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.targetServerId.localeCompare(right.targetServerId),
    )[0];
  if (!target) return [];
  const parent = admittedParents.find(
    (entry) => entry.serverId === target.targetServerId,
  )!;
  const handRoute = [...handDevelopment]
    .filter(
      (evaluation) =>
        evaluation.availability === "legal_now" &&
        evaluation.deferReason === "none" &&
        evaluation.activationPrerequisites.some(
          (prerequisite) =>
            prerequisite.kind === "same_turn_access" && prerequisite.satisfied,
        ) &&
        evaluation.definitionId !== undefined &&
        !runnerDefinitionRequiresTargetedBypassPlan(evaluation.definitionId) &&
        evaluation.legalActionId !== undefined,
    )
    .sort(
      (left, right) =>
        right.priority - left.priority ||
        left.cardInstanceId.localeCompare(right.cardInstanceId),
    )
    .flatMap((evaluation) => {
      const candidate = candidates.find(
        (entry) =>
          entry.actionId === evaluation.legalActionId &&
          entry.sourceDefinitionId === evaluation.definitionId,
      );
      if (!candidate || !evaluation.definitionId) return [];
      return [
        {
          candidate,
          definitionId: evaluation.definitionId,
          value: evaluation.priority,
        },
      ];
    })[0];
  const exactRoute =
    handRoute ??
    candidates
      .flatMap((candidate) => {
        if (runnerActionRequiresTargetedBypassPlan(candidate)) return [];
        const definitionId = runnerSameTurnAccessPreparationSourceDefinitionId(
          input,
          candidate,
        );
        return definitionId
          ? [{ candidate, definitionId, value: target.score }]
          : [];
      })
      .sort((left, right) =>
        left.candidate.actionId.localeCompare(right.candidate.actionId),
      )[0];
  if (
    !exactRoute ||
    !runnerSameTurnAccessPreparationFitsTarget(
      input,
      exactRoute.candidate.actionId,
      target,
      { candidates, minimumHandBuffer },
    )
  )
    return [];
  return [
    {
      // Preparation belongs to the admitted run and must preserve its access
      // purpose and risk contract across a committed preparation/run sequence.
      ...parent,
      purpose: parent.purpose,
      strategyLineIds: [
        ...new Set([
          strategicIntent.primaryWinIntent,
          ...exactRoute.candidate.strategySupport.map(
            (support) => support.strategyId,
          ),
        ]),
      ],
      priorityClass: parent.priorityClass,
      reachable: true,
      marginalValue: parent.marginalValue,
      evidenceCode: `runner_same_turn_access_preparation:${target.targetServerId}:${exactRoute.definitionId}`,
      sourceDefinitionIds: [exactRoute.definitionId],
      preparationActionIds: [exactRoute.candidate.actionId],
      routePreparation: "develop_payoff" as const,
    },
  ];
}

/** Opening a low-cost information engine is independent of accessing cards.
 * Do not pursue it through unknown ICE, uncertain risky routes, or paid probes. */
function runnerCanOpenPublicHqDiscardInformation(
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  return (
    evaluation.targetServerId === "archives" &&
    evaluation.accessServerId === "archives" &&
    evaluation.runActionProjection.sourceKind === "basic_action" &&
    evaluation.installedRunPayoff.opensPublicHqDiscardInformation === true &&
    evaluation.pathPassability === "reachable" &&
    evaluation.pathCost === 0 &&
    evaluation.unknownUnrezzedIceCount === 0 &&
    evaluation.routeQuote?.reachability === "guaranteed_access" &&
    evaluation.routeQuote.fundingGap === 0
  );
}

export function runnerCanEarnCentralSuccessBank(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  const credits = evaluation.installedRunPayoff.centralRunCreditBankCredits;
  return !!credits && evaluation.pathPassability === "reachable" &&
    evaluation.routeQuote?.reachability === "guaranteed_access" &&
    evaluation.routeQuote.fundingGap === 0 &&
    evaluation.creditsAfterRun + credits > input.playerView.own.credits;
}

export function runnerCentralPressureHasMaterialMarginalValue(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  if (runnerCanEarnCentralSuccessBank(input, evaluation)) return true;
  if (evaluation.accessTargetKind === "archives") {
    return (
      archiveServiceDevelopmentValue(input, evaluation.runActionProjection) > 0 ||
      runnerCanOpenPublicHqDiscardInformation(evaluation) ||
      evaluation.programReserveRecovery !== undefined ||
      evaluation.hqInspection !== undefined ||
      archivesHasVisibleKnownAgenda(input) ||
      runnerArchivesHasQualifiedHiddenPayoff(input)
    );
  }
  const hqSaturatedByVisibleAccessEvidence =
    evaluation.accessTargetKind === "hq" &&
    (input.playerView.servers.find((server) => server.id === "hq")?.ice
      .length ?? 0) === 0 &&
    evaluation.evidence.includes(
      "hq_run_suppressed_by_knownness_low_value:true",
    );
  const runnerMatchpointCentralAccess =
    (evaluation.accessTargetKind === "rd" ||
      evaluation.accessTargetKind === "hq") &&
    evaluation.knownAccessState !== "known_no_current_payoff" &&
    input.playerView.own.agendaPoints >= input.playerView.agendaPointsToWin - 2;
  if (
    hqSaturatedByVisibleAccessEvidence &&
    !runnerMatchpointCentralAccess &&
    !(
      evaluation.multiaccessAvailable &&
      (evaluation.accessNoveltyRatio ?? 1) >= 0.5
    ) &&
    evaluation.accessPayoff !== "agenda" &&
    evaluation.accessPayoff !== "score_threat"
  ) {
    return false;
  }
  return (
    evaluation.score >= 50 ||
    (evaluation.recommendation === "run_now" &&
      evaluation.pathCost === 0 &&
      evaluation.score > 0) ||
    (evaluation.multiaccessAvailable &&
      (evaluation.accessNoveltyRatio ?? 1) >= 0.5) ||
    runnerMatchpointCentralAccess ||
    evaluation.accessPayoff === "agenda" ||
    evaluation.accessPayoff === "score_threat"
  );
}

type RunnerCentralPressureCadence = {
  routeAvailable: boolean;
  evidenceCode: string;
  accessConsumed?: true;
  previousHqAccess?: { informative: boolean; depth: number };
};

export function runnerCentralPressureCadence(
  input: AiDecisionInput,
  serverId: "hq" | "rd" | "archives",
): RunnerCentralPressureCadence {
  const available = (evidenceCode: string): RunnerCentralPressureCadence => ({
    routeAvailable: true,
    evidenceCode,
  });
  if (serverId === "archives") {
    return available("runner_central_pressure_cadence_not_required:archives");
  }
  const turnSerial = input.playerView.turnSerial;
  if (!Number.isSafeInteger(turnSerial) || (turnSerial ?? -1) < 0) {
    return {
      routeAvailable: false,
      evidenceCode: `runner_central_pressure_cadence_turn_invalid:${serverId}`,
    };
  }
  if (input.playerView.run !== undefined) {
    return available(`runner_central_pressure_cadence_active_run:${serverId}`);
  }
  const currentTurnSerial = turnSerial as number;
  const history = mergedPublicHistory(input);
  let activeRunServerId: string | undefined;
  let activeRunServerKnown = false;
  let lastAccessIndex = -1;
  let lastValueConversionIndex = -1;
  let targetRunHasAccess = false;
  let unboundAccessObserved = false;
  let previousHqAccess: RunnerCentralPressureCadence["previousHqAccess"];
  const hqInformationEvents =
    serverId === "hq"
      ? new Set(
          reconstructBeliefState(input).runnerOpponentModel?.hqHandMemory.ledger
            .informativeAccessEvents,
        )
      : undefined;
  for (let index = 0; index < history.length; index += 1) {
    const event = history[index]!;
    const actionType =
      typeof event.publicPayload.actionType === "string"
        ? event.publicPayload.actionType
        : event.type;
    const runStartEffects = (event.publicPayload.resolvedEffects ?? []).filter(
      (effect) => effect.kind === "start_run",
    );
    const runnerCadenceEvent =
      runStartEffects.length > 0 ||
      (event.publicPayload.actor === "runner" &&
        (actionType === "start_run" ||
          event.type === "run_started" ||
          actionType === "access_card" ||
          actionType === "steal_agenda" ||
          actionType === "trash_accessed_card" ||
          actionType === "jack_out"));
    if (!runnerCadenceEvent) continue;
    if (
      !Number.isSafeInteger(event.turnSerial) ||
      (event.turnSerial ?? -1) < 0
    ) {
      return {
        routeAvailable: false,
        evidenceCode: `runner_central_pressure_cadence_event_turn_invalid:${serverId}:${event.eventId}`,
      };
    }
    if (event.turnSerial !== currentTurnSerial) continue;
    if (runStartEffects.length > 0) {
      const effect = runStartEffects[0]!;
      if (
        runStartEffects.length !== 1 ||
        effect.visibility !== "public" ||
        effect.side !== "runner" ||
        !effect.runId ||
        !effect.serverId ||
        effect.serverId === "new_remote" ||
        !effect.accessServerId
      ) {
        return {
          routeAvailable: false,
          evidenceCode: `runner_central_pressure_cadence_run_start_invalid:${serverId}:${event.eventId}`,
        };
      }
      activeRunServerId = effect.accessServerId;
      activeRunServerKnown = true;
      targetRunHasAccess = false;
      continue;
    }
    if (actionType === "start_run" || event.type === "run_started") {
      activeRunServerId = serverIdFromEvent(event);
      activeRunServerKnown = activeRunServerId !== undefined;
      targetRunHasAccess = false;
      continue;
    }
    if (actionType === "jack_out") {
      activeRunServerId = undefined;
      activeRunServerKnown = false;
      targetRunHasAccess = false;
      continue;
    }
    if (actionType === "access_card") {
      if (!activeRunServerKnown) {
        unboundAccessObserved = true;
      } else {
        const accessedServerId = serverIdFromEvent(event);
        if (accessedServerId !== undefined)
          activeRunServerId = accessedServerId;
        if (activeRunServerId === serverId && !targetRunHasAccess) {
          targetRunHasAccess = true;
          lastAccessIndex = index;
          lastValueConversionIndex = -1;
          if (hqInformationEvents)
            previousHqAccess = { informative: false, depth: 1 };
        }
        if (
          previousHqAccess &&
          hqInformationEvents &&
          activeRunServerId === serverId &&
          event.publicPayload.accessedArea !== "root"
        ) {
          previousHqAccess.informative ||= hqInformationEvents.has(
            event.eventId,
          );
          const depth = event.publicPayload.effectiveAccessCount;
          if (
            typeof depth === "number" &&
            Number.isSafeInteger(depth) &&
            depth > previousHqAccess.depth
          ) {
            previousHqAccess.depth = depth;
          }
        }
      }
      continue;
    }
    if (
      (actionType === "steal_agenda" || actionType === "trash_accessed_card") &&
      activeRunServerKnown &&
      (serverIdFromEvent(event) ?? activeRunServerId) === serverId &&
      targetRunHasAccess
    ) {
      lastValueConversionIndex = index;
    }
  }
  if (unboundAccessObserved) {
    return {
      routeAvailable: false,
      evidenceCode: `runner_central_pressure_cadence_access_unbound:${serverId}:${currentTurnSerial}`,
    };
  }
  if (lastAccessIndex < 0) {
    return available(
      `runner_central_pressure_cadence_first_access:${serverId}:${currentTurnSerial}`,
    );
  }
  if (lastValueConversionIndex > lastAccessIndex) {
    return available(
      `runner_central_pressure_cadence_value_converted:${serverId}:${currentTurnSerial}`,
    );
  }
  for (const event of history.slice(lastAccessIndex + 1)) {
    if (
      corpCentralPressureKnowledgeRefresh(event, serverId, currentTurnSerial)
    ) {
      return available(
        `runner_central_pressure_cadence_refreshed:${serverId}:${event.eventId}`,
      );
    }
  }
  return {
    routeAvailable: false,
    evidenceCode: `runner_central_pressure_cadence_consumed:${serverId}:${currentTurnSerial}`,
    accessConsumed: true,
    ...(previousHqAccess ? { previousHqAccess } : {}),
  };
}

function runnerCanConsiderHqFollowup(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
  previousAccess: RunnerCentralPressureCadence["previousHqAccess"],
): boolean {
  const hqAccess = evaluation.hqAccess;
  const informationProgress =
    hqAccess &&
    hqAccess.informationChance > 0 &&
    previousAccess &&
    (previousAccess.informative ||
      (hqAccess.quotedDepth !== undefined &&
        hqAccess.quotedDepth > previousAccess.depth));
  return (
    evaluation.targetServerId === "hq" &&
    evaluation.accessServerId === "hq" &&
    evaluation.runActionProjection.sourceKind === "basic_action" &&
    runnerRunProjectionPreservesNormalAccess(
      input,
      evaluation.runActionProjection,
    ) &&
    evaluation.pathPassability === "reachable" &&
    evaluation.routeQuote?.reachability === "guaranteed_access" &&
    evaluation.routeQuote.fundingGap === 0 &&
    (evaluation.prerunReserveQuote?.status === "not_required" ||
      evaluation.prerunReserveQuote?.status === "satisfied") &&
    evaluation.knownAccessState !== "known_no_current_payoff" &&
    (informationProgress === true ||
      evaluation.accessPayoff === "agenda" ||
      evaluation.accessPayoff === "trash_affordable" ||
      (evaluation.accessPayoff === "access_bonus" &&
        evaluation.installedRunPayoff.scoreBonus >
          evaluation.installedRunPayoff.immediateAccessValue))
  );
}

function corpCentralPressureKnowledgeRefresh(
  event: ReturnType<typeof mergedPublicHistory>[number],
  serverId: "hq" | "rd",
  turnSerial: number,
): boolean {
  if (event.turnSerial !== turnSerial) return false;
  const payload = event.publicPayload;
  const actionType =
    typeof payload.actionType === "string" ? payload.actionType : event.type;
  if (payload.actor !== "corp") return false;
  if (actionType === "draw_card" || actionType === "mandatory_draw") {
    return true;
  }
  if (serverId === "rd") {
    return actionType === "shuffle_stack" || actionType === "reorder_cards";
  }
  return (
    actionType === "install_card" ||
    actionType === "play_operation" ||
    actionType === "discard_card" ||
    (actionType === "resolve_choice" &&
      payload.hiddenZoneAction === "discard_phase")
  );
}

function runnerCentralPressureMultiRunRouteQuote(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  evaluation: RunnerRunTargetEvaluation,
): RunnerMultiRunEventAssessment | undefined {
  const candidate = candidates.find(
    (entry) => entry.actionId === evaluation.actionId,
  );
  if (candidate?.semanticActionType !== "play.runner_event") {
    return undefined;
  }
  const action = input.legalActions.find(
    (entry) => entry.actionId === evaluation.actionId,
  );
  if (!action) return undefined;
  const quote = runnerMultiRunEventAssessment(input, action, {
    sourceDefinitionIdForAction: () => candidate.sourceDefinitionId,
    targetServerId: (legalAction) =>
      typeof legalAction.payload?.serverId === "string"
        ? legalAction.payload.serverId
        : undefined,
    targetEvaluation: () => evaluation,
    payoffClass: runnerRunTargetMultiRunPayoffClass,
    canTakeRun: runnerRunTargetPlausibleForMultiRun,
    scoreValue: runnerMultiRunEventScoreValue,
  });
  return quote?.phase === "first_run" && quote.canTakeRun ? quote : undefined;
}

export function runnerMatchesExactDirectRunEvaluation(
  legalActions: AiDecisionInput["legalActions"],
  candidates: readonly ActionSemanticCandidate[],
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  const legalAction = legalActions.find(
    (action) => action.actionId === evaluation.actionId,
  );
  const candidate = candidates.find(
    (entry) =>
      entry.actionId === evaluation.actionId &&
      (entry.semanticActionType === "run.start" ||
        entry.semanticActionType === "run.make_run") &&
      entry.runProjectionSummary?.serverId === evaluation.targetServerId,
  );
  const startsDirectRun =
    (legalAction?.type === "start_run" &&
      candidate?.semanticActionType === "run.start") ||
    (legalAction?.type === "activated_card_ability" &&
      candidate?.semanticActionType === "run.make_run" &&
      evaluation.runActionProjection.structure === "direct_start_run");
  if (
    !candidate ||
    !startsDirectRun ||
    legalAction?.payload?.serverId !== evaluation.targetServerId ||
    evaluation.accessServerId !== evaluation.targetServerId
  ) {
    return false;
  }
  return true;
}

export function runnerUnboundCentralDirectRunDispositionEvidence(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  evaluation: RunnerRunTargetEvaluation,
): string | undefined {
  if (
    !runnerMatchesExactDirectRunEvaluation(
      input.legalActions,
      candidates,
      evaluation,
    )
  )
    return undefined;
  const quote = evaluation.routeQuote;
  const quoteKnown =
    quote !== undefined &&
    Number.isFinite(quote.knownCost) &&
    Number.isFinite(quote.guaranteedKnownCost) &&
    Number.isFinite(quote.availableCredits) &&
    Number.isFinite(quote.fundingGap) &&
    Number.isFinite(evaluation.creditsAfterRun);
  if (!quoteKnown) {
    return `runner_central_direct_run_quote_unknown:${evaluation.targetServerId}:${evaluation.actionId}`;
  }
  const exactRouteEvidence = [
    `access_${quote.reachability}`,
    `funding_gap_${quote.fundingGap}`,
    `credits_after_${evaluation.creditsAfterRun}`,
    `hazards_${evaluation.unavoidableVisibleIceHazardCount ?? 0}`,
    `score_${evaluation.score}`,
    `recommendation_${evaluation.recommendation}`,
  ].join(":");
  if (
    evaluation.knownAccessState === "known_no_current_payoff" ||
    quote.reachability !== "guaranteed_access" ||
    quote.fundingGap > 0 ||
    evaluation.creditsAfterRun < 0 ||
    evaluation.score <= 0 ||
    (evaluation.recommendation !== "run_now" &&
      evaluation.recommendation !== "run_if_free")
  ) {
    return `runner_central_direct_run_exact_route_nonproductive:${evaluation.targetServerId}:${exactRouteEvidence}`;
  }
  return undefined;
}

/** The new direct paid contact needs a witnessed first attempt at this
 * server, not an assumed empty history. A run elsewhere does not consume it. */
function currentTurnStartedRunServers(
  input: AiDecisionInput,
): ReadonlySet<string> | undefined {
  const turn = input.playerView.turnSerial;
  if (!Number.isSafeInteger(turn)) return undefined;
  const history = mergedPublicHistory(input);
  const first = history.findIndex((event) => event.turnSerial === turn);
  const preceding = history[first - 1];
  const beginning = history[first];
  // nextTurnSide is not a required AI DTO field. Prove the native turn
  // transition from the observed adjacent versions and serials instead.
  if (
    first < 1 ||
    turn === undefined ||
    !preceding ||
    !beginning ||
    preceding.turnSerial !== turn - 1 ||
    preceding.stateVersionAfter !== beginning.stateVersionBefore ||
    beginning.publicPayload.actor !== "corp" ||
    beginning.publicPayload.actionType !== "end_turn" ||
    (beginning.publicPayload.nextTurnSide !== undefined &&
      beginning.publicPayload.nextTurnSide !== "runner")
  )
    return undefined;
  const servers = new Set<string>();
  const isExistingServer = (server: unknown): server is string =>
    server === "hq" ||
    server === "rd" ||
    server === "archives" ||
    isRemoteServerId(server);
  let version = beginning.stateVersionBefore;
  for (const event of history.slice(first)) {
    if (
      event.turnSerial !== turn ||
      !Number.isSafeInteger(event.stateVersionBefore) ||
      event.stateVersionBefore !== version ||
      event.stateVersionAfter !== version + 1
    )
      return undefined;
    version = event.stateVersionAfter;
    const starts = (event.publicPayload.resolvedEffects ?? []).filter(
      (effect) => effect.kind === "start_run",
    );
    if (
      starts.length === 0 &&
      event.publicPayload.actionType !== "start_run" &&
      event.type !== "start_run" &&
      event.type !== "run_started"
    )
      continue;
    const server = runStartServerIdFromEvent(event);
    if (!isExistingServer(server)) return undefined;
    if (starts.length > 0) {
      const start = starts[0]!;
      if (
        starts.length !== 1 ||
        start.visibility !== "public" ||
        start.side !== "runner" ||
        !start.runId ||
        !isExistingServer(start.accessServerId)
      )
        return undefined;
      servers.add(start.accessServerId);
    } else if (event.publicPayload.actor !== "runner") return undefined;
    servers.add(server);
  }
  return version === input.playerView.stateVersion ? servers : undefined;
}

/** A near-win, directly payable, ordinary central contact is eligible for
 * competition on its OWN quote. Unknown ICE remains conditional. This is
 * neither a funding/coverage permission nor a new priority or payoff. */
function runnerPaidKnownCentralProbe(
  input: AiDecisionInput,
  economy: RunnerEconomyPosture,
  candidates: readonly ActionSemanticCandidate[],
  target: RunnerRunTargetEvaluation,
  attemptedServers: () => ReadonlySet<string> | undefined,
): boolean {
  const view = input.playerView;
  const quote = target.routeQuote;
  const reserve = target.prerunReserveQuote;
  if (
    input.side !== "runner" ||
    view.run ||
    view.own.clicks < 1 ||
    view.agendaPointsToWin - view.own.agendaPoints !== 2 ||
    (target.targetServerId !== "hq" && target.targetServerId !== "rd") ||
    target.targetServerId !== target.accessServerId ||
    target.accessTargetKind !== target.targetServerId ||
    runPurposeForEvaluation(target) !== "information" ||
    runnerInformationProbeKnownPathIsAdmitted(target) ||
    target.recommendation !== "run_now" ||
    target.score <= 0 ||
    target.knownAccessState === "known_no_current_payoff" ||
    !runnerCentralPressureHasMaterialMarginalValue(input, target) ||
    !runnerRunProjectionPreservesNormalAccess(
      input,
      target.runActionProjection,
    ) ||
    target.runActionProjection.actionId !== target.actionId ||
    target.runActionProjection.actionType !== "start_run" ||
    target.runActionProjection.targetServerId !== target.targetServerId ||
    (target.runStartRedirects?.length ?? 0) !== 0 ||
    (target.runActionProjection.postRunSelfDamage ?? 0) > 0 ||
    (target.runActionProjection.successfulRunSelfTags ?? 0) > 0 ||
    target.runActionProjection.runRepayment !== undefined ||
    target.randomBreakOrDamageRiskAssessment
      ?.pathDependsOnRandomBreakOrDamage === true ||
    target.riskyUniversalCoverage ||
    target.unrezzedIceRiskUnderfunded === true ||
    (target.unavoidableVisibleIceHazardCount ?? 0) !== 0 ||
    target.visibleTraceTagHazardUnavoidable === true ||
    !quote ||
    !reserve ||
    reserve.creditGap !== 0 ||
    reserve.handBufferGap !== 0 ||
    (target.fundingNeed.startActionFundingGap ?? 0) !== 0 ||
    reserve.unknownIceCount !== quote.unknownIceCount ||
    !(
      (quote.reachability === "guaranteed_access" &&
        quote.unknownIceCount === 0 &&
        quote.conditionalReasons.length === 0) ||
      (quote.reachability === "conditional_access" &&
        quote.unknownIceCount === 1 &&
        reserve.status === "satisfied" &&
        quote.conditionalReasons.length === 1 &&
        quote.conditionalReasons[0] === "unknown_ice_on_route")
    )
  )
    return false;
  const liquid = runnerCentralProbeLiquidCost(target);
  const novelty =
    target.targetServerId === "hq"
      ? target.hqAccess?.informationChance
      : target.accessNoveltyRatio;
  if (
    liquid === undefined ||
    liquid <= INFORMATION_PROBE_KNOWN_PATH_CREDIT_BUDGET ||
    target.creditsAfterRun !== view.own.credits - liquid ||
    novelty === undefined ||
    !Number.isFinite(novelty) ||
    novelty <= 0 ||
    novelty > 1 ||
    (target.targetServerId === "hq"
      ? view.opponent.handCount
      : view.opponent.deckCount) <= 0
  )
    return false;
  const action = input.legalActions.find(
    (entry) => entry.actionId === target.actionId,
  );
  const candidate = candidates.find(
    (entry) => entry.actionId === target.actionId,
  );
  if (
    !action ||
    !runnerHasCurrentBasicProbeAction(
      input,
      target.actionId,
      target.targetServerId,
    ) ||
    actionClickCost(action) !== 1 ||
    actionCreditCost(action) !== 0 ||
    // Independent run-start loss/toll is not accounted by the ordinary
    // click/credit components or the known encounter path. This narrow
    // direct exception cannot certify those payments.
    (action.payload?.runStartLossCredits !== undefined &&
      action.payload.runStartLossCredits !== 0) ||
    (action.payload?.scoredRunStartTollForecastCredits !== undefined &&
      action.payload.scoredRunStartTollForecastCredits !== 0) ||
    (action.payload?.scoredRunStartTollForecastUnpayable !== undefined &&
      action.payload.scoredRunStartTollForecastUnpayable !== false) ||
    candidate?.actorSide !== "runner" ||
    candidate.sourceKind !== "basic_action" ||
    candidate.semanticActionType !== "run.start" ||
    candidate.runProjectionSummary?.serverId !== target.targetServerId ||
    candidate.costProfile.costKnownStatus !== "known" ||
    candidate.costProfile.additionalCosts.length !== 0
  )
    return false;
  const policy = economy.creditReservePolicy;
  const reserves = [
    economy.minimumCreditFloor,
    policy.emergencyReserve,
    target.fundingNeed.protectedLiquidReserve,
    reserve.requiredCredits,
    ...(policy.remotePressureReserveActive
      ? [policy.remotePressureReserve]
      : []),
  ];
  if (
    reserves.some(
      (amount) =>
        amount === undefined || !Number.isSafeInteger(amount) || amount < 0,
    )
  )
    return false;
  const stealCost = runnerAgendaStealCreditRequirement(
    input,
    target.accessServerId,
  );
  if (
    stealCost === undefined ||
    target.creditsAfterRun - stealCost < Math.max(...(reserves as number[]))
  )
    return false;
  const attempted = attemptedServers();
  return (
    attempted !== undefined &&
    !attempted.has(target.targetServerId) &&
    runnerRunTargetCanConvertNow(input, economy, target, candidates)
  );
}

export function buildRunnerCentralPressureSignals({
  input,
  candidates,
  targetedPreparationCandidates,
  strategicIntent,
  economy,
  runTargets,
  handDevelopment,
  previous,
  runLockReleaseRoutes,
  coverageGaps,
  damageThreat,
  recentSafetyAbort,
  handSize,
  minimumHandBuffer,
  forgoUnsafeRunCapacity,
  constrainedRunCandidates,
  effectiveAccessPayoffCampaignSignals,
  activeRunRoot,
  recurringEconomyRunDeferralEvidenceCode,
}: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  targetedPreparationCandidates: readonly ActionSemanticCandidate[];
  strategicIntent: RunnerStrategicIntentProfile;
  economy: RunnerEconomyPosture;
  runTargets: readonly RunnerRunTargetEvaluation[];
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[];
  previous: ResidentPlanPortfolio | undefined;
  runLockReleaseRoutes: ReturnType<typeof runnerRunLockReleaseRoutes>;
  coverageGaps: RunnerCorePlanDomain["coverageGaps"];
  damageThreat: ReturnType<typeof runnerDefenseHandBufferFacts>["damageThreat"];
  recentSafetyAbort: ReturnType<
    typeof runnerRecentFutureEncounterDamageSafetyAbort
  >;
  handSize: number;
  minimumHandBuffer: number;
  forgoUnsafeRunCapacity: boolean;
  constrainedRunCandidates: {
    candidate: ActionSemanticCandidate;
    serverId: string;
    marginalValue: number;
    evidenceCode: string;
  }[];
  effectiveAccessPayoffCampaignSignals: RunnerPlanDomain["centralPressure"];
  activeRunRoot: ActiveRunnerRunRoot | undefined;
  recurringEconomyRunDeferralEvidenceCode: string | undefined;
}): RunnerPlanDomain["centralPressure"] {
  const exposedIceExit = runnerImmediateExposedIceSafetyExit(input, previous);
  const noPayableRemotePreparation = !coverageGaps.some((gap) => {
    const conversion = gap.sameTurnRunConversion;
    const bank = gap.bankFunding;
    const hasBoundBankPayout =
      conversion !== undefined &&
      bank !== undefined &&
      conversion.requiredClicksAfterFunding < input.playerView.own.clicks &&
      bank.stateVersion === input.playerView.stateVersion &&
      bank.actionId === conversion.bankCashOutActionId &&
      bank.targetCredits === conversion.requiredCredits &&
      input.legalActions.some(
        (action) =>
          action.actionId === bank.actionId &&
          action.expiresAtStateVersion === input.playerView.stateVersion,
      );
    // A current, fully fundable install-and-run preparation is an
    // alternative to the last-chance central gamble, even while the
    // present rig cannot yet pass the scoring fort.
    return (
      gap.requesterModuleId === "runner.contest_remote" &&
      conversion !== undefined &&
      gap.targetRunActionId === conversion.targetRunActionId &&
      conversion.requiredClicksAfterFunding <= input.playerView.own.clicks &&
      (hasBoundBankPayout ||
        ((gap.fundingGap === 0 || gap.fundingActionIds.length > 0) &&
          (gap.installActionIds ?? []).some((id) =>
            input.legalActions.some(
              (a) =>
                a.actionId === id &&
                a.type === "install_card" &&
                a.expiresAtStateVersion === input.playerView.stateVersion,
            ),
          ))) &&
      runTargets.some(
        (target) =>
          target.actionId === conversion.targetRunActionId &&
          target.targetServerId === gap.targetServerId &&
          target.targetKind === "remote" &&
          target.knownAccessState !== "known_no_current_payoff",
      ) &&
      input.legalActions.some(
        (a) =>
          a.actionId === conversion.targetRunActionId &&
          a.expiresAtStateVersion === input.playerView.stateVersion,
      )
    );
  });
  const cadenceByServer = new Map<string, RunnerCentralPressureCadence>();
  const pressureCadenceForServer = (serverId: "hq" | "rd" | "archives") => {
    const cached = cadenceByServer.get(serverId);
    if (cached) return cached;
    const cadence = runnerCentralPressureCadence(input, serverId);
    cadenceByServer.set(serverId, cadence);
    return cadence;
  };
  // An unchanged HQ sample is not the final opportunity if a current
  // coverage draw leaves the same basic attempt in the action budget.
  // Never promise a breaker or commit the next run across the draw.
  const terminalCentralAttempt = (evaluation: RunnerRunTargetEvaluation) => {
    if (
      !noPayableRemotePreparation ||
      !runnerTerminalRemoteUnreachableCentralLastChance(
        input,
        evaluation,
        runTargets,
      )
    )
      return false;
    if (
      evaluation.targetServerId !== "hq" ||
      evaluation.accessServerId !== "hq" ||
      evaluation.runActionProjection.sourceKind !== "basic_action" ||
      evaluation.accessPayoff !== "unknown" ||
      evaluation.pathCost !== 0 ||
      input.playerView.own.clicks <= 1 ||
      runnerLastCentralCounterConversion(input, evaluation)
    )
      return true;
    const previous = pressureCadenceForServer("hq").previousHqAccess;
    const depth = evaluation.hqAccess?.quotedDepth;
    if (
      !previous ||
      previous.informative ||
      depth === undefined ||
      depth > previous.depth
    )
      return true;
    const run = input.legalActions.find(
      (a) => a.actionId === evaluation.actionId,
    );
    if (!actionMatchesCurrentDecision(input, run)) return false;
    return !coverageGaps.some(
      (gap) =>
        gap.requesterModuleId === "runner.contest_remote" &&
        gap.priorityClass === "P2" &&
        gap.needKind === "missing_coverage" &&
        gap.deckHasAnswer &&
        !gap.answerInHand &&
        runTargets.some(
          (t) =>
            t.targetKind === "remote" &&
            t.targetServerId === gap.targetServerId &&
            t.actionId === gap.targetRunActionId &&
            input.legalActions.some(
              (a) =>
                a.actionId === t.actionId &&
                actionMatchesCurrentDecision(input, a),
            ),
        ) &&
        input.legalActions.some(
          (a) =>
            a.type === "draw_card" &&
            gap.drawForAnswerActionIds.includes(a.actionId) &&
            actionMatchesCurrentDecision(input, a) &&
            actionCreditCost(a) === 0 &&
            actionClickCost(a) + actionClickCost(run) <=
              input.playerView.own.clicks,
        ),
    );
  };
  const pressureCadenceForRoute = (evaluation: RunnerRunTargetEvaluation) => {
    const cadence = pressureCadenceForServer(
      evaluation.targetServerId as "hq" | "rd" | "archives",
    );
    if (cadence.accessConsumed && terminalCentralAttempt(evaluation)) {
      return {
        routeAvailable: true,
        evidenceCode: "runner_central_pressure_terminal_last_chance_access",
      };
    }
    return cadence.accessConsumed &&
      runnerCanConsiderHqFollowup(input, evaluation, cadence.previousHqAccess)
      ? {
          routeAvailable: true,
          evidenceCode: "runner_central_pressure_hq_followup_access",
        }
      : cadence;
  };
  const flatlineRisk = damageThreat.flatlineRisk;
  const confirmedDamageRequiresHandBuffer = (serverId: string) =>
    (flatlineRisk.level === "confirmed" || flatlineRisk.level === "critical") &&
    flatlineRisk.handCount < flatlineRisk.recommendedHandFloor &&
    flatlineRisk.riskyRunServerIds.includes(serverId);
  // A turn spent saving can finance one new information contact. This is
  // direct admission only, never a request to save for a speculative run.
  let surplusReserve: number | undefined;
  const surplusProbe = (target: RunnerRunTargetEvaluation) => {
    const quote = target.prerunReserveQuote;
    if (
      target.runActionProjection.sourceKind !== "basic_action" ||
      (target.targetServerId !== "rd" && target.targetServerId !== "hq") ||
      target.accessServerId !== target.targetServerId ||
      runnerInformationProbeKnownPathIsAdmitted(target) ||
      target.runCommitment !== "probe_only" ||
      target.accessPayoff !== "unknown" ||
      target.recommendation !== "run_now" ||
      target.pathPassability !== "reachable" ||
      target.routeQuote?.reachability !== "conditional_access" ||
      (target.routeQuote.effects.length !== 0 &&
        !runnerSurplusProbeHasCoveredTagPath(target)) ||
      target.routeQuote.fundingGap !== 0 ||
      quote?.status !== "satisfied" ||
      quote.unknownIceCount !== 1 ||
      target.fundingNeed.reason !== "none" ||
      target.creditsAfterRun <
        Math.max(
          10,
          (surplusReserve ??= runnerSurplusProbeReserve(
            input,
            runTargets,
            economy.desiredCreditReserve,
          )),
          target.fundingNeed.protectedLiquidReserve,
          quote.requiredCredits,
        ) ||
      !previousRunnerLiquidityTurn(input) ||
      mergedPublicHistory(input).some(
        (event) =>
          event.turnSerial === input.playerView.turnSerial &&
          (event.type === "run_started" ||
            event.publicPayload.actionType === "start_run" ||
            event.publicPayload.resolvedEffects?.some(
              (e) => e.kind === "start_run",
            )),
      )
    )
      return false;
    return runnerRunTargetCanConvertNow(input, economy, target, candidates);
  };
  let startedServers: ReadonlySet<string> | null | undefined;
  const attemptedServers = () => {
    if (startedServers === undefined) startedServers = currentTurnStartedRunServers(input) ?? null;
    return startedServers ?? undefined;
  };
  const paidKnownProbeAdmissions = new Map<string, boolean>();
  const paidKnownProbe = (target: RunnerRunTargetEvaluation) => {
    const cached = paidKnownProbeAdmissions.get(target.actionId);
    if (cached !== undefined) return cached;
    const admitted = runnerPaidKnownCentralProbe(input, economy, candidates, target, attemptedServers);
    paidKnownProbeAdmissions.set(target.actionId, admitted);
    return admitted;
  };
  const sameAccessExclusions = new Map<string, string>();
  if (!forgoUnsafeRunCapacity && !recurringEconomyRunDeferralEvidenceCode) {
    for (const { preferred, alternative } of compareRunnerCentralAccessRoutes(
      input,
      economy,
      runTargets,
    )) {
      const preferredActionId = preferred.actionId;
      const serverId = preferred.targetServerId as "hq" | "rd" | "archives";
      if (
        exposedIceExit?.actionId === preferredActionId ||
        recentSafetyAbort?.serverId === serverId ||
        runnerRepeatedFreeStopProbeEvidence(input, preferred) ||
        !pressureCadenceForRoute(preferred).routeAvailable ||
        !runnerCentralPressureHasMaterialMarginalValue(input, preferred) ||
        runnerCostlyCentralRunIsBelowHandBuffer(
          handSize,
          minimumHandBuffer,
          preferred,
        ) ||
        confirmedDamageRequiresHandBuffer(serverId) ||
        coverageGaps.some(
          (gap) => gap.targetRunActionId === preferredActionId,
        ) ||
        (preferred.recommendation !== "run_now" &&
          preferred.recommendation !== "run_if_free") ||
        (runPurposeForEvaluation(preferred) === "information" &&
          !runnerInformationProbeKnownPathIsAdmitted(preferred) &&
          !surplusProbe(preferred) &&
          !paidKnownProbe(preferred))
      )
        continue;
      sameAccessExclusions.set(
        alternative.actionId,
        `runner_central_same_access_preferred:${preferredActionId}`,
      );
    }
  }
  const protectedLiquidFloor = Math.max(
    economy.minimumCreditFloor,
    economy.creditReservePolicy.emergencyReserve,
  );
  const deferredPostBreakTrashRuns = new Map<
    string,
    DeferredPostBreakTrashRun
  >();
  const baseCentralPressure: RunnerPlanDomain["centralPressure"] = uniqueBy(
    [
      ...runLockReleaseRoutes.flatMap((route) => {
        if (
          route.serverId !== "hq" &&
          route.serverId !== "rd" &&
          route.serverId !== "archives"
        )
          return [];
        const centralServerId = route.serverId;
        return [
          {
            pressureId: `central:${centralServerId}`,
            serverId: centralServerId as "hq" | "rd" | "archives",
            purpose: "access" as const,
            strategyLineIds: [strategicIntent.primaryWinIntent],
            priorityClass: route.terminal ? ("P2" as const) : ("P4" as const),
            reachable: route.ready,
            marginalValue: route.value,
            evidenceCode: route.evidenceCode,
            ...(route.actionId
              ? {
                  runActionIds: [route.actionId],
                  runActionValues: { [route.actionId]: route.value },
                  runActionEvidence: {
                    [route.actionId]: [
                      "plan_route_stage:release_run_lock",
                      `plan_route_follow_up_server:${centralServerId}`,
                    ],
                  },
                }
              : {
                  runActionIds: [],
                  runActionValues: {},
                  runActionEvidence: {},
                }),
            runActionExclusions: {},
            ...(route.supportNeedId
              ? { supportNeedId: route.supportNeedId }
              : {}),
            routePreparation: "release_run_lock" as const,
          },
        ];
      }),
      ...bestRunTargetsByServer(input, economy, runTargets, candidates)
        .filter(
          (evaluation) =>
            evaluation.targetServerId === "hq" ||
            evaluation.targetServerId === "rd" ||
            evaluation.targetServerId === "archives",
        )
        .map((bestEvaluation) => {
          const sameServerEvaluations = runTargets.filter(
            (candidate) =>
              candidate.targetServerId === bestEvaluation.targetServerId,
          );
          const probeExclusions = new Map(
            sameServerEvaluations.flatMap<readonly [string, string]>(
              (candidate) => {
                const evidence =
                  exposedIceExit?.actionId === candidate.actionId
                    ? exposedIceExit.evidenceCode
                    : (runnerRepeatedFreeStopProbeEvidence(input, candidate) ??
                      sameAccessExclusions.get(candidate.actionId));
                return evidence
                  ? [[candidate.actionId, evidence] as const]
                  : [];
              },
            ),
          );
          const regularRoutes = sameServerEvaluations.filter(
            (candidate) => !probeExclusions.has(candidate.actionId),
          );
          const cadenceActions = new Set(
            sameServerEvaluations
              .filter(
                (candidate) =>
                  pressureCadenceForRoute(candidate).routeAvailable,
              )
              .map((candidate) => candidate.actionId),
          );
          const routesWithCurrentCadence = regularRoutes.filter((candidate) =>
            cadenceActions.has(candidate.actionId),
          );
          // Without an admitted route the existing ranking still describes why
          // pressure on this server is blocked.
          const comparableRoutes =
            routesWithCurrentCadence.length > 0
              ? routesWithCurrentCadence
              : regularRoutes;
          const winningArchivesRun = sameServerEvaluations.find((candidate) =>
            runnerVisibleArchivesWinningRun(input, candidate),
          );
          const lastClickRoutes = noPayableRemotePreparation
            ? comparableRoutes.filter(
                (candidate) =>
                  !confirmedDamageRequiresHandBuffer(
                    candidate.targetServerId,
                  ) &&
                  !runnerCostlyCentralRunIsBelowHandBuffer(
                    handSize,
                    minimumHandBuffer,
                    candidate,
                  ) &&
                  runnerFinalClickCentralAccessBeforeTerminalScore(
                    input,
                    candidate,
                    runTargets,
                    protectedLiquidFloor,
                  ),
              )
            : [];
          const lastClickActionIds = new Set(
            lastClickRoutes.map((candidate) => candidate.actionId),
          );
          const evaluation =
            winningArchivesRun ??
            bestRunTargetsByServer(
              input,
              economy,
              lastClickRoutes.length > 0 ? lastClickRoutes : comparableRoutes,
              candidates,
            )[0] ??
            lastClickRoutes[0] ??
            bestEvaluation;
          const knownAgendaInArchives =
            evaluation.targetServerId === "archives" &&
            archivesHasVisibleKnownAgenda(input);
          const terminalCentralAccess = runnerTerminalCentralAccess(input, evaluation);
          const ordinaryPressureCadence = pressureCadenceForRoute(evaluation);
          const probeExclusion = probeExclusions.get(evaluation.actionId);
          const pressureCadence = winningArchivesRun
            ? {
                routeAvailable: true,
                evidenceCode: "runner_visible_archives_winning_access",
              }
            : probeExclusion
              ? { routeAvailable: false, evidenceCode: probeExclusion }
              : ordinaryPressureCadence;
          const multiRunRoutesByActionId = new Map(
            sameServerEvaluations.flatMap((candidateEvaluation) => {
              const quote = runnerCentralPressureMultiRunRouteQuote(
                input,
                candidates,
                candidateEvaluation,
              );
              return quote
                ? [[candidateEvaluation.actionId, quote] as const]
                : [];
            }),
          );
          const bestMultiRunRouteValue = Math.max(
            0,
            ...[...multiRunRoutesByActionId.values()].map(
              (quote) => quote.value,
            ),
          );
          const directlyAvailableBasicRun = sameServerEvaluations.some(
            (candidateEvaluation) => {
              const actionCandidate = candidates.find(
                (entry) => entry.actionId === candidateEvaluation.actionId,
              );
              return (
                actionCandidate?.semanticActionType === "run.start" &&
                actionCandidate.sourceKind === "basic_action" &&
                !probeExclusions.has(candidateEvaluation.actionId) &&
                candidateEvaluation.pathPassability === "reachable" &&
                (candidateEvaluation.recommendation === "run_now" ||
                  candidateEvaluation.recommendation === "run_if_free")
              );
            },
          );
          const coverageSupport = coverageGaps.find(
            (gap) =>
              gap.requesterModuleId === "runner.pressure_central" &&
              gap.targetServerId === evaluation.targetServerId &&
              gap.targetRunActionId === evaluation.actionId,
          );
          const preparedCentralValue =
            coverageSupport?.sameTurnRunConversion
              ?.projectedCentralPressureValue;
          const hqSuccessWindowRoute = sameServerEvaluations.flatMap(
            (candidateEvaluation) => {
              // Preparation value belongs to the route represented by this
              // signal. A deferred basic run cannot lend its future payoff
              // to the independently admitted event run on the same server.
              if (
                candidateEvaluation.actionId !== evaluation.actionId ||
                (candidateEvaluation.recommendation !== "run_now" &&
                  candidateEvaluation.recommendation !== "run_if_free") ||
                candidateEvaluation.prerunReserveQuote?.status === "blocked"
              ) {
                return [];
              }
              const action = input.legalActions.find(
                (candidateAction) =>
                  candidateAction.actionId === candidateEvaluation.actionId,
              );
              if (!action) return [];
              const setup = runnerHqSuccessWindowSetupAssessment(
                input,
                action,
                candidateEvaluation,
                runTargets,
              );
              return setup
                ? [
                    {
                      actionId: candidateEvaluation.actionId,
                      setup,
                    },
                  ]
                : [];
            },
          )[0];
          const lastCounterConversion = runnerLastCentralCounterConversion(
            input,
            evaluation,
          );
          const combinedArchiveRun =
            evaluation.targetServerId === "archives" &&
            !!evaluation.hqInspection &&
            !!evaluation.programReserveRecovery &&
            evaluation.pathCost === 0 &&
            evaluation.recommendation === "run_now" &&
            !evaluation.unknownUnrezzedIceCount &&
            !runTargets.some(
              (t) => t.scoreThreat || t.accessPayoff === "agenda",
            ) &&
            deckTactic(input) === "archive_recovery";
          const serviceDevelopment =
            archiveServiceDevelopmentValue(input,evaluation.runActionProjection) > 0;
          const publicHqDiscardInformation =
            runnerCanOpenPublicHqDiscardInformation(evaluation);
          const bankIncomeAvailable = runnerCanEarnCentralSuccessBank(input, evaluation);
          const concreteRunSetupAvailable =
            publicHqDiscardInformation ||
            hqSuccessWindowRoute !== undefined ||
            lastCounterConversion !== undefined ||
            serviceDevelopment ||
            bankIncomeAvailable;
          const knownNoPayoff = !bankIncomeAvailable &&
            (evaluation.knownAccessState === "known_no_current_payoff" ||
             (evaluation.accessServerId === "archives" &&
              evaluation.hqInspection === undefined &&
              evaluation.programReserveRecovery === undefined &&
              archivesIsKnownWithoutAgenda(input)));
          const lastClickFundedCentralAccess = lastClickRoutes.length > 0;
          const terminalRemoteUnreachableCentralLastChance =
            (noPayableRemotePreparation && lastClickFundedCentralAccess) ||
            terminalCentralAttempt(evaluation);
          const confirmedDamageRouteBlocked =
            !terminalCentralAccess &&
            !terminalRemoteUnreachableCentralLastChance &&
            confirmedDamageRequiresHandBuffer(evaluation.targetServerId);
          const safetyBlocked =
            recentSafetyAbort?.serverId === evaluation.targetServerId ||
            confirmedDamageRouteBlocked;
          const materialMarginalValue =
            runnerCentralPressureHasMaterialMarginalValue(input, evaluation) ||
            lastCounterConversion !== undefined;
          const costlyInformationRunBelowHandBuffer =
            runnerCostlyCentralRunIsBelowHandBuffer(
              handSize,
              minimumHandBuffer,
              evaluation,
            );
          const executionMode = concreteRunSetupAvailable
            ? ("access" as const)
            : runPurposeForEvaluation(evaluation);
          const informationRouteExclusions = new Map(
            sameServerEvaluations.flatMap<readonly [string, string]>(
              (candidate) => {
                if (
                  candidate.actionId === hqSuccessWindowRoute?.actionId ||
                  archiveServiceDevelopmentValue(input,candidate.runActionProjection) > 0 ||
                  runnerCanOpenPublicHqDiscardInformation(candidate) ||
                  runnerCanEarnCentralSuccessBank(input, candidate) ||
                  runnerLastCentralCounterConversion(input, candidate) !==
                    undefined ||
                  runPurposeForEvaluation(candidate) !== "information"
                ) {
                  return [];
                }
                // Admission belongs to this exact action. A normal-access
                // sibling cannot lend its purpose or terminal-access exception.
                const candidateTerminalAccess = runnerTerminalCentralAccess(input, candidate);
                const remoteReserve =
                  economy.creditReservePolicy.remotePressureReserve;
                if (
                  economy.creditReservePolicy.remotePressureReserveActive &&
                  (remoteReserve === undefined ||
                    !Number.isSafeInteger(remoteReserve) ||
                    remoteReserve < 0)
                ) {
                  throw new PlanResolutionFailure(
                    "engine_quote_contract_failed",
                    {
                      side: input.side,
                      stateVersion: input.playerView.stateVersion,
                      timingPoint: input.playerView.timingPoint,
                      legalActionTypes: input.legalActions.map(
                        (action) => action.type,
                      ),
                      owner: "plan_module",
                      removalCondition:
                        "Bind the active scoring-Remote reserve before admitting Central information pressure.",
                    },
                  );
                }
                const scarceBreaker = lastCentralBreakerConservationEvidence(
                  input,
                  candidate,
                  runTargets,
                );
                if (
                  scarceBreaker &&
                  !candidateTerminalAccess &&
                  !terminalRemoteUnreachableCentralLastChance &&
                  candidates.some(exactBasicLiquidCreditCandidate)
                ) {
                  return [[candidate.actionId, scarceBreaker] as const];
                }
                if (
                  !candidateTerminalAccess &&
                  !terminalRemoteUnreachableCentralLastChance &&
                  !economy.creditReservePolicy.reserveOverrides?.includes(
                    "terminal_central_pressure",
                  ) &&
                  economy.creditReservePolicy.remotePressureReserveActive &&
                  remoteReserve !== undefined &&
                  input.playerView.own.credits < remoteReserve &&
                  candidates.some(exactBasicLiquidCreditCandidate)
                ) {
                  return [
                    [
                      candidate.actionId,
                      `runner_central_information_waits_for_scoring_remote_reserve:${candidate.targetServerId}`,
                    ] as const,
                  ];
                }
                if (
                  surplusProbe(candidate) ||
                  paidKnownProbe(candidate) ||
                  runnerInformationProbeCanUseQuotedPath(
                    candidate,
                    runnerRunTargetCanConvertNow(
                      input,
                      economy,
                      candidate,
                      candidates,
                    ),
                    candidateTerminalAccess,
                  )
                ) {
                  return [];
                }
                return [
                  [
                    candidate.actionId,
                    `runner_central_information_probe_known_path_not_admitted:${candidate.targetServerId}`,
                  ] as const,
                ];
              },
            ),
          );
          const paidProbe =
            executionMode === "information" && surplusProbe(evaluation);
          const paidKnownAccess = executionMode === "information" && paidKnownProbe(evaluation);
          const informationFundingPathAdmitted =
            paidProbe ||
            executionMode !== "information" ||
            terminalRemoteUnreachableCentralLastChance ||
            runnerInformationProbeKnownPathIsAdmitted(
              evaluation,
              terminalCentralAccess,
            );
          const informationKnownPathAdmitted = informationFundingPathAdmitted || paidKnownAccess;
          // A possible win can admit a direct probe. Using the matchpoint
          // exception to fund it first requires a complete post-funding path.
          const certifyFundedMatchpointProbe =
            executionMode === "information" &&
            terminalCentralAccess &&
            !terminalRemoteUnreachableCentralLastChance &&
            !runnerInformationProbeKnownPathIsAdmitted(evaluation);
          const fundingSupport =
            winningArchivesRun ||
            bankIncomeAvailable ||
            lastClickFundedCentralAccess ||
            safetyBlocked ||
            !pressureCadence.routeAvailable ||
            !informationFundingPathAdmitted
              ? undefined
              : runnerRunFundingSupport(
                  input,
                  economy,
                  evaluation,
                  runTargets,
                  candidates,
                  certifyFundedMatchpointProbe
                    ? {
                        requireCompleteKnownPath: true,
                        acceptFundedRun: (_input, fundedTarget) =>
                          fundedTarget.actionId === evaluation.actionId &&
                          fundedTarget.accessServerId ===
                            evaluation.accessServerId &&
                          fundedTarget.accessPayoffContestable !== false,
                      }
                    : undefined,
                );
          const directRunCanConvertNow = runnerRunTargetCanConvertNow(
            input,
            economy,
            evaluation,
            candidates,
          );
          // Funding may yield to a different direct run without making this
          // ordinary route's liquid-credit shortfall disappear.
          const routeCreditFloorBlocked =
            !concreteRunSetupAvailable &&
            !terminalRemoteUnreachableCentralLastChance &&
            !lastClickFundedCentralAccess &&
            !directRunCanConvertNow &&
            centralRunSpendsBelowCreditFloor(input, economy, evaluation);
          const knownAgendaFundingAvailable =
            evaluation.accessPayoff === "agenda" &&
            evaluation.accessFacts.knownTargetDefinitionIds.length > 0 &&
            fundingSupport?.routeAssessment.status === "covered_guaranteed";
          // An admitted, fully quoted HQ success-window setup has a concrete
          // access payoff. The one-credit information-probe budget must not
          // replace that route's already validated path and follow-up budget.
          const currentPressureRoute =
            winningArchivesRun !== undefined ||
            ((!knownNoPayoff || concreteRunSetupAvailable) &&
              (pressureCadence.routeAvailable || bankIncomeAvailable) &&
              (materialMarginalValue ||
                concreteRunSetupAvailable ||
                terminalRemoteUnreachableCentralLastChance) &&
              (!costlyInformationRunBelowHandBuffer ||
                terminalRemoteUnreachableCentralLastChance) &&
              !routeCreditFloorBlocked &&
              fundingSupport === undefined &&
              coverageSupport === undefined &&
              evaluation.pathPassability === "reachable" &&
              evaluation.routeQuote?.reachability !== "no_access" &&
              evaluation.prerunReserveQuote?.status !== "blocked" &&
              (executionMode !== "information" ||
                terminalRemoteUnreachableCentralLastChance ||
                paidProbe ||
                paidKnownAccess ||
                runnerInformationProbeCanUseQuotedPath(
                  evaluation,
                  directRunCanConvertNow,
                  terminalCentralAccess,
                )) &&
              (evaluation.recommendation === "run_now" ||
                evaluation.recommendation === "run_if_free" ||
                directRunCanConvertNow ||
                publicHqDiscardInformation ||
                lastCounterConversion !== undefined ||
                terminalRemoteUnreachableCentralLastChance) &&
              (evaluation.score > 0 ||
                concreteRunSetupAvailable ||
                terminalRemoteUnreachableCentralLastChance));
          const informationValue =
            currentPressureRoute && executionMode === "information"
              ? centralInformationValue(input, evaluation)
              : undefined;
          const purpose =
            terminalRemoteUnreachableCentralLastChance ||
            executionMode === "contest"
              ? ("access" as const)
              : executionMode;
          const runRiskContract = runRiskContractForEvaluation(
            input,
            evaluation,
          );
          // A paid probe can be poor on its own while a quoted removal
          // amortizes the same encounter over multiple accesses this turn.
          if (
            evaluation.targetServerId !== "archives" &&
            evaluation.runActionProjection.sourceKind === "basic_action" &&
            evaluation.targetServerId === evaluation.accessServerId &&
            ((evaluation.recommendation === "gain_credits_first" &&
              evaluation.fundingNeed.reason === "post_run_floor_gap") ||
              (evaluation.recommendation === "run_if_free" &&
                informationRouteExclusions.has(evaluation.actionId))) &&
            evaluation.pathPassability === "reachable" &&
            evaluation.prerunReserveQuote?.status !== "blocked" &&
            pressureCadence.routeAvailable &&
            materialMarginalValue &&
            !knownNoPayoff &&
            !costlyInformationRunBelowHandBuffer &&
            !safetyBlocked &&
            !forgoUnsafeRunCapacity
          ) {
            deferredPostBreakTrashRuns.set(
              `central:${evaluation.targetServerId}`,
              {
                actionId: evaluation.actionId,
                minimumCreditsAfterPath: Math.max(
                  economy.minimumCreditFloor,
                  economy.creditReservePolicy.remotePressureReserve ?? 0,
                ),
              },
            );
          }
          return {
            pressureId: `central:${evaluation.targetServerId}`,
            serverId: evaluation.targetServerId as "hq" | "rd" | "archives",
            purpose,
            strategyLineIds: [strategicIntent.primaryWinIntent],
            priorityClass: winningArchivesRun
              ? ("P1" as const)
              : knownAgendaInArchives
                ? ("P2" as const)
                : terminalRemoteUnreachableCentralLastChance
                  ? ("P2" as const)
                  : lastCounterConversion
                    ? ("P3" as const)
                    : publicHqDiscardInformation
                      ? ("P4" as const)
                      : evaluation.accessServerId === "archives" &&
                          ["unknown", "fresh"].includes(evaluation.accessPayoff)
                        ? ("P6" as const)
                        : ("P4" as const),
            reachable:
              currentPressureRoute && !safetyBlocked && !forgoUnsafeRunCapacity,
            marginalValue:
              (knownAgendaInArchives
                ? 1_000
                : terminalRemoteUnreachableCentralLastChance
                  ? 1_400 + evaluation.score
                  : lastCounterConversion
                    ? Math.max(
                        120 * lastCounterConversion.actionsDenied,
                        evaluation.score,
                      )
                    : publicHqDiscardInformation
                      ? Math.max(100, evaluation.score)
                      : hqSuccessWindowRoute
                        ? Math.max(320, evaluation.score)
                        : knownAgendaFundingAvailable
                          ? Math.max(320, evaluation.score)
                          : preparedCentralValue !== undefined
                            ? preparedCentralValue
                            : informationValue?.value ??
                              centralRunMarginalValue(evaluation)) +
              bestMultiRunRouteValue +
              (combinedArchiveRun && currentPressureRoute ? 60 : 0),
            evidenceCode:
              combinedArchiveRun &&
              currentPressureRoute &&
              !safetyBlocked &&
              !forgoUnsafeRunCapacity
                ? "deck_tactic:archive_recovery"
                : forgoUnsafeRunCapacity
                  ? "runner_restricted_run_capacity_below_required_hand_buffer"
                  : winningArchivesRun
                    ? "runner_visible_archives_winning_access"
                    : knownAgendaInArchives
                      ? "visible_known_agenda_in_archives"
                      : terminalRemoteUnreachableCentralLastChance
                        ? `runner_terminal_remote_unreachable_central_last_chance:${evaluation.targetServerId}`
                        : safetyBlocked
                          ? confirmedDamageRouteBlocked
                            ? `runner_confirmed_damage_central_pressure_requires_hand_buffer:${evaluation.targetServerId}`
                            : recentSafetyAbort!.evidenceCode
                          : lastCounterConversion
                            ? `runner_last_central_counter_conversion:${evaluation.targetServerId}:${lastCounterConversion.sourceDefinitionId}`
                            : publicHqDiscardInformation
                              ? "runner_public_hq_discard_information_setup"
                              : knownNoPayoff
                                ? `runner_central_pressure_known_no_current_payoff:${evaluation.targetServerId}`
                                : !pressureCadence.routeAvailable
                                  ? pressureCadence.evidenceCode
                                  : hqSuccessWindowRoute
                                    ? `runner_hq_success_window_setup:${hqSuccessWindowRoute.setup.sourceDefinitionId}`
                                    : coverageSupport
                                      ? coverageSupport.evidenceCode
                                      : fundingSupport
                                        ? fundingSupport.evidenceCode
                                        : !informationKnownPathAdmitted
                                          ? `runner_central_information_probe_known_path_not_admitted:${evaluation.targetServerId}`
                                          : costlyInformationRunBelowHandBuffer
                                            ? `runner_central_pressure_requires_hand_buffer:${evaluation.targetServerId}`
                                            : !materialMarginalValue
                                              ? `runner_central_pressure_below_material_value:${evaluation.targetServerId}`
                                              : !currentPressureRoute
                                                ? `runner_central_pressure_no_admissible_route:${evaluation.targetServerId}`
                                                : paidProbe
                                                  ? "runner_central_surplus_probe"
                                                  : paidKnownAccess
                                                    ? `runner_central_paid_known_probe:${evaluation.targetServerId}:${evaluation.routeQuote!.reachability}`
                                                    : (evaluation.evidence[0] ??
                                                    "runner_run_target"),
            ...(coverageSupport
              ? { supportNeedId: coverageSupport.gapId }
              : fundingSupport
                ? { supportNeedId: fundingSupport.needId }
                : {}),
            runActionIds: winningArchivesRun
              ? [winningArchivesRun.actionId]
              : pressureCadence.routeAvailable
                ? lastClickFundedCentralAccess
                  ? [...lastClickActionIds]
                  : [
                      ...new Set([
                        ...witnessedRunActionIds(
                          candidates,
                          runTargets,
                          evaluation.targetServerId,
                        ).filter(
                          (id) =>
                            cadenceActions.has(id) &&
                            !informationRouteExclusions.has(id) &&
                            !sameAccessExclusions.has(id),
                        ),
                        ...(terminalRemoteUnreachableCentralLastChance
                          ? [evaluation.actionId]
                          : []),
                        ...(hqSuccessWindowRoute
                          ? [hqSuccessWindowRoute.actionId]
                          : []),
                        ...(lastCounterConversion || publicHqDiscardInformation
                          ? [evaluation.actionId]
                          : []),
                      ]),
                    ]
                : [],
            runActionValues: Object.fromEntries(
              sameServerEvaluations
                .filter(
                  (candidate) => candidate.pathPassability === "reachable",
                )
                .map((candidate) => {
                  const routeSpecificPreference =
                    candidate.actionId === hqSuccessWindowRoute?.actionId
                      ? 100
                      : candidate.runActionProjection?.spendLimit !== undefined
                        ? 10
                        : 0;
                  const multiRunRouteValue =
                    multiRunRoutesByActionId.get(candidate.actionId)?.value ??
                    0;
                  return [
                    candidate.actionId,
                    candidate.score -
                      evaluation.score +
                      routeSpecificPreference +
                      multiRunRouteValue -
                      bestMultiRunRouteValue,
                  ];
                }),
            ),
            runActionDifferentialPayoffIds: [
              ...multiRunRoutesByActionId.keys(),
            ].sort(),
            runActionEvidence: Object.fromEntries(
              sameServerEvaluations.flatMap((candidate) => {
                const spendLimit = candidate.runActionProjection?.spendLimit;
                if (candidate.pathPassability !== "reachable") {
                  return [];
                }
                const opportunityQuote =
                  candidate.consumableRunOpportunityQuote;
                const multiRunRoute = multiRunRoutesByActionId.get(
                  candidate.actionId,
                );
                return [
                  [
                    candidate.actionId,
                    [
                      `run_route_raw_score:${opportunityQuote?.rawRouteScore ?? candidate.score}`,
                      `run_route_opportunity_cost:${opportunityQuote?.opportunityCost ?? 0}`,
                      `run_route_effective_score:${candidate.score}`,
                      `run_route_relative_value:${candidate.score - evaluation.score}`,
                      ...(candidate.actionId === evaluation.actionId && informationValue
                        ? [informationValue.evidenceCode]
                        : []),
                      ...candidate.evidence.filter(
                        (code) =>
                          code.startsWith("central_memory_payoff:") ||
                          code.startsWith("rnd_freshness:") ||
                          code.startsWith("rd_known_top_drawn_by_corp:") ||
                          code.startsWith("hq_knownness_payoff:"),
                      ),
                      ...(paidKnownProbe(candidate) && !informationRouteExclusions.has(candidate.actionId)
                        ? [`runner_central_paid_known_probe:${candidate.targetServerId}:${candidate.routeQuote!.reachability}`]
                        : []),
                      ...(opportunityQuote?.evidence ?? []),
                      ...(multiRunRoute?.evidence ?? []),
                      ...(multiRunRoute
                        ? [
                            `runner_central_pressure_multi_run_value:${multiRunRoute.value}`,
                          ]
                        : []),
                      ...(candidate.actionId === hqSuccessWindowRoute?.actionId
                        ? [
                            "plan_route_preference:hq_success_window_setup",
                            ...hqSuccessWindowRoute.setup.evidence,
                          ]
                        : []),
                      ...(spendLimit !== undefined
                        ? [
                            "plan_route_preference:bounded_card_run",
                            `run_action_spending_cap_target_server:${evaluation.targetServerId}`,
                            `run_action_spending_cap_limit:${spendLimit}`,
                          ]
                        : []),
                    ],
                  ],
                ];
              }),
            ),
            runActionRouteDiagnostics: Object.fromEntries(
              sameServerEvaluations.map((candidate) => {
                const opportunityQuote =
                  candidate.consumableRunOpportunityQuote;
                return [
                  candidate.actionId,
                  {
                    rawRouteScore:
                      opportunityQuote?.rawRouteScore ?? candidate.score,
                    opportunityCost: opportunityQuote?.opportunityCost ?? 0,
                    effectiveRouteScore: candidate.score,
                  },
                ];
              }),
            ),
            runActionExclusions: Object.fromEntries(
              sameServerEvaluations.flatMap((candidate) => {
                if (winningArchivesRun) return [];
                if (lastClickFundedCentralAccess)
                  return lastClickActionIds.has(candidate.actionId)
                    ? []
                    : [
                        [
                          candidate.actionId,
                          ["runner_central_last_click_exact_run_required"],
                        ],
                      ];
                const repeatedProbe = probeExclusions.get(candidate.actionId);
                if (repeatedProbe)
                  return [[candidate.actionId, [repeatedProbe]]];
                const informationExclusion = informationRouteExclusions.get(
                  candidate.actionId,
                );
                if (informationExclusion)
                  return [[candidate.actionId, [informationExclusion]]];
                const actionCandidate = candidates.find(
                  (entry) => entry.actionId === candidate.actionId,
                );
                const lacksDifferentialPayoff =
                  directlyAvailableBasicRun &&
                  actionCandidate?.semanticActionType === "play.runner_event" &&
                  !multiRunRoutesByActionId.has(candidate.actionId) &&
                  !runnerCardRunHasVisibleDifferentialPayoff(
                    input,
                    actionCandidate,
                    evaluation.targetServerId as "hq" | "rd" | "archives",
                    sameServerEvaluations,
                  );
                const candidateLastCounterConversion =
                  runnerLastCentralCounterConversion(input, candidate);
                const candidatePublicHqDiscardInformation =
                  runnerCanOpenPublicHqDiscardInformation(candidate);
                const opensConcreteSetupWindow =
                  candidatePublicHqDiscardInformation ||
                  candidate.actionId === hqSuccessWindowRoute?.actionId ||
                  candidateLastCounterConversion !== undefined ||
                  archiveServiceDevelopmentValue(input,candidate.runActionProjection) > 0;
                const candidateHasNoPayoff =
                  candidate.knownAccessState === "known_no_current_payoff" ||
                  (candidate.accessServerId === "archives" &&
                    candidate.hqInspection === undefined &&
                    candidate.programReserveRecovery === undefined &&
                    archivesIsKnownWithoutAgenda(input));
                const candidateCreditFloorBlocked =
                  !opensConcreteSetupWindow &&
                  !terminalRemoteUnreachableCentralLastChance &&
                  centralRunSpendsBelowCreditFloor(input, economy, candidate) &&
                  !(candidate.actionId === evaluation.actionId
                    ? directRunCanConvertNow
                    : runnerRunTargetCanConvertNow(
                        input,
                        economy,
                        candidate,
                        candidates,
                      ));
                const candidateRouteAdmissible =
                  !forgoUnsafeRunCapacity &&
                  !candidateCreditFloorBlocked &&
                  (!candidateHasNoPayoff || opensConcreteSetupWindow) &&
                  cadenceActions.has(candidate.actionId) &&
                  (materialMarginalValue ||
                    opensConcreteSetupWindow ||
                    terminalRemoteUnreachableCentralLastChance) &&
                  (!costlyInformationRunBelowHandBuffer ||
                    terminalRemoteUnreachableCentralLastChance) &&
                  !safetyBlocked &&
                  candidate.prerunReserveQuote?.status !== "blocked" &&
                  candidate.pathPassability === "reachable" &&
                  !lacksDifferentialPayoff &&
                  (candidate.recommendation === "run_now" ||
                    candidate.recommendation === "run_if_free" ||
                    candidatePublicHqDiscardInformation ||
                    candidateLastCounterConversion !== undefined ||
                    terminalRemoteUnreachableCentralLastChance) &&
                  (candidate.score > 0 ||
                    opensConcreteSetupWindow ||
                    terminalRemoteUnreachableCentralLastChance);
                if (candidateRouteAdmissible) return [];
                const spendLimitBlocked =
                  candidate.runActionProjection?.spendLimit !== undefined &&
                  candidate.pathPassability === "blocked_unpayable";
                return [
                  [
                    candidate.actionId,
                    [
                      `run_route_excluded:path:${candidate.pathPassability}`,
                      `run_route_excluded:recommendation:${candidate.recommendation}`,
                      `run_route_excluded:score:${candidate.score}`,
                      ...(candidateCreditFloorBlocked
                        ? ["run_route_excluded:post_run_credit_floor"]
                        : []),
                      ...(lacksDifferentialPayoff
                        ? [
                            "run_route_excluded:no_visible_differential_payoff_over_basic_run",
                          ]
                        : []),
                      ...(!cadenceActions.has(candidate.actionId)
                        ? [pressureCadenceForRoute(candidate).evidenceCode]
                        : []),
                      ...planSafeRunExclusionEvidence(candidate.evidence),
                      ...(spendLimitBlocked
                        ? [
                            "run_action_spending_cap_risk_skip:visible_break_cost_gt_cap",
                            ...candidate.evidence.flatMap((entry) =>
                              entry.startsWith("visible_break_cost:")
                                ? [
                                    `run_action_spending_cap_visible_break_cost:${entry.slice("visible_break_cost:".length)}`,
                                  ]
                                : entry.startsWith(
                                      "run_action_projection_spend_limit:",
                                    )
                                  ? [
                                      `run_action_spending_cap_limit:${entry.slice("run_action_projection_spend_limit:".length)}`,
                                    ]
                                  : [],
                            ),
                          ]
                        : []),
                    ],
                  ],
                ];
              }),
            ),
            ...(executionMode === "information"
              ? {
                  encounterCreditSpendLimit: evaluation.pathCost,
                }
              : {}),
            accessCommitment: accessCommitmentForEvaluation(input, evaluation),
            ...(runRiskContract ? { runRiskContract } : {}),
            ...(sourceDefinitionForEvaluation(evaluation, candidates)
              ? {
                  sourceDefinitionIds: [
                    sourceDefinitionForEvaluation(evaluation, candidates)!,
                  ],
                }
              : {}),
          };
        }),
      ...constrainedRunCandidates.flatMap(
        ({ candidate, serverId, marginalValue, evidenceCode }) => {
          if (serverId !== "hq" && serverId !== "rd" && serverId !== "archives")
            return [];
          return [
            {
              pressureId: `central:${serverId}`,
              serverId: serverId as "hq" | "rd" | "archives",
              purpose: "information" as const,
              strategyLineIds: [strategicIntent.primaryWinIntent],
              priorityClass: "P6" as const,
              reachable: true,
              marginalValue,
              evidenceCode,
              runActionIds: [candidate.actionId],
              ...(candidate.sourceDefinitionId
                ? { sourceDefinitionIds: [candidate.sourceDefinitionId] }
                : {}),
            },
          ];
        },
      ),
      ...effectiveAccessPayoffCampaignSignals,
    ],
    (signal) => signal.pressureId,
  );
  const hardwareTrashRun = prepareHardwareTrashRun(input, candidates);
  const centralPressure: RunnerPlanDomain["centralPressure"] = uniqueBy(
    [
      ...baseCentralPressure,
      ...runnerSameTurnAccessCentralPreparationSignals(
        baseCentralPressure,
        input,
        economy,
        minimumHandBuffer,
        candidates,
        handDevelopment,
        runTargets,
        strategicIntent,
      ),
      ...runnerPostBreakTrashPreparationSignals(
        input,
        candidates,
        baseCentralPressure,
        previous,
        deferredPostBreakTrashRuns,
      ),
      ...runnerTargetedIceTrashCentralPreparationSignals(
        input,
        targetedPreparationCandidates,
        baseCentralPressure,
        runTargets,
      ),
      ...runnerTargetedBypassCentralPreparationSignals(
        input,
        targetedPreparationCandidates,
        baseCentralPressure,
        runTargets,
      ),
      ...runnerAccumulatedCentralPressureConversionSignals(
        input,
        candidates,
        baseCentralPressure,
        previous,
        [strategicIntent.primaryWinIntent],
      ),
      ...(hardwareTrashRun ? [hardwareTrashRun] : []),
      ...(activeRunRoot?.parentBinding?.moduleId === "runner.pressure_central"
        ? [activeRunRoot.parentBinding.signal]
        : []),
    ],
    (signal) => signal.pressureId,
  ).map((signal) => {
    if (
      !recurringEconomyRunDeferralEvidenceCode ||
      signal.priorityClass === "P1"
    )
      return signal;
    const runActionIds = signal.runActionIds ?? [];
    if (runActionIds.length === 0) return signal;
    return {
      ...signal,
      runActionExclusions: {
        ...(signal.runActionExclusions ?? {}),
        ...Object.fromEntries(
          runActionIds.map((actionId) => [
            actionId,
            [recurringEconomyRunDeferralEvidenceCode],
          ]),
        ),
      },
    };
  });
  if (!runnerHasExpiringAgendaAccessPayoff(input)) return centralPressure;
  return centralPressure.map((signal) => {
    if (
      !signal.reachable ||
      signal.routePreparation ||
      signal.priorityClass === "P1" ||
      signal.priorityClass === "P2"
    )
      return signal;
    const runActionIds = (signal.runActionIds ?? []).filter(
      (id) =>
        (signal.runActionExclusions?.[id]?.length ?? 0) === 0 &&
        runTargets.some(
          (target) =>
            target.actionId === id &&
            runnerRunCanConsumeAgendaAccessPayoff(input, target),
        ),
    );
    if (runActionIds.length === 0) return signal;
    return {
      ...signal,
      runActionIds,
      priorityClass: "P3" as const,
      evidenceCode: `runner_expiring_agenda_access_payoff:${signal.serverId}`,
    };
  });
}

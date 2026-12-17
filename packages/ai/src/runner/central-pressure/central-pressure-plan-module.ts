import { prepareHardwareTrashRun } from "./prepare-hardware-trash-run";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { runnerRunProjectionPreservesNormalAccess } from "../../actions/run-action-projection";
import { runnerVisibleArchivesWinningRun } from "../../runtime/runner-archives-score";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import type { PlanOutcomeReceipt } from "../../plans/resident-plan-portfolio";
import { runnerCardRunHasVisibleDifferentialPayoff } from "../../plans/runner-run-payoff";
import {
  runnerTacticalAssessment as assessment,
  domain,
  exactRunnerParentSupportResourceGaps,
  runnerTacticalAvailableCandidates,
  runnerTacticalProposal as proposal,
  state,
} from "../../plans/runner-tactical-module-support";
import { RunnerPressureSignal } from "../../plans/runner-tactical-plan-contracts";
import type {
  RunActionProjection,
  RunnerRunTargetEvaluation,
} from "../../run-analysis/runner-run-target-types";
type PressureState = {
  kind: "central_pressure";
  signal: RunnerPressureSignal;
};

export function runnerPressureProgressReceipt(params: {
  planInstanceId: string;
  stateVersionBefore: number;
  stateVersionAfter: number;
  previousCounter: number;
  currentCounter: number;
  accessConverted: boolean;
  corpPurged: boolean;
}): PlanOutcomeReceipt {
  if (params.corpPurged) {
    return {
      planInstanceId: params.planInstanceId,
      stateVersionBefore: params.stateVersionBefore,
      stateVersionAfter: params.stateVersionAfter,
      progress: "regression",
      progressValue: 0,
      milestoneAfter: "counter_reset_by_corp_purge",
      reasonCode: "corp_purge_observed",
    };
  }
  const realProgress =
    params.accessConverted && params.currentCounter > params.previousCounter;
  return {
    planInstanceId: params.planInstanceId,
    stateVersionBefore: params.stateVersionBefore,
    stateVersionAfter: params.stateVersionAfter,
    progress: realProgress ? "progress" : "no_progress",
    progressValue: realProgress
      ? params.currentCounter
      : params.previousCounter,
    milestoneAfter: realProgress
      ? "access_conversion_observed"
      : "no_real_conversion",
    reasonCode: realProgress
      ? "highlighter_counter_increased_after_access"
      : "counter_did_not_increase",
  };
}

export function centralPressureModule(): PlanModule {
  return {
    moduleId: "runner.pressure_central",
    side: "runner",
    discover: (context) =>
      domain(context).centralPressure.map((signal) => {
        const candidates = pressureCandidates(context, signal);
        return proposal(
          "runner.pressure_central",
          signal.pressureId,
          { kind: "central_pressure", signal } satisfies PressureState,
          centralPressurePriority(signal),
          signal.strategyLineIds,
          { kind: "server", id: signal.serverId },
          (signal.supportNeedId !== undefined ||
            (signal.reachable && candidates.length > 0)) &&
            signal.marginalValue > 0,
          signal.evidenceCode,
          undefined,
          signal.routePreparation === "develop_payoff" ||
            signal.routePreparation === "convert_accumulated_pressure" ||
            signal.routePreparation === "targeted_bypass" ||
            signal.routePreparation === "targeted_ice_trash"
            ? {
                phase: "develop_payoff",
                blockerCode: "central_pressure_payoff_route_unavailable",
                evidenceCodes: [
                  `central_pressure_preparation_actions:${signal.preparationActionIds?.length ?? 0}`,
                ],
              }
            : undefined,
        );
      }),
    assess: (instance, context, portfolio) => {
      const current = state<PressureState>(instance);
      const candidates = pressureCandidates(context, current.signal);
      const routeExists =
        current.signal.reachable &&
        current.signal.marginalValue > 0 &&
        candidates.length > 0;
      const preventionNeed = current.signal.selfTagPreventionNeed;
      const resourceGaps =
        preventionNeed &&
        preventionNeed.stateVersion === context.input.playerView.stateVersion &&
        preventionNeed.parentPlanInstanceId === instance.instanceId
          ? [
              {
                needId: preventionNeed.needId,
                capability: "defense.tag_prevention",
                minimum: 1,
                available: 0,
                deadline: "current_turn" as const,
              },
            ]
          : exactRunnerParentSupportResourceGaps(
              context,
              instance,
              current.signal.supportNeedId,
              routeExists,
            );
      const priority = centralPressurePriority(current.signal);
      const winningArchivesProof =
        priority === "P1" &&
        routeExists &&
        (domain(context).runTargetEvaluations?.some(
          (target) =>
            candidates.some(
              ({ candidate }) => candidate.actionId === target.actionId,
            ) && runnerVisibleArchivesWinningRun(context.input, target),
        ) ||
          (current.signal.routePreparation === "develop_payoff" &&
            prepareHardwareTrashRun(context.input, runnerTacticalAvailableCandidates(context))
              ?.preparationActionIds?.some((id) =>
                candidates.some(({ candidate }) => candidate.actionId === id),
              )));
      const result = assessment(
        instance,
        priority,
        routeExists,
        current.signal.marginalValue,
        portfolio.executorInstanceId,
        undefined,
        winningArchivesProof
          ? "rules_proven"
          : current.signal.routePreparation === "targeted_bypass"
            ? "belief_supported"
            : "visible_state_forced",
        resourceGaps,
      );
      if (!routeExists && current.signal.supportNeedId) {
        result.blockers = [
          {
            code: "waiting_for_bound_funding_support",
            owner: "plan_module",
            removable: true,
            resumeCondition: { code: current.signal.supportNeedId },
          },
        ];
      }
      return result;
    },
    materialize: (instance, _assessment, context) => {
      const current = state<PressureState>(instance);
      const candidates = pressureCandidates(context, current.signal);
      return {
        step: {
          stepId: `${instance.instanceId}:pressure:${current.signal.serverId}`,
          capability: {
            capabilityId:
              (current.signal.routePreparation === "develop_payoff" ||
                current.signal.routePreparation ===
                  "convert_accumulated_pressure" ||
                current.signal.routePreparation === "targeted_bypass" ||
                current.signal.routePreparation === "targeted_ice_trash") &&
              current.signal.sourceDefinitionIds?.[0]
                ? current.signal.routePreparation ===
                  "convert_accumulated_pressure"
                  ? "central_pressure_convert_accumulated_pressure"
                  : `develop_${current.signal.sourceDefinitionIds[0]}`
                : `pressure_${current.signal.serverId}_${current.signal.purpose}`,
            semanticActionTypes: [
              ...new Set(
                candidates.map(
                  (candidate) => candidate.candidate.semanticActionType,
                ),
              ),
            ],
            ...(current.signal.routePreparation === "targeted_bypass"
              ? {
                  requiredFunctionalEffects: [
                    {
                      kind: "future_run_effect" as const,
                      timing: "action" as const,
                      scope: "server" as const,
                      target: "make_run",
                    },
                    {
                      kind: "future_encounter_effect" as const,
                      timing: "during_run" as const,
                      scope: "ice" as const,
                      target: "bypass_chosen_ice",
                    },
                  ],
                }
              : current.signal.routePreparation === "develop_payoff" &&
                  current.signal.sourceDefinitionIds
                ? {
                    requiredSourceDefinitionIds:
                      current.signal.sourceDefinitionIds,
                  }
                : current.signal.routePreparation === "targeted_ice_trash" &&
                    current.signal.sourceDefinitionIds
                  ? {
                      requiredSourceDefinitionIds:
                        current.signal.sourceDefinitionIds,
                    }
                  : {}),
          },
          ...(current.signal.routePreparation ||
          (current.signal.runActionIds?.length ?? 0) > 0
            ? {}
            : {
                target: {
                  kind: "server" as const,
                  id: current.signal.serverId,
                },
              }),
          purpose:
            current.signal.routePreparation === "targeted_bypass"
              ? `Execute the preflighted targeted bypass route on ${current.signal.serverId}.`
              : current.signal.routePreparation === "targeted_ice_trash"
                ? targetedIcePreparationPurpose(current.signal)
                : current.signal.routePreparation ===
                    "convert_accumulated_pressure"
                  ? "Convert the accumulated multi-central pressure into its current action-denial payoff."
                  : current.signal.routePreparation === "develop_payoff"
                    ? `Develop ${current.signal.purpose} payoff for ${current.signal.serverId}.`
                    : `Execute ${current.signal.purpose} pressure on ${current.signal.serverId}.`,
        },
        candidates,
        ...(current.signal.routePreparation === "develop_payoff"
          ? {
              continuation: {
                continuationId: `${instance.instanceId}:access-payoff:${current.signal.serverId}`,
                trigger: "action_applied" as const,
                nextCapability: {
                  capabilityId: `pressure_${current.signal.serverId}_access`,
                  semanticActionTypes: ["run.start"],
                },
                target: {
                  kind: "server" as const,
                  id: current.signal.serverId,
                },
                purpose: `Convert the installed access payoff into pressure on ${current.signal.serverId}.`,
              },
            }
          : {}),
      };
    },
  };
}

function targetedIcePreparationPurpose(signal: RunnerPressureSignal): string {
  const targetState = signal.targetedIceTrashCommitment?.targetIceState;
  switch (targetState) {
    case "rezzed":
    case "unrezzed":
      return `Remove the preflighted ${targetState} ICE target from ${signal.serverId}.`;
    case "temporarily_derez_title":
      return `Open the preflighted route on ${signal.serverId} for this turn only.`;
    case "rez_or_trash":
      return `Make the Corp rez or trash the preflighted ICE target on ${signal.serverId}.`;
    default:
      return `Prepare ICE disruption on ${signal.serverId}.`;
  }
}

function centralPressurePriority(
  signal: RunnerPressureSignal,
): RunnerPressureSignal["priorityClass"] {
  if (
    signal.routePreparation === "targeted_bypass" &&
    (signal.priorityClass === "P2" || signal.priorityClass === "P3")
  ) {
    return "P4";
  }
  return signal.priorityClass;
}

/** Describes the selected action's actual replacement in the current view. */
export function runnerCentralPressureRunTracePurpose(
  input: AiDecisionInput,
  projection: RunActionProjection,
): string | undefined {
  if (
    projection.targetServerId !== "hq" ||
    (projection.accessReplacement !== "corp_lose_credits" &&
      projection.accessReplacement !== "runner_spend_corp_lose_credits") ||
    runnerRunProjectionPreservesNormalAccess(input, projection)
  ) {
    return undefined;
  }
  return "Execute credit-denial pressure on hq.";
}

function pressureCandidates(
  context: PlanSchedulerContext,
  signal: RunnerPressureSignal,
): PlanMaterialization["candidates"] {
  const availableCandidates = runnerTacticalAvailableCandidates(context);
  if (
    signal.routePreparation === "develop_payoff" ||
    signal.routePreparation === "convert_accumulated_pressure" ||
    signal.routePreparation === "targeted_bypass" ||
    signal.routePreparation === "targeted_ice_trash"
  ) {
    const preparationActionIds = new Set(signal.preparationActionIds ?? []);
    return availableCandidates
      .filter((candidate) => preparationActionIds.has(candidate.actionId))
      .map((candidate) => ({
        candidate,
        stepValue: signal.marginalValue,
      }));
  }
  return runnerCentralPressureRunCandidates(
    context.input,
    availableCandidates,
    signal,
    domain(context).runTargetEvaluations,
  );
}

/** The same admitted route values serve materialization and preparation. A
 * server's representative evaluation need not be its best executable head. */
export function runnerCentralPressureRunCandidates(
  input: PlanSchedulerContext["input"],
  actionCandidates: PlanSchedulerContext["actionCandidates"],
  signal: RunnerPressureSignal,
  runTargets?: readonly RunnerRunTargetEvaluation[],
): PlanMaterialization["candidates"] {
  const exactDifferentialPayoffActionIds = new Set(
    signal.runActionDifferentialPayoffIds ?? [],
  );
  const boundRunActionIds =
    signal.runActionIds === undefined
      ? undefined
      : new Set(signal.runActionIds);
  const runCandidates = actionCandidates.filter(
    (candidate) =>
      (boundRunActionIds
        ? boundRunActionIds.has(candidate.actionId)
        : (candidate.semanticActionType === "run.start" &&
            candidate.runProjectionSummary?.serverId === signal.serverId) ||
          (candidate.semanticActionType === "play.runner_event" &&
            candidate.sourceDefinitionId !== undefined &&
            candidate.runProjectionSummary?.serverId === signal.serverId &&
            (signal.sourceDefinitionIds ?? []).includes(
              candidate.sourceDefinitionId,
            ))) &&
      (signal.runActionExclusions?.[candidate.actionId]?.length ?? 0) === 0 &&
      signal.reachable &&
      signal.marginalValue > 0,
  );
  const directRunAvailable = runCandidates.some(
    (candidate) => candidate.semanticActionType === "run.start",
  );
  return runCandidates.flatMap((candidate) => {
    const event = candidate.semanticActionType === "play.runner_event";
    const differentialPayoff =
      event &&
      directRunAvailable &&
      runnerCardRunHasVisibleDifferentialPayoff(
        input,
        candidate,
        signal.serverId,
        runTargets,
      );
    if (
      event &&
      directRunAvailable &&
      !differentialPayoff &&
      !exactDifferentialPayoffActionIds.has(candidate.actionId)
    )
      return [];
    return [
      {
        candidate,
        stepValue:
          signal.marginalValue +
          runnerCardRunRoutePreference(
            candidate,
            event,
            !directRunAvailable || differentialPayoff,
          ) +
          (signal.runActionValues?.[candidate.actionId] ?? 0),
      },
    ];
  });
}

function runnerCardRunRoutePreference(
  candidate: ActionSemanticCandidate,
  event: boolean,
  preferable: boolean,
): number {
  if (!event) return 0;
  if (preferable) return 5;
  const knownCreditCost =
    candidate.costProfile.costKnownStatus === "known" &&
    Number.isSafeInteger(candidate.costProfile.creditCost) &&
    candidate.costProfile.creditCost! >= 0
      ? candidate.costProfile.creditCost!
      : 0;
  return -1 - knownCreditCost;
}

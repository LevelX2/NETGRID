import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import type { Side } from "@netgrid/shared";
import type { PlanAssessment, PriorityClaim } from "./plan-assessment";
import type { PlanInstance, PlanProposal } from "./plan-kernel-types";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "./plan-scheduler";
import {
  isStandardEndTurnCandidate,
  unresolvedVoluntaryActionIds,
} from "./plan-early-end-turn";

type CompletionOffer = {
  actionCandidates: PlanSchedulerContext["actionCandidates"];
  actionDispositions: PlanSchedulerContext["actionDispositions"];
  stateVersion: number;
  legalActions: PlanSchedulerContext["input"]["legalActions"];
  timingPoint: string;
  side: Side;
  candidates: PlanSchedulerContext["actionCandidates"];
};

const completionOffers = new WeakMap<PlanSchedulerContext, CompletionOffer>();

type TurnCompletionState = {
  kind: "turn_completion";
  standardEndTurnActionIds: string[];
};

export function createTurnCompletionPlanModule(side: Side): PlanModule {
  const moduleId = `${side}.complete_turn` as const;
  return {
    moduleId,
    side,
    discover: (context) => {
      const candidates = admissibleCompletionCandidates(context, side);
      if (candidates.length === 0) {
        return [];
      }
      return [
        completionProposal(
          side,
          moduleId,
          candidates.map((candidate) => candidate.actionId),
          (context.actionDispositions ?? []).map((entry) => entry.evidenceCode),
        ),
      ];
    },
    assess: (instance, context, portfolio) => {
      const routeExists = completionCandidates(instance, context).length > 0;
      return completionAssessment(
        instance,
        routeExists,
        portfolio.executorInstanceId,
      );
    },
    materialize: (instance, _assessment, context) => {
      return {
        step: {
          stepId: `${instance.instanceId}:complete_turn`,
          capability: {
            capabilityId: "complete_turn_after_productive_routes_exhausted",
            semanticActionTypes: ["turn_flow.end_turn"],
          },
          purpose:
            "Complete the turn after every productive LegalAction route is exhausted.",
        },
        candidates: completionCandidates(instance, context).map(
          (candidate) => ({ candidate, stepValue: -10_000 }),
        ),
      } satisfies PlanMaterialization;
    },
  };
}

function admissibleCompletionCandidates(
  context: PlanSchedulerContext,
  side: Side,
) {
  if (context.input.side !== side || context.input.playerView.own.clicks !== 0)
    return [];
  const { actionCandidates, actionDispositions } = context;
  const { stateVersion } = context.input.playerView;
  const cached = completionOffers.get(context);
  if (
    cached?.stateVersion === stateVersion &&
    cached.legalActions === context.input.legalActions &&
    cached.timingPoint === context.input.playerView.timingPoint &&
    cached.side === context.input.side &&
    cached.actionCandidates === actionCandidates &&
    cached.actionDispositions === actionDispositions
  ) {
    return cached.candidates;
  }

  const actionsById = new Map(
    context.input.legalActions.map((action) => [action.actionId, action]),
  );
  const standardOffers = actionCandidates.filter(
    (candidate) =>
      isStandardEndTurnCandidate(candidate) &&
      candidate.actorSide === context.input.side &&
      candidate.stateVersion === stateVersion &&
      actionMatchesCurrentDecision(
        context.input,
        actionsById.get(candidate.actionId),
      ) &&
      actionsById.get(candidate.actionId)?.type === "end_turn" &&
      actionsById.get(candidate.actionId)?.source === "game_rule",
  );
  const candidates =
    standardOffers.length > 0 &&
    unresolvedVoluntaryActionIds(context).length === 0
      ? standardOffers
      : [];
  completionOffers.set(context, {
    actionCandidates,
    actionDispositions,
    stateVersion,
    legalActions: context.input.legalActions,
    timingPoint: context.input.playerView.timingPoint,
    side: context.input.side,
    candidates,
  });
  return candidates;
}

function completionCandidates(
  instance: PlanInstance,
  context: PlanSchedulerContext,
) {
  const candidates = admissibleCompletionCandidates(context, instance.side);
  if (candidates.length === 0) return candidates;
  const current = completionState(instance);
  return candidates.filter((candidate) =>
    current.standardEndTurnActionIds.includes(candidate.actionId),
  );
}

function completionProposal(
  side: Side,
  moduleId: PlanProposal["moduleId"],
  standardEndTurnActionIds: string[],
  dispositionEvidenceCodes: string[],
): PlanProposal {
  return {
    moduleId,
    moduleVersion: "1",
    dedupeKey: "standard-turn-completion",
    side,
    strategyLineIds: [],
    executionClass: "bounded_sequence",
    initialViability: "ready",
    persistencePolicy: "locked_sequence",
    retentionPolicy: {
      blockedStateVersionTtl: 0,
      dormantStateVersionTtl: 0,
      completedHistoryStateVersionTtl: 2,
      abandonWhenTargetMissing: true,
      protectedWhileNeedOpen: false,
      protectedWhileCommitted: false,
    },
    target: { kind: "player", id: side },
    phase: "complete_turn",
    milestone: "productive_routes_exhausted",
    moduleState: {
      kind: "turn_completion",
      standardEndTurnActionIds,
    } satisfies TurnCompletionState,
    blockers: [],
    resumeConditions: [],
    completionConditions: [{ code: "turn_ended" }],
    abandonmentConditions: [{ code: "productive_route_available" }],
    evidenceRefs: [
      {
        code: "productive_legal_routes_exhausted",
        source: "visible_state",
      },
      ...[...new Set(dispositionEvidenceCodes)].map((code) => ({
        code,
        source: "visible_state" as const,
      })),
    ],
  };
}

function completionAssessment(
  instance: PlanInstance,
  routeExists: boolean,
  executorInstanceId: string | undefined,
): PlanAssessment {
  const priorityClaim: PriorityClaim = {
    requestedClass: "P6",
    reasonCode: "turn_completion",
    horizon: "current_turn",
  };
  return {
    instanceId: instance.instanceId,
    side: instance.side,
    priorityClaim,
    intentFit: "none",
    readiness: routeExists ? "executable_now" : "nonviable",
    ...(routeExists
      ? {
          nextStepPreview: {
            stepId: `${instance.instanceId}:complete_turn`,
            capability: "turn_flow.end_turn",
            purpose: "Complete the exhausted turn.",
          },
        }
      : {}),
    feasibility: {
      currentRouteHeadPossible: routeExists,
      projectedActionCount: routeExists ? 1 : 0,
      opponentCanReact: false,
      confidence: "rules_proven",
    },
    resourceGaps: [],
    expectedOutcome: {
      outcomeKind: "turn_completion",
      minimumValue: 0,
      expectedValue: 0,
      maximumValue: 0,
      terminal: false,
      guarantee: "rules_proven",
    },
    continuity: {
      isCurrentForeground: executorInstanceId === instance.instanceId,
      sameObjectiveAsForeground: executorInstanceId === instance.instanceId,
      switchingCost: 0,
      progressAtRisk: 0,
    },
    blockers: [],
    withinClassValue: -10_000,
    evidenceCodes: instance.evidenceRefs.map((entry) => entry.code),
  };
}

function completionState(instance: PlanInstance): TurnCompletionState {
  const value = instance.moduleState as Partial<TurnCompletionState>;
  if (
    value.kind !== "turn_completion" ||
    !Array.isArray(value.standardEndTurnActionIds)
  ) {
    throw new Error("invalid_turn_completion_plan_state");
  }
  return value as TurnCompletionState;
}

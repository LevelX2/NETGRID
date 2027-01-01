import {
  currentCorpRestrictedInstallSequence,
  isRestrictedInstallWindowPass,
} from "../actions/restricted-install-window";
import { currentLegalActionsById } from "../actions/current-legal-action";
import type { Side } from "@netgrid/shared";
import {
  corpCompletionWindow,
  expresslyDeclined,
} from "./corp-turn-completion";
import type { PlanAssessment, PriorityClaim } from "./plan-assessment";
import type { PlanInstance, PlanProposal } from "./plan-kernel-types";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "./plan-scheduler";
import {
  isCurrentStandardEndTurn,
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
  stateVersion?: number;
  restrictedWindow?: true;
  restrictedStop?: true;
  stopSourceId?: string;
  stopRemainingActions?: number;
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
          context.input.playerView.stateVersion,
          candidates.map((candidate) => candidate.actionId),
          (context.actionDispositions ?? []).map((entry) => entry.evidenceCode),
          candidates[0]?.semanticActionType ===
            "turn_flow.pass_restricted_install_window",
          candidates[0]?.semanticActionType ===
            "turn_flow.stop_restricted_action_sequence"
            ? currentCorpRestrictedInstallSequence(
                context.input,
                context.actionCandidates,
              )?.grant
            : undefined,
        ),
      ];
    },
    assess: (instance, context, portfolio) => {
      const current = completionCandidates(instance, context);
      const routeExists = current.length > 0;
      return completionAssessment(
        instance,
        routeExists,
        portfolio.executorInstanceId,
        side === "corp" &&
          current[0]?.semanticActionType === "turn_flow.end_turn"
          ? corpCompletionWindow(context.input)
          : undefined,
      );
    },
    materialize: (instance, _assessment, context) => {
      const { restrictedWindow: pass, restrictedStop: stop } =
        completionState(instance);
      return {
        step: {
          stepId: `${instance.instanceId}:${pass ? "pass_restricted_install_window" : stop ? "stop_restricted_install_sequence" : "complete_turn"}`,
          capability: {
            capabilityId: pass
              ? "pass_after_owner_declines"
              : stop
                ? "stop_after_installation_owner_declines"
                : "complete_turn_after_productive_routes_exhausted",
            semanticActionTypes: [
              pass
                ? "turn_flow.pass_restricted_install_window"
                : stop
                  ? "turn_flow.stop_restricted_action_sequence"
                  : "turn_flow.end_turn",
            ],
          },
          purpose: pass
            ? "Pass installation priority after every competing legal option is expressly declined by its domain owner."
            : stop
              ? "Relinquish the remaining restricted installation grants after their domain owners decline every alternative."
              : "Complete the turn after every productive LegalAction route is exhausted.",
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
  if (context.input.side !== side) return [];
  const mayPass = context.input.playerView.timingPoint === "corp_action.main";
  if (!mayPass && context.input.playerView.own.clicks !== 0) return [];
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

  const candidates =
    mayPass &&
    actionCandidates.some(
      (candidate) =>
        candidate.semanticActionType ===
        "turn_flow.pass_restricted_install_window",
    )
      ? restrictedWindowCompletionCandidates(context)
      : side === "corp" &&
          actionCandidates.some(
            (c) =>
              c.semanticActionType ===
              "turn_flow.stop_restricted_action_sequence",
          )
        ? restrictedInstallStopCompletionCandidates(context)
        : standardCompletionCandidates(context);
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

function standardCompletionCandidates(context: PlanSchedulerContext) {
  if (context.input.playerView.own.clicks !== 0) return [];
  const { actionCandidates } = context;
  const actionsById = currentLegalActionsById(context.input);
  const standardOffers = actionCandidates.filter((candidate) =>
    isCurrentStandardEndTurn(
      context.input,
      candidate,
      actionsById.get(candidate.actionId),
    ),
  );
  if (context.input.side === "corp") {
    if (
      standardOffers.length !== 1 ||
      !corpCompletionWindow(context.input) ||
      actionCandidates.length !== actionsById.size
    )
      return [];
    const remaining = new Set(actionsById.keys());
    for (const candidate of actionCandidates) {
      if (
        !remaining.delete(candidate.actionId) ||
        candidate.actorSide !== "corp" ||
        candidate.stateVersion !== context.input.playerView.stateVersion ||
        candidate.actionType !== actionsById.get(candidate.actionId)!.type ||
        (candidate !== standardOffers[0] &&
          !expresslyDeclined(
            candidate.actionId,
            context.actionDispositions ?? [],
          ))
      )
        return [];
    }
    return standardOffers;
  }
  return standardOffers.length > 0 &&
    unresolvedVoluntaryActionIds(context).length === 0
    ? standardOffers
    : [];
}

/** The existing completion owner only sequences the domain owners' explicit
 * refusals. Unknown, contradictory or unassessed options never authorize a pass.
 * The one-offer mechanical case remains with rules.window_resolution. */
export function restrictedWindowCompletionCandidates(
  context: Pick<
    PlanSchedulerContext,
    "input" | "actionCandidates" | "actionDispositions"
  >,
) {
  const { input, actionCandidates, actionDispositions } = context;
  if (
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.legalActions.length < 2
  )
    return [];
  const actions = currentLegalActionsById(input);
  if (
    actions.size !== input.legalActions.length ||
    actionCandidates.length !== actions.size
  )
    return [];

  // The index contains only current side, timing and state-version bindings.
  const remaining = new Set(actions.keys());
  let pass: (typeof actionCandidates)[number] | undefined;
  for (const candidate of actionCandidates) {
    if (
      !remaining.delete(candidate.actionId) ||
      candidate.actorSide !== input.side ||
      candidate.stateVersion !== input.playerView.stateVersion
    )
      return [];
    const action = actions.get(candidate.actionId)!;
    if (isRestrictedInstallWindowPass(action)) {
      if (
        pass ||
        candidate.semanticActionType !==
          "turn_flow.pass_restricted_install_window"
      )
        return [];
      pass = candidate;
    }
  }
  if (!pass) return [];
  const declined = new Set<string>();
  for (const entry of actionDispositions ?? []) {
    if (entry.actionId === pass.actionId || !actions.has(entry.actionId))
      continue;
    if (entry.disposition !== "explicitly_nonproductive") return [];
    declined.add(entry.actionId);
  }
  return declined.size === actions.size - 1 ? [pass] : [];
}

function restrictedInstallStopCompletionCandidates(
  context: PlanSchedulerContext,
) {
  const sequence = currentCorpRestrictedInstallSequence(
    context.input,
    context.actionCandidates,
  );
  if (!sequence) return [];
  const declined = new Set<string>();
  const alternatives = new Set(
    sequence.alternatives.map((candidate) => candidate.actionId),
  );
  for (const entry of context.actionDispositions ?? []) {
    if (entry.actionId === sequence.stop.actionId) return [];
    if (!alternatives.has(entry.actionId)) continue;
    if (entry.disposition !== "explicitly_nonproductive") return [];
    declined.add(entry.actionId);
  }
  return declined.size === alternatives.size ? [sequence.stop] : [];
}

function completionCandidates(
  instance: PlanInstance,
  context: PlanSchedulerContext,
) {
  const candidates = admissibleCompletionCandidates(context, instance.side);
  if (candidates.length === 0) return candidates;
  const current = completionState(instance);
  if (
    instance.side === "corp" &&
    current.stateVersion !== context.input.playerView.stateVersion
  )
    return [];
  if (current.restrictedStop) {
    const sequence = currentCorpRestrictedInstallSequence(
      context.input,
      context.actionCandidates,
    );
    if (
      !sequence ||
      sequence.grant.sourceCardId !== current.stopSourceId ||
      sequence.grant.remainingActions !== current.stopRemainingActions
    )
      return [];
  }
  return candidates.filter(
    (candidate) =>
      current.standardEndTurnActionIds.includes(candidate.actionId) &&
      (current.restrictedWindow === true) ===
        (candidate.semanticActionType ===
          "turn_flow.pass_restricted_install_window") &&
      (current.restrictedStop === true) ===
        (candidate.semanticActionType ===
          "turn_flow.stop_restricted_action_sequence"),
  );
}

function completionProposal(
  side: Side,
  moduleId: PlanProposal["moduleId"],
  stateVersion: number,
  standardEndTurnActionIds: string[],
  dispositionEvidenceCodes: string[],
  restrictedWindow: boolean,
  stop?: { sourceCardId: string; remainingActions: number },
): PlanProposal {
  return {
    moduleId,
    moduleVersion: "1",
    dedupeKey: restrictedWindow
      ? "restricted-install-window-completion"
      : stop
        ? `restricted-install-stop:${stop.sourceCardId}:${stop.remainingActions}`
        : "standard-turn-completion",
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
    phase: restrictedWindow
      ? "pass_restricted_install_window"
      : stop
        ? "stop_restricted_install_sequence"
        : "complete_turn",
    milestone: "productive_routes_exhausted",
    moduleState: {
      kind: "turn_completion",
      standardEndTurnActionIds,
      ...(side === "corp" && { stateVersion }),
      ...(restrictedWindow && { restrictedWindow: true }),
      ...(stop && {
        restrictedStop: true,
        stopSourceId: stop.sourceCardId,
        stopRemainingActions: stop.remainingActions,
      }),
    } satisfies TurnCompletionState,
    blockers: [],
    resumeConditions: [],
    completionConditions: [
      {
        code: restrictedWindow
          ? "priority_passed"
          : stop
            ? "restricted_install_grant_relinquished"
            : "turn_ended",
      },
    ],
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
  window: ReturnType<typeof corpCompletionWindow>,
): PlanAssessment {
  const { restrictedWindow: pass, restrictedStop: stop } =
    completionState(instance);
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
            stepId: `${instance.instanceId}:${pass ? "pass_restricted_install_window" : stop ? "stop_restricted_install_sequence" : "complete_turn"}`,
            capability: pass
              ? "turn_flow.pass_restricted_install_window"
              : stop
                ? "turn_flow.stop_restricted_action_sequence"
                : "turn_flow.end_turn",
            purpose: pass
              ? "Pass after current domain owners decline every option."
              : stop
                ? "Relinquish remaining grant clicks after current owners decline every installation option."
                : "Complete the exhausted turn.",
          },
        }
      : {}),
    feasibility: {
      currentRouteHeadPossible: routeExists,
      projectedActionCount: routeExists ? 1 : 0,
      opponentCanReact:
        pass === true || window?.transition === "engine_continuation",
      confidence: "rules_proven",
    },
    resourceGaps: [],
    expectedOutcome: {
      outcomeKind: pass
        ? "restricted_install_window_pass"
        : stop
          ? "restricted_install_grant_relinquished"
          : "turn_completion",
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
    evidenceCodes: [
      ...instance.evidenceRefs.map((entry) => entry.code),
      ...(window?.transition ? [`corp_turn_exit:${window.transition}`] : []),
    ],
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

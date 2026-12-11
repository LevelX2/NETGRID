import type {
  PlanModule,
  PlanMaterialization,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  runnerPlanProposal as proposal,
  runnerPlanAssessment as assessment,
  runnerPlanDomain,
} from "../../plans/runner-plan-module-support";
import type {
  RunnerInstalledAgendaScoreSignal,
  InstalledAgendaScoreState,
} from "./installed-agenda-types";
import { runnerInstalledAgendaScoreActionIsCurrent } from "./installed-agenda-signals";

export function createRunnerInstalledAgendaScoreModule(): PlanModule {
  return {
    moduleId: "runner.score_installed_agenda",
    side: "runner",
    discover: (context) =>
      (
        runnerPlanDomain<{
          installedAgendaScores?: RunnerInstalledAgendaScoreSignal[];
        }>(context).installedAgendaScores ?? []
      ).map((signal) =>
        proposal({
          moduleId: "runner.score_installed_agenda",
          dedupeKey: signal.sourceCardInstanceId,
          moduleState: {
            kind: "installed_agenda_score",
            phase: "score_installed_agenda",
            signal,
          } satisfies InstalledAgendaScoreState,
          priorityClass: scorePriority(signal),
          target: { kind: "card", id: signal.sourceCardInstanceId },
          routeExists:
            installedAgendaScoreCandidates(context, signal).length > 0,
          blockerCode: "installed_agenda_score_route_unavailable",
          evidenceCode: signal.evidenceCode,
        }),
      ),
    assess: (instance, context, portfolio) => {
      const signal = (instance.moduleState as InstalledAgendaScoreState).signal;
      const priority = scorePriority(signal);
      const current = assessment(
        instance,
        priority,
        installedAgendaScoreCandidates(context, signal).length > 0,
        { P1: 2_000, P3: 1_000, P5: 0 }[priority] + signal.agendaPoints * 100,
        portfolio.executorInstanceId,
      );
      if (
        current.feasibility.currentRouteHeadPossible &&
        signal.winningSources.length
      )
        current.feasibility.projectedActionCount = signal.winningSources.length;
      return current;
    },
    materialize: (instance, _assessment, context) => {
      const signal = (instance.moduleState as InstalledAgendaScoreState).signal;
      const candidates = installedAgendaScoreCandidates(context, signal);
      return {
        step: {
          stepId: `${instance.instanceId}:score`,
          ...(signal.winningSources.length === 1
            ? { endsGame: true as const }
            : {}),
          capability: {
            capabilityId: "score_installed_agenda",
            semanticActionTypes: [
              ...new Set(
                candidates.map((entry) => entry.candidate.semanticActionType),
              ),
            ],
          },
          target: { kind: "card", id: signal.sourceCardInstanceId },
          purpose:
            "Convert the installed agenda replacement into agenda points.",
        },
        candidates,
      };
    },
  };
}

function scorePriority(signal: RunnerInstalledAgendaScoreSignal) {
  if (signal.winningSources.length) return "P1";
  return signal.agendaPoints > 0 ? "P3" : "P5";
}

function installedAgendaScoreCandidates(
  context: PlanSchedulerContext,
  signal: RunnerInstalledAgendaScoreSignal,
): PlanMaterialization["candidates"] {
  const { input } = context;
  if (
    signal.observedAtStateVersion !== input.playerView.stateVersion ||
    !Number.isSafeInteger(signal.agendaPoints) ||
    signal.agendaPoints < 0
  )
    return [];
  const action = input.legalActions.find((a) => a.actionId === signal.actionId);
  if (
    !action ||
    !runnerInstalledAgendaScoreActionIsCurrent(
      input,
      action,
      signal.sourceCardInstanceId,
    )
  )
    return [];
  const candidate = context.actionCandidates.find(
    (c) => c.actionId === action.actionId,
  );
  if (
    candidate?.actorSide !== "runner" ||
    candidate.stateVersion !== signal.observedAtStateVersion ||
    candidate.sourceCardInstanceId !== signal.sourceCardInstanceId
  )
    return [];
  // The assessment already values the conversion.
  return [{ candidate, stepValue: 0 }];
}

import { currentSourceCandidates } from "../../actions/current-source-candidates";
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
  RunnerRecurringEconomySignal,
  RecurringEconomyState,
} from "./recurring-economy-types";

export function createRunnerRecurringEconomyModule(): PlanModule {
  return {
    moduleId: "runner.recurring_economy",
    side: "runner",
    discover: (context) =>
      (
        runnerPlanDomain<{ recurringEconomy?: RunnerRecurringEconomySignal[] }>(
          context,
        ).recurringEconomy ?? []
      ).map((signal) =>
        proposal({
          moduleId: "runner.recurring_economy",
          dedupeKey: signal.commitmentId,
          moduleState: {
            kind: "recurring_economy",
            phase: signal.phase,
            signal,
          } satisfies RecurringEconomyState,
          priorityClass: signal.priorityClass,
          target: { kind: "card", id: signal.commitmentId },
          routeExists: recurringEconomyCandidates(context, signal).length > 0,
          blockerCode:
            signal.phase === "hold"
              ? "recurring_economy_waiting_for_value"
              : "recurring_economy_install_route_unavailable",
          evidenceCode:
            signal.evidenceCodes[0] ?? "runner_recurring_economy_commitment",
        }),
      ),
    assess: (instance, context, portfolio) => {
      const signal = (instance.moduleState as RecurringEconomyState).signal;
      const candidates = recurringEconomyCandidates(context, signal);
      return assessment(
        instance,
        signal.priorityClass,
        candidates.length > 0,
        signal.value,
        portfolio.executorInstanceId,
      );
    },
    materialize: (instance, _assessment, context) => {
      const signal = (instance.moduleState as RecurringEconomyState).signal;
      const candidates = recurringEconomyCandidates(context, signal);
      return {
        step: {
          stepId: `${instance.instanceId}:${signal.phase}`,
          capability: {
            capabilityId: `recurring_economy_${signal.phase}`,
            semanticActionTypes: [
              ...new Set(
                candidates.map((entry) => entry.candidate.semanticActionType),
              ),
            ],
            ...(signal.phase === "install"
              ? { requiredSourceDefinitionIds: [signal.definitionId] }
              : {}),
          },
          ...(signal.phase === "install"
            ? {
                target: {
                  kind: "card" as const,
                  id: signal.commitmentId,
                },
              }
            : {}),
          purpose:
            signal.phase === "install"
              ? "Install the recurring economy commitment with a productive setup window."
              : "Develop through explicit non-run steps until the installed recurring economy commitment resolves its automatic value.",
        },
        candidates,
      };
    },
  };
}

function recurringEconomyCandidates(
  context: PlanSchedulerContext,
  signal: RunnerRecurringEconomySignal,
): PlanMaterialization["candidates"] {
  // The installed commitment defers runs while other plans still own their actions.
  if (signal.phase === "hold" || context.input.side !== "runner") return [];
  return currentSourceCandidates(
    context.input,
    context.actionCandidates,
    signal.actionIds,
    signal.commitmentId,
  )
    .filter(
      (candidate) =>
        candidate.actionType === "install_card" &&
        candidate.semanticActionType === "install.card" &&
        candidate.sourceDefinitionId === signal.definitionId &&
        !context.actionDispositions?.some(
          (disposition) => disposition.actionId === candidate.actionId,
        ),
    )
    .map((candidate) => ({ candidate, stepValue: signal.value }));
}

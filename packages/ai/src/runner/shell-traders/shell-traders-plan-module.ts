import {
  shellTradersStartTurnBinding,
  exactShellTradersStartTurnAction,
  type ShellTradersStartTurnState,
} from "./shell-traders-start-turn";
import { currentSourceCandidates } from "../../actions/current-source-candidates";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { semanticCandidatesByAction } from "../../actions/semantic-candidate-index";
import { delayedInstallAbilityForAction } from "../../actions/delayed-install-action";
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
  RunnerShellTradersPipelineSignal,
  ShellTradersPipelineState,
} from "./shell-traders-types";
import {
  shellTradersDestinationBinding,
  exactShellTradersDestinationAction,
  type ShellTradersDestinationState,
} from "./shell-traders-destination-binding";

export function createRunnerShellTradersPipelineModule(): PlanModule {
  return {
    moduleId: "runner.shell_traders_pipeline",
    side: "runner",
    discover: (context) => {
      const binding =
        shellTradersDestinationBinding(context.input) ??
        shellTradersStartTurnBinding(context.input);
      if (binding)
        return [
          proposal({
            moduleId: "runner.shell_traders_pipeline",
            dedupeKey: `${binding.sourceCardInstanceId}:${binding.targetCardInstanceId}`,
            moduleState: binding,
            priorityClass: "P2",
            target: { kind: "card", id: binding.targetCardInstanceId },
            routeExists: destinationCandidates(context, binding).length > 0,
            blockerCode: "shell_traders_destination_action_missing",
            evidenceCode: "shell_traders_exact_destination_bound",
          }),
        ];
      return (
        runnerPlanDomain<{
          shellTradersPipelines?: RunnerShellTradersPipelineSignal[];
        }>(context).shellTradersPipelines ?? []
      ).map((signal) =>
        proposal({
          moduleId: "runner.shell_traders_pipeline",
          dedupeKey: signal.pipelineId,
          moduleState: {
            kind: "shell_traders_pipeline",
            phase: signal.phase,
            signal,
          } satisfies ShellTradersPipelineState,
          priorityClass: signal.priorityClass,
          target: {
            kind: "card",
            id: signal.targetCardInstanceId,
          },
          routeExists:
            shellTradersPipelineCandidates(context, signal).length > 0,
          blockerCode:
            signal.phase === "hold"
              ? "shell_traders_pipeline_held"
              : "shell_traders_exact_route_unavailable",
          evidenceCode:
            signal.evidenceCodes[0] ??
            "runner_shell_traders_pipeline_visible_state",
          evidenceCodes: signal.evidenceCodes,
        }),
      );
    },
    assess: (instance, context, portfolio) => {
      const destination = instance.moduleState as
        | ShellTradersDestinationState
        | ShellTradersStartTurnState;
      if (
        destination.kind === "shell_traders_destination" ||
        destination.kind === "shell_traders_start_turn"
      ) {
        return assessment(
          instance,
          "P2",
          destinationCandidates(context, destination).length > 0,
          1,
          portfolio.executorInstanceId,
        );
      }
      const signal = (instance.moduleState as ShellTradersPipelineState).signal;
      const candidates = shellTradersPipelineCandidates(context, signal);
      return assessment(
        instance,
        signal.priorityClass,
        candidates.length > 0,
        signal.value,
        portfolio.executorInstanceId,
      );
    },
    materialize: (instance, _assessment, context) => {
      const destination = instance.moduleState as
        | ShellTradersDestinationState
        | ShellTradersStartTurnState;
      if (
        destination.kind === "shell_traders_destination" ||
        destination.kind === "shell_traders_start_turn"
      ) {
        const candidates = destinationCandidates(context, destination);
        return {
          step: {
            stepId: `${instance.instanceId}:${destination.phase}:${destination.targetCardInstanceId}`,
            capability: {
              capabilityId:
                destination.kind === "shell_traders_start_turn"
                  ? "shell_traders_start_turn"
                  : "shell_traders_destination",
              semanticActionTypes: candidates.map(
                (entry) => entry.candidate.semanticActionType,
              ),
              legalActionTypes: ["resolve_choice"],
            },
            purpose:
              destination.kind === "shell_traders_start_turn"
                ? "Advance the bound prepared target while preserving the useful rig."
                : "Complete the committed delayed install at its exact Engine-quoted destination while avoiding program displacement.",
          },
          candidates,
        };
      }
      const signal = (instance.moduleState as ShellTradersPipelineState).signal;
      const candidates = shellTradersPipelineCandidates(context, signal);
      return {
        step: {
          stepId: `${instance.instanceId}:${signal.phase}:${signal.targetCardInstanceId}`,
          capability: {
            capabilityId: `shell_traders_${signal.phase}`,
            semanticActionTypes: [
              ...new Set(
                candidates.map((entry) => entry.candidate.semanticActionType),
              ),
            ],
            legalActionTypes: ["trigger_ability"],
            requiredSourceDefinitionIds: [signal.sourceDefinitionId],
          },
          target: {
            kind: "card",
            id: signal.targetCardInstanceId,
          },
          purpose:
            signal.phase === "prepare"
              ? "Prepare the exact program or hardware target for delayed free installation."
              : signal.phase === "progress"
                ? "Progress the exact prepared target without sacrificing a more valuable rig."
                : "Hold the prepared target until its completion or replacement is useful.",
        },
        candidates,
      };
    },
  };
}

function destinationCandidates(
  context: PlanSchedulerContext,
  binding: ShellTradersDestinationState | ShellTradersStartTurnState,
): PlanMaterialization["candidates"] {
  const action =
    binding.kind === "shell_traders_start_turn"
      ? exactShellTradersStartTurnAction(context.input, binding)
      : exactShellTradersDestinationAction(context.input, binding);
  if (!action || context.input.side !== "runner") return [];
  return (
    semanticCandidatesByAction(context.input, context.actionCandidates).get(
      action.actionId,
    ) ?? []
  )
    .filter(
      (candidate) =>
        candidate.actorSide === "runner" &&
        candidate.stateVersion === context.input.playerView.stateVersion &&
        candidate.actionType === "resolve_choice",
    )
    .map((candidate) => ({ candidate, stepValue: 1 }));
}

function shellTradersPipelineCandidates(
  context: PlanSchedulerContext,
  signal: RunnerShellTradersPipelineSignal,
): PlanMaterialization["candidates"] {
  const { input, actionCandidates } = context;
  if (input.side !== "runner" || signal.phase === "hold") return [];
  const actions = currentLegalActionsById(input);
  const ability =
    signal.phase === "prepare" ? "set_aside_from_grip" : "remove_shell_counter";
  return currentSourceCandidates(
    input,
    actionCandidates,
    signal.actionIds,
    signal.sourceCardInstanceId,
  )
    .filter((candidate) => {
      const action = actions.get(candidate.actionId);
      return (
        action?.type === "trigger_ability" &&
        candidate.sourceDefinitionId === signal.sourceDefinitionId &&
        delayedInstallAbilityForAction(action) === ability &&
        action.payload?.targetCardId === signal.targetCardInstanceId &&
        action.payload?.targetCardDefinitionId === signal.targetDefinitionId &&
        !context.actionDispositions?.some(
          (disposition) =>
            disposition.actionId === candidate.actionId &&
            disposition.disposition === "explicitly_nonproductive",
        )
      );
    })
    .map((candidate) => ({ candidate, stepValue: 0 }));
}

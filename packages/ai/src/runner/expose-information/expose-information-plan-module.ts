import { runnerAssessedCandidates } from "../../plans/runner-assessed-candidates";
import { currentSourceCandidates } from "../../actions/current-source-candidates";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { semanticCandidatesByAction } from "../../actions/semantic-candidate-index";
import { installedExposureChoiceMatches } from "./expose-installed-choice-plan";
import type {
  PlanModule,
  PlanMaterialization,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  runnerTacticalProposal as proposal,
  runnerTacticalAssessment as assessment,
  runnerTacticalPlanDomain,
} from "../../plans/runner-tactical-module-support";
import type {
  RunnerExposeInformationSignal,
  ExposeInformationState,
} from "./expose-information-types";

const routes = runnerAssessedCandidates(exposeInformationCandidates);

export function createRunnerExposeInformationModule(): PlanModule {
  return {
    moduleId: "runner.expose_information",
    side: "runner",
    discover: (context) =>
      runnerTacticalPlanDomain<{
        exposeInformation: RunnerExposeInformationSignal[];
      }>(context).exposeInformation.map((signal) =>
        proposal(
          "runner.expose_information",
          signal.informationId,
          {
            kind: "expose_information",
            signal,
          } satisfies ExposeInformationState,
          "P3",
          [],
          {
            kind: "card",
            id: signal.targetIceInstanceId ?? signal.sourceCardInstanceId,
          },
          exposeInformationCandidates(context, signal).length > 0,
          signal.evidenceCodes[0] ?? "runner_expose_information_exact_window",
          signal.parentPlanInstanceId,
          {
            phase: signal.phase,
            evidenceCodes: signal.evidenceCodes,
          },
        ),
      ),
    assess: (instance, context, portfolio) => {
      const current = instance.moduleState as ExposeInformationState;
      return assessment(
        instance,
        "P3",
        routes.hasRoute(context, current.signal),
        current.signal.phase === "expose_unknown_ice"
          ? 300
          : current.signal.phase === "decline_known_ice"
            ? 200
            : 240,
        portfolio.executorInstanceId,
      );
    },
    materialize: (instance, _assessment, context) => {
      const current = instance.moduleState as ExposeInformationState;
      return {
        step: {
          stepId: `${instance.instanceId}:${current.signal.phase}`,
          capability: {
            capabilityId: current.signal.phase,
            semanticActionTypes:
              current.signal.choiceBinding !== undefined
                ? ["choice.resolve"]
                : current.signal.kind === "run_window"
                  ? ["card_ability.trigger"]
                  : current.signal.phase === "install_information_tool"
                    ? ["install.card"]
                    : current.signal.phase === "repair_information_tool"
                      ? ["card_state.repair"]
                      : current.signal.phase === "activate_information_tool"
                        ? ["card_ability.trigger"]
                        : ["play.runner_event"],
          },
          purpose:
            current.signal.phase === "expose_unknown_ice"
              ? "Expose the exact approached unknown ICE once before rez."
              : current.signal.phase === "decline_known_ice"
                ? "Decline a repeated expose because the exact approached ICE is already known."
                : current.signal.phase === "install_information_tool"
                  ? current.signal.archivesInspection
                    ? "Prepare to inspect HQ instead of accessing Archives."
                    : "Install an information tool while unknown ICE remains."
                  : "Expose currently unknown installed Corp cards.",
        },
        candidates: routes.materialize(context, current.signal),
      };
    },
  };
}

function exposeInformationCandidates(
  context: PlanSchedulerContext,
  signal: RunnerExposeInformationSignal,
): PlanMaterialization["candidates"] {
  const { input, actionCandidates } = context;
  if (!signal.admissible || input.side !== "runner") return [];
  if (signal.choiceBinding) {
    if (!installedExposureChoiceMatches(input, signal)) return [];
    return (
      semanticCandidatesByAction(input, actionCandidates).get(
        signal.selectedActionId,
      ) ?? []
    )
      .filter(
        (c) =>
          c.actorSide === "runner" &&
          c.stateVersion === input.playerView.stateVersion &&
          c.actionType === "resolve_choice" &&
          c.semanticActionType === "choice.resolve",
      )
      .map((candidate) => ({ candidate, stepValue: 0 }));
  }
  const actions = currentLegalActionsById(input);
  const bound = currentSourceCandidates(
    input,
    actionCandidates,
    signal.actionIds ?? [signal.selectedActionId],
    signal.sourceCardInstanceId,
  );
  if (signal.kind === "proactive") {
    return bound
      .filter(
        (candidate) =>
          candidate.sourceDefinitionId === signal.sourceDefinitionId &&
          (signal.phase !== "activate_information_tool" ||
            signal.targetPositionKeys?.includes(
              `${actions.get(candidate.actionId)?.payload?.targetServerId}:ice:${actions.get(candidate.actionId)?.payload?.targetIceIndex}`,
            )) &&
          !context.actionDispositions?.some(
            (disposition) => disposition.actionId === candidate.actionId,
          ) &&
          (signal.phase === "install_information_tool"
            ? candidate.semanticActionType === "install.card"
            : signal.phase === "repair_information_tool"
              ? candidate.semanticActionType === "card_state.repair"
              : signal.phase === "activate_information_tool"
                ? candidate.semanticActionType === "card_ability.trigger"
                : candidate.semanticActionType === "play.runner_event"),
      )
      .map((candidate) => ({ candidate, stepValue: 240 }));
  }
  return bound
    .filter((candidate) => {
      const action = actions.get(candidate.actionId);
      return (
        candidate.actionId === signal.selectedActionId &&
        candidate.semanticActionType === "card_ability.trigger" &&
        action?.type === "trigger_ability" &&
        action.payload?.cardId === signal.sourceCardInstanceId &&
        action.payload?.iceId === signal.targetIceInstanceId &&
        action.payload?.approachIceExposeDecision ===
          (signal.phase === "expose_unknown_ice" ? "expose" : "decline")
      );
    })
    .map((candidate) => ({
      candidate,
      stepValue: signal.phase === "expose_unknown_ice" ? 300 : 200,
    }));
}

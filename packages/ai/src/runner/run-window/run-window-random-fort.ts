import type { AiDecisionInput, LegalAction, RunId } from "@netgrid/shared";
import { RANDOM_FORT_OR_JACK_OUT_CHOICE } from "../../actions/corp-paid-run-choice-facts";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { assessVisibleRunnerServerPath } from "../../run-analysis/visible-run-server-path";
import { runnerVisibleLethalIceDamageAssessment } from "../../runner-damage-threat-assessment";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
} from "../../runtime/plan-bound-choice-contract";
import { activeRunRootPlan } from "./run-window-origin";

type Binding = {
  choiceId: string;
  actionId: string;
  stateVersion: number;
  runId: RunId;
  sourceId: string;
  optionId: "redirect" | "jack_out";
};
type ExecutorState = { kind?: string; randomFortChoice?: Binding };

function executorOf(portfolio: ResidentPlanPortfolio | undefined) {
  return portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.side === "runner" &&
      instance.executionState === "executor" &&
      [
        "runner.convert_run_window",
        "runner.pressure_central",
        "runner.contest_remote",
      ].includes(instance.moduleId),
  );
}

/** The active run owner compares public alternate paths, never the RNG result. */
export function resolvePlanBoundRunnerRandomFortChoice(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const { input } = context;
  const { pendingChoice: choice, run } = input.playerView;
  if (
    input.side !== "runner" ||
    choice?.source !== RANDOM_FORT_OR_JACK_OUT_CHOICE
  )
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) return undefined;
  const root = activeRunRootPlan(previous, input);
  const executor = executorOf(previous);
  const state = executor?.moduleState as ExecutorState | undefined;
  if (
    !previous ||
    previous.side !== "runner" ||
    previous.stateVersion >= input.playerView.stateVersion ||
    !previous.rootForegroundInstanceId ||
    !run ||
    typeof run.runId !== "number" ||
    !Number.isSafeInteger(run.runId) ||
    run.runId <= 0 ||
    run.phase !== "encounter_ice" ||
    !run.encounteredIce?.instanceId ||
    !run.encounteredIce.known ||
    choice.sourceCardInstanceId !== run.encounteredIce.instanceId ||
    choice.sourceCardDefinitionId !== run.encounteredIce.definitionId ||
    !root ||
    !executor ||
    !state ||
    !["run_window", "central_pressure", "remote_contest"].includes(
      state.kind ?? "",
    ) ||
    !previous.instances.some(
      (i) =>
        i.instanceId === previous.rootForegroundInstanceId &&
        (i.instanceId === executor.instanceId ||
          i.instanceId === executor.parentInstanceId),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the active Runner plan and exact random-fort response source.",
    );
  const others = input.playerView.servers.filter(
    (server) => server.id !== run.attackedServerId,
  );
  const hasRedirect = choice.options.some(
    (option) => option.id === "redirect" && option.selectable !== false,
  );
  if (!hasRedirect || !others.length)
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Engine must offer an exact redirect, without revealing its random target.",
    );
  const hasJackOut = choice.options.some(
    (option) => option.id === "jack_out" && option.selectable !== false,
  );
  const safe = others.every(
    (server) => !runnerVisibleLethalIceDamageAssessment(input, server.ice),
  );
  const accessPossible = others.some(
    (server) => assessVisibleRunnerServerPath(input, server).canReachAccess,
  );
  state.randomFortChoice = {
    choiceId: choice.choiceId,
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
    runId: run.runId,
    sourceId: run.encounteredIce.instanceId,
    optionId:
      hasJackOut && (!safe || !accessPossible) ? "jack_out" : "redirect",
  };
  return {
    actionId: action.actionId,
    reasonCode: "plan_bound_runner_random_fort_response",
    origin: {
      rootPlanInstanceId: previous.rootForegroundInstanceId,
      leafPlanInstanceId: executor.instanceId,
      side: "runner",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
    },
  };
}

/** The payload binder cannot choose its own destination or strategy. */
export function selectedRunnerRandomFortOptions(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const executor = executorOf(portfolio);
  const binding = (executor?.moduleState as ExecutorState | undefined)
    ?.randomFortChoice;
  if (
    !binding ||
    portfolio?.side !== "runner" ||
    binding.choiceId !== choice.choiceId ||
    binding.actionId !== action.actionId ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.runId !== input.playerView.run?.runId ||
    binding.sourceId !== input.playerView.run?.encounteredIce?.instanceId ||
    !choice.options.some(
      (o) => o.id === binding.optionId && o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Use only the active Runner executor's random-fort response.",
    );
  return [binding.optionId];
}

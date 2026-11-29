import type { AiDecisionInput, LegalAction, RunId } from "@netgrid/shared";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { printedSubroutineChoiceFacts } from "../../actions/printed-subroutine-choice-facts";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
} from "../../runtime/plan-bound-choice-contract";
import { activeRunRootPlan } from "./run-window-origin";
import { runnerRunRiskContractReassessment } from "./run-window-assessment";
import {
  runnerEncounterCreditBudgetForInput,
  spendRunnerEncounterGeneralCost,
} from "../../runtime/runner-encounter-credit-budget";
import { runnerRunPathCreditBudgetAfterEncounter } from "../../run-analysis/visible-run-credit-budget";
import { runnerRigAfterEncounter } from "../../runtime/runner-rig-after-encounter";

type PaymentBinding = {
  choiceId: string;
  actionId: string;
  optionId: string;
  stateVersion: number;
  runId: RunId;
  sourceCardInstanceId: string;
  subroutineIndex: number;
};
type ExecutorState = {
  kind?: string;
  signal?: { serverId?: string };
  printedSubroutinePaymentBinding?: PaymentBinding;
};

/** The existing active run owns whether its exact committed fee preserves its
 * remaining path. This is a mandatory continuation, not a new run proposal. */
export function resolvePlanBoundRunnerSubroutinePayment(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const { input } = context,
    choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    choice?.source !== "printed_subroutine.payment"
  )
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) return undefined;
  const facts = printedSubroutineChoiceFacts(input, action, choice);
  const root = activeRunRootPlan(previous, input);
  const executor = previous?.instances.find(
    (instance) =>
      instance.instanceId === previous.executorInstanceId &&
      instance.side === "runner" &&
      instance.executionState === "executor" &&
      [
        "runner.convert_run_window",
        "runner.pressure_central",
        "runner.contest_remote",
      ].includes(instance.moduleId),
  );
  const state = executor?.moduleState as ExecutorState | undefined;
  if (
    !previous ||
    previous.side !== "runner" ||
    previous.stateVersion >= input.playerView.stateVersion ||
    !root ||
    !executor ||
    !state ||
    !["run_window", "central_pressure", "remote_contest"].includes(
      state.kind ?? "",
    ) ||
    state.signal?.serverId !== facts.serverId ||
    !previous.instances.some(
      (instance) =>
        instance.instanceId === previous.rootForegroundInstanceId &&
        (executor.instanceId === instance.instanceId ||
          executor.parentInstanceId === instance.instanceId),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the actual Runner run root and executor through the printed subroutine's committed payment.",
    );
  const quote = facts.options[0]!.quote;
  const payment = spendRunnerEncounterGeneralCost(
    runnerEncounterCreditBudgetForInput(input),
    quote.subroutine.amount!,
  );
  const risk = quote.runnerCanPay
    ? runnerRunRiskContractReassessment(input, root, {
        cost: quote.subroutine.amount!,
        rig: runnerRigAfterEncounter(input.playerView.own.rig ?? []),
        budget: runnerRunPathCreditBudgetAfterEncounter(payment.budget),
      })
    : undefined;
  if (quote.runnerCanPay && (!payment.affordable || !risk))
    throw unresolvedChoiceFailure(
      input,
      action,
      "Reassess the selected run's remaining budget and risk contract after its exact fee.",
    );
  const optionId =
    quote.runnerCanPay && risk?.decision === "preserve_continuation"
      ? "pay"
      : "end_run";
  state.printedSubroutinePaymentBinding = {
    choiceId: choice.choiceId,
    actionId: action.actionId,
    optionId,
    stateVersion: input.playerView.stateVersion,
    runId: facts.runId,
    sourceCardInstanceId: facts.sourceCardInstanceId,
    subroutineIndex: facts.subroutineIndex,
  };
  return {
    actionId: action.actionId,
    reasonCode: "plan_bound_runner_printed_subroutine_payment",
    origin: {
      rootPlanInstanceId: previous.rootForegroundInstanceId!,
      leafPlanInstanceId: executor.instanceId,
      side: "runner",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
    },
  };
}

/** Transfers the option already selected by the active run owner. */
export function selectedRunnerSubroutinePaymentOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const facts = printedSubroutineChoiceFacts(input, action, choice);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.executionState === "executor" &&
      [
        "runner.convert_run_window",
        "runner.pressure_central",
        "runner.contest_remote",
      ].includes(instance.moduleId),
  );
  const state = executor?.moduleState as ExecutorState | undefined;
  const binding = state?.printedSubroutinePaymentBinding;
  if (
    !binding ||
    portfolio?.side !== "runner" ||
    binding.choiceId !== choice.choiceId ||
    binding.actionId !== action.actionId ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.runId !== facts.runId ||
    binding.sourceCardInstanceId !== facts.sourceCardInstanceId ||
    binding.subroutineIndex !== facts.subroutineIndex ||
    !choice.options.some(
      (option) => option.id === binding.optionId && option.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the current run executor's exact committed payment selection.",
    );
  return [binding.optionId];
}

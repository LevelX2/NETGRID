import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { currentTraceStartFailureQuote } from "../../actions/trace-start-failure-facts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "../../runtime/plan-bound-choice-contract";

/** Complete only the choice already selected by the resident Run executor. */
export function selectedRunnerTraceStartFailureOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const q = currentTraceStartFailureQuote(input.playerView, input.legalActions);
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.side === "runner" &&
      i.executionState === "executor" &&
      [
        "runner.convert_run_window",
        "runner.pressure_central",
        "runner.contest_remote",
      ].includes(i.moduleId),
  );
  const root = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.rootForegroundInstanceId &&
      i.side === "runner",
  );
  const state = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: { serverId?: unknown };
        traceStartFailureChoiceBinding?: {
          choiceId?: unknown;
          actionId?: unknown;
          selectedOptionId?: unknown;
          sourceCardInstanceId?: unknown;
          observedAtStateVersion?: unknown;
        };
      }
    | undefined;
  const binding = state?.traceStartFailureChoiceBinding;
  const selected = selectableOptions.find(
    (o) => o.id === binding?.selectedOptionId && o.selectable !== false,
  );
  const source = selected?.id === "pass" ? undefined : selected?.value;
  if (
    !q ||
    portfolio?.side !== "runner" ||
    !executor ||
    !root ||
    (executor.instanceId !== root.instanceId &&
      executor.parentInstanceId !== root.instanceId) ||
    state?.signal?.serverId !== input.playerView.run?.attackedServerId ||
    !["run_window", "central_pressure", "remote_contest"].includes(
      state?.kind as string,
    ) ||
    !binding ||
    binding.choiceId !== choice.choiceId ||
    binding.actionId !== action.actionId ||
    binding.observedAtStateVersion !== input.playerView.stateVersion ||
    binding.sourceCardInstanceId !== source ||
    !selected ||
    (selected.id !== "pass" &&
      !q.options.some(
        (o) => o.optionId === selected.id && o.sourceCardInstanceId === source,
      )) ||
    exactCurrentChoiceAction(input, choice) !== action
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Complete Trace-start final failure only from the current Run executor, exact bound choice and installed Engine-quoted source.",
    );
  }
  return [selected.id];
}

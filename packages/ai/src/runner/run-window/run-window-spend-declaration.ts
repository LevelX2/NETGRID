import { isChoiceSourceOf, readCompleteChoiceBindings } from "@netgrid/shared";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";

import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { RunnerRunWindowSignal } from "../../plans/runner-tactical-plan-contracts";
import {
  currentRunEncounterPath,
  currentRunPathContext,
} from "../../run-analysis/current-run-path-context";
import { quoteRunnerRunRoute } from "../../run-analysis/runner-run-route-quote";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { runnerRunWindowCreditBudget } from "../../runtime/runner-fort-pass-toll";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { boundOwner } from "./run-window-choice-origin";

export function isRunnerRunSpendDeclaration(input: AiDecisionInput): boolean {
  return (
    input.side === "runner" &&
    isChoiceSourceOf(
      input.playerView.pendingChoice?.source,
      "corp.start_of_run_redirect.runner_spend_cap",
    ) === true
  );
}

function currentSpendDeclaration(input: AiDecisionInput) {
  const {
    pendingChoice: choice,
    run,
    stateVersion,
    servers,
  } = input.playerView;
  if (!choice || !isRunnerRunSpendDeclaration(input)) return;
  const binding = readCompleteChoiceBindings(
    choice.source,
    "corp.start_of_run_redirect.runner_spend_cap",
  );
  const server = servers.find((entry) => entry.id === binding?.serverId);
  const action = exactCurrentChoiceAction(input, choice);
  const options = choice.options.map(({ id, value, metadata, selectable }) =>
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    metadata?.amount === value &&
    id === `spend_${value}` &&
    selectable !== false
      ? { id, amount: value }
      : undefined,
  );
  if (
    !run ||
    run.phase !== "approach_ice" ||
    !binding ||
    run.runId !== binding.runId ||
    run.attackedServerId !== binding.serverId ||
    !server ||
    ![...visibleInstalledRoot(server), ...server.ice].some(
      (card) =>
        card.instanceId === binding.sourceCardId && card.known && card.rezzed,
    ) ||
    !action ||
    action.costs.length !== 0 ||
    action.targetRequirements.length !== 0 ||
    choice.choiceId !== `runner_run_spend_cap_${stateVersion}` ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    options.length !== input.playerView.own.credits + 1 ||
    options.some((option) => !option || option.amount >= options.length)
  )
    throw new PlanResolutionFailure("step_target_mismatch", {
      side: input.side,
      stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((entry) => entry.type),
      owner: "plan_module",
      removalCondition:
        "Bind the spend declaration to the current run, visible rezzed source, and complete Engine amount options.",
    });
  return {
    choice,
    run,
    server,
    action,
    options: options.filter((option) => option !== undefined),
  };
}

export function runnerRunSpendDeclarationWindow(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): RunnerRunWindowSignal | undefined {
  const facts = currentSpendDeclaration(input);
  if (!facts) return;
  const { choice, run, server, action, options } = facts;
  const { root } = boundOwner(input, previous);
  // The approached ICE is still ahead of the Runner at a run-start choice.
  const ice = currentRunEncounterPath(input, server.id, server.ice);
  const unknownIceCount = ice.filter(
    (card) => !card.known || !card.rezzed,
  ).length;
  const budget = runnerRunWindowCreditBudget(input);
  const path = assessKnownRezzedIcePath(
    ice,
    input.playerView.own.rig ?? [],
    budget,
    visibleInstalledRoot(server),
    input.playerView.opponent.credits,
    currentRunPathContext(input),
  );
  const route = quoteRunnerRunRoute({
    path,
    availableCredits: budget.credits,
    unknownIceCount,
    runnerGripCount: input.playerView.own.gripOrHq.length,
  });
  const funded = options.find((option) => option.amount === route.knownCost);
  // An unfundable or closed visible route does not justify a run-end shortfall.
  // Hidden ICE can change the route later; only visible quoted spending is committed here.
  const selected =
    route.reachability !== "no_access" && funded
      ? funded
      : options.find((option) => option.amount === 0)!;
  const windowId = `run:${run.runId}`;
  return {
    windowId,
    serverId: server.id,
    rootPlanInstanceId: root.instanceId,
    leafPlanInstanceId: planInstanceIdForProposal({
      moduleId: "runner.convert_run_window",
      dedupeKey: windowId,
    }),
    semanticActionTypes: ["choice.resolve"],
    purposeCode: "declare_run_spend",
    evidenceCode:
      selected.amount > 0
        ? "runner_run_spend_covers_quoted_path"
        : "runner_run_spend_no_funded_visible_payment",
    actionAssessments: {
      [action.actionId]: {
        admissible: true,
        binding: "current_window",
        value: 100,
        evidenceCodes: [`runner_run_spend_declared:${selected.amount}`],
      },
    },
    spendDeclarationChoice: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      stateVersion: choice.stateVersion,
      source: choice.source,
      optionId: selected.id,
    },
  };
}

function bindingFromState(moduleState: unknown) {
  const state = moduleState as
    | { kind?: string; signal?: RunnerRunWindowSignal }
    | undefined;
  return state?.kind === "run_window"
    ? state.signal?.spendDeclarationChoice
    : undefined;
}

export function boundRunSpendDeclarationProjection(moduleState: unknown) {
  if (!bindingFromState(moduleState)) return;
  return { liquidCreditCost: 0, boundaryKind: "engine_continuation" as const };
}

export function selectedRunnerRunSpendDeclaration(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
) {
  const facts = currentSpendDeclaration(input);
  if (!facts) return;
  const executor = portfolio?.instances.find(
    (entry) => entry.instanceId === portfolio.executorInstanceId,
  );
  const binding = bindingFromState(executor?.moduleState);
  if (
    !binding ||
    executor?.moduleId !== "runner.convert_run_window" ||
    executor.parentInstanceId !== portfolio?.rootForegroundInstanceId ||
    action !== facts.action ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== facts.choice.choiceId ||
    binding.stateVersion !== facts.choice.stateVersion ||
    binding.source !== facts.choice.source ||
    !facts.options.some((option) => option.id === binding.optionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Use only the current Run owner's bound spend declaration option.",
    );
  return [binding.optionId];
}

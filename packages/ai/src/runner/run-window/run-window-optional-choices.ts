import { runnerRunCounterBypassSelection, isRunnerRunCounterBypassSource } from "./runner-run-counter-bypass-choice";
import { runnerOutermostRewindSelection } from "./run-window-outermost-rewind";
import { runnerInstalledTrashSelection } from "./run-window-installed-trash";
import { runnerProgramReserveSelection } from "./run-window-program-reserve";
import { runnerHardwareSearchSelection } from "./run-window-hardware-search";
import { runnerSparePartReturnSelection } from "./run-window-spare-part-return";
import { boundOwner } from "./run-window-choice-origin";
import { boundRunnerRdReorderChoice } from "./run-window-rd-reorder-choice";
import { runnerTagCreditSelection } from "./run-window-tag-credits";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { successfulRunTagTollSelection } from "./successful-run-tag-toll";
import {
  isRunnerPaymentWindowId,
  type AiDecisionInput,
  type LegalAction,
  isChoiceSourceOf,
  isBoundChoiceSource,
} from "@netgrid/shared";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
  PlanSchedulerResult,
} from "../../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
} from "../../runtime/plan-bound-choice-contract";
import { runnerPrefersSuccessfulRunCredits } from "../../run-analysis/successful-run-credit-payoff";

import {
  isStackInspectionChoice,
  stackInspectionDevelopments,
} from "../hand-development/stack-inspection";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";

function family(input: AiDecisionInput) {
  const { pendingChoice: choice, run } = input.playerView;
  if (isRunnerRunCounterBypassSource(choice?.source)) return "counter_bypass" as const;
  if (run && choice?.source === "subroutine.first_outermost_rewind")
    return "outermost_rewind" as const;
  if (run?.successful && choice && isStackInspectionChoice(choice.source))
    return "installed_inspection" as const;
  if (
    choice?.side === "runner" &&
    (choice.source === "card_implementation.runner_installed_multi_trash" ||
      isChoiceSourceOf(choice.source, "subroutine.runner_selected_trash"))
  )
    return "installed_trash" as const;
  if (
    choice?.source === "successful_run.search_stack_hardware" ||
    choice?.source === "successful_run.install_stack_hardware"
  )
    return "hardware_search" as const;
  if (choice?.source === "successful_run.return_spare_part")
    return "spare_part_return" as const;
  if (choice?.source === "successful_run.program_reserve")
    return "program_reserve" as const;
  if (choice?.source === "successful_run.tag_toll") return "tag_toll" as const;
  if (choice?.source === "successful_run.tags_for_credits")
    return "tag_credit" as const;
  if (isChoiceSourceOf(choice?.source, "pre_access.top_rd_reorder"))
    return "rd_cut" as const;
  if (isChoiceSourceOf(choice?.source, "pre_access.top_rd_reorder_prefix"))
    return "rd_reorder" as const;
  return isChoiceSourceOf(
    choice?.source,
    "successful_run.credit_gain_replacement",
  )
    ? ("credit_gain" as const)
    : undefined;
}

// Unlike a private permutation the blind cut exposes no card identities.
// Preserve the current top: rotating an unknown stack provides no observed
// advantage. The engine's complete cut range includes this exact operation.
export function runnerBlindRdCut(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
) {
  const v = input.playerView,
    run = v.run;
  const source = v.own.rig?.find((c) =>
    isBoundChoiceSource(choice.source, "pre_access.top_rd_reorder", {
      runId: run?.runId,
      sourceCardId: c.instanceId,
      stateVersion: v.stateVersion,
    }),
  );
  const hooks =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId)?.engine.accessHooks;
  const count = v.opponent.deckCount;
  const amounts = new Set(choice.options.map((o) => o.value));
  if (
    input.side !== "runner" ||
    choice.side !== "runner" ||
    choice !== v.pendingChoice ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !run ||
    (run.accessServerOverride ?? run.attackedServerId) !== "rd" ||
    !source?.known ||
    source.owner !== "runner" ||
    !hooks?.some((h) => h.kind === "pre_access_rd_cut") ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    choice.options.length !== count + 1 ||
    amounts.size !== count + 1 ||
    !choice.options.every(
      (o) =>
        typeof o.value === "number" &&
        Number.isSafeInteger(o.value) &&
        o.value >= 0 &&
        o.value <= count &&
        o.metadata?.amount === o.value &&
        o.id === `cut_${o.value}`,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the blind cut to the installed source, current R&D run and complete public cut range.",
    );
  return [choice.options.find((o) => o.value === 0)!.id];
}

export function resolvePlanBoundRunnerOptionalRunChoice(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const input = context.input,
    choice = input.playerView.pendingChoice;
  if (!family(input) || family(input) === "rd_reorder") return undefined;
  // The original choice remains visible while its payment is suspended. The
  // actual current actions belong to the existing funding continuation owner.
  if (
    input.legalActions.some(
      (a) =>
        isRunnerPaymentWindowId(a.payload?.costPenaltySupportWindowId) ||
        a.payload?.runnerCostPenaltySupportContinuation === true,
    )
  )
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  const { root, executor } = boundOwner(input, previous);
  if (!action || !choice)
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "window_resolution",
      removalCondition:
        "Optional run choices require a single exact current Engine choice action and complete option binding.",
    });
  return {
    actionId: action.actionId,
    reasonCode: "plan_bound_runner_optional_run_choice",
    origin: {
      rootPlanInstanceId: root.instanceId,
      leafPlanInstanceId: executor.instanceId,
      side: "runner",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
    },
  };
}

export function bindRunnerOptionalRunChoice(
  input: AiDecisionInput,
  result: PlanSchedulerResult,
  previous: ResidentPlanPortfolio | undefined,
  candidates: readonly ActionSemanticCandidate[],
  keepScore: DiscardKeepScorer | undefined,
): void {
  if (family(input) === "rd_reorder") {
    const choice = input.playerView.pendingChoice!,
      portfolio = result.portfolio;
    const action = exactCurrentChoiceAction(input, choice);
    const executor = portfolio?.instances.find(
      (p) => p.instanceId === portfolio.executorInstanceId,
    );
    const actionId =
      result.lane === "plan" ? result.route.head.actionId : result.actionId;
    const runId = input.playerView.run?.runId;
    if (
      !portfolio ||
      !action ||
      actionId !== action.actionId ||
      typeof runId !== "number" ||
      executor?.moduleId !== "runner.convert_run_window" ||
      executor.parentInstanceId !== portfolio.rootForegroundInstanceId
    )
      throw Error("private_rd_order_selected_owner_missing");
    const selected = boundRunnerRdReorderChoice(
      input,
      action,
      executor.moduleState,
    );
    if (!selected) throw Error("private_rd_order_selected_assessment_missing");
    portfolio.runnerOptionalRunChoice = {
      choiceId: choice.choiceId,
      actionId: action.actionId,
      stateVersion: input.playerView.stateVersion,
      runId,
      rootPlanInstanceId: portfolio.rootForegroundInstanceId!,
      executorInstanceId: executor.instanceId,
      selectedOptionIds: [...selected.selectedOptionIds],
    };
    return;
  }
  if (
    result.lane === "engine_window" &&
    family(input) &&
    result.diagnostics.some(
      (d) => d.code === "plan_bound_runner_cost_penalty_support_continuation",
    )
  ) {
    const choice = input.playerView.pendingChoice!,
      binding = previous?.runnerOptionalRunChoice,
      action = exactCurrentChoiceAction(input, choice);
    if (
      !binding ||
      !action ||
      !result.portfolio ||
      action.actionId !== result.actionId ||
      binding.actionId !== action.actionId ||
      binding.choiceId !== choice.choiceId ||
      binding.runId !== input.playerView.run?.runId ||
      binding.rootPlanInstanceId !== result.origin.rootPlanInstanceId ||
      binding.executorInstanceId !== result.origin.leafPlanInstanceId ||
      binding.selectedOptionIds.some(
        (id) => !choice.options.some((o) => o.id === id),
      )
    )
      throw Error("runner_optional_payment_continuation_binding_missing");
    result.portfolio.runnerOptionalRunChoice = {
      ...structuredClone(binding),
      stateVersion: input.playerView.stateVersion,
    };
    return;
  }
  if (
    result.lane !== "engine_window" ||
    !result.diagnostics.some(
      (d) => d.code === "plan_bound_runner_optional_run_choice",
    )
  )
    return;
  const choice = input.playerView.pendingChoice,
    run = input.playerView.run;
  const { root, executor } = boundOwner(input, previous);
  const action = exactCurrentChoiceAction(input, choice);
  if (
    !choice ||
    !run ||
    typeof run.runId !== "number" ||
    !action ||
    !result.portfolio ||
    result.actionId !== action.actionId
  )
    throw Error("runner_optional_run_choice_binding_missing");
  let selectedOptionIds: string[];
  let installedHardwareId: string | undefined;
  if (family(input) === "installed_inspection") {
    // The successful run remains the owner. Use Development's existing
    // assessment only for the private cards actually offered by this install.
    const prior = previous?.runnerOptionalRunChoice;
    const assessment = stackInspectionDevelopments(
      input,
      candidates,
      keepScore,
    )[0]?.stackInspectionChoice;
    if (
      !prior?.installedHardwareId ||
      prior.runId !== run.runId ||
      prior.installedHardwareId !== choice.sourceCardInstanceId ||
      !input.playerView.own.rig?.some(
        (c) =>
          c.instanceId === prior.installedHardwareId &&
          c.type === "hardware" &&
          c.definitionId === choice.sourceCardDefinitionId,
      ) ||
      !assessment ||
      assessment.actionId !== action.actionId ||
      assessment.choiceId !== choice.choiceId
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Bind the private inspection to the hardware just installed by this run.",
      );
    selectedOptionIds = [...assessment.selectedOptionIds];
    installedHardwareId = prior.installedHardwareId;
  } else if (family(input) === "rd_cut") {
    selectedOptionIds = runnerBlindRdCut(input, action, choice);
  } else if (family(input) === "outermost_rewind") {
    selectedOptionIds = runnerOutermostRewindSelection(input, action);
  } else if (family(input) === "installed_trash") {
    selectedOptionIds = runnerInstalledTrashSelection(input, action);
  } else if (family(input) === "hardware_search") {
    selectedOptionIds = runnerHardwareSearchSelection(input, action);
    if (
      choice.source === "successful_run.install_stack_hardware" &&
      selectedOptionIds[0] !== "decline"
    )
      installedHardwareId = selectedOptionIds[0];
  } else if (family(input) === "spare_part_return") {
    selectedOptionIds = runnerSparePartReturnSelection(input, action);
  } else if (family(input) === "program_reserve") {
    selectedOptionIds = runnerProgramReserveSelection(input, action);
  } else if (family(input) === "counter_bypass") {
    selectedOptionIds = runnerRunCounterBypassSelection(input, action, choice);
  } else if (family(input) === "tag_toll") {
    selectedOptionIds = successfulRunTagTollSelection(input, action);
  } else if (family(input) === "tag_credit") {
    selectedOptionIds = runnerTagCreditSelection(input, action);
  } else if (family(input) === "credit_gain") {
    const gain = choice.options.find((o) => o.id === "gain_credits"),
      amount = gain?.value;
    const card =
      typeof choice.sourceCardDefinitionId === "number"
        ? planningCardByDefinitionId(choice.sourceCardDefinitionId)
        : undefined;
    const effects = card?.engine.abilities
      ?.flatMap((a) => (a.kind === "on_play" ? a.effects : []))
      .filter(
        (e) =>
          e.kind === "make_run" &&
          e.successfulRunAccessReplacement === "optional_runner_gain_credits",
      );
    if (
      !choice.sourceCardInstanceId ||
      effects?.length !== 1 ||
      effects[0]?.kind !== "make_run" ||
      effects[0].successfulRunRunnerCreditGain !== amount
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "The optional credit amount must match the current canonical initiating run source.",
      );
    if (
      !isBoundChoiceSource(
        choice.source,
        "successful_run.credit_gain_replacement",
        { runId: run.runId, stateVersion: input.playerView.stateVersion },
      ) ||
      !run.successful ||
      run.phase !== "access" ||
      choice.options.length !== 2 ||
      !choice.options.some((o) => o.id === "access") ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "The successful-run owner requires the exact current optional credit amount and complete access alternative.",
      );
    selectedOptionIds = [
      runnerPrefersSuccessfulRunCredits(input, run.attackedServerId, amount)
        ? "gain_credits"
        : "access",
    ];
  } else throw Error("runner_optional_run_choice_family_invalid");
  result.portfolio.stateVersion = input.playerView.stateVersion;
  result.portfolio.runnerOptionalRunChoice = {
    ...(installedHardwareId ? { installedHardwareId } : {}),
    choiceId: choice.choiceId,
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
    runId: run.runId,
    rootPlanInstanceId: root.instanceId,
    executorInstanceId: executor.instanceId,
    selectedOptionIds,
  };
  const selectedPayment = choice.options.find((o) =>
    selectedOptionIds.includes(o.id),
  )?.runnerRunPaymentQuote;
  if (selectedPayment?.complete === false)
    result.portfolio.pendingRunnerCostPenaltySupportOrigin = {
      rootPlanInstanceId: root.instanceId,
      executorInstanceId: executor.instanceId,
      sourceStepId: choice.choiceId,
      originalActionId: action.actionId,
      selectedAtStateVersion: input.playerView.stateVersion,
    };
  // The next review/payment step remains a continuation of this actual run.
  if (
    result.portfolio.selectedActionOrigin?.immediateChoicePolicy ===
    "resolve_runner_run_start_order"
  )
    result.portfolio.selectedActionOrigin = {
      ...result.portfolio.selectedActionOrigin,
      continuedThroughStateVersion: input.playerView.stateVersion,
    };
}

export function selectedRunnerOptionalRunChoice(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] | undefined {
  if (!family(input)) return undefined;
  if (family(input) === "rd_reorder") {
    const executor = portfolio?.instances.find(
      (p) => p.instanceId === portfolio.executorInstanceId,
    );
    if (
      executor?.moduleId !== "runner.convert_run_window" ||
      executor.parentInstanceId !== portfolio?.rootForegroundInstanceId
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Read the private order only from the actual Run owner's assessed step.",
      );
    const selected = boundRunnerRdReorderChoice(
      input,
      action,
      executor.moduleState,
    );
    if (!selected)
      throw unresolvedChoiceFailure(
        input,
        action,
        "The selected Run step has no current private permutation.",
      );
    return [...selected.selectedOptionIds];
  }
  const binding = portfolio?.runnerOptionalRunChoice;
  if (
    !binding ||
    exactCurrentChoiceAction(input, choice) !== action ||
    binding.choiceId !== choice.choiceId ||
    binding.actionId !== action.actionId ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.runId !== input.playerView.run?.runId ||
    binding.rootPlanInstanceId !== portfolio?.rootForegroundInstanceId ||
    binding.executorInstanceId !== portfolio?.executorInstanceId ||
    binding.selectedOptionIds.some(
      (id) => !choice.options.some((o) => o.id === id),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Complete the optional run choice only from its current run-owner selection and exact options.",
    );
  return [...binding.selectedOptionIds];
}

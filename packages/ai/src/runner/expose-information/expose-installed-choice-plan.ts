import {
  readChoiceBindings,
  isChoiceSourceOf,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { planRunnerInstalledExposureChoice } from "./expose-installed-card-choice";
import type {
  ExposeInformationState,
  RunnerExposeInformationSignal,
} from "./expose-information-types";

export function isRunnerInstalledExposureChoice(
  input: AiDecisionInput,
): boolean {
  return (
    input.side === "runner" &&
    isChoiceSourceOf(
      input.playerView.pendingChoice?.source,
      "p3_36.expose_installed_cards_fort_select",
      "p3_36.expose_installed_cards",
      "p3_36.expose_installed_card",
      "card_implementation.multi_expose_installed_corp_cards",
    )
  );
}
function choiceFailure(input: AiDecisionInput): never {
  throw new PlanResolutionFailure("window_origin_missing", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((a) => a.type),
    owner: "continuation",
    removalCondition:
      "Bind the installed-exposure choice to the selected Information source, exact native action, previous execution lease and unchanged root.",
  });
}
export function runnerInstalledExposureChoiceSignal(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): RunnerExposeInformationSignal | undefined {
  if (!isRunnerInstalledExposureChoice(input)) return;
  const choice = input.playerView.pendingChoice!,
    action = exactCurrentChoiceAction(input, choice);
  const executor = previous?.instances.find(
    (i) => i.instanceId === previous.executorInstanceId,
  );
  const prior = executor?.moduleState as ExposeInformationState | undefined;
  // A Remote-owned installed-source exposure retains its existing bound route.
  if (executor?.moduleId === "runner.contest_remote") return;
  const lease = previous?.turnPlanExecutionLease,
    commitment = previous?.turnPlanCommitment;
  if (
    !action ||
    !previous ||
    previous.side !== "runner" ||
    previous.stateVersion + 1 !== input.playerView.stateVersion ||
    executor?.moduleId !== "runner.expose_information" ||
    prior?.kind !== "expose_information" ||
    previous.rootForegroundInstanceId !== executor.instanceId ||
    !lease ||
    !commitment ||
    commitment.status !== "active" ||
    commitment.sequenceRootPlanInstanceId !==
      previous.rootForegroundInstanceId ||
    lease.commitmentId !== commitment.commitmentId ||
    lease.sourcePlanId !== commitment.sourcePlanId ||
    lease.currentBinding.stateVersion !== previous.stateVersion ||
    !(prior.signal.actionIds ?? [prior.signal.selectedActionId]).includes(
      lease.currentBinding.actionId,
    )
  )
    return choiceFailure(input);
  const generic = readChoiceBindings(
    choice.source,
    "card_implementation.multi_expose_installed_corp_cards",
  );
  const named = readChoiceBindings(
    choice.source,
    "p3_36.expose_installed_cards_fort_select",
    "p3_36.expose_installed_cards",
    "p3_36.expose_installed_cards:single_data_fort",
    "p3_36.expose_installed_card",
  );
  // The generic exposure names no source of its own.
  const sourceId = generic
    ? prior.signal.sourceCardInstanceId
    : named?.sourceCardId;
  const definitionId = generic
    ? prior.signal.sourceDefinitionId
    : named?.sourceDefinitionId;
  const source = [
    ...input.playerView.own.gripOrHq,
    ...input.playerView.own.heapOrArchives,
    ...(input.playerView.own.rig ?? []),
  ].find((c) => c.instanceId === sourceId);
  const phase = commitment.phases[commitment.cursor.phaseIndex];
  const node = phase?.nodes.find((n) => n.nodeId === lease.nodeId);
  if (
    !source?.known ||
    !source.definitionId ||
    source.definitionId !== definitionId ||
    sourceId !== prior.signal.sourceCardInstanceId ||
    (prior.signal.sourceDefinitionId !== undefined &&
      definitionId !== prior.signal.sourceDefinitionId) ||
    (generic ?? named)?.stateVersion !== input.playerView.stateVersion ||
    !node ||
    (prior.signal.choiceBinding
      ? prior.signal.choiceBinding.actionId !== lease.currentBinding.actionId ||
        prior.signal.choiceBinding.stateVersion !== previous.stateVersion
      : node.invocation.sourceCardInstanceId !== sourceId)
  )
    return choiceFailure(input);
  const selectedOptionIds = planRunnerInstalledExposureChoice(input, choice);
  return {
    ...prior.signal,
    phase: "resolve_information_choice",
    actionIds: [action.actionId],
    selectedActionId: action.actionId,
    rejectedActionIds: [],
    admissible: true,
    choiceBinding: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      choiceSource: choice.source,
      stateVersion: input.playerView.stateVersion,
      selectedOptionIds,
    },
    evidenceCodes: [
      "runner_information_current_fort_and_card_selection_bound_before_payload",
    ],
  };
}
export function installedExposureChoiceMatches(
  input: AiDecisionInput,
  signal: RunnerExposeInformationSignal,
): boolean {
  const binding = signal.choiceBinding,
    choice = input.playerView.pendingChoice,
    action = exactCurrentChoiceAction(input, choice);
  if (
    !binding ||
    !choice ||
    action?.actionId !== binding.actionId ||
    binding.actionId !== signal.selectedActionId ||
    binding.choiceId !== choice.choiceId ||
    binding.choiceSource !== choice.source ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.selectedOptionIds.length < choice.minSelections ||
    binding.selectedOptionIds.length > choice.maxSelections ||
    new Set(binding.selectedOptionIds).size !== binding.selectedOptionIds.length
  )
    return false;
  return binding.selectedOptionIds.every((id) =>
    choice.options.some((o) => o.id === id && o.selectable !== false),
  );
}
export function selectedBoundRunnerInstalledExposure(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] | undefined {
  if (!isRunnerInstalledExposureChoice(input)) return;
  const executor = portfolio?.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  );
  const state = executor?.moduleState as ExposeInformationState | undefined;
  if (executor?.moduleId === "runner.contest_remote") return;
  if (
    !portfolio ||
    portfolio.stateVersion !== input.playerView.stateVersion ||
    executor?.moduleId !== "runner.expose_information" ||
    state?.kind !== "expose_information" ||
    state.signal.choiceBinding?.actionId !== action.actionId ||
    !installedExposureChoiceMatches(input, state.signal)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Transfer only the exact fort/card options already selected by the current Information executor.",
    );
  return [...state.signal.choiceBinding!.selectedOptionIds];
}

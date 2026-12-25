import { isChoiceSourceOf, readCompleteChoiceBindings } from "@netgrid/shared";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { currentRunnerRunStartExposureFacts } from "../../actions/runner-run-start-exposure-facts";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { RunnerRunWindowSignal } from "../../plans/runner-tactical-plan-contracts";
import type { RunnerEconomyPosture } from "../../runner-run-target-evaluation";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";
import { runnerExposeInstalledOpportunity } from "../expose-information/expose-installed-card-choice";
import { boundOwner } from "./run-window-choice-origin";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";

/** The Run owner assesses information against the same liquid/continuation reserves used for other run spending. */
export function runnerRunStartExposureWindow(
  input: AiDecisionInput,
  economy: RunnerEconomyPosture,
  previous: ResidentPlanPortfolio | undefined,
): RunnerRunWindowSignal | undefined {
  const facts = currentRunnerRunStartExposureFacts(input);
  if (!facts) return;
  const { root } = boundOwner(input, previous),
    { choice, quote, action } = facts;
  const unseen = runnerExposeInstalledOpportunity(input).unseenPositions;
  const targets = choice.options
    .filter((o) =>
      unseen.some(
        (p) =>
          p.serverId === quote.serverId &&
          p.area === "ice" &&
          p.index === o.metadata!.targetIcePosition,
      ),
    )
    .sort(
      (a, b) => b.metadata!.targetIcePosition! - a.metadata!.targetIcePosition!,
    )
    .slice(0, quote.maxTargets);
  const reserve = Math.max(
    economy.minimumCreditFloor,
    economy.creditReservePolicy.breakerUseReserve,
  );
  const pay =
    targets.length >= quote.minTargets &&
    input.playerView.own.credits - quote.creditCost >= reserve;
  const selectedOptionIds = pay ? targets.map((o) => o.id) : [];
  const windowId = `run:${quote.runId}`,
    leaf = planInstanceIdForProposal({
      moduleId: "runner.convert_run_window",
      dedupeKey: windowId,
    });
  return {
    windowId,
    serverId: quote.serverId,
    rootPlanInstanceId: root.instanceId,
    leafPlanInstanceId: leaf,
    semanticActionTypes: ["choice.resolve"],
    purposeCode: "assess_optional_run_start_exposure",
    evidenceCode: pay
      ? "runner_run_start_information_preserves_credit_reserve"
      : targets.length === 0
        ? "runner_run_start_information_already_known"
        : "runner_run_start_information_preserves_income_and_run_reserve",
    actionAssessments: {
      [action.actionId]: {
        admissible: true,
        binding: "current_window",
        value: 100,
        evidenceCodes: ["canonical_optional_exposure_price_and_decline"],
      },
    },
    runStartExposureChoice: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      sourceId: quote.sourceCardInstanceId,
      sourceAbilityId: quote.sourceAbilityId,
      creditCost: pay ? quote.creditCost : 0,
      reserve,
      selectedOptionIds,
    },
  };
}
function bindingFromState(moduleState: unknown) {
  const state = moduleState as
    | { kind?: string; signal?: RunnerRunWindowSignal }
    | undefined;
  return state?.kind === "run_window"
    ? state.signal?.runStartExposureChoice
    : undefined;
}
export function boundRunStartExposureProjection(
  input: AiDecisionInput,
  moduleState: unknown,
) {
  const binding = bindingFromState(moduleState);
  if (!binding) return;
  const facts = currentRunnerRunStartExposureFacts(input);
  if (
    !facts ||
    binding.actionId !== facts.action.actionId ||
    binding.choiceId !== facts.choice.choiceId ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.sourceId !== facts.quote.sourceCardInstanceId ||
    binding.sourceAbilityId !== facts.quote.sourceAbilityId ||
    binding.creditCost !==
      (binding.selectedOptionIds.length ? facts.quote.creditCost : 0) ||
    binding.selectedOptionIds.some(
      (id) => !facts.choice.options.some((o) => o.id === id),
    ) ||
    (binding.selectedOptionIds.length > 0 &&
      (binding.selectedOptionIds.length < facts.quote.minTargets ||
        binding.selectedOptionIds.length > facts.quote.maxTargets))
  )
    throw Error("run_start_exposure_plan_binding_invalid");
  return {
    liquidCreditCost: binding.creditCost,
    boundaryKind: binding.selectedOptionIds.length
      ? ("private_observation" as const)
      : ("engine_continuation" as const),
  };
}
export function selectedRunnerRunStartExposure(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
) {
  if (!currentRunnerRunStartExposureFacts(input)) return;
  const executor = portfolio?.instances.find(
    (p) => p.instanceId === portfolio.executorInstanceId,
  );
  const binding = bindingFromState(executor?.moduleState);
  if (
    !binding ||
    executor?.moduleId !== "runner.convert_run_window" ||
    binding.actionId !== action.actionId ||
    executor.parentInstanceId !== portfolio?.rootForegroundInstanceId ||
    !boundRunStartExposureProjection(input, executor.moduleState)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Execute only the selected Run plan's exact pay-or-decline exposure assessment.",
    );
  return [...binding.selectedOptionIds];
}

/** Viewing has no new resource decision; retain the selected pay step's actual run parent. */
export function resolvePlanBoundRunnerRunStartExposureReview(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const input = context.input,
    choice = input.playerView.pendingChoice;
  const executor = previous?.instances.find(
    (p) => p.instanceId === previous.executorInstanceId,
  );
  const binding = bindingFromState(executor?.moduleState);
  if (
    input.side !== "runner" ||
    !input.playerView.run ||
    !isChoiceSourceOf(choice?.source, "p3_36.expose_installed_card_review") ||
    !binding
  )
    return;
  const { root } = boundOwner(input, previous),
    action = exactCurrentChoiceAction(input, choice);
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === binding.sourceId,
  );
  const review = readCompleteChoiceBindings(
    choice.source,
    "p3_36.expose_installed_card_review",
  );
  const target = input.playerView.servers
    .find((s) => s.id === input.playerView.run?.attackedServerId)
    ?.ice.find(
      (c) =>
        c.known &&
        review?.targetCardId === c.instanceId &&
        review.sourceCardId === binding.sourceId &&
        review.sourceDefinitionId === source?.definitionId &&
        review.scope === "any_installed" &&
        review.stateVersion === input.playerView.stateVersion,
    );
  if (
    !action ||
    !target ||
    !source?.maintenance ||
    binding.selectedOptionIds.length === 0 ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 1 ||
    choice.options[0]?.id !== "done"
  )
    throw Error("run_start_exposure_review_origin_invalid");
  return {
    actionId: action.actionId,
    reasonCode: "plan_bound_runner_run_start_exposure_review",
    origin: {
      rootPlanInstanceId: root.instanceId,
      leafPlanInstanceId: executor!.instanceId,
      side: "runner",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
    },
  };
}

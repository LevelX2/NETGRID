import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { successfulRunTagTollSelection } from "./successful-run-tag-toll";
import {
  runnerRdReorderOptions,
  runnerRdReorderSelection,
} from "./run-window-rd-reorder";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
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
import { runnerExposeInstalledOpportunity } from "../expose-information/expose-installed-card-choice";
import { runnerPrefersSuccessfulRunCredits } from "../../run-analysis/successful-run-credit-payoff";

function family(choice: PendingChoice | undefined) {
  if (choice?.source === "successful_run.tag_toll") return "tag_toll" as const;
  if (choice?.source.startsWith("pre_access.top_rd_reorder_prefix:"))
    return "rd_reorder" as const;
  return choice?.source.startsWith("runner_run_start.expose_ice:")
    ? ("expose" as const)
    : choice?.source.startsWith("successful_run.credit_gain_replacement:")
      ? ("credit_gain" as const)
      : undefined;
}

function boundOwner(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
) {
  const root = previous?.instances.find(
    (p) => p.instanceId === previous.rootForegroundInstanceId,
  );
  const executor = previous?.instances.find(
    (p) => p.instanceId === previous.executorInstanceId,
  );
  const run = input.playerView.run;
  const origin = previous?.selectedActionOrigin;
  const state = executor?.moduleState as
    | { kind?: string; signal?: { windowId?: string; serverId?: string } }
    | undefined;
  const started =
    origin?.immediateChoicePolicy === "resolve_runner_run_start_order" &&
    origin.rootPlanInstanceId === root?.instanceId &&
    origin.executorInstanceId === executor?.instanceId;
  const ongoing =
    state?.kind === "run_window" &&
    state.signal?.windowId === `run:${run?.runId}`;
  const events = (input.eventTail ?? []).filter(
    (e) =>
      previous &&
      e.stateVersionBefore >= previous.stateVersion &&
      e.stateVersionAfter <= input.playerView.stateVersion,
  );
  if (
    !run ||
    !root ||
    !executor ||
    previous?.side !== "runner" ||
    input.side !== "runner" ||
    root.side !== "runner" ||
    executor.side !== "runner" ||
    executor.executionState !== "executor" ||
    (!started && !ongoing) ||
    events.length === 0 ||
    events[0]?.stateVersionBefore !== previous.stateVersion ||
    events.at(-1)?.stateVersionAfter !== input.playerView.stateVersion ||
    events.some(
      (e, n) =>
        e.stateVersionAfter !== e.stateVersionBefore + 1 ||
        (n > 0 && e.stateVersionBefore !== events[n - 1]!.stateVersionAfter),
    )
  )
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "continuation",
      removalCondition:
        "The optional run choice requires the actual selected run-start or same-run executor and contiguous Engine transitions.",
    });
  return { root, executor };
}

export function resolvePlanBoundRunnerOptionalRunChoice(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const input = context.input,
    choice = input.playerView.pendingChoice;
  if (!family(choice)) return undefined;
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
): void {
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
  if (family(choice) === "tag_toll") {
    selectedOptionIds = successfulRunTagTollSelection(input, action);
  } else if (family(choice) === "rd_reorder") {
    selectedOptionIds = runnerRdReorderSelection(input, action);
  } else if (family(choice) === "credit_gain") {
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
      choice.source !==
        `successful_run.credit_gain_replacement:${run.runId}:${input.playerView.stateVersion}` ||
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
  } else {
    if (
      !choice.sourceCardInstanceId ||
      choice.source !==
        `runner_run_start.expose_ice:${run.runId}:${choice.sourceCardInstanceId}:${input.playerView.stateVersion}` ||
      choice.minSelections !== 0 ||
      choice.maxSelections < 1 ||
      choice.maxSelections > 2 ||
      run.phase !== "approach_ice"
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "The run-start exposure owner requires the exact current source, attacked fort and optional target range.",
      );
    const source = input.playerView.own.rig?.find(
      (c) =>
        c.instanceId === choice.sourceCardInstanceId &&
        c.definitionId === choice.sourceCardDefinitionId &&
        c.maintenance !== true,
    );
    const rules =
      typeof choice.sourceCardDefinitionId === "number"
        ? planningCardByDefinitionId(
            choice.sourceCardDefinitionId,
          )?.engine.fortRunWindows?.filter(
            (r) => r.kind === "expose_unrezzed_ice_at_run_start",
          )
        : undefined;
    const quotedPrice = rules?.[0]?.costs[0]?.amount;
    const currentServer = input.playerView.servers.find(
      (s) => s.id === run.attackedServerId,
    );
    if (
      !source ||
      rules?.length !== 1 ||
      typeof quotedPrice !== "number" ||
      !Number.isSafeInteger(quotedPrice) ||
      quotedPrice <= 0 ||
      !currentServer ||
      choice.options.some(
        (o) =>
          o.metadata?.targetServerId !== run.attackedServerId ||
          typeof o.metadata.targetIcePosition !== "number" ||
          !Number.isSafeInteger(o.metadata.targetIcePosition) ||
          o.metadata.targetIcePosition < 0 ||
          !currentServer.ice[o.metadata.targetIcePosition] ||
          currentServer.ice[o.metadata.targetIcePosition]!.rezzed === true ||
          o.metadata.creditCost !== quotedPrice,
      ) ||
      new Set(choice.options.map((o) => o.metadata?.targetIcePosition)).size !==
        choice.options.length
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Run-start exposure requires its canonical current installed source, credit price and distinct public ICE positions on the attacked fort.",
      );
    const opportunity = runnerExposeInstalledOpportunity(input);
    const ranked = choice.options
      .map((option) => ({
        option,
        position: opportunity.unseenPositions.find(
          (p) =>
            p.serverId === run.attackedServerId &&
            p.area === "ice" &&
            p.index === option.metadata?.targetIcePosition,
        ),
      }))
      .filter((entry) => entry.position !== undefined)
      .sort((a, b) => b.position!.index - a.position!.index);
    selectedOptionIds = ranked
      .slice(0, choice.maxSelections)
      .map((e) => e.option.id);
  }
  result.portfolio.stateVersion = input.playerView.stateVersion;
  result.portfolio.runnerOptionalRunChoice = {
    choiceId: choice.choiceId,
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
    runId: run.runId,
    rootPlanInstanceId: root.instanceId,
    executorInstanceId: executor.instanceId,
    selectedOptionIds,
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
  if (!family(choice)) return undefined;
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
  if (family(choice) === "rd_reorder") {
    const options = runnerRdReorderOptions(input, action);
    if (
      binding.selectedOptionIds.length !== options.length ||
      new Set(binding.selectedOptionIds).size !== options.length
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "The selected run must bind the complete private R&D permutation.",
      );
  }
  return [...binding.selectedOptionIds];
}

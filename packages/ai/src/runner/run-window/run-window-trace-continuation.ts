import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { visibleRunnerTraceSupport } from "../../run-analysis/visible-run-hazards";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { currentTraceStartFailureQuote } from "../../actions/trace-start-failure-facts";
import { quoteInstalledFixedTagAvoidance } from "../../run-analysis/installed-tag-avoidance-quote";

type TraceChoicePhase = "base_link" | "trace_success_cancel" | "start_reaction";

type TraceChoiceBinding = {
  choiceId: string;
  actionId: string;
  selectedOptionId: string;
  sourceCardInstanceId?: string;
  observedAtStateVersion: number;
};

type TraceChoiceExecutorState = {
  kind?: unknown;
  signal?: { serverId?: unknown };
  traceBaseLinkChoiceBinding?: TraceChoiceBinding;
  traceSuccessCancelChoiceBinding?: TraceChoiceBinding;
  traceStartFailureChoiceBinding?: TraceChoiceBinding;
};

/** A trace outside a Run belongs to the existing mandatory Rules executor. */
export function boundRulesRunnerTraceStartChoices(
  input: AiDecisionInput,
  action: LegalAction,
  origin: EngineWindowResolution["origin"],
) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    input.playerView.run ||
    !choice?.source.startsWith("trace_start_reaction:")
  )
    return undefined;
  if (
    origin.rootPlanInstanceId !== "rules" ||
    origin.leafPlanInstanceId !== "rules.window_resolution" ||
    origin.side !== "runner" ||
    origin.stateVersion !== input.playerView.stateVersion ||
    origin.timingPoint !== input.playerView.timingPoint ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    throw new Error("trace_start_rules_origin_invalid");
  const selected = planBoundRunnerTraceStartFailureOption(input, choice);
  if (!selected) throw new Error("trace_start_rules_selection_missing");
  return { choiceId: choice.choiceId, selectedOptionIds: [selected.optionId] };
}

export function resolvePlanBoundRunnerTraceStartFailureChoice(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  return resolvePlanBoundRunnerTraceChoice(context, previous, "start_reaction");
}

export function resolvePlanBoundRunnerTraceBaseLinkChoice(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  return resolvePlanBoundRunnerTraceChoice(context, previous, "base_link");
}

export function resolvePlanBoundRunnerTraceSuccessCancelChoice(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  return resolvePlanBoundRunnerTraceChoice(
    context,
    previous,
    "trace_success_cancel",
  );
}

function resolvePlanBoundRunnerTraceChoice(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
  phase: TraceChoicePhase,
): EngineWindowResolution | undefined {
  const { input } = context;
  const {
    pendingChoice: choice,
    trace,
    run,
    stateVersion,
    timingPoint,
  } = input.playerView;
  const baseLink = phase === "base_link";
  const prefix = baseLink
    ? "trace_base_link:"
    : phase === "start_reaction"
      ? "trace_start_reaction:"
      : "trace_success_cancel:";
  if (
    input.side !== "runner" ||
    !choice?.source.startsWith(prefix) ||
    (phase === "start_reaction" && !run)
  )
    return undefined;
  const executor = previous?.instances.find(
    (instance) =>
      instance.instanceId === previous.executorInstanceId &&
      (instance.moduleId === "runner.convert_run_window" ||
        instance.moduleId === "runner.pressure_central" ||
        instance.moduleId === "runner.contest_remote") &&
      instance.side === "runner" &&
      instance.executionState === "executor",
  );
  const executorState = executor?.moduleState as
    | TraceChoiceExecutorState
    | undefined;
  const root = previous?.instances.find(
    (instance) => instance.instanceId === previous.rootForegroundInstanceId,
  );
  const action = exactCurrentChoiceAction(input, choice);
  const selected = baseLink
    ? planBoundRunnerTraceBaseLinkOption(input, choice)
    : phase === "start_reaction"
      ? planBoundRunnerTraceStartFailureOption(input, choice)
      : planBoundRunnerTraceSuccessCancelOption(input, choice);
  const failedChecks = [
    [
      "previous",
      previous?.side === "runner" && previous.stateVersion < stateVersion,
    ],
    [
      "root_and_executor",
      root?.side === "runner" &&
        executor &&
        (executor.parentInstanceId === root.instanceId ||
          executor.instanceId === root.instanceId),
    ],
    [
      "executor_kind",
      executorState?.kind === "run_window" ||
        executorState?.kind === "central_pressure" ||
        executorState?.kind === "remote_contest",
    ],
    ["server", run && executorState?.signal?.serverId === run.attackedServerId],
    [
      "trace",
      trace?.phase === phase && choice.source === `${prefix}${trace.traceId}`,
    ],
    [
      "choice",
      choice.kind === "select_option" &&
        choice.minSelections === 1 &&
        choice.maxSelections === 1 &&
        (baseLink || choice.visibility === "hidden_info_barrier"),
    ],
    ["action", action !== undefined],
    ["selection", selected !== undefined],
  ]
    .filter(([, valid]) => !valid)
    .map(([check]) => check);
  if (
    failedChecks.length > 0 ||
    !action ||
    !root ||
    !executor ||
    !executorState ||
    !selected
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion,
      timingPoint,
      legalActionTypes: input.legalActions.map(({ type }) => type),
      unresolvedActionIds: input.legalActions
        .filter(({ type }) => type === "resolve_choice")
        .map(({ actionId }) => actionId),
      owner: "continuation",
      ...(executor ? { planInstanceId: executor.instanceId } : {}),
      removalCondition:
        "Resolve the current Trace support choice from the active Runner executor and complete Engine offer. Failed=" +
        failedChecks.join(","),
    });
  }
  const binding: TraceChoiceBinding = {
    choiceId: choice.choiceId,
    actionId: action.actionId,
    selectedOptionId: selected.optionId,
    ...(selected.sourceCardInstanceId
      ? { sourceCardInstanceId: selected.sourceCardInstanceId }
      : {}),
    observedAtStateVersion: stateVersion,
  };
  if (baseLink) executorState.traceBaseLinkChoiceBinding = binding;
  else if (phase === "start_reaction")
    executorState.traceStartFailureChoiceBinding = binding;
  else executorState.traceSuccessCancelChoiceBinding = binding;
  return {
    actionId: action.actionId,
    reasonCode: baseLink
      ? "plan_bound_runner_trace_base_link_choice"
      : phase === "start_reaction"
        ? "plan_bound_runner_trace_start_failure_choice"
        : "plan_bound_runner_trace_success_cancel_choice",
    origin: {
      rootPlanInstanceId: root.instanceId,
      leafPlanInstanceId: executor.instanceId,
      side: "runner",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion,
      timingPoint,
    },
  };
}

export function planBoundRunnerTraceStartFailureOption(
  input: AiDecisionInput,
  choice: NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>,
): { optionId: string; sourceCardInstanceId?: string } | undefined {
  const q = currentTraceStartFailureQuote(input.playerView, input.legalActions);
  if (!q) return undefined;
  const pass = choice.options.find(
    (o) => o.id === "pass" && o.selectable !== false,
  );
  if (!pass) return undefined;
  // A bounded current reaction: sacrifice a source to prevent at least two
  // guaranteed gross tags on an untagged Runner; preserve free installed
  // avoidance. Uncertain bids and other/future payoffs remain unevaluated.
  const exposure = q.successExposure;
  const avoidance =
    exposure.kind === "tags"
      ? quoteInstalledFixedTagAvoidance(
          input.playerView.own.rig ?? [],
          exposure.amount,
          input.playerView.own.credits,
          new Set(),
        )
      : undefined;
  const use =
    q.automaticSuccess &&
    exposure.kind === "tags" &&
    exposure.amount >= 2 &&
    input.playerView.own.tags === 0 &&
    !(avoidance?.cost === 0 && avoidance.trashedSourceIds.length === 0);
  const failure = use
    ? q.options
        .filter((o) => o.kind === "final_failure")
        .sort((a, b) => a.optionId.localeCompare(b.optionId))[0]
    : undefined;
  // The resident Trace owner values the paid shutdown only when its link
  // closes the visible worst-case gap. Unknown future bids are not guessed.
  const support = input.playerView.own.runnerTraceSupportQuote;
  if (!support && q.options.some((option) => option.kind === "link_bonus"))
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map(({ type }) => type),
      unresolvedActionIds: [q.actionId],
      owner: "rules_contract",
      removalCondition:
        "Supply runnerTraceSupportQuote for the current Trace-start link decision.",
    });
  const trace = input.playerView.trace!;
  const capacity = support
    ? visibleRunnerTraceSupport(
        support,
        input.playerView.own.credits,
        (input.playerView.run?.runTraceLinkBonus ?? 0) + q.paidLinkBonus,
        {
          traceRulesProfile: trace.profile,
          excludeStealthCredits: traceSupportExcludesStealthCredits(input),
        },
      ).runnerTraceCapacity
    : undefined;
  const maximum =
    (trace.profile === "modern_open" ? trace.printedTrace : 0) +
    trace.visibleOpponentBidCapacity;
  const required =
    maximum + (trace.profile === "classic_blind_corp_ties" ? 1 : 0);
  const links = q.options
    .filter((o) => o.kind === "link_bonus")
    .sort((a, b) => a.optionId.localeCompare(b.optionId));
  const linkTotal = links.reduce(
    (sum, o) => sum + (o.kind === "link_bonus" ? o.amount : 0),
    0,
  );
  const needsDefense =
    (exposure.kind === "tags" &&
      exposure.amount > 0 &&
      input.playerView.own.tags === 0 &&
      !(avoidance?.cost === 0 && avoidance.trashedSourceIds.length === 0)) ||
    (exposure.kind === "net_damage" && exposure.amount > 0);
  const selected =
    failure ??
    (!q.automaticSuccess &&
    needsDefense &&
    capacity !== undefined &&
    capacity < required &&
    capacity + linkTotal >= required
      ? links[0]
      : undefined);
  return selected
    ? {
        optionId: selected.optionId,
        sourceCardInstanceId: selected.sourceCardInstanceId,
      }
    : { optionId: pass.id };
}

function traceSupportExcludesStealthCredits(input: AiDecisionInput): boolean {
  return (
    input.playerView.servers
      .find(({ id }) => id === input.playerView.run?.attackedServerId)
      ?.statuses?.some(
        (status) =>
          status.kind === "run_payment_restriction" &&
          status.restriction === "runner_stealth_bit_payment_sources",
      ) === true
  );
}

function planBoundRunnerTraceBaseLinkOption(
  input: AiDecisionInput,
  choice: NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>,
): { optionId: string; sourceCardInstanceId?: string } | undefined {
  const pass = choice.options.find(
    (option) => option.id === "pass" && option.selectable !== false,
  );
  if (!pass) return undefined;
  const quote = input.playerView.own.runnerTraceSupportQuote;
  const baseline = quote?.baseLinkOptions.find(
    (option) => option.sourceDefinitionId === undefined,
  );
  const traceRulesProfile = input.playerView.trace?.profile;
  if (!quote || !baseline || traceRulesProfile === undefined) return undefined;
  const excludeStealthCredits = traceSupportExcludesStealthCredits(input);
  const capacity = (baseLink: typeof baseline) =>
    visibleRunnerTraceSupport(
      { ...quote, baseLinkOptions: [baseLink] },
      input.playerView.own.credits,
      input.playerView.run?.runTraceLinkBonus ?? 0,
      { traceRulesProfile, excludeStealthCredits },
    ).runnerTraceCapacity;
  const baselineCapacity = capacity(baseline);
  const candidates = choice.options
    .flatMap((option) => {
      if (option.selectable === false || typeof option.value !== "string")
        return [];
      const sourceCard = (input.playerView.own.rig ?? []).find(
        (card) =>
          card.known &&
          card.instanceId === option.value &&
          typeof card.definitionId === "number",
      );
      if (!sourceCard?.definitionId) return [];
      const support = quote.baseLinkOptions.find(
        (entry) =>
          entry.sourceDefinitionId === sourceCard.definitionId &&
          entry.safeForAccess &&
          entry.activationCost <= input.playerView.own.credits,
      );
      if (!support) return [];
      return [
        {
          optionId: option.id,
          sourceCardInstanceId: sourceCard.instanceId,
          capacity: capacity(support),
          activationCost: support.activationCost,
        },
      ];
    })
    .filter((candidate) => candidate.capacity > baselineCapacity)
    .sort(
      (left, right) =>
        right.capacity - left.capacity ||
        left.activationCost - right.activationCost ||
        left.optionId.localeCompare(right.optionId),
    );
  const selected = candidates[0];
  return selected
    ? {
        optionId: selected.optionId,
        sourceCardInstanceId: selected.sourceCardInstanceId,
      }
    : { optionId: pass.id };
}

function planBoundRunnerTraceSuccessCancelOption(
  input: AiDecisionInput,
  choice: NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>,
): { optionId: string; sourceCardInstanceId?: string } | undefined {
  const pass = choice.options.find(
    (option) => option.id === "pass" && option.selectable !== false,
  );
  if (!pass) return undefined;
  const quote = input.playerView.own.runnerTraceSupportQuote;
  const candidates = choice.options
    .flatMap((option) => {
      if (option.selectable === false || typeof option.value !== "string")
        return [];
      const sourceCard = (input.playerView.own.rig ?? []).find(
        (card) => card.known && card.instanceId === option.value,
      );
      if (!sourceCard) return [];
      const support = quote?.traceSuccessCancelOptions.find(
        (entry) =>
          entry.sourceCardInstanceId === sourceCard.instanceId &&
          entry.activationCost <= input.playerView.own.credits,
      );
      if (!support) return [];
      return [
        {
          optionId: option.id,
          sourceCardInstanceId: sourceCard.instanceId,
          activationCost: support.activationCost,
        },
      ];
    })
    .sort(
      (left, right) =>
        left.activationCost - right.activationCost ||
        left.optionId.localeCompare(right.optionId),
    );
  const selected = candidates[0];
  return selected
    ? {
        optionId: selected.optionId,
        sourceCardInstanceId: selected.sourceCardInstanceId,
      }
    : { optionId: pass.id };
}

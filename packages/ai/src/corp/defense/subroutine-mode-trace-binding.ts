import { isBoundChoiceSource } from "@netgrid/shared";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { DefenseState } from "../../plans/corp-core-plan-contracts";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { PlanExecutionOrigin } from "../../plans/plan-continuation";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

function modeIntent(portfolio: ResidentPlanPortfolio | undefined) {
  const leaf = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.defend_servers" &&
      instance.executionState === "executor",
  );
  const state = leaf?.moduleState as DefenseState | undefined;
  const signals =
    state?.kind === "defense"
      ? state.signals.filter(
          (signal): signal is CorpGenericDefenseSignal =>
            signal.kind === "generic" &&
            signal.phase === "resolve_subroutine_mode" &&
            signal.choiceResolution?.kind === "subroutine_mode" &&
            signal.choiceResolution.traceBidCredits !== undefined,
        )
      : [];
  if (!leaf || signals.length !== 1) return undefined;
  const resolution = signals[0]!.choiceResolution;
  return resolution?.kind === "subroutine_mode"
    ? { leaf, resolution }
    : undefined;
}

/** Continue the Defense-selected mode's priced bid at the real Engine window. */
export function resolveCorpSubroutineModeTraceWindow(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const { input } = context;
  const trace = input.playerView.trace;
  const choice = input.playerView.pendingChoice;
  const intent = modeIntent(previous);
  if (
    input.side !== "corp" ||
    trace?.phase !== "corp_bid" ||
    !isBoundChoiceSource(choice?.source, "trace", { traceId: trace.traceId }) ||
    !intent ||
    trace.traceId !== intent.resolution.sourceStateVersion + 1
  )
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) throw Error("corp_mode_trace_current_action_missing");
  let root = intent.leaf;
  const visited = new Set<string>();
  while (root.parentInstanceId) {
    const parent = previous!.instances.find(
      (instance) => instance.instanceId === root.parentInstanceId,
    );
    if (!parent || visited.has(parent.instanceId))
      throw unresolvedChoiceFailure(
        input,
        action,
        "Preserve the priced Defense trace's exact parent chain.",
      );
    visited.add(root.instanceId);
    root = parent;
  }
  const origin: PlanExecutionOrigin = {
    rootPlanInstanceId: root.instanceId,
    leafPlanInstanceId: intent.leaf.instanceId,
    side: "corp",
    windowKind: "trace",
    windowId: String(trace.traceId),
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
  };
  boundCorpSubroutineModeTraceChoices(input, action, origin, previous);
  return {
    actionId: action.actionId,
    origin,
    reasonCode: "corp_defense_priced_subroutine_trace_continuation",
  };
}

/** Payload transfer only; no new bid selection or mode valuation. */
export function boundCorpSubroutineModeTraceChoices(
  input: AiDecisionInput,
  action: LegalAction,
  origin: PlanExecutionOrigin,
  portfolio: ResidentPlanPortfolio | undefined,
): { choiceId: string; selectedOptionIds: string[] } | undefined {
  const intent = modeIntent(portfolio),
    trace = input.playerView.trace,
    choice = input.playerView.pendingChoice;
  // The chosen bid is already committed before specialized payment allocation.
  // That distinct Engine Choice keeps its existing payment owner.
  if (
    input.side !== "corp" ||
    trace?.phase !== "corp_bid" ||
    !isBoundChoiceSource(choice?.source, "trace", { traceId: trace.traceId }) ||
    !intent ||
    trace.traceId !== intent.resolution.sourceStateVersion + 1
  )
    return undefined;
  const r = intent.resolution;
  const options =
    choice?.options.filter(
      (option) =>
        option.selectable !== false && option.value === r.traceBidCredits,
    ) ?? [];
  let expectedRoot = intent.leaf;
  const visited = new Set<string>();
  while (expectedRoot.parentInstanceId) {
    const parent = portfolio!.instances.find(
      (instance) => instance.instanceId === expectedRoot.parentInstanceId,
    );
    if (!parent || visited.has(parent.instanceId))
      throw unresolvedChoiceFailure(
        input,
        action,
        "Preserve the priced Defense trace's exact parent chain.",
      );
    visited.add(expectedRoot.instanceId);
    expectedRoot = parent;
  }
  if (
    trace.sourceRunId !== r.runId ||
    trace.sourceCardInstanceId !== r.sourceIceInstanceId ||
    trace.sourceDefinitionId !== r.sourceDefinitionId ||
    trace.sourceSubroutineIndex !== r.subroutineIndex ||
    trace.profile !== r.traceRulesProfile ||
    origin.leafPlanInstanceId !== intent.leaf.instanceId ||
    origin.side !== "corp" ||
    origin.windowKind !== "trace" ||
    origin.windowId !== String(trace.traceId) ||
    origin.stateVersion !== input.playerView.stateVersion ||
    origin.timingPoint !== input.playerView.timingPoint ||
    origin.rootPlanInstanceId !== expectedRoot.instanceId ||
    choice?.kind !== "bid_amount" ||
    !isBoundChoiceSource(choice.source, "trace", { traceId: trace.traceId }) ||
    exactCurrentChoiceAction(input, choice) !== action ||
    options.length !== 1 ||
    !Number.isSafeInteger(r.traceBidCredits) ||
    r.traceBidCredits! < 0 ||
    !action.choiceRequirements?.some(
      (requirement) =>
        requirement.choiceId === choice.choiceId &&
        requirement.minSelections === 1 &&
        requirement.maxSelections === 1 &&
        requirement.optionIds.includes(options[0]!.id),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the Defense mode's exact source, run, trace profile, executor and priced bid in the current offered Choice.",
    );
  return { choiceId: choice.choiceId, selectedOptionIds: [options[0]!.id] };
}

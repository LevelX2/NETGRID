import { isBoundChoiceSource } from "@netgrid/shared";
import type { AiDecisionInput } from "@netgrid/shared";
import { exactCurrentChoiceAction } from "./plan-bound-choice-contract";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../plans/plan-scheduler";

export function traceBaseLinkDieSelection(
  input: AiDecisionInput,
): string | undefined {
  const { pendingChoice: choice, trace, own } = input.playerView;
  if (
    input.side !== "runner" ||
    choice?.side !== "runner" ||
    trace?.phase !== "base_link" ||
    !isBoundChoiceSource(choice.source, "trace_base_link", {
      traceId: trace.traceId,
    }) ||
    !exactCurrentChoiceAction(input, choice)
  )
    return undefined;
  const rolling = choice.options
    .filter(
      (o) =>
        o.selectable !== false &&
        typeof o.value === "string" &&
        o.id === `trace_base_link_roll_${o.value}` &&
        own.rig?.some((c) => c.known && c.instanceId === o.value),
    )
    .sort((a, b) => a.id.localeCompare(b.id))[0];
  if (!rolling) return undefined;
  // A free D6 offer is stochastic; never report an assumed roll as payment strength.
  // A free fixed six (or better) dominates that roll, otherwise choose the live option.
  const fixed = choice.options
    .filter(
      (o) =>
        o.selectable !== false &&
        typeof o.value === "string" &&
        o.id === `trace_base_link_${o.value}`,
    )
    .find((o) => {
      const definitionId = own.rig?.find(
        (c) => c.known && c.instanceId === o.value,
      )?.definitionId;
      return (
        definitionId !== undefined &&
        own.runnerTraceSupportQuote?.baseLinkOptions.some(
          (q) =>
            q.sourceDefinitionId === definitionId &&
            q.safeForAccess &&
            q.activationCost === 0 &&
            q.baseLink >= 6,
        )
      );
    });
  return fixed?.id ?? rolling.id;
}

export function resolveTraceBaseLinkDieWindow(
  context: PlanSchedulerContext,
): EngineWindowResolution | undefined {
  const { input } = context,
    choice = input.playerView.pendingChoice;
  const selected = traceBaseLinkDieSelection(input);
  if (!selected || !choice) return undefined;
  const action = exactCurrentChoiceAction(input, choice)!;
  return {
    actionId: action.actionId,
    reasonCode: "runner_current_trace_base_link_roll",
    origin: {
      rootPlanInstanceId: "rules",
      leafPlanInstanceId: "rules.window_resolution",
      side: "runner",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
    },
  };
}

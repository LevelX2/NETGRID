import type { AiDecisionInput } from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { RunnerRunWindowSignal } from "../../plans/runner-tactical-plan-contracts";

export function boundOwner(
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
    | { kind?: string; signal?: RunnerRunWindowSignal }
    | undefined;
  const started =
    origin?.immediateChoicePolicy === "resolve_runner_run_start_order" &&
    origin.rootPlanInstanceId === root?.instanceId &&
    origin.executorInstanceId === executor?.instanceId;
  const ongoing =
    state?.kind === "run_window" &&
    state.signal?.windowId === `run:${run?.runId}`;
  const completedChoice = previous?.runnerOptionalRunChoice;
  const continuedChoice =
    completedChoice?.runId === run?.runId &&
    completedChoice?.stateVersion === previous?.stateVersion &&
    completedChoice?.rootPlanInstanceId === root?.instanceId &&
    completedChoice?.executorInstanceId === executor?.instanceId;
  const events = (input.eventTail ?? []).filter(
    (e) =>
      previous &&
      e.stateVersionBefore >= previous.stateVersion &&
      e.stateVersionAfter <= input.playerView.stateVersion,
  );
  const choice = input.playerView.pendingChoice;
  const prevention = state?.signal?.maintenancePreventionChoice;
  const priorToll = state?.signal?.successfulRunTagTollPrevention;
  const resumedToll =
    run?.successful === true &&
    typeof run.runId === "number" &&
    choice?.side === "runner" &&
    choice.source === "successful_run.tag_toll" &&
    choice.choiceId.startsWith(`successful_run.tag_toll:${run.runId}:`) &&
    priorToll?.runId === run.runId &&
    priorToll.priorChoiceId !== choice.choiceId &&
    state?.kind === "run_window" &&
    prevention !== undefined &&
    prevention.stateVersion === previous?.stateVersion &&
    state.signal?.purposeCode === "resolve_current_paid_prevention" &&
    state.signal.windowId === `maintenance-prevention:${prevention.choiceId}` &&
    state.signal.rootPlanInstanceId === root?.instanceId &&
    state.signal.leafPlanInstanceId === executor?.instanceId &&
    executor?.moduleId === "runner.convert_run_window" &&
    executor.parentInstanceId === root?.instanceId &&
    events.length === 1 &&
    events[0]?.type === "resolve_choice" &&
    events[0].publicPayload.actor === "runner" &&
    events[0].publicPayload.abilityFamily === "trace-tags";
  if (
    !run ||
    !root ||
    !executor ||
    previous?.side !== "runner" ||
    input.side !== "runner" ||
    root.side !== "runner" ||
    executor.side !== "runner" ||
    executor.executionState !== "executor" ||
    (!started && !ongoing && !continuedChoice && !resumedToll) ||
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

import { isChoiceSourceOf, readCompleteChoiceBindings } from "@netgrid/shared";
import { type AiDecisionInput } from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  type EngineWindowResolution,
  type PlanSchedulerContext,
  type PlanSchedulerResult,
} from "../../plans/plan-scheduler";
import { type ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";

export function advanceSelectedRunnerRunStartOrderOrigin(
  input: AiDecisionInput,
  result: PlanSchedulerResult,
  previous: ResidentPlanPortfolio | undefined,
): void {
  const origin = previous?.selectedActionOrigin;
  if (
    input.side !== "runner" ||
    result.lane !== "engine_window" ||
    !result.portfolio ||
    !result.diagnostics.some((diagnostic) =>
      [
        "plan_bound_runner_run_start_order_choice",
        "plan_bound_runner_delayed_program_search_choice",
        "plan_bound_runner_event_install_memory_choice",
      ].includes(diagnostic.code),
    ) ||
    origin?.immediateChoicePolicy !== "resolve_runner_run_start_order" ||
    result.origin.rootPlanInstanceId !== origin.rootPlanInstanceId ||
    result.origin.leafPlanInstanceId !== origin.executorInstanceId
  ) {
    return;
  }
  result.portfolio.stateVersion = input.playerView.stateVersion;
  result.portfolio.selectedActionOrigin = {
    ...structuredClone(origin),
    continuedThroughStateVersion: input.playerView.stateVersion,
  };
}

export function resolvePlanBoundRunnerRunStartOrderChoice(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const choice = context.input.playerView.pendingChoice;
  if (
    context.input.side !== "runner" ||
    choice?.kind !== "select_cards" ||
    !isChoiceSourceOf(choice.source, "runner_run_start.order")
  ) {
    return undefined;
  }
  const origin = previous?.selectedActionOrigin;
  const executor = previous?.instances.find(
    (instance) =>
      instance.instanceId === origin?.executorInstanceId &&
      instance.executionState === "executor",
  );
  const root = previous?.instances.find(
    (instance) => instance.instanceId === origin?.rootPlanInstanceId,
  );
  const choiceActions = context.input.legalActions.filter(
    (action) => action.type === "resolve_choice",
  );
  const action = choiceActions.length === 1 ? choiceActions[0] : undefined;
  const [requirement] = action?.choiceRequirements ?? [];
  const optionIds = choice.options.map((option) => option.id);
  const sourceRunId = readCompleteChoiceBindings(
    choice.source,
    "runner_run_start.order",
  )?.runId;
  const originIsRunStartOrder =
    origin?.immediateChoicePolicy === "resolve_runner_run_start_order";
  const continuationEvents = (context.input.eventTail ?? []).filter(
    (event) =>
      originIsRunStartOrder &&
      event.stateVersionBefore >= origin.selectedAtStateVersion &&
      // The setup snapshot (v0 -> v0) is not a selected action transition.
      event.stateVersionAfter > origin.selectedAtStateVersion &&
      event.stateVersionAfter <= context.input.playerView.stateVersion,
  );
  const [runStart, corpResponse] = continuationEvents;
  const run = context.input.playerView.run;
  // A mandatory paid Corp run-start counter response precedes Runner
  // ordering. Only the public run-start effect certifies this interruption;
  // the hidden Corp choice and its selected option are not available here.
  const certifiedCorpRunStartResponse =
    originIsRunStartOrder &&
    origin.sourceActionType === "start_run" &&
    runStart?.type === "start_run" &&
    runStart.publicPayload.actor === "runner" &&
    runStart.publicPayload.actionType === "start_run" &&
    runStart.stateVersionBefore === origin.selectedAtStateVersion &&
    runStart.stateVersionAfter === run?.runId &&
    runStart.turnSerial === context.input.playerView.turnSerial &&
    runStart.publicPayload.serverId === run?.attackedServerId &&
    origin.selectedActionId === `rs.${run?.attackedServerId}` &&
    run?.phase === "approach_ice" &&
    run.position?.kind === "ice" &&
    run.position.serverId === run.attackedServerId &&
    run.position.iceIndex ===
      (context.input.playerView.servers.find(
        (server) => server.id === run.attackedServerId,
      )?.ice.length ?? 0) -
        1 &&
    corpResponse?.type === "resolve_choice" &&
    corpResponse.stateVersionBefore === runStart.stateVersionAfter &&
    corpResponse.turnSerial === runStart.turnSerial &&
    corpResponse.visibilityClass === "private_to_side" &&
    corpResponse.publicPayload.actor === "corp" &&
    corpResponse.publicPayload.actionType === "resolve_choice" &&
    corpResponse.publicPayload.redactedKind === "choice" &&
    corpResponse.publicPayload.resolvedEffects?.some(
      (effect) =>
        effect.kind === "counter_change" &&
        effect.visibility === "public" &&
        effect.side === "corp" &&
        effect.reason === "run_start" &&
        typeof effect.addedCounterAmount === "number" &&
        effect.addedCounterAmount > 0,
    );
  const commitment = previous?.turnPlanCommitment;
  const lease = previous?.turnPlanExecutionLease;
  const exactInterruptedOrigin =
    certifiedCorpRunStartResponse &&
    continuationEvents.length === 2 &&
    previous?.stateVersion === origin.selectedAtStateVersion &&
    commitment?.status === "active" &&
    commitment.sequenceRootPlanInstanceId === origin.rootPlanInstanceId &&
    lease?.commitmentId === commitment.commitmentId &&
    lease.sourcePlanId === commitment.sourcePlanId &&
    lease.actionType === "start_run" &&
    lease.currentBinding.stateVersion === previous.stateVersion &&
    lease.currentBinding.actionId === origin.selectedActionId;
  const exactRunStartContinuation =
    originIsRunStartOrder &&
    continuationEvents.length >= 1 &&
    continuationEvents[0]?.stateVersionBefore ===
      origin.selectedAtStateVersion &&
    continuationEvents[0]?.publicPayload?.actor === "runner" &&
    continuationEvents[0]?.publicPayload?.actionType ===
      origin.sourceActionType &&
    continuationEvents.every(
      (event, index) =>
        event.stateVersionAfter === event.stateVersionBefore + 1 &&
        (index === 0 ||
          (continuationEvents[index - 1]?.stateVersionAfter ===
            event.stateVersionBefore &&
            event.publicPayload?.actionType === "resolve_choice" &&
            (event.publicPayload?.actor === "runner" ||
              (index === 1 && certifiedCorpRunStartResponse)))),
    ) &&
    continuationEvents.at(-1)?.stateVersionAfter ===
      context.input.playerView.stateVersion;
  const exactBinding =
    originIsRunStartOrder &&
    choice.side === "runner" &&
    choice.choiceId ===
      `runner_run_start_order_${context.input.playerView.stateVersion}` &&
    sourceRunId !== undefined &&
    sourceRunId === context.input.playerView.run?.runId &&
    choice.visibility === "hidden_info_barrier" &&
    choice.stateVersion === context.input.playerView.stateVersion &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    previous !== undefined &&
    previous.side === "runner" &&
    (previous.stateVersion === context.input.playerView.stateVersion - 1 ||
      exactInterruptedOrigin) &&
    origin.selectedAtStateVersion <= previous.stateVersion &&
    origin.continuedThroughStateVersion === previous.stateVersion &&
    exactRunStartContinuation &&
    ((origin.sourceActionType === "start_run" &&
      origin.selectedActionId.startsWith("rs.")) ||
      (origin.sourceActionType === "play_event" &&
        origin.selectedActionId.startsWith("rh.")) ||
      (origin.sourceActionType === "resolve_choice" &&
        executor?.moduleId === "runner.develop_board_and_hand" &&
        continuationEvents[0]?.publicPayload?.effectKind === "run" &&
        continuationEvents[0]?.publicPayload?.serverId ===
          context.input.playerView.run?.attackedServerId) ||
      (origin.sourceActionType === "activated_card_ability" &&
        origin.selectedActionId.startsWith("r1."))) &&
    origin.sourceStepId.trim().length > 0 &&
    previous.rootForegroundInstanceId === origin.rootPlanInstanceId &&
    previous.executorInstanceId === origin.executorInstanceId &&
    root?.side === "runner" &&
    executor?.side === "runner" &&
    action !== undefined &&
    action.side === "runner" &&
    action.source === "game_rule" &&
    action.expiresAtStateVersion === context.input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === choice.minSelections &&
    requirement.maxSelections === choice.maxSelections &&
    requirement.optionIds.length === optionIds.length &&
    optionIds.every((optionId) => requirement.optionIds.includes(optionId));
  if (!exactBinding || !action || !previous || !origin) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: context.input.side,
      stateVersion: context.input.playerView.stateVersion,
      timingPoint: context.input.playerView.timingPoint,
      legalActionTypes: context.input.legalActions.map(
        (legalAction) => legalAction.type,
      ),
      unresolvedActionIds: choiceActions.map(
        (legalAction) => legalAction.actionId,
      ),
      owner: "continuation",
      ...(executor ? { planInstanceId: executor.instanceId } : {}),
      removalCondition:
        "Resolve Runner run-start ordering only from the exact plan-owned start-run route and its contiguous same-run ordering choices, exact root and executor, active run and complete current Engine choice contract.",
    });
  }
  return {
    actionId: action.actionId,
    reasonCode: "plan_bound_runner_run_start_order_choice",
    origin: {
      rootPlanInstanceId: origin.rootPlanInstanceId,
      leafPlanInstanceId: origin.executorInstanceId,
      side: "runner",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion: context.input.playerView.stateVersion,
      timingPoint: context.input.playerView.timingPoint,
    },
  };
}

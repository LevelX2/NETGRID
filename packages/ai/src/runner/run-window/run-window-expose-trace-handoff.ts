import type { AiDecisionInput } from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { ExposeInformationState } from "../expose-information/expose-information-types";

/**
 * A completed information child cannot own a later Trace support choice.
 * Let the normal run-window scheduler bind the *current* encounter action,
 * rather than letting the single-action Rules shortcut strand the old child.
 */
export function needsRunWindowOwnerAfterExposeDecline(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): boolean {
  const { run, stateVersion, turnSerial, timingPoint, pendingChoice } =
    input.playerView;
  const ice = run?.encounteredIce;
  const action = input.legalActions[0];
  const child = previous?.instances.find(
    (p) => p.instanceId === previous.executorInstanceId,
  );
  const root = previous?.instances.find(
    (p) => p.instanceId === previous.rootForegroundInstanceId,
  );
  const childState = child?.moduleState as ExposeInformationState | undefined;
  const signal = childState?.signal;
  const lease = previous?.turnPlanExecutionLease;
  const commitment = previous?.turnPlanCommitment;
  if (
    input.side !== "runner" ||
    timingPoint !== "run.encounter_ice" ||
    pendingChoice !== undefined ||
    !run ||
    run.phase !== "encounter_ice" ||
    run.runId === undefined ||
    !ice?.known ||
    !ice.rezzed ||
    run.position?.kind !== "ice" ||
    run.position.serverId !== run.attackedServerId ||
    input.playerView.servers.find((s) => s.id === run.attackedServerId)?.ice[
      run.position.iceIndex
    ]?.instanceId !== ice.instanceId ||
    ice.effectiveRunQuote?.iceInstanceId !== ice.instanceId ||
    ice.effectiveRunQuote.iceDefinitionId !== ice.definitionId ||
    input.legalActions.length !== 1 ||
    action?.side !== "runner" ||
    action.type !== "continue_run" ||
    action.source !== "game_rule" ||
    action.timingPoint !== timingPoint ||
    action.expiresAtStateVersion !== stateVersion ||
    action.payload?.encounterContinue !== true ||
    action.payload?.sourceDefinitionId !== ice.definitionId ||
    !ice.effectiveRunQuote?.subroutines.some(
      (subroutine) =>
        subroutine.type === "initiate_trace" &&
        action.encounterRemainingSubroutineIds?.includes(subroutine.id),
    ) ||
    !previous ||
    previous.side !== "runner" ||
    previous.stateVersion + 2 !== stateVersion ||
    !root ||
    root.side !== "runner" ||
    !["runner.pressure_central", "runner.contest_remote"].includes(
      root.moduleId,
    ) ||
    root.target?.kind !== "server" ||
    root.target.id !== run.attackedServerId ||
    !child ||
    child.side !== "runner" ||
    child.moduleId !== "runner.expose_information" ||
    child.executionState !== "executor" ||
    child.parentInstanceId !== root.instanceId ||
    childState?.kind !== "expose_information" ||
    signal?.kind !== "run_window" ||
    signal.phase !== "decline_known_ice" ||
    signal.rootPlanInstanceId !== root.instanceId ||
    signal.parentPlanInstanceId !== root.instanceId ||
    signal.serverId !== run.attackedServerId ||
    signal.runId !== run.runId ||
    !signal.targetIceInstanceId ||
    !input.playerView.own.rig?.some(
      (card) => card.known && card.instanceId === signal.sourceCardInstanceId,
    ) ||
    !lease ||
    !commitment ||
    commitment.status !== "active" ||
    lease.commitmentId !== commitment.commitmentId ||
    lease.sourcePlanId !== commitment.sourcePlanId ||
    lease.currentBinding.stateVersion !== previous.stateVersion ||
    lease.stateIdentity.stateVersion !== previous.stateVersion ||
    lease.actionType !== "trigger_ability" ||
    lease.currentBinding.actionId !== signal.selectedActionId
  )
    return false;
  const phase = commitment.phases[commitment.cursor.phaseIndex];
  if (
    commitment.sequenceRootPlanInstanceId !== root.instanceId ||
    phase?.root.planInstanceId !== root.instanceId ||
    phase.root.moduleId !== child.moduleId ||
    phase.root.milestoneId !== signal.phase ||
    phase.phaseId !== lease.phaseId ||
    phase.nodes[commitment.cursor.nodeIndex]?.nodeId !== lease.nodeId ||
    phase.nodes[commitment.cursor.nodeIndex]?.invocation
      .sourceCardInstanceId !== signal.sourceCardInstanceId ||
    phase.nodes[commitment.cursor.nodeIndex]?.invocation.routeKey !==
      lease.routeKey
  )
    return false;
  const receipts = input.eventTail?.filter(
    (event) =>
      event.stateVersionBefore >= previous.stateVersion &&
      event.stateVersionAfter <= stateVersion,
  );
  const [decline, rez] = receipts ?? [];
  return (
    receipts?.length === 2 &&
    decline?.stateVersionBefore === previous.stateVersion &&
    decline.stateVersionAfter === previous.stateVersion + 1 &&
    decline.turnSerial === turnSerial &&
    decline.type === "trigger_ability" &&
    decline.publicPayload.actor === "runner" &&
    decline.publicPayload.hiddenZoneAction === "approach_ice_expose_decline" &&
    rez?.stateVersionBefore === decline.stateVersionAfter &&
    rez.stateVersionAfter === stateVersion &&
    rez.turnSerial === turnSerial &&
    rez.type === "rez_ice" &&
    rez.publicPayload.actor === "corp" &&
    rez.publicPayload.serverId === run.attackedServerId &&
    rez.publicPayload.installPlacement === "ice" &&
    rez.publicPayload.installedPositionKey === signal.targetIceInstanceId &&
    rez.publicPayload.cardDefinitionId === ice.definitionId
  );
}

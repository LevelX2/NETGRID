import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { isInstalledRunnerCard } from "../state/maintenance-state";

/** Both instances belong to the current offer, before any additional cost. */
export function runnerProgramSwapBinding(
  state: GameState,
  eventId: CardInstanceId,
) {
  const source = state.cardInstances[eventId];
  const rule =
    source &&
    engineCardByDefinitionId(source.definitionId)?.engine
      .runnerEventTargetedEffect;
  if (
    !source ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    source.zone.side !== "runner" ||
    source.zone.zone !== "grip" ||
    !state.runner.grip.includes(eventId) ||
    rule?.kind !== "return_installed_program_then_install_grip_program"
  )
    return undefined;
  return {
    source,
    rule,
    capabilityId: canonicalCapabilityId(
      source.definitionId,
      rule.capabilityKey,
    ),
  };
}

export function canReturnProgramForSwap(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const source = state.cardInstances[id];
  return (
    source !== undefined &&
    source.owner === "runner" &&
    source.controller === "runner" &&
    source.faceup === true &&
    isInstalledRunnerCard(state, id) &&
    state.runner.rig.programs.includes(id) &&
    engineCardByDefinitionId(source.definitionId)?.cardType === "program" &&
    source.installedAsRunnerProgram?.removeFromGameOnLeavePlay !== true
  );
}

/** The ordinary installer can waive its action only for this already-paid event. */
export function isPaidRunnerProgramSwapInstall(
  state: GameState,
  action: LegalAction,
): boolean {
  const origin = action.payload?.runnerProgramSwapOriginActionId;
  if (origin === undefined) return false;
  const paid = state.pendingRunnerProgramSwap;
  const source = paid && state.cardInstances[paid.eventCardId];
  const rule =
    source &&
    engineCardByDefinitionId(source.definitionId)?.engine
      .runnerEventTargetedEffect;
  const target = paid && state.cardInstances[paid.programCardId];
  if (
    !paid ||
    !source ||
    !target ||
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    origin !== paid.originActionId ||
    source.definitionId !== paid.eventDefinitionId ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    !state.runner.heap.includes(paid.eventCardId) ||
    rule?.kind !== "return_installed_program_then_install_grip_program" ||
    canonicalCapabilityId(source.definitionId, rule.capabilityKey) !==
      paid.capabilityId ||
    action.payload?.cardId !== paid.programCardId ||
    target.owner !== "runner" ||
    target.controller !== "runner" ||
    target.zone.zone !== "grip" ||
    !state.runner.grip.includes(paid.programCardId) ||
    paid.returnedProgramId === paid.programCardId ||
    (action.type === "install_card" &&
      action.actionId !== paid.installAction.actionId)
  )
    throw new Error("runner_program_swap_paid_install_unbound");
  return true;
}

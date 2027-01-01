import { CHRONICLE_START_SLOTS, type CardDefinitionId, type CardInstanceId, type GameState, type LegalAction, type RunnerGripReturnMovement } from "@netgrid/shared";
import { createChronicleFlowCursor, reportChronicleFlowCursor } from "./chronicle-flow-cursor";

export function runnerGripReturnZone(effectKind: string | undefined) {
  return effectKind === "move_top_trash_to_grip" ? "heap" as const :
    effectKind === "move_top_hosted_program_to_grip" ? "hosted_on_source" as const : undefined;
}

type SourceZone = RunnerGripReturnMovement["sourceZone"];

/** Validate the current physical offer before spending or moving, using the existing top owner. */
export function assertRunnerGripReturnTarget(
  state: GameState, action: LegalAction, sourceCardId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId, zone: SourceZone, topCardId: CardInstanceId | undefined,
): CardInstanceId {
  const source = state.cardInstances[sourceCardId];
  const target = topCardId === undefined ? undefined : state.cardInstances[topCardId];
  const p = action.payload;
  if (state.phase !== "runner_action_phase" || state.activeSide !== "runner" ||
      state.timingPoint !== "runner_action.main" || state.run || state.pendingChoice ||
      action.type !== "activated_card_ability" || action.side !== "runner" ||
      action.expiresAtStateVersion !== state.stateVersion || action.timingPoint !== state.timingPoint ||
      action.source !== sourceCardId || p?.cardId !== sourceCardId ||
      runnerGripReturnZone(typeof p?.cardImplementationEffectKind === "string" ? p.cardImplementationEffectKind : undefined) !== zone ||
      !source || source.definitionId !== sourceDefinitionId || source.owner !== "runner" || source.controller !== "runner" ||
      source.zone?.side !== "runner" || source.zone.zone !== "rig" || source.faceup !== true || source.rezzed !== true || source.maintenance ||
      !(zone === "heap" ? state.runner.rig.resources : state.runner.rig.hardware).includes(sourceCardId) ||
      !target || !topCardId || target.owner !== "runner" || target.controller !== "runner" ||
      p?.targetCardId !== topCardId || p.targetDefinitionId !== target.definitionId)
    throw Error("runner_grip_return_target_binding_invalid");
  if (zone === "heap") {
    if (p.cardImplementationTopTrashTargetId !== undefined && p.cardImplementationTopTrashTargetId !== topCardId ||
        target.zone?.side !== "runner" || target.zone.zone !== "heap" ||
        state.runner.heap.at(-1) !== topCardId || !target.faceup)
      throw Error("runner_grip_return_heap_binding_invalid");
  } else {
    const z = target.zone;
    if (target.hostedOn !== sourceCardId || !target.faceup || !target.rezzed ||
        z?.side !== "special" || z.zone !== "set_aside" || z.visibility !== "public" ||
        z.returnZone?.side !== "runner" || z.returnZone.zone !== "heap" ||
        !state.specialZones?.setAside.includes(topCardId) ||
        !Number.isSafeInteger(target.microtechBackupOrder) || (target.microtechBackupOrder ?? 0) <= 0)
      throw Error("runner_grip_return_host_binding_invalid");
  }
  return topCardId;
}

/** The current actual payer supplied this result; no deferred or inferred payment is allowed. */
export function requireRunnerGripReturnPayment(action: LegalAction) {
  const paid = action.runnerGripReturnPaid;
  if (!paid || !Number.isSafeInteger(paid.credits) || paid.credits < 0 || !Number.isSafeInteger(paid.clicks) || paid.clicks <= 0 || action.runnerGripReturnChronicle)
    throw Error("runner_grip_return_payment_binding_missing");
  return paid;
}

/** The single completed atomic return is reported only after the actual movement. */
export function reportRunnerGripReturn(state: GameState, action: LegalAction, sourceDefinitionId: CardDefinitionId, movement: RunnerGripReturnMovement) {
  const paid = requireRunnerGripReturnPayment(action);
  action.runnerGripReturnChronicle = {sourceDefinitionId,
    cursor: reportChronicleFlowCursor(state, createChronicleFlowCursor(state, CHRONICLE_START_SLOTS.runnerGripReturn)),
    receipt: {kind:"runnerGripReturn", ...movement, paidCredits:paid.credits, paidClicks:paid.clicks}};
  delete action.runnerGripReturnPaid;
}

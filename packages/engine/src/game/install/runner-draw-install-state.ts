import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";

export const RUNNER_DRAW_INSTALL_SOURCE =
  "runner.draw_then_optional_grip_install";

export function runnerDrawInstallBinding(state: GameState) {
  const pending = state.pendingRunnerDrawInstall;
  const source = pending && state.cardInstances[pending.sourceCardId];
  const rule =
    source &&
    engineCardByDefinitionId(source.definitionId)?.engine.runnerEventLongtail;
  if (
    !pending ||
    !source ||
    source.definitionId !== pending.sourceDefinitionId ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    !state.runner.heap.includes(source.instanceId) ||
    pending.turnSerial !== state.turnSerial ||
    rule?.kind !== "draw_then_optional_grip_install" ||
    rule.installPayment !== "normal" ||
    !Number.isSafeInteger(rule.drawCount) ||
    rule.drawCount < 1 ||
    !rule.allowedTypes.length ||
    rule.allowedTypes.some((t) => t !== "program" && t !== "hardware")
  )
    throw Error("runner_draw_install_source_binding_invalid");
  return { pending, source, rule };
}

/** Only an exact, already selected effect route waives the ordinary install action. */
export function isGrantedGripInstall(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.gripInstallOriginActionId === undefined) return false;
  const { pending, rule } = runnerDrawInstallBinding(state);
  const targetId = pending.installAction?.payload?.cardId;
  const target =
    typeof targetId === "string" ? state.cardInstances[targetId] : undefined;
  const type =
    target && engineCardByDefinitionId(target.definitionId)?.cardType;
  if (
    pending.stage !== "installing" ||
    !pending.installAction ||
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    action.payload.gripInstallOriginActionId !== pending.originActionId ||
    action.payload.cardId !== targetId ||
    !target ||
    !state.runner.grip.includes(target.instanceId) ||
    (type !== "program" && type !== "hardware") ||
    !rule.allowedTypes.includes(type) ||
    (action.type === "install_card" &&
      action.actionId !== pending.installAction.actionId)
  )
    throw Error("runner_draw_install_paid_route_unbound");
  return true;
}

export function reportRunnerDrawInstall(
  state: GameState,
  action: LegalAction,
  status: string,
): void {
  const { pending } = runnerDrawInstallBinding(state);
  action.payload = {
    ...action.payload,
    drawInstallSourceDefinitionId: pending.sourceDefinitionId,
    drawInstallStatus: status,
    drawInstallDrawnCount: pending.drawnCount,
  };
}

export function finishGrantedGripInstall(
  state: GameState,
  action: LegalAction,
): void {
  const pending = state.pendingRunnerDrawInstall;
  if (!pending?.installAction)
    throw Error("runner_draw_install_completion_unbound");
  const credits = action.payload?.installCostPaid;
  if (
    typeof credits !== "number" ||
    !Number.isSafeInteger(credits) ||
    credits < 0
  )
    throw Error("runner_draw_install_actual_payment_missing");
  reportRunnerDrawInstall(state, action, "installed");
  action.targetRequirements = structuredClone(
    pending.installAction.targetRequirements,
  );
  action.payload = {
    ...action.payload,
    drawInstallTargetDefinitionId:
      state.cardInstances[String(pending.installAction.payload?.cardId)]!
        .definitionId,
    drawInstallCredits: credits,
  };
  delete state.pendingRunnerDrawInstall;
}

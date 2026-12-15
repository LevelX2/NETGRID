import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";

export function queueRunnerHardwareInstallBundle(
  state: GameState,
  action: LegalAction,
  sourceCardId: CardInstanceId,
  limit: number,
  singleInstallDiscount: number,
): void {
  if (
    state.pendingRunnerDrawInstall ||
    state.pendingChoice ||
    state.run ||
    state.activeSide !== "runner" ||
    state.turnSerial === undefined ||
    !Number.isSafeInteger(limit) ||
    limit <= 0 ||
    !Number.isSafeInteger(singleInstallDiscount) ||
    singleInstallDiscount <= 0
  )
    throw Error("runner_hardware_install_bundle_window_invalid");
  state.pendingRunnerDrawInstall = {
    sourceCardId,
    sourceDefinitionId: state.cardInstances[sourceCardId]!.definitionId,
    originActionId: action.actionId,
    turnSerial: state.turnSerial,
    stage: "drawing",
    drawnCount: 0,
    hardwareBundle: { remaining: limit, discountAvailable: true },
  };
}

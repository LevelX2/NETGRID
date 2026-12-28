import {
  isValidDrawInstallReceipt,
  readPublicChroniclePart,
  type GameState,
  type LegalAction,
  type PublicEventPayload,
} from "@netgrid/shared";

/** The canonical draw/install facts remain in their existing payload fields. */
export function publicRunnerDrawInstallContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "chronicleParts"> {
  const payload = action.payload;
  const cursor = action.drawInstallChronicle;
  if (cursor === undefined) return {};
  if (!payload) throw Error("public_draw_install_receipt_missing");
  const { originStateVersion, startId, step, lastReportedStateVersion } = cursor;
  const phase = payload.drawInstallStatus;
  const part = readPublicChroniclePart({
    originStateVersion, startId, step,
    owner: "runner",
    sourceDefinitionId: payload.drawInstallSourceDefinitionId,
    status: phase === "installed" ? "completed" : phase === "declined" ? "declined" : "open",
    receipt: { kind: "drawInstall" },
  });
  const bound = [before.pendingRunnerDrawInstall, state.pendingRunnerDrawInstall].some(pending =>
    pending !== undefined && pending.chronicle !== undefined &&
    pending.chronicle.originStateVersion === originStateVersion &&
    pending.chronicle.startId === startId &&
    pending.sourceDefinitionId === payload.drawInstallSourceDefinitionId);
  if (!part || !bound || lastReportedStateVersion !== state.stateVersion ||
      !isValidDrawInstallReceipt(payload))
    throw Error("public_draw_install_receipt_invalid");
  return { chronicleParts: [part] };
}

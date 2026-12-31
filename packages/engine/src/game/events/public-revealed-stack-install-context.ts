import { CHRONICLE_DYNAMIC_START_BASE, readPublicChroniclePart, type GameState, type LegalAction, type PublicChroniclePart } from "@netgrid/shared";

/** This native marker is emitted only by the actual transition owner. The existing
 * public event carries its price, movement and protection facts unchanged. */
export function publicRevealedStackInstallPart(state: GameState, action: LegalAction): PublicChroniclePart | undefined {
  const report = action.revealedStackInstallChronicle;
  if (!report) return;
  const { cursor, sourceDefinitionId, phase } = report;
  const { originStateVersion, startId, step } = cursor;
  const part = readPublicChroniclePart({ originStateVersion, startId, step,
    sourceDefinitionId, owner: "runner", status: phase === "installed" || phase === "empty" ? "completed" : "open",
    receipt: { kind: "revealedStackInstall", phase } });
  if (!part || startId < CHRONICLE_DYNAMIC_START_BASE || cursor.lastReportedStateVersion !== state.stateVersion ||
      originStateVersion + step !== state.stateVersion || (phase === "opened" ? step !== 0 : step === 0))
    throw Error("public_revealed_stack_install_chronicle_invalid");
  return part;
}

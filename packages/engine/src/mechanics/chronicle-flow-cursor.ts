import type { CardDefinitionId, ExposureReceiptPhase, ExposureTarget, FreeMaintenanceReceiptPhase, ChronicleFlowCursor, CompletionDrawPhase, CompletionDrawProfile, GameState, LegalAction } from "@netgrid/shared";

/** Source owners reserve their public slot when their continuation is created. */
export function createChronicleFlowCursor(
  state: Pick<GameState, "stateVersion">,
  startId: number,
): ChronicleFlowCursor {
  return { originStateVersion: state.stateVersion + 1, startId, step: 0 };
}

/** All optional draw owners publish through the same receipt channel. */
export function reportCompletionDraw(
  state: GameState, action: LegalAction, cursor: ChronicleFlowCursor | undefined,
  profile: CompletionDrawProfile, phase: CompletionDrawPhase,
): void {
  if (!cursor) throw Error("completion_draw_chronicle_missing");
  const reports = action.completionDrawChronicle ??= {};
  (reports[profile] ??= {})[phase] = reportChronicleFlowCursor(state, cursor);
}

/** A second report in the same transition updates its existing public receipt. */
export function reportChronicleFlowCursor(
  state: Pick<GameState, "stateVersion">,
  cursor: ChronicleFlowCursor,
): ChronicleFlowCursor {
  const version = state.stateVersion + 1;
  if (cursor.lastReportedStateVersion === undefined) {
    if (version !== cursor.originStateVersion)
      throw Error("chronicle_flow_opening_not_reported");
  } else if (cursor.lastReportedStateVersion !== version) {
    if (version < cursor.lastReportedStateVersion)
      throw Error("chronicle_flow_report_version_invalid");
    cursor.step++;
  }
  cursor.lastReportedStateVersion = version;
  return { ...cursor };
}

export function reportExposure(
  state: GameState, action: LegalAction, cursor: ChronicleFlowCursor,
  sourceDefinitionId: CardDefinitionId, phase: ExposureReceiptPhase, targets?: ExposureTarget[], breach?: NonNullable<LegalAction["exposureChronicle"]>["breach"], scopeReceipt?: NonNullable<LegalAction["exposureChronicle"]>["scopeReceipt"],
): void {
  action.exposureChronicle = { cursor: reportChronicleFlowCursor(state, cursor), sourceDefinitionId, phase, ...(targets !== undefined && { targets }), ...(breach !== undefined && {breach}), ...(scopeReceipt !== undefined && {scopeReceipt}) };
}

export function reportFreeMaintenance(
  state: GameState, action: LegalAction, cursor: ChronicleFlowCursor | undefined,
  sourceDefinitionId: CardDefinitionId, phase: FreeMaintenanceReceiptPhase, effectIds: number[] = [],
): void {
  if (!cursor) throw Error("free_maintenance_chronicle_missing");
  const prior = action.freeMaintenanceChronicle;
  if (prior && (prior.cursor.originStateVersion !== cursor.originStateVersion ||
    prior.cursor.startId !== cursor.startId || prior.sourceDefinitionId !== sourceDefinitionId))
    throw Error("free_maintenance_chronicle_conflict");
  action.freeMaintenanceChronicle = {
    cursor: reportChronicleFlowCursor(state, cursor), sourceDefinitionId, phase,
    effectIds: [...(prior?.effectIds ?? []), ...effectIds],
  };
}

import type { ChronicleFlowCursor, GameState } from "@netgrid/shared";

/** Source owners reserve their public slot when their continuation is created. */
export function createChronicleFlowCursor(
  state: Pick<GameState, "stateVersion">,
  startId: number,
): ChronicleFlowCursor {
  return { originStateVersion: state.stateVersion + 1, startId, step: 0 };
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

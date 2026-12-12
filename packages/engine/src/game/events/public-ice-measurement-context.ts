import type { GameState, LegalAction } from "@netgrid/shared";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import {
  publicIceMeasurementChange,
  readIceMeasurementChanges,
} from "../../ability-engine/prepared-ice-encounters";

/** Explicit consumption/end results plus actual installation-loss differences. */
export function publicIceMeasurementChanges(
  before: GameState,
  after: GameState,
  action: LegalAction,
) {
  const changes = readIceMeasurementChanges(
    action.payload?.iceMeasurementChangesJson,
  );
  for (const record of before.preparedIceEncounters ?? []) {
    if (
      after.preparedIceEncounters?.some(
        (r) =>
          r.sourceCardInstanceId === record.sourceCardInstanceId &&
          r.createdAtStateVersion === record.createdAtStateVersion,
      ) ||
      changes.some(
        (change) => change.sourceCardInstanceId === record.sourceCardInstanceId,
      )
    )
      continue;
    const sourceStillInstalled = isInstalledRunnerCard(
      after,
      record.sourceCardInstanceId,
    );
    const targetStillInstalled = after.corp.servers.some((s) =>
      s.ice.includes(record.targetIceId),
    );
    changes.push(
      publicIceMeasurementChange(
        before,
        record,
        !sourceStillInstalled
          ? "source_left"
          : !targetStillInstalled
            ? "target_left"
            : "installation_ended",
      ),
    );
  }
  return changes;
}

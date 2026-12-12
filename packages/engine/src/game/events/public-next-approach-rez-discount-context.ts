import type {
  GameState,
  LegalAction,
  NextApproachRezDiscount,
} from "@netgrid/shared";
import {
  publicChange,
  readNextApproachRezDiscountChanges,
} from "../../mechanics/next-approach-rez-discount";

function sameBinding(
  a: NextApproachRezDiscount,
  b: NextApproachRezDiscount,
): boolean {
  return (
    a.runId === b.runId &&
    a.createdAtStateVersion === b.createdAtStateVersion &&
    a.sourceCardInstanceId === b.sourceCardInstanceId &&
    a.targetIceId === b.targetIceId &&
    a.serverId === b.serverId &&
    a.amount === b.amount
  );
}

/** Explicit rez/approach/run results, plus receipt loss through the zone owner.
 * The latter also covers leaving and reinstalling in a single action. */
export function publicNextApproachRezDiscountChanges(
  before: GameState,
  after: GameState,
  action: LegalAction,
) {
  const changes = readNextApproachRezDiscountChanges(
    action.payload?.nextApproachRezDiscountChangesJson,
  );
  const remaining = [...(after.run?.nextApproachRezDiscounts ?? [])];
  const terminal = changes.filter(
    (c) => c.status !== "prepared" && c.status !== "no_target",
  );
  for (const record of before.run?.nextApproachRezDiscounts ?? []) {
    const survivor = remaining.findIndex((r) => sameBinding(r, record));
    if (survivor >= 0) {
      remaining.splice(survivor, 1);
      continue;
    }
    const previousPosition = publicChange(before, record, "target_left");
    const currentPosition = publicChange(after, record, "target_left");
    const reported = terminal.findIndex(
      (change) =>
        change.sourceDefinitionId === record.sourceDefinitionId &&
        change.amount === record.amount &&
        [previousPosition, currentPosition].some(
          (position) =>
            change.serverId === position.serverId &&
            change.iceIndex === position.iceIndex,
        ),
    );
    if (reported >= 0) terminal.splice(reported, 1);
    else changes.push(previousPosition);
  }
  return changes;
}

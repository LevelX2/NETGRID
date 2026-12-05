import type { LegalAction } from "../../lib/presented-player-view";
import { cardCapabilityIdForAction } from "../../i18n/card-capability-action-translations";

export function iceCounterRepairGroupKey(action: LegalAction): string | null {
  if (
    action.side !== "corp" ||
    action.type !== "activated_card_ability" ||
    action.payload?.cardImplementationEffectKind !==
      "remove_all_counters_from_own_ice"
  )
    return null;
  const capability = cardCapabilityIdForAction(action);
  if (capability === null)
    throw new Error("ice_counter_repair_capability_missing");
  return JSON.stringify([
    action.source,
    capability,
    action.timingPoint,
    action.costs,
  ]);
}

export function iceCounterRepairTargetIds(action: LegalAction): string[] {
  const first = action.payload?.targetCardId;
  const second = action.payload?.iceCounterSecondTargetId;
  if (
    typeof first !== "string" ||
    (second !== undefined && (typeof second !== "string" || second === first))
  )
    throw new Error("ice_counter_repair_targets_missing");
  return second === undefined ? [first] : [first, second];
}

/** Representatives remain the original offers; they only open a local picker. */
export function iceCounterRepairMenuActions(
  actions: LegalAction[],
): LegalAction[] {
  const seen = new Set<string>();
  return actions.filter((action) => {
    const key = iceCounterRepairGroupKey(action);
    if (key === null) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function iceCounterRepairActionForTargets(
  actions: LegalAction[],
  targetIds: string[],
): LegalAction | undefined {
  return actions.find((action) => {
    const ids = iceCounterRepairTargetIds(action);
    return (
      ids.length === targetIds.length &&
      ids.every((id) => targetIds.includes(id))
    );
  });
}

export function canExtendIceCounterRepairTargets(
  actions: LegalAction[],
  targetIds: string[],
): boolean {
  return actions.some((action) => {
    const ids = iceCounterRepairTargetIds(action);
    return targetIds.every((id) => ids.includes(id));
  });
}

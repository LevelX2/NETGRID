import type { VisibleCard } from "@netgrid/shared";

/** Public positional counters do not reveal an ICE's identity. */
export function visibleBugPreventsRez(ice: VisibleCard): boolean {
  return ice.rezzed !== true && (ice.counters?.bug ?? 0) >= 2;
}

/** Public current-run availability, not a forecast of Corp choices next turn. */
export function visibleIceCannotRez(ice: VisibleCard): boolean {
  return (
    visibleBugPreventsRez(ice) ||
    (ice.rezzed === false && ice.temporaryTurnRezLocked === true)
  );
}

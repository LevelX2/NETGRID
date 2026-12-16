import type { VisibleCard } from "@netgrid/shared";

/** Public positional counters do not reveal an ICE's identity. */
export function visibleBugPreventsRez(ice: VisibleCard): boolean {
  return ice.rezzed !== true && (ice.counters?.bug ?? 0) >= 2;
}

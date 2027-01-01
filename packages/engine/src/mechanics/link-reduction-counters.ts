import { uniqueReplacementRule } from "../card-implementations/registry";

/** Counters stay on the Runner identity after their source has left play. */
export function linkReductionForCounters(count: number): number {
  const active = Math.max(0, Math.floor(count));
  return active === 0
    ? 0
    : active *
        uniqueReplacementRule("link_reduction_counter_upgrade").rule
          .linkReductionPerCounter;
}

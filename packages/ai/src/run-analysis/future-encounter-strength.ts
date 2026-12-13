import type { VisibleCard } from "@netgrid/shared";
import type {
  IceCardLike,
  VisibleDeflectorContext,
} from "./visible-run-analysis-contracts";
import { canVisibleBreakerBreakQuotedSubroutines } from "./visible-run-breaker-path";

/** Branch-local rig and encounter strengths. The existing path search prices
 * skipping this encounter and every eligible receiver through the last ICE. */
export function branchEncounterStrength(
  frame: VisibleDeflectorContext["futureStrengthFrame"],
  ice: IceCardLike,
  rig: VisibleCard[],
  available: VisibleCard[],
  strengths: Map<string, number>,
  choose: (key: string, alternatives: { key: string }[]) => { key: string },
) {
  if (!frame || !ice.effectiveRunQuote || !available.length) return;
  const quote = ice.effectiveRunQuote;
  if (frame.currentIceId === quote.iceInstanceId) return;
  for (const source of rig) {
    const support = source.runnerEncounterStrength;
    if (
      !support ||
      source.maintenance ||
      support.runId !== frame.runId ||
      support.stateVersion !== frame.stateVersion
    )
      continue;
    const targets = available.filter(
      (c) =>
        support.targetIds.includes(c.instanceId) &&
        strengths.has(c.instanceId) &&
        strengths.get(c.instanceId)! < quote.effectiveStrength &&
        canVisibleBreakerBreakQuotedSubroutines({
          breaker: c,
          ice,
          subroutines: quote.subroutines,
        }),
    );
    if (!targets.length) continue;
    const selection = choose(
      JSON.stringify(["safe_strength", quote.iceInstanceId, source.instanceId]),
      [{ key: "" }, ...targets.map((c) => ({ key: c.instanceId }))],
    );
    if (!selection.key) continue;
    strengths.set(
      selection.key,
      strengths.get(selection.key)! + support.amount,
    );
    // The branch owns a private rig copy, including for all recursive suffixes.
    delete source.runnerEncounterStrength;
  }
}

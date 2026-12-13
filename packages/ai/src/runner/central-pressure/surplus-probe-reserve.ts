import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import {
  breakerCardBlocksAccessReachability,
  getStructuredBreakerProfileForCard,
} from "../../breaker-ontology-consumer";
import { cardProvidesBreakerCoverage } from "../../plans/tactical-plan-breaker-cards";
import { runnerSurplusProbeHasCoveredTagPath } from "../../plans/runner-run-purpose";
import { runnerUnknownIceBuffer } from "../../run-analysis/runner-visible-economy-facts";
import type { RunnerRunTargetEvaluation } from "../../run-analysis/runner-run-target-types";
import { pureSingleUseBreaker } from "../../run-analysis/single-use-stop";

// Only the surplus above the existing economy goal is negotiable. Occupied
// remotes may score before the next Runner turn. A missing quote, incomplete
// rig or unknown deadline gives no evidence for reducing that surplus.
export function runnerSurplusProbeReserve(
  input: AiDecisionInput,
  targets: readonly RunnerRunTargetEvaluation[],
  goal: number,
): number {
  const ordinary = goal + 3;
  const remotes = input.playerView.servers.filter(
    (s) => isRemoteServerId(s.id) && (s.root.length || s.ice.length),
  );
  if (!remotes.length || remotes.some((s) => s.root.length)) return ordinary;

  const rig = (input.playerView.own.rig ?? []).filter(
    (c) =>
      c.known &&
      c.type === "program" &&
      c.rezzed &&
      !c.maintenance &&
      !pureSingleUseBreaker(c) &&
      !breakerCardBlocksAccessReachability(c.definitionId) &&
      !getStructuredBreakerProfileForCard(c.definitionId)?.configurableCoverage,
  );
  for (const role of [
    "breaker_wall",
    "breaker_code_gate",
    "breaker_sentry",
  ] as const) {
    if (!rig.some((c) => cardProvidesBreakerCoverage(c, role))) return ordinary;
  }

  // Stress exactly one repair after the unknown central encounter. A
  // printed click for maintenance also displaces a basic credit action.
  let repair = 0;
  for (const card of rig) {
    if (card.definitionId === undefined) return ordinary;
    const engine = planningCardByDefinitionId(card.definitionId)?.engine;
    const cost = engine?.maintenance?.repair;
    if (
      !cost ||
      !engine.icebreakerAbilities?.some((a) => a.kind === "break_subroutine")
    )
      continue;
    if (cost.actions > 3) return ordinary;
    repair = Math.max(repair, cost.credits + cost.actions);
  }

  let contest = 0;
  for (const server of remotes) {
    // The basic target already prices the Corp's visible encounter responses.
    const remote = targets.find(
      (t) =>
        t.targetServerId === server.id &&
        t.accessServerId === server.id &&
        t.runActionProjection.sourceKind === "basic_action",
    );
    const quote = remote?.routeQuote;
    if (
      !remote ||
      !quote ||
      remote.pathPassability !== "reachable" ||
      quote.reachability === "no_access" ||
      quote.fundingGap ||
      quote.conditionalReasons.some((r) => r !== "unknown_ice_on_route") ||
      quote.conditionalRiskReasons?.length ||
      (quote.effects.length && !runnerSurplusProbeHasCoveredTagPath(remote)) ||
      remote.futureClicksLost ||
      quote.preRunPreparation?.clicks ||
      remote.iceDeflection ||
      remote.runStartRedirects?.length
    )
      return ordinary;
    contest = Math.max(
      contest,
      quote.knownCost + runnerUnknownIceBuffer(quote.unknownIceCount),
    );
  }

  // Three basic credits before a fourth-click response offset the three
  // credits exposed on the central probe. Never spend the economy floor.
  return Math.max(goal, contest + repair);
}

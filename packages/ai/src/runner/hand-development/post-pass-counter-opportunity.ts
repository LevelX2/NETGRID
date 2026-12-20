import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { currentPostPassCounterPreparation } from "../../actions/post-pass-counter-preparation";
import { getStructuredBreakerProfileForCard } from "../../breaker-ontology-consumer";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { visibleRunnerPathTraceContext } from "../../run-analysis/trace-rules-profile-planning";

/** Conditional single-encounter inventory value; no future run or income is claimed. */
export function postPassCounterOpportunity(
  input: AiDecisionInput,
  source: VisibleCard,
  consumers: readonly VisibleCard[],
  installCost: number,
  minimumCreditFloor: number,
) {
  const q = currentPostPassCounterPreparation(input, source.instanceId);
  if (!q) return;
  const cash =
    input.playerView.own.credits - installCost - q.price - minimumCreditFloor;
  if (cash < 0) return;
  for (const target of q.targets) {
    const server = input.playerView.servers.find(
      (s) => s.id === target.serverId,
    )!;
    const before = server.ice.find((c) => c.instanceId === target.targetIceId)!;
    if (!before.effectiveRunQuote?.subroutines.length) continue;
    for (const consumer of consumers.filter(
      (c) => c.rezzed && !c.maintenance,
    )) {
      const bindingRig = input.playerView.own.rig ?? [];
      const rig = bindingRig.filter(
        (c) =>
          c.instanceId === consumer.instanceId ||
          !getStructuredBreakerProfileForCard(c.definitionId)?.coverage?.length,
      );
      const cost = (ice: VisibleCard) => {
        const path = assessKnownRezzedIcePath(
          [ice],
          rig,
          runnerRunPathCreditBudgetWithVisiblePools(cash, rig),
          visibleInstalledRoot(server),
          input.playerView.opponent.credits,
          {
            ...visibleRunnerPathTraceContext(input),
            conditionalStrengthBindingRig: bindingRig,
          },
        );
        if (
          !path.canReachAccess ||
          path.blocked ||
          path.conditionalAccessReasons?.length ||
          path.conditionalRiskReasons?.length ||
          path.postEncounterBreakerBranches?.length ||
          path.unavoidableVisibleIceHazardCount ||
          (path.futureClicksLost ?? 0) > 0
        )
          return;
        return cash - path.creditsAfterPath;
      };
      const beforeCost = cost(before),
        afterCost = cost(target.after);
      if (
        beforeCost !== undefined &&
        afterCost !== undefined &&
        beforeCost > afterCost
      )
        return {
          serverId: server.id,
          consumerId: consumer.instanceId,
          activationCost: q.price,
          targetIceId: target.targetIceId,
          conditionalSaving: beforeCost - afterCost,
        };
    }
  }
}

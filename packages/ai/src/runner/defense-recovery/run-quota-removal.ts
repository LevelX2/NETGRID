import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

export function runnerRunQuotaRemovalValues(
  input: AiDecisionInput,
): Record<string, number> {
  const own = input.playerView.own;
  const quota = own.runnerRunQuota;
  // Do not burn a program needlessly: bind the exact last-action
  // survival conversion only when no ordinary hand-buffer/run route is offered.
  if (
    input.side !== "runner" ||
    input.playerView.activeSide !== "runner" ||
    input.playerView.timingPoint !== "runner_action.main" ||
    own.clicks !== 1 ||
    own.gripOrHq.length !== 0 ||
    !quota ||
    quota.markers - quota.runsThisTurn !== 1 ||
    input.legalActions.some(
      (a) => a.type === "draw_card" || a.type === "start_run",
    )
  )
    return {};
  const rule = planningCardByDefinitionId(quota.sourceDefinitionId)?.engine
    .corpUtility;
  if (rule?.kind !== "grant_runner_run_quota") return {};
  return Object.fromEntries(
    input.legalActions.flatMap((a) => {
      const p = a.payload;
      if (
        a.type !== "trigger_ability" ||
        !actionMatchesCurrentDecision(input, a) ||
        p?.runnerAbility !== "remove_runner_run_quota" ||
        p.runnerRunQuotaSourceDefinitionId !== quota.sourceDefinitionId ||
        p.runnerRunQuotaMarkers !== quota.markers ||
        p.runnerRunQuotaRuns !== quota.runsThisTurn ||
        a.costs.length !== 1 ||
        a.costs[0]?.clicks !== rule.removalClickCost
      )
        return [];
      const target = own.rig?.find(
        (c) =>
          c.known &&
          c.controller === "runner" &&
          c.type === "program" &&
          c.instanceId === a.source &&
          c.definitionId === p.runnerRunQuotaProgramDefinitionId,
      );
      if (!target) return [];
      const cost = target.installCost ?? 0;
      const counters = Object.values(target.counters ?? {}).reduce(
        (sum, count) => sum + Math.max(count, 0),
        0,
      );
      return [[a.actionId, 410 - Math.min(100, cost * 8 + counters * 12)]];
    }),
  );
}

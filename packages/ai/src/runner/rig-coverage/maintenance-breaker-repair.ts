import type { AiDecisionInput } from "@netgrid/shared";
import { currentRunnerBreakerRepairFacts } from "../../actions/maintenance-breaker-repair-facts";
import {
  runnerRolesCoverCoverageGap,
  type RunnerCoverageGapSignal,
} from "../../plans/runner-coverage-contracts";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { visibleRunnerPathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import { technicalIdCompare } from "../../runtime/runtime-identifiers";

/** The existing Coverage owner can prepare an installed answer by repairing
 * it. A current, cheaper complete known route replaces unnecessary acquisition;
 * this does not promote an unbound generic repair to a new priority class. */
export function bindRunnerCoverageRepairPreparations<
  T extends { coverageGaps: RunnerCoverageGapSignal[] },
>(input: AiDecisionInput, domain: T): T {
  const repairs = input.legalActions.flatMap((action) => {
    const q = currentRunnerBreakerRepairFacts(input, action);
    return q ? [{ action, q }] : [];
  });
  if (!repairs.length) return domain;
  return {
    ...domain,
    coverageGaps: domain.coverageGaps.map((gap) => {
      if (gap.needKind !== undefined && gap.needKind !== "missing_coverage")
        return gap;
      const choices = repairs
        .filter(({ q }) => {
          if (
            input.playerView.own.clicks <= q.cost.clicks ||
            input.playerView.own.credits < q.cost.credits ||
            !runnerRolesCoverCoverageGap(
              rolesForDeckDoctrineCard(q.sourceDefinitionId),
              gap.requiredRole,
            ) ||
            (gap.answerInstallCost !== undefined &&
              q.cost.credits > gap.answerInstallCost)
          )
            return false;
          const { maintenance: _maintenance, ...restored } = q.source;
          const rig = (input.playerView.own.rig ?? []).map((card) =>
            card.instanceId === q.sourceCardInstanceId ? restored : card,
          );
          return input.playerView.servers.some((server) => {
            if (
              gap.targetServerId !== undefined &&
              server.id !== gap.targetServerId
            )
              return false;
            if (
              !server.ice.length ||
              server.ice.some(
                (ice) =>
                  !ice.known || ice.rezzed !== true || !ice.effectiveRunQuote,
              )
            )
              return false;
            const path = assessKnownRezzedIcePath(
              server.ice,
              rig,
              input.playerView.own.credits - q.cost.credits,
              server.root,
              input.playerView.opponent.credits,
              visibleRunnerPathTraceContext(input),
            );
            return (
              !path.blocked &&
              !path.conditionalAccessReasons?.length &&
              !path.conditionalRiskReasons?.length
            );
          });
        })
        .sort(
          (left, right) =>
            left.q.cost.credits - right.q.cost.credits ||
            left.q.cost.clicks - right.q.cost.clicks ||
            technicalIdCompare(left.action.actionId, right.action.actionId),
        );
      const selected = choices[0];
      return selected
        ? { ...gap, preparationActionIds: [selected.action.actionId] }
        : gap;
    }),
  };
}

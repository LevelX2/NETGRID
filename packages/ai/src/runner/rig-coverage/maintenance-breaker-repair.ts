import type { AiDecisionInput } from "@netgrid/shared";
import { currentRunnerBreakerRepairFacts } from "../../actions/maintenance-breaker-repair-facts";
import { currentMaintenanceRepairEffectFacts } from "../../actions/maintenance-repair-effect-facts";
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
    if (q)
      return [
        {
          action,
          cost: q.cost,
          restored: [q.source],
          inactiveSourceId: undefined as string | undefined,
        },
      ];
    const bundle = currentMaintenanceRepairEffectFacts(input, action);
    return bundle
      ? [
          {
            action,
            cost: bundle.cost,
            restored: bundle.targets.map((t) => t.card),
            inactiveSourceId: bundle.sourceEntersMaintenance
              ? bundle.sourceCardInstanceId
              : undefined,
          },
        ]
      : [];
  });
  if (!repairs.length) return domain;
  return {
    ...domain,
    coverageGaps: domain.coverageGaps.map((gap) => {
      if (gap.needKind !== undefined && gap.needKind !== "missing_coverage")
        return gap;
      const choices = repairs
        .filter(({ cost, restored, inactiveSourceId }) => {
          if (
            input.playerView.own.clicks <= cost.clicks ||
            input.playerView.own.credits < cost.credits ||
            !restored.some(
              (card) =>
                card.definitionId &&
                runnerRolesCoverCoverageGap(
                  rolesForDeckDoctrineCard(card.definitionId),
                  gap.requiredRole,
                ),
            ) ||
            (gap.answerInstallCost !== undefined &&
              restored.length === 1 &&
              cost.credits > gap.answerInstallCost)
          )
            return false;
          const rig = (input.playerView.own.rig ?? []).map((card) =>
            restored.some((target) => target.instanceId === card.instanceId)
              ? (() => {
                  const { maintenance: _m, ...active } = card;
                  return active;
                })()
              : card.instanceId === inactiveSourceId
                ? { ...card, maintenance: true as const }
                : card,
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
              input.playerView.own.credits - cost.credits,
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
            left.cost.credits - right.cost.credits ||
            left.cost.clicks - right.cost.clicks ||
            technicalIdCompare(left.action.actionId, right.action.actionId),
        );
      const selected = choices[0];
      return selected
        ? { ...gap, preparationActionIds: [selected.action.actionId] }
        : gap;
    }),
  };
}

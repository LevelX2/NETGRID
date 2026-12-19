import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { RunnerRunContinuationBoard } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { currentMaintenanceFundingPreparations } from "../../actions/runner-normal-maintenance-preparation-facts";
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
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";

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
          prepared: undefined as RunnerRunContinuationBoard | undefined,
        },
      ];
    const bundle = currentMaintenanceRepairEffectFacts(input, action);
    return bundle
      ? [
          {
            action,
            cost: bundle.cost,
            restored: bundle.targets.map((t) => t.card),
            prepared: undefined as RunnerRunContinuationBoard | undefined,
            inactiveSourceId: bundle.sourceEntersMaintenance
              ? bundle.sourceCardInstanceId
              : undefined,
          },
        ]
      : [];
  });
  for (const action of input.legalActions)
    for (const option of currentMaintenanceFundingPreparations(input, action) ??
      []) {
      const restored = option.prepared.own.rig?.find(
        (c) => c.instanceId === option.targetCardId,
      );
      if (
        !restored?.definitionId ||
        !planningCardByDefinitionId(
          restored.definitionId,
        )?.engine.icebreakerAbilities?.some(
          (a) => a.kind === "break_subroutine",
        )
      )
        continue;
      repairs.push({
        action,
        cost: {
          clicks: actionClickCost(action) + option.repairCost.clicks,
          credits: actionCreditCost(action) + option.repairCost.poolCredits,
        },
        restored: [restored],
        inactiveSourceId: undefined,
        prepared: option.prepared,
      });
    }
  if (!repairs.length) return domain;
  return {
    ...domain,
    coverageGaps: domain.coverageGaps.map((gap) => {
      if (gap.needKind !== undefined && gap.needKind !== "missing_coverage")
        return gap;
      const choices = repairs
        .filter(({ cost, restored, inactiveSourceId, prepared }) => {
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
          const rig = prepared
            ? prepared.own.rig!
            : (input.playerView.own.rig ?? []).map((card) =>
                restored.some((target) => target.instanceId === card.instanceId)
                  ? (() => {
                      const { maintenance: _m, ...active } = card;
                      return active;
                    })()
                  : card.instanceId === inactiveSourceId
                    ? { ...card, maintenance: true as const }
                    : card,
              );
          return (prepared ? prepared.servers : input.playerView.servers).some(
            (server) => {
              if (
                gap.targetServerId !== undefined &&
                server.id !== gap.targetServerId
              )
                return false;
              const knownIce = server.ice.filter(
                (ice) => ice.known && ice.rezzed === true,
              );
              if (
                !knownIce.length ||
                knownIce.some((ice) => !ice.effectiveRunQuote)
              )
                return false;
              const partialKnownPath = knownIce.length !== server.ice.length;
              const run = partialKnownPath
                ? input.legalActions.find(
                    (action) =>
                      action.actionId === gap.targetRunActionId &&
                      action.type === "start_run" &&
                      action.payload?.serverId === server.id &&
                      actionMatchesCurrentDecision(input, action),
                  )
                : undefined;
              if (partialKnownPath) {
                // Restore the existing parent's concrete known blocker. Unknown
                // encounters are still unknown, rather than a veto on preparing
                // the answer that the same parent would otherwise acquire.
                if (
                  gap.targetServerId !== server.id ||
                  gap.requesterModuleId !== "runner.contest_remote" ||
                  !gap.requesterPlanInstanceId ||
                  !gap.requesterNeedId ||
                  !run ||
                  input.playerView.own.clicks <
                    cost.clicks + actionClickCost(run)
                )
                  return false;
                const before = assessKnownRezzedIcePath(
                  server.ice,
                  input.playerView.own.rig ?? [],
                  Number.MAX_SAFE_INTEGER,
                  visibleInstalledRoot(server),
                  input.playerView.opponent.credits,
                  visibleRunnerPathTraceContext(input),
                );
                if (!before.blocked) return false;
              }
              const path = assessKnownRezzedIcePath(
                server.ice,
                rig,
                (prepared
                  ? prepared.own.credits
                  : input.playerView.own.credits - cost.credits) -
                  (run ? actionCreditCost(run) : 0),
                visibleInstalledRoot(server),
                prepared
                  ? prepared.corpCredits
                  : input.playerView.opponent.credits,
                visibleRunnerPathTraceContext(input, prepared),
              );
              return (
                !path.blocked &&
                (!run ||
                  input.playerView.own.clicks >=
                    cost.clicks +
                      actionClickCost(run) +
                      (path.futureClicksLost ?? 0)) &&
                !path.conditionalAccessReasons?.length &&
                !path.conditionalRiskReasons?.length
              );
            },
          );
        })
        .sort(
          (left, right) =>
            left.cost.credits - right.cost.credits ||
            left.cost.clicks - right.cost.clicks ||
            technicalIdCompare(left.action.actionId, right.action.actionId),
        );
      const selected = choices[0];
      return selected
        ? {
            ...gap,
            preparationActionIds: [selected.action.actionId],
            recoveryEvidenceCodes: [
              ...(gap.recoveryEvidenceCodes ?? []),
              "coverage_repair_restores_bound_known_path_without_certifying_unknown_ice",
            ],
          }
        : gap;
    }),
  };
}

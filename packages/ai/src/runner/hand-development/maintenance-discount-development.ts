import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { hasNormalMaintenanceDiscount } from "../../actions/maintenance-discount-profile";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { visibleRunnerPreparationIncomePerClick } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import { currentMaintenanceDiscountPreparations } from "../../actions/runner-normal-maintenance-preparation-facts";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { visibleRunnerPathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import { minimumCreditFloorForPersistentInstall } from "./runner-persistent-install-evaluation";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";

/** A permanent discount earns setup only from a currently paid useful prefix;
 * no number of speculative later maintenance cycles is credited as income. */
export function applyMaintenanceDiscountEvaluations(
  input: AiDecisionInput,
  evaluations: RunnerHandDevelopmentEvaluation[],
) {
  return evaluations.map((e) => {
    const action = input.legalActions.find(
      (a) => a.actionId === e.legalActionId,
    );
    if (!action || !hasNormalMaintenanceDiscount(e.definitionId)) return e;
    const preparations = currentMaintenanceDiscountPreparations(input, action);
    if (
      action.runnerNormalMaintenancePreparationQuote?.mode !==
      "install_discount_source"
    )
      return e;
    const setupCredits = actionCreditCost(action);
    const opportunity =
      actionClickCost(action) *
      visibleRunnerPreparationIncomePerClick(input.playerView.own.rig ?? []);
    const floor = minimumCreditFloorForPersistentInstall(input);
    const option = preparations
      ?.filter((o) => {
        if (
          o.creditsSaved <= setupCredits ||
          o.creditsSaved < setupCredits + opportunity ||
          o.clicksAfterPreparation < 1
        )
          return false;
        const rig = o.prepared.own.rig;
        if (
          !rig ||
          !o.repairTargetIds.every((id) => {
            const card = rig.find((c) => c.instanceId === id);
            const engine =
              card?.definitionId &&
              planningCardByDefinitionId(card.definitionId)?.engine;
            return (
              engine &&
              !engine.modifiers?.length &&
              engine.icebreakerAbilities?.some(
                (a) => a.kind === "break_subroutine",
              )
            );
          })
        )
          return false;
        return o.prepared.servers.some((server) => {
          if (
            !server.runnerAgendaStealCostQuote?.complete ||
            !server.ice.length ||
            server.ice.some((c) => !c.known || !c.rezzed)
          )
            return false;
          const path = (cards: typeof rig) =>
            assessKnownRezzedIcePath(
              server.ice,
              cards,
              o.prepared.own.credits,
              visibleInstalledRoot(server),
              o.prepared.corpCredits,
              visibleRunnerPathTraceContext(input, o.prepared),
            );
          const after = path(rig);
          if (
            after.blocked ||
            !after.canReachAccess ||
            after.creditsAfterPath -
              server.runnerAgendaStealCostQuote.minimumCreditCost <
              floor ||
            after.conditionalAccessReasons?.length ||
            after.conditionalRiskReasons?.length
          )
            return false;
          // Every receiver must be necessary to this same known funded path.
          return o.repairTargetIds.every((id) => {
            const without = path(
              rig.map((c) =>
                c.instanceId === id ? { ...c, maintenance: true as const } : c,
              ),
            );
            return without.blocked || !without.canReachAccess;
          });
        });
      })
      .sort(
        (a, b) =>
          b.creditsSaved - a.creditsSaved ||
          b.prepared.own.credits - a.prepared.own.credits,
      )[0];
    if (!option)
      return e.developmentRole !== "maintenance_support"
        ? e
        : {
            ...e,
            currentNeed: "none" as const,
            priority: 0,
            deferReason: "no_current_need" as const,
            evidence: [
              ...e.evidence,
              "maintenance_discount_no_funded_useful_receivers",
            ],
            ...(e.persistentInstallEvaluation
              ? {
                  persistentInstallEvaluation: {
                    ...e.persistentInstallEvaluation,
                    finalInstallFit: -900,
                  },
                }
              : {}),
          };
    const value = 80 + option.creditsSaved * 10 - setupCredits * 10;
    const { fundingNeed: _need, ...base } = e;
    return {
      ...base,
      currentNeed: "useful_now" as const,
      deferReason: "none" as const,
      priority: value,
      liquidityTiming: "none" as const,
      installPreparation: {
        kind: "normal_maintenance_discount" as const,
        actionId: action.actionId,
        receiverCardIds: option.repairTargetIds,
        priorityClass: "P4" as const,
        value,
      },
      ...(e.persistentInstallEvaluation
        ? {
            persistentInstallEvaluation: {
              ...e.persistentInstallEvaluation,
              finalInstallFit: value,
              reservePenalty: 0,
            },
          }
        : {}),
      evidence: [
        ...e.evidence,
        "maintenance_discount_bound_paid_repair_prefix",
      ],
    };
  });
}

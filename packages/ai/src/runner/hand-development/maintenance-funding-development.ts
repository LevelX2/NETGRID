import { actionCreditCost } from "../../runtime/action-cost";
import type { AiDecisionInput } from "@netgrid/shared";
import { currentMaintenanceFundingPreparations } from "../../actions/runner-normal-maintenance-preparation-facts";
import { currentPostBreakDerezRepairFacts } from "../../actions/post-break-derez-repair-facts";
import { assessPostBreakDerezInvestment } from "./post-break-derez-development";
import { assessPreparedPostBreakDerezFunction } from "./post-break-derez-development";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
} from "../../runner-run-target-evaluation";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
/** The payer prepares the same conditional function already valued by Development. */
export function applyMaintenanceFundingEvaluations(
  input: AiDecisionInput,
  evaluations: RunnerHandDevelopmentEvaluation[],
): RunnerHandDevelopmentEvaluation[] {
  let context:
    | {
        targets: ReturnType<typeof evaluateRunnerRunTargets>;
        economy: ReturnType<typeof buildRunnerEconomyPosture>;
      }
    | undefined;
  return evaluations.map((e) => {
    const action = input.legalActions.find(
      (a) => a.actionId === e.legalActionId,
    );
    if (!action?.runnerNormalMaintenancePreparationQuote) return e;
    const preparations = currentMaintenanceFundingPreparations(input, action);
    if (!preparations?.some((p) => p.derez?.complete)) return e;
    context ??= {
      targets: evaluateRunnerRunTargets({ input }),
      economy: buildRunnerEconomyPosture({ input }),
    };
    const choice = preparations
      .flatMap((option) => {
        if (!option.derez?.complete) return [];
        const investment = assessPreparedPostBreakDerezFunction(
          input,
          { ...option.derez.facts, prepared: option.prepared },
          actionCreditCost(action) +
            option.repairCost.poolCredits,
          context!.targets,
          context!.economy,
        );
        if (!investment.admitted) return [];
        const currentAlternative = input.legalActions.some((current) => {
          if (current.source !== option.targetCardId) return false;
          const facts = currentPostBreakDerezRepairFacts(input, current);
          if (!facts) return false;
          const direct = assessPostBreakDerezInvestment(
            input,
            current,
            facts.cost.credits,
            context!.targets,
            context!.economy,
          );
          return direct?.admitted && direct.value >= investment.value;
        });
        return currentAlternative ? [] : [{ option, investment }];
      })
      .sort(
        (a, b) =>
          b.investment.value - a.investment.value ||
          a.option.targetCardId.localeCompare(b.option.targetCardId),
      )[0];
    if (
      !choice ||
      (e.installPreparation &&
        e.installPreparation.value >= choice.investment.value)
    )
      return e;
    const { fundingNeed: _funding, ...base } = e;
    const value = choice.investment.value;
    return {
      ...base,
      currentNeed: "useful_now",
      deferReason: "none",
      priority: value,
      liquidityTiming: "none",
      installPreparation: {
        kind: "normal_maintenance_funding",
        actionId: action.actionId,
        receiverCardIds: choice.option.repairTargetIds,
        priorityClass: choice.investment.priorityClass,
        value,
      },
      ...(e.persistentInstallEvaluation
        ? {
            persistentInstallEvaluation: {
              ...e.persistentInstallEvaluation,
              finalInstallFit: value,
              reservePenalty: 0,
              duplicateRole: "none",
            },
          }
        : {}),
      evidence: [
        ...e.evidence,
        ...choice.investment.evidenceCodes,
        "maintenance_funding_bound_restored_function",
      ],
    };
  });
}

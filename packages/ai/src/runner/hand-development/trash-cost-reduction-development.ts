import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { visibleRunnerPreparationIncomePerClick } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import {
  currentRunnerTrashCostReductionQuote,
  onlyRunnerTrashCostReduction,
} from "../../actions/runner-trash-cost-reduction-facts";
import { assessRunnerAccessTrashImpactFromPlanningCard } from "../../access/runner-access-trash-impact";
import { minimumCreditFloorForPersistentInstall } from "./runner-persistent-install-evaluation";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";

/** Bounded conditional access investment, never current income or a promise of later access. */
export function applyTrashCostReductionEvaluations(
  input: AiDecisionInput,
  evaluations: RunnerHandDevelopmentEvaluation[],
): RunnerHandDevelopmentEvaluation[] {
  return evaluations.map((evaluation) => {
    const action = input.legalActions.find(
      (a) => a.actionId === evaluation.legalActionId,
    );
    const onlyDiscount = onlyRunnerTrashCostReduction(evaluation.definitionId);
    if (!action?.payload?.runnerTrashCostReductionQuoteJson && !onlyDiscount)
      return evaluation;
    const quote = action
      ? currentRunnerTrashCostReductionQuote(input, action)
      : undefined;
    const floor = minimumCreditFloorForPersistentInstall(input);
    const receivers = quote?.complete
      ? quote.receivers
          .filter((receiver) => {
            const card = input.playerView.servers
              .find((s) => s.id === receiver.serverId)
              ?.root.find((c) => c.instanceId === receiver.cardId)!;
            const planning = planningCardByDefinitionId(receiver.definitionId);
            return (
              planning &&
              assessRunnerAccessTrashImpactFromPlanningCard({
                planningCard: planning,
                accessed: card,
                trashCost: receiver.afterCredits,
                runnerCredits: quote.creditsAfterInstall,
                economyReserve: floor,
                minimumCreditFloor: floor,
                decisionContext: input,
              })?.recommendation === "trash"
            );
          })
          .sort(
            (a, b) =>
              b.beforeCredits -
                b.afterCredits -
                (a.beforeCredits - a.afterCredits) ||
              a.cardId.localeCompare(b.cardId),
          )
          .slice(0, 2)
      : [];
    const savings = receivers.reduce(
      (sum, receiver) => sum + receiver.beforeCredits - receiver.afterCredits,
      0,
    );
    const admitted =
      !!quote?.complete &&
      receivers.length > 0 &&
      quote.creditsAfterInstall >=
        floor +
          receivers.reduce((sum, receiver) => sum + receiver.afterCredits, 0) &&
      savings > quote.sourceCost.credits &&
      savings >=
        quote.sourceCost.credits +
          quote.sourceCost.clicks *
            visibleRunnerPreparationIncomePerClick(
              input.playerView.own.rig ?? [],
            );
    const value =
      admitted && quote?.complete
        ? 100 + (savings - quote.sourceCost.credits) * 20
        : 0;
    if (!onlyDiscount && (!admitted || value <= evaluation.priority))
      return evaluation;
    const {
      fundingNeed: _funding,
      installPreparation: _preparation,
      ...base
    } = evaluation;
    return {
      ...base,
      developmentRole: "access_payoff",
      currentNeed: admitted ? "useful_now" : "none",
      liquidityTiming: "none",
      deferReason: admitted ? "none" : "no_current_need",
      priority: value,
      ...(admitted
        ? {
            installPreparation: {
              kind: "access_trash_discount" as const,
              actionId: action!.actionId,
              receiverCardIds: receivers.map((r) => r.cardId),
              priorityClass: "P5" as const,
              value,
            },
          }
        : {}),
      ...(evaluation.persistentInstallEvaluation
        ? {
            persistentInstallEvaluation: {
              ...evaluation.persistentInstallEvaluation,
              capabilityDelta: admitted
                ? ("cost_upgrade" as const)
                : ("none" as const),
              duplicateRole: admitted
                ? ("none" as const)
                : evaluation.persistentInstallEvaluation.duplicateRole,
              marginalUtilityScore: value,
              finalInstallFit: admitted ? value : -900,
            },
          }
        : {}),
      evidence: [
        admitted
          ? "trash_discount_public_material_receivers"
          : quote && !quote.complete
            ? `trash_discount_quote_unavailable:${quote.reason}`
            : "trash_discount_no_current_material_receivers",
        ...evaluation.evidence,
      ],
    };
  });
}

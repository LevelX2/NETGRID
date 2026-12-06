import type { AiDecisionInput } from "@netgrid/shared";
import { visibleRunnerPreparationIncomePerClick } from "@netgrid/engine";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { costProfileForAction } from "../../actions/action-cost-timing";
import { runnerFundingRouteCandidateIsMaterializable } from "../../plans/runner-funding-candidates";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import { technicalIdCompare } from "../../runtime/runtime-identifiers";
import { runnerStrategicExchangeKinds } from "../../runtime/runner-strategic-exchange";

/** Preserve a currently offered profitable income threshold before buying the
 * exact held answer. This is the current preparation head of Coverage, never
 * an independent income chooser or a promised future installation action. */
export function runnerCoveragePreInstallIncome(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  gap: RunnerCoverageGapSignal,
  minimumHandBuffer: number,
): RunnerCoverageGapSignal {
  if (
    input.side !== "runner" ||
    input.playerView.timingPoint !== "runner_action.main" ||
    gap.priorityClass === "P2" ||
    gap.sameTurnRunConversion ||
    gap.preparationActionIds?.length ||
    !gap.handAnswerDefinitionId
  )
    return gap;
  const view = input.playerView;
  const floor = Math.min(view.own.gripOrHq.length, minimumHandBuffer);
  const ordinaryIncome = visibleRunnerPreparationIncomePerClick(
    view.own.rig ?? [],
  );
  const preparations: NonNullable<
    RunnerCoverageGapSignal["preInstallIncome"]
  >[] = [];
  for (const candidate of candidates) {
    if (!runnerFundingRouteCandidateIsMaterializable(candidate)) continue;
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    const income = candidate.economyProjection!;
    const cost = candidate.costProfile;
    if (
      !actionMatchesCurrentDecision(input, action) ||
      action.type !== "play_event" ||
      cost.costKnownStatus !== "known" ||
      cost.additionalCosts.length !== 0 ||
      candidate.risks.length !== 0 ||
      runnerStrategicExchangeKinds(candidate).length !== 0 ||
      !candidate.functionalEffects?.length ||
      candidate.functionalEffects.some(
        (effect) => effect.kind !== "economy" || effect.scope !== "runner",
      ) ||
      income.creditCost <= 0 ||
      income.clickCost <= 0 ||
      income.cardsDrawn !== 0 ||
      income.cardsConsumed !== 1 ||
      income.netHandDelta !== -1 ||
      income.payoutMode !== "fixed" ||
      income.netLiquidCreditGain! <= income.clickCost * ordinaryIncome ||
      view.own.credits < income.creditCost ||
      view.own.gripOrHq.length - 2 < floor
    )
      continue;
    for (const install of input.legalActions) {
      if (
        !gap.installActionIds?.includes(install.actionId) ||
        !actionMatchesCurrentDecision(input, install) ||
        install.type !== "install_card" ||
        install.payload?.runnerProgramTrashBeforeInstall === true
      )
        continue;
      const target = view.own.gripOrHq.find(
        (c) => c.instanceId === install.source,
      );
      const installCost = costProfileForAction(install);
      if (
        !target ||
        target.definitionId !== gap.handAnswerDefinitionId ||
        installCost.creditCost === undefined ||
        installCost.clickCost === undefined ||
        installCost.additionalCosts.length !== 0 ||
        income.clickCost + installCost.clickCost > view.own.clicks ||
        view.own.credits - installCost.creditCost >= income.creditCost ||
        view.own.credits + income.netLiquidCreditGain! < installCost.creditCost
      )
        continue;
      preparations.push({
        actionId: action.actionId,
        sourceCardInstanceId: action.source,
        targetCardInstanceId: target.instanceId,
        targetDefinitionId: target.definitionId,
        netLiquidCreditGain: income.netLiquidCreditGain!,
        stateVersion: view.stateVersion,
      });
    }
  }
  preparations.sort(
    (a, b) =>
      b.netLiquidCreditGain - a.netLiquidCreditGain ||
      technicalIdCompare(a.actionId, b.actionId) ||
      technicalIdCompare(a.targetCardInstanceId, b.targetCardInstanceId),
  );
  const best = preparations[0];
  return best
    ? {
        ...gap,
        preparationActionIds: [best.actionId],
        preInstallIncome: best,
        recoveryEvidenceCodes: [
          ...(gap.recoveryEvidenceCodes ?? []),
          "runner_coverage_preserves_profitable_income_before_install",
        ],
      }
    : gap;
}

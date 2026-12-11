import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { currentRunnerIncomeRepairQuote } from "../../actions/maintenance-income-repair-facts";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";

/** Compare the same unique source with a plain installation. */
export function cheaperIncomeRepairInsteadOfReplacement(
  input: AiDecisionInput,
  card: VisibleCard,
  install: LegalAction,
) {
  const definitionId = card.definitionId;
  if (
    definitionId === undefined ||
    install.type !== "install_card" ||
    install.source !== card.instanceId ||
    install.costs.some((cost) =>
      Object.keys(cost).some((key) => key !== "clicks" && key !== "credits"),
    ) ||
    install.payload?.runnerProgramTrashBeforeInstall ||
    install.payload?.hostOnCardId
  )
    return;
  const engine = planningCardByDefinitionId(definitionId)?.engine;
  const unique = engine?.unique;
  if (
    !unique ||
    unique.controller !== "runner" ||
    (unique.onlyInFormats &&
      !unique.onlyInFormats.some(
        (format) => format === input.playerView.rulesFormatId,
      )) ||
    engine?.lifecycle?.on_install?.length
  )
    return;

  const clicks = actionClickCost(install);
  const credits = actionCreditCost(install);
  return input.legalActions
    .flatMap((action) => {
      if (action.type !== "repair_card") return [];
      const quote = currentRunnerIncomeRepairQuote(input, action);
      if (
        !quote ||
        quote.targetDefinitionId !== definitionId ||
        quote.restoredIncome.creditedGain <= quote.currentIncomePerAction ||
        quote.currentCost.clicks > clicks ||
        quote.currentCost.credits > credits
      )
        return [];
      return [quote];
    })
    .sort(
      (a, b) =>
        a.currentCost.credits - b.currentCost.credits ||
        a.currentCost.clicks - b.currentCost.clicks ||
        a.actionId.localeCompare(b.actionId),
    )[0];
}

import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { AiCardHint } from "../../ai-hints";
import { corpHostedCreditBankProfile } from "../../runtime/corp-canonical-credit-facts";
import { corpRepeatableActionIncomeProfile } from "./repeatable-income-profile";
import { corpStartIncomeProfile } from "./start-income-profile";
import type { corpUnsuccessfulRunIncomeProfile } from "./unsuccessful-run-income";

// The payout terms of a source say nothing about how many payments are safe.
export function readCampaignIncome(
  input: AiDecisionInput,
  card: VisibleCard,
  hint: AiCardHint,
  runIncome: ReturnType<typeof corpUnsuccessfulRunIncomeProfile>,
  currentStart: boolean,
) {
  const bank = corpHostedCreditBankProfile(card.definitionId);
  const repeatable = corpRepeatableActionIncomeProfile(card.definitionId);
  const finitePoolCredits = bank?.poolCredits ?? 0;
  const start = corpStartIncomeProfile(input, card, currentStart);
  let automatic = Math.max(
    start?.credits ?? 0,
    bank?.payoutTiming === "start_of_corp_turn" ? bank.payoutCredits : 0,
  );
  for (const effect of hint.effects ?? []) {
    if (
      (effect.kind === "start_of_turn_economy" ||
        effect.kind === "recurring_economy") &&
      effect.timing === "start_of_turn" &&
      typeof effect.amount === "number" &&
      effect.amount > automatic
    )
      automatic = effect.amount;
  }
  if (finitePoolCredits <= 0 && automatic <= 0 && !repeatable && !runIncome)
    return;

  const common = {
    finitePoolCredits,
    ...(start?.currentStartPayoutCredits !== undefined
      ? { currentStartPayoutCredits: start.currentStartPayoutCredits }
      : {}),
  };
  if (runIncome)
    return {
      ...common,
      cadence: "unsuccessful_run" as const,
      payoutCreditsPerExecution: runIncome.credits,
      payoutActionCost: 0,
    };
  if (bank?.payoutTiming !== "start_of_corp_turn") {
    if (bank && finitePoolCredits > 0)
      return {
        ...common,
        cadence: "finite_pool" as const,
        payoutCreditsPerExecution: bank.payoutCredits,
        payoutActionCost: bank.payoutActionCost,
      };
    if (repeatable)
      return {
        ...common,
        cadence: "repeatable_action_income" as const,
        payoutCreditsPerExecution: repeatable.credits,
        payoutActionCost: repeatable.actions,
      };
  }
  return {
    ...common,
    cadence: "automatic_start_of_turn" as const,
    ...(start && { startCondition: start.condition }),
    ...(start?.condition === "no_success_last_runner_turn" && {
      conditionalCredits: start.conditionalCredits,
    }),
    payoutCreditsPerExecution: automatic,
    payoutActionCost: 0,
  };
}

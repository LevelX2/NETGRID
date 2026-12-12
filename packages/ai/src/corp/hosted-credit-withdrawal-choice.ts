import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../runtime/plan-bound-choice-contract";
import { hostedWithdrawalProfile } from "./economy/hosted-credit-reserve-facts";
export const HOSTED_RESERVE_CHOICE = "corp_start.hosted_credit_withdrawal";
export type ReserveWithdrawalBinding = {
  actionId: string;
  choiceId: string;
  stateVersion: number;
  sourceCardId: string;
  sourceDefinitionId: number;
  optionIds: string[];
  selectedOptionId: string;
  amount: number;
};

/** Facts and exact bindings only. Resource selection belongs to corp.economy. */
export function reserveWithdrawalFacts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== HOSTED_RESERVE_CHOICE) return;
  const action = exactCurrentChoiceAction(input, choice);
  const source = input.playerView.servers
    .flatMap((s) => s.root)
    .find((c) => c.instanceId === choice.sourceCardInstanceId);
  const profile = hostedWithdrawalProfile(source?.definitionId);
  const stored = source?.counters?.bit;
  if (
    !action ||
    !profile ||
    !source?.known ||
    !source.rezzed ||
    source.maintenance ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    !Number.isSafeInteger(stored) ||
    stored! <= 0 ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== Math.min(stored!, profile.payoutMaximum) + 1 ||
    choice.options.some(
      (o, n) => o.value !== n || o.id !== `take_${n}` || o.selectable === false,
    )
  )
    throw Error("hosted_reserve_choice_facts_invalid");
  return { choice, action, source, profile };
}

export function selectedReserveWithdrawal(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
) {
  const f = reserveWithdrawalFacts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { signal?: { reserveWithdrawal?: ReserveWithdrawalBinding } }
    | undefined;
  const binding = state?.signal?.reserveWithdrawal;
  if (
    !f ||
    executor?.moduleId !== "corp.economy" ||
    !binding ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.sourceCardId !== f.source.instanceId ||
    binding.sourceDefinitionId !== f.source.definitionId ||
    JSON.stringify(binding.optionIds) !==
      JSON.stringify(f.choice.options.map((o) => o.id)) ||
    !f.choice.options.some(
      (o) => o.id === binding.selectedOptionId && o.value === binding.amount,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind hosted withdrawal to the current Economy resource decision and exact source/options.",
    );
  return [binding.selectedOptionId];
}

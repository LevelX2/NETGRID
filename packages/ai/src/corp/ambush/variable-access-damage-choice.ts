import type {
  AiDecisionInput,
  LegalAction,
  CorpAccessDamagePaymentQuote,
} from "@netgrid/shared";
import { currentCorpAccessDamagePaymentQuote } from "../../actions/corp-access-damage-payment-facts";
import {
  exactCurrentChoiceAction,
  type PendingChoice,
} from "../../runtime/plan-bound-choice-contract";

type Decision = {
  id: string;
  cost: number;
  quote?: CorpAccessDamagePaymentQuote;
};

export function currentVariableAccessDamageOption(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
): Decision | undefined {
  const options = choice.options.filter(
    (option) => option.selectable !== false,
  );
  const paid = options.filter((option) => /^pay_[1-9]\d*$/.test(option.id));
  const origin = input.eventTail.at(-1);
  if (
    input.side !== "corp" ||
    input.playerView.side !== "corp" ||
    input.playerView.timingPoint !== "access.resolve_card" ||
    choice.side !== "corp" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.kind !== "select_option" ||
    choice.stateVersion !== input.playerView.stateVersion ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !paid.length ||
    paid.length + 1 !== options.length ||
    !options.some(
      (option) => option.id === "decline" && option.value === "decline",
    ) ||
    action.corpAccessDamagePaymentOptionQuotes?.length !== paid.length ||
    origin?.stateVersionAfter !== input.playerView.stateVersion ||
    origin.publicPayload.actionType !== "access_card" ||
    origin.publicPayload.ambushPaymentChoiceOpened !== true
  )
    return undefined;
  const unit = origin.publicPayload.ambushPaymentAmount;
  if (typeof unit !== "number" || !Number.isSafeInteger(unit) || unit <= 0)
    return undefined;
  const candidates = [];
  for (const [index, option] of paid.entries()) {
    const count = index + 1;
    const cost = option.metadata?.creditCost;
    if (
      option.id !== `pay_${count}` ||
      option.value !== count ||
      cost !== count * unit ||
      cost > input.playerView.own.credits ||
      option.metadata?.accessPaymentNoOpCertified !== false
    )
      return undefined;
    const quote = currentCorpAccessDamagePaymentQuote(
      input,
      action,
      choice,
      cost,
      option.id,
    );
    if (!quote) return undefined;
    if (!quote.complete) continue;
    const lethal = quote.outcomes.every((outcome) => outcome.visibleFlatline);
    const worstReturn =
      Math.min(
        ...quote.outcomes.map(
          (outcome) =>
            outcome.runnerCreditsSpent +
            2 *
              (outcome.runnerGripCardsLost + outcome.runnerInstalledCardsLost),
        ),
      ) - quote.durableCorpCreditsSpent;
    if (lethal || worstReturn > 0)
      candidates.push({ id: option.id, cost, quote, lethal, worstReturn });
  }
  const choiceRank = candidates.sort(
    (a, b) =>
      Number(b.lethal) - Number(a.lethal) ||
      (a.lethal && b.lethal
        ? a.cost - b.cost
        : b.worstReturn - a.worstReturn || a.cost - b.cost),
  )[0];
  return choiceRank
    ? { id: choiceRank.id, cost: choiceRank.cost, quote: choiceRank.quote }
    : { id: "decline", cost: 0 };
}

import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "../../runtime/plan-bound-choice-contract";

const source = "v120.event_modification.prevent";
const kind = "allow_meat_damage";

export function isCorpMeatDamageBuyThroughChoice(
  input: AiDecisionInput,
): boolean {
  const choice = input.playerView.pendingChoice;
  return (
    input.side === "corp" &&
    choice?.source === source &&
    choice.options.some((option) => option.metadata?.optionKind === kind)
  );
}

/** Resolve only the paid bypass of an already opened damage window. The
 * Engine supplies the legal amounts and prices, not a card identity or label. */
export function selectedCorpMeatDamageBuyThrough(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  options: PendingChoiceOptions,
): string {
  const { own, opponent } = input.playerView;
  const validCount = (n: unknown): n is number =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  const offered = options.map((option) => ({
    option,
    amount: option.metadata?.amount,
    price: option.metadata?.creditCost,
  }));
  offered.sort((a, b) => Number(a.amount) - Number(b.amount));
  const unit = offered[1]?.price;
  if (
    !isCorpMeatDamageBuyThroughChoice(input) ||
    choice !== input.playerView.pendingChoice ||
    choice.source !== source ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !validCount(own.credits) ||
    !validCount(opponent.handCount) ||
    offered.length !== choice.options.length ||
    !options.every((option) => choice.options.includes(option)) ||
    offered.length === 0 ||
    !offered.every(
      ({ option, amount, price }, index) =>
        option.metadata?.optionKind === kind &&
        option.selectable !== false &&
        validCount(amount) &&
        validCount(price) &&
        amount === index &&
        option.value === amount &&
        option.id === `damage_prevention_bypass_pay_${amount}` &&
        price <= own.credits &&
        (amount === 0
          ? price === 0
          : validCount(unit) && unit > 0 && price === amount * unit),
    )
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind Corp meat-damage buy-through to the current complete Engine amount and price offers.",
    );
  }
  // Buy the smallest offered amount exceeding the public hand count. Other
  // prevention or replacement can still intervene; this is not a guaranteed
  // flatline. Do not spend on a merely partial packet without a bound payoff.
  return (
    offered.find(({ amount }) => amount! > opponent.handCount) ?? offered[0]!
  ).option.id;
}

import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  SUCCESSFUL_RUN_HQ_OPERATION_REVIEW,
  type AiDecisionInput,
  type VisibleCard,
} from "@netgrid/shared";

export const HQ_OPERATION_REVIEW = SUCCESSFUL_RUN_HQ_OPERATION_REVIEW;

function operationDenialValue(
  input: AiDecisionInput,
  target: VisibleCard,
): number {
  if (
    target.known !== true ||
    target.type !== "operation" ||
    !target.definitionId
  )
    return 0;
  const card = planningCardByDefinitionId(target.definitionId);
  const cost = card?.engine.characteristics.playCost;
  if (
    card?.cardType !== "operation" ||
    cost?.kind !== "fixed" ||
    cost.credits > input.playerView.opponent.credits
  )
    return 0;
  let value = 0;
  for (const ability of card.engine.abilities ?? []) {
    if (ability.kind !== "on_play" || ability.condition) continue;
    let creditIncome = 0;
    let damage = 0;
    for (const effect of ability.effects) {
      if (
        effect.kind === "gain_credits" &&
        effect.per === undefined &&
        effect.recipient === "controller"
      )
        creditIncome += effect.amount;
      if (effect.kind === "damage" && typeof effect.amount === "number")
        damage += effect.amount;
    }
    value = Math.max(
      value,
      Math.max(0, creditIncome - cost.credits) +
        damage * (input.playerView.own.gripOrHq.length <= damage ? 5 : 2),
    );
  }
  return value;
}

export function selectHqOperationReview(input: AiDecisionInput): string[] {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    choice?.source !== HQ_OPERATION_REVIEW ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.kind !== "select_cards" ||
    choice.minSelections !== 0 ||
    input.playerView.run?.attackedServerId !== "hq"
  )
    return [];
  return choice.options
    .flatMap((option) => {
      if (
        option.selectable === false ||
        !option.card ||
        option.metadata?.creditCost !== 1
      )
        return [];
      const value = operationDenialValue(input, option.card);
      return value >= 3 ? [{ id: option.id, value }] : [];
    })
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id))
    .slice(0, choice.maxSelections)
    .map((e) => e.id);
}

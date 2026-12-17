import {
  AUTOMATIC_TAG_AVOIDANCE_CHOICE,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { corpVisibleMeatDamagePayoff } from "../simulation/corp-tag-punish-visible-payoff";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "./plan-bound-choice-contract";

export function selectedAutomaticTagAvoidanceCounterpayment(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  options: PendingChoiceOptions,
): string {
  const zero = options.find(
    (option) =>
      option.metadata?.amount === 0 && option.metadata.creditCost === 0,
  );
  if (
    input.side !== "corp" ||
    choice.source !== AUTOMATIC_TAG_AVOIDANCE_CHOICE ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !zero
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the tag buy-through to the current affordable Corp offers.",
    );
  const positive = options
    .filter(
      (o) =>
        o.metadata?.optionKind === "buy_through_tag_avoidance" &&
        Number(o.metadata.amount) > 0 &&
        Number(o.metadata.creditCost) <= input.playerView.own.credits,
    )
    .sort(
      (a, b) => Number(a.metadata?.creditCost) - Number(b.metadata?.creditCost),
    );
  if (!positive.length || input.playerView.opponent.tags > 0) return zero.id;
  const payoff = corpVisibleMeatDamagePayoff(input);
  const hasPublicResource = input.playerView.opponent.rig?.some(
    (card) => card.known && card.type === "resource",
  );
  const minimumReserve = payoff
    ? 4
    : hasPublicResource && input.playerView.activeSide === "corp"
      ? 2
      : Infinity;
  const buy = positive.find(
    (option) =>
      input.playerView.own.credits - Number(option.metadata?.creditCost) >=
      minimumReserve,
  );
  // One new tag unlocks the usual tag punishment. Do not spend on redundant
  // tags when no owned follow-up uses them, or when payment consumes its reserve.
  return buy?.id ?? zero.id;
}

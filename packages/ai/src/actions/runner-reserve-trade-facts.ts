import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { runnerReserveTradeProfile } from "../runner-canonical-hint-semantics";
import { exactCurrentChoiceAction } from "../runtime/plan-bound-choice-contract";

export function currentRunnerReserveTradePreparation(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (
    action.payload?.cardImplementationEffectKind !==
    "prepare_next_turn_reserve_trade"
  )
    return;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source,
  );
  const target = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === action.payload?.targetCardId,
  );
  const profile = runnerReserveTradeProfile(
    source?.definitionId
      ? AI_HINTS_BY_CARD.get(source.definitionId)
      : undefined,
  );
  if (
    input.side !== "runner" ||
    !source?.known ||
    !target?.known ||
    !profile ||
    !profile.target.some((t) => t === target.type) ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0) !== profile.actions ||
    action.payload.reserveTradeSaleCredits !== profile.saleCredits ||
    action.payload.reserveTradeInstallDiscount !== profile.installDiscount
  )
    throw Error("reserve_trade_preparation_unbound");
  return { source, target, profile };
}

export function currentRunnerReserveTradeSelection(
  input: AiDecisionInput,
  action: LegalAction,
  optionIds?: readonly string[],
) {
  const choice = input.playerView.pendingChoice;
  if (
    choice?.source !== "runner_start.reserve_trade" ||
    optionIds === undefined
  )
    return;
  if (
    input.side !== "runner" ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId ||
    optionIds?.length !== 1
  )
    throw Error("reserve_trade_selection_unbound");
  const option = choice.options.find((o) => o.id === optionIds[0]);
  if (
    !option?.card?.known ||
    option.card.programReserve?.sourceCardId !== choice.sourceCardInstanceId
  )
    throw Error("reserve_trade_selection_target_missing");
  const kind = option.metadata?.optionKind;
  const poolCost =
    kind === "install" ? option.metadata?.installPoolCreditCost : 0;
  const gain = kind === "sell" ? option.metadata?.creditAmount : 0;
  if (
    !["sell", "install", "return"].includes(kind ?? "") ||
    !Number.isSafeInteger(poolCost) ||
    poolCost! < 0 ||
    !Number.isSafeInteger(gain) ||
    gain! < 0
  )
    throw Error("reserve_trade_selection_payment_missing");
  return { option, kind, poolCost: poolCost!, gain: gain! };
}

import { actionClickCost } from "../runtime/action-cost";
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
  const profile = runnerReserveTradeProfile(
    source?.definitionId
      ? AI_HINTS_BY_CARD.get(source.definitionId)
      : undefined,
  );
  const targets =
    profile?.fromZone === "heap"
      ? input.playerView.own.heapOrArchives
      : input.playerView.own.gripOrHq;
  const target = targets.find(
    (c) => c.instanceId === action.payload?.targetCardId,
  );
  const material = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === action.payload?.secondTargetCardId,
  );
  if (
    input.side !== "runner" ||
    !source?.known ||
    !target?.known ||
    !profile ||
    !profile.target.some((t) => t === target.type) ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    actionClickCost(action) !== profile.actions ||
    action.payload.reserveTradeFromZone !== profile.fromZone ||
    action.payload.reserveTradeDecline !== profile.decline ||
    action.payload.reserveTradeSaleCredits !==
      (profile.saleCredits === null ? undefined : profile.saleCredits) ||
    action.payload.reserveTradeInstallDiscount !== profile.installDiscount ||
    action.payload.reserveTradeTrashGripSubtype !== profile.trashGripSubtype ||
    (profile.trashGripSubtype !== undefined
      ? !material?.known ||
        material.instanceId === target.instanceId ||
        !material.subtypes?.includes(profile.trashGripSubtype) ||
        action.payload.reserveTradeMaterialDefinitionId !==
          material.definitionId
      : action.payload.secondTargetCardId !== undefined)
  )
    throw Error("reserve_trade_preparation_unbound");
  return { source, target, profile, material };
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
    optionIds.length !== 1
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
    !["sell", "install", "return", "keep"].includes(kind ?? "") ||
    !Number.isSafeInteger(poolCost) ||
    poolCost! < 0 ||
    !Number.isSafeInteger(gain) ||
    gain! < 0
  )
    throw Error("reserve_trade_selection_payment_missing");
  return { option, kind, poolCost: poolCost!, gain: gain! };
}

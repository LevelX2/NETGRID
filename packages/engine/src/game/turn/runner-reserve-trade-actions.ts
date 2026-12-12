import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import {
  activeCardReserveRule,
  cardReserveTargets,
} from "../../ability-engine/card-reserve-facts";
import { placeCardInReserve } from "../install/card-reserve-state";
import { spendClicks } from "../state/economy-mutation";
import { buildLegalAction } from "./action-builders";

export const RESERVE_TRADE_EFFECT = "prepare_next_turn_reserve_trade";

export function buildRunnerReserveTradeActions(
  state: GameState,
  sourceId: CardInstanceId,
): LegalAction[] {
  const rule = activeCardReserveRule(state, sourceId);
  if (
    !rule ||
    !("saleCredits" in rule) ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    state.pendingChoice ||
    state.runner.clicks < rule.actions
  )
    return [];
  const definitionId = state.cardInstances[sourceId]!.definitionId;
  const capability =
    engineCardByDefinitionId(definitionId)!.engine.runnerReserveTrade!;
  const abilityId = canonicalCapabilityId(
    definitionId,
    capability.capabilityKey,
  );
  return cardReserveTargets(state, sourceId).map((targetId) =>
    buildLegalAction(
      state,
      "runner",
      "activated_card_ability",
      "Ersatzteil bereitstellen",
      sourceId,
      [{ clicks: rule.actions }],
      {
        cardId: sourceId,
        targetCardId: targetId,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: capability.capabilityKey,
        cardImplementationAbilityId: abilityId,
        cardImplementationEffectKind: RESERVE_TRADE_EFFECT,
        targetCardDefinitionId: state.cardInstances[targetId]!.definitionId,
        reserveTradeSaleCredits: rule.saleCredits,
        reserveTradeInstallDiscount: rule.installDiscount,
      },
      {
        abilityRef: {
          sourceCardInstanceId: sourceId,
          sourceAbilityId: abilityId,
        },
        targetRequirements: [
          {
            id: "sparePart",
            kind: "card",
            side: "runner",
            zoneScope: ["runner.grip"],
            visibility: "known_to_actor",
            targetCardRef: targetId,
          },
        ],
      },
    ),
  );
}

export function executeRunnerReserveTrade(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.cardImplementationEffectKind !== RESERVE_TRADE_EFFECT)
    return false;
  const sourceId = action.payload.cardId,
    targetId = action.payload.targetCardId;
  if (typeof sourceId !== "string" || typeof targetId !== "string")
    throw Error("reserve_trade_action_target_missing");
  const current = buildRunnerReserveTradeActions(state, sourceId).find(
    (a) => a.actionId === action.actionId,
  );
  if (
    !current ||
    action.expiresAtStateVersion !== state.stateVersion ||
    JSON.stringify(current.payload) !== JSON.stringify(action.payload) ||
    JSON.stringify(current.costs) !== JSON.stringify(action.costs)
  )
    throw Error("reserve_trade_action_binding_invalid");
  const rule = activeCardReserveRule(state, sourceId)!;
  if (!("saleCredits" in rule)) throw Error("reserve_trade_rule_missing");
  spendClicks(state, "runner", rule.actions);
  placeCardInReserve(state, sourceId, targetId);
  action.payload = {
    ...action.payload,
    programReserveStatus: "prepared",
    programReserveSourceDefinitionId:
      state.cardInstances[sourceId]!.definitionId,
    programReserveTargetDefinitionId:
      state.cardInstances[targetId]!.definitionId,
    reserveTradeActionsPaid: rule.actions,
  };
  return true;
}

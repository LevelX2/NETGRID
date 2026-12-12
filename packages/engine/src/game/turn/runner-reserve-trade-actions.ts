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
import { definitionFor } from "../state/card-server-lookup";
import { spendClicks } from "../state/economy-mutation";
import {
  trashRunnerGripCardToHeap,
  removeFromAllZones,
} from "../state/zone-mutation";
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
  const materials: Array<CardInstanceId | undefined> =
    rule.trashGripSubtype === undefined
      ? [undefined]
      : state.runner.grip.filter((id) => {
          const c = state.cardInstances[id];
          return (
            c?.owner === "runner" &&
            c.controller === "runner" &&
            c.zone.side === "runner" &&
            c.zone.zone === "grip" &&
            definitionFor(state, id).subtypes.includes(rule.trashGripSubtype!)
          );
        });
  // Capture targets before payment. Material cannot become its own newly legal target.
  return cardReserveTargets(state, sourceId).flatMap((targetId) =>
    materials
      .filter((id) => id !== targetId)
      .map((materialId) =>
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
            ...(materialId
              ? {
                  secondTargetCardId: materialId,
                  reserveTradeMaterialDefinitionId: definitionFor(
                    state,
                    materialId,
                  ).id,
                  reserveTradeTrashGripSubtype: rule.trashGripSubtype!,
                }
              : {}),
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityKey: capability.capabilityKey,
            cardImplementationAbilityId: abilityId,
            cardImplementationEffectKind: RESERVE_TRADE_EFFECT,
            targetCardDefinitionId: state.cardInstances[targetId]!.definitionId,
            reserveTradeFromZone: rule.fromZone,
            ...(rule.saleCredits === null
              ? {}
              : { reserveTradeSaleCredits: rule.saleCredits }),
            ...(rule.retainOnDecline
              ? { reserveTradeRetainOnDecline: true }
              : {}),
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
                zoneScope: [`runner.${rule.fromZone}`],
                visibility:
                  rule.fromZone === "heap" ? "public" : "known_to_actor",
                targetCardRef: targetId,
              },
              ...(materialId
                ? [
                    {
                      id: "material",
                      kind: "card" as const,
                      side: "runner" as const,
                      zoneScope: ["runner.grip"],
                      visibility: "known_to_actor" as const,
                      targetCardRef: materialId,
                    },
                  ]
                : []),
            ],
          },
        ),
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
  const material = action.payload.secondTargetCardId;
  if (typeof material === "string")
    trashRunnerGripCardToHeap(state, material, (id) =>
      removeFromAllZones(state, id),
    );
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

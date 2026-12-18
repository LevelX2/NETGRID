import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import {
  activeCardReserveRule,
  cardReserveBinding,
} from "../../ability-engine/card-reserve-facts";

export const RESERVE_TRADE_CHOICE = "runner_start.reserve_trade";

export function reserveTradeDueTargetIds(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const rule = activeCardReserveRule(state, sourceId);
  if (!rule || !("saleCredits" in rule) || state.activeSide !== "runner")
    return [];
  return (state.specialZones?.setAside ?? []).filter((id) => {
    const b = cardReserveBinding(state, id);
    return (
      b?.sourceCardId === sourceId && b.preparedTurnSerial < state.turnSerial!
    );
  });
}

export function reserveTradeDueTarget(
  state: GameState,
  sourceId: CardInstanceId,
) {
  return reserveTradeDueTargetIds(state, sourceId)[0];
}

export function reserveTradeBinding(state: GameState) {
  const pending = state.pendingRunnerReserveTrade;
  const source = pending && state.cardInstances[pending.sourceCardId];
  const rule = source && activeCardReserveRule(state, source.instanceId);
  if (
    !pending ||
    !source ||
    source.definitionId !== pending.sourceDefinitionId ||
    !rule ||
    !("saleCredits" in rule) ||
    pending.turnSerial !== state.turnSerial
  )
    throw Error("reserve_trade_source_binding_invalid");
  if (pending.stage !== "complete") {
    const target = state.cardInstances[pending.targetCardId];
    const b = cardReserveBinding(state, pending.targetCardId);
    if (
      !target ||
      target.definitionId !== pending.targetDefinitionId ||
      b?.sourceCardId !== pending.sourceCardId ||
      b.preparedTurnSerial !== pending.preparedTurnSerial ||
      b.preparedTurnSerial >= state.turnSerial!
    )
      throw Error("reserve_trade_target_binding_invalid");
  }
  return { pending, source, rule };
}

export function reserveTradeInstallReady(
  state: GameState,
  targetId: CardInstanceId,
): boolean {
  const p = state.pendingRunnerReserveTrade;
  if (!p || p.targetCardId !== targetId || p.stage === "complete") return false;
  reserveTradeBinding(state);
  return true;
}

export function reserveTradeInstallPayload(
  state: GameState,
  targetId: CardInstanceId,
) {
  if (!reserveTradeInstallReady(state, targetId))
    throw Error("reserve_trade_install_not_ready");
  const { pending, rule } = reserveTradeBinding(state);
  return {
    programReserveSourceId: pending.sourceCardId,
    programReserveSourceDefinitionId: pending.sourceDefinitionId,
    programReservePreparedTurnSerial: pending.preparedTurnSerial,
    programReserveInstallDiscount: rule.installDiscount,
    reserveTradeOriginActionId: pending.originActionId,
  };
}

export function isGrantedReserveTradeInstall(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.reserveTradeOriginActionId === undefined) return false;
  const p = state.pendingRunnerReserveTrade;
  if (
    !p ||
    p.stage !== "installing" ||
    !p.installAction ||
    action.payload.reserveTradeOriginActionId !== p.originActionId ||
    action.payload.cardId !== p.targetCardId ||
    action.side !== "runner" ||
    (action.type === "install_card" &&
      action.actionId !== p.installAction.actionId)
  )
    throw Error("reserve_trade_paid_route_unbound");
  // A paid MU continuation may already have consumed the reserve binding.
  if (action.payload.runnerProgramTrashBeforeInstallCostsPrepaid !== true)
    reserveTradeBinding(state);
  return true;
}

export function finishReserveTradeInstall(
  state: GameState,
  action: LegalAction,
) {
  const p = state.pendingRunnerReserveTrade;
  if (
    !p ||
    p.stage !== "installing" ||
    typeof action.payload?.installCostPaid !== "number"
  )
    throw Error("reserve_trade_completion_unbound");
  action.payload = {
    ...action.payload,
    programReserveStatus: "installed",
    programReserveSourceDefinitionId: p.sourceDefinitionId,
    programReserveTargetDefinitionId: p.targetDefinitionId,
  };
  p.stage = "complete";
}

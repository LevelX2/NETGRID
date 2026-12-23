import { DEMO_DECKS, type GameState, isChoiceSourceOf } from "@netgrid/shared";
import {
  apply,
  applyChoices,
  createMechanicFixtureGameAfterSetup,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";
export { apply, applyChoice, applyChoices } from "./mechanic-smoke-fixtures";
export function reserveTradeFixture(
  targetDefinitionId = 351,
  extras: Array<{ id: number; quantity: number }> = [],
) {
  const quantities = new Map<number, number>();
  for (const c of [
    { id: 1238, quantity: 2 },
    { id: targetDefinitionId, quantity: 1 },
    { id: 595, quantity: 16 },
    ...extras,
  ])
    quantities.set(c.id, (quantities.get(c.id) ?? 0) + c.quantity);
  const state = toRunnerTurn(
    createMechanicFixtureGameAfterSetup({
      seed: "reserve-trade",
      corpDeck: DEMO_DECKS.demo_corp_001,
      runnerDeck: {
        id: "reserve-trade",
        name: "Reserve trade",
        side: "runner",
        identity: 587,
        cards: [...quantities].map(([id, quantity]) => ({ id, quantity })),
      },
    }),
  );
  state.runner.credits = 20;
  const source = moveRunnerCardToGrip(state, 1238),
    target = moveRunnerCardToGrip(state, targetDefinitionId);
  return { state, source, target };
}
export function installMarket(state: GameState, source: string) {
  return apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === source,
  );
}
export function prepareTrade(state: GameState, source: string, target: string) {
  return apply(
    state,
    "runner",
    (a) =>
      a.payload?.cardImplementationEffectKind ===
        "prepare_next_turn_reserve_trade" &&
      a.source === source &&
      a.payload?.targetCardId === target,
  );
}
export function nextTradeTurn(state: GameState) {
  const oldSerial = state.turnSerial;
  let next = apply(state, "runner", (a) => a.type === "end_turn");
  for (let n = 0; n < 40; n++) {
    if (
      next.pendingChoice?.source === "runner_start.reserve_trade" ||
      isChoiceSourceOf(next.pendingChoice?.source, "runner_start.order") ||
      (next.activeSide === "runner" &&
        next.turnSerial !== oldSerial &&
        next.phase === "runner_action_phase")
    )
      return next;
    if (next.pendingChoice)
      next = applyChoices(
        next,
        next.pendingChoice.side,
        next.pendingChoice.options
          .filter((o) => o.selectable !== false)
          .slice(0, next.pendingChoice.minSelections)
          .map((o) => o.id),
      );
    else
      next = apply(
        next,
        next.activeSide,
        (a) => a.type === "mandatory_draw" || a.type === "end_turn",
      );
  }
  throw Error("reserve_trade_fixture_turn_failed");
}
export function preparedTrade(
  targetDefinitionId = 351,
  extras: Array<{ id: number; quantity: number }> = [],
) {
  const f = reserveTradeFixture(targetDefinitionId, extras);
  return {
    ...f,
    state: prepareTrade(installMarket(f.state, f.source), f.source, f.target),
  };
}

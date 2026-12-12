import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  createMechanicFixtureGameAfterSetup,
  moveRunnerCardToGrip,
  toRunnerTurn,
  apply,
} from "./mechanic-smoke-fixtures";
import { removeFromAllZones } from "../game/state/zone-mutation";
import { moveDistinctRunnerCardToGrip } from "./spare-part-memory-fixture";
export { apply, applyChoice, applyChoices } from "./mechanic-smoke-fixtures";
export { nextTradeTurn } from "./reserve-trade-fixture";

export function reserveWorkshopFixture(
  targetDefinitionId = 668,
  extras: Array<{ id: number; quantity: number }> = [],
) {
  const quantities = new Map<number, number>();
  for (const c of [
    { id: 1242, quantity: 2 },
    { id: 346, quantity: 2 },
    { id: targetDefinitionId, quantity: 1 },
    { id: 595, quantity: 16 },
    ...extras,
  ])
    quantities.set(c.id, (quantities.get(c.id) ?? 0) + c.quantity);
  const state = toRunnerTurn(
    createMechanicFixtureGameAfterSetup({
      seed: "reserve-workshop",
      corpDeck: DEMO_DECKS.demo_corp_001,
      runnerDeck: {
        id: "reserve-workshop",
        name: "Workshop",
        side: "runner",
        identity: 587,
        cards: [...quantities].map(([id, quantity]) => ({ id, quantity })),
      },
    }),
  );
  // Controlled initial hand, before any native source installation.
  for (const id of [...state.runner.grip]) {
    removeFromAllZones(state, id);
    state.runner.stack.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    });
  }
  state.runner.credits = 20;
  const source = moveRunnerCardToGrip(state, 1242);
  const material = moveRunnerCardToGrip(state, 346);
  const target = moveDistinctRunnerCardToGrip(state, targetDefinitionId, [
    material,
  ]);
  removeFromAllZones(state, target);
  state.runner.heap.push(target);
  Object.assign(state.cardInstances[target]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "runner", zone: "heap" },
  });
  return { state, source, material, target };
}
export function installWorkshop(state: GameState, source: string) {
  return apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === source,
  );
}
export function prepareWorkshop(
  state: GameState,
  source: string,
  target: string,
  material: string,
) {
  return apply(
    state,
    "runner",
    (a) =>
      a.source === source &&
      a.payload?.cardImplementationEffectKind ===
        "prepare_next_turn_reserve_trade" &&
      a.payload.targetCardId === target &&
      a.payload.secondTargetCardId === material,
  );
}
export function preparedWorkshop(
  targetDefinitionId = 668,
  extras: Array<{ id: number; quantity: number }> = [],
) {
  const f = reserveWorkshopFixture(targetDefinitionId, extras);
  return {
    ...f,
    state: prepareWorkshop(
      installWorkshop(f.state, f.source),
      f.source,
      f.target,
      f.material,
    ),
  };
}

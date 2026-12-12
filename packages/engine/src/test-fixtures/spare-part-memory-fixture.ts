import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  createMechanicFixtureGameAfterSetup,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";
import { removeFromAllZones } from "../game/state/zone-mutation";

export function sparePartMemoryFixture(
  targetDefinitionId = 358,
  extras: Array<{ id: number; quantity: number }> = [],
) {
  const quantities = new Map<number, number>();
  for (const c of [
    { id: 1231, quantity: 3 },
    { id: targetDefinitionId, quantity: 1 },
    { id: 220, quantity: 6 },
    { id: 227, quantity: 1 },
    { id: 595, quantity: 10 },
    ...extras,
  ])
    quantities.set(c.id, (quantities.get(c.id) ?? 0) + c.quantity);
  const state = toRunnerTurn(
    createMechanicFixtureGameAfterSetup({
      seed: "spare-part-memory",
      corpDeck: DEMO_DECKS.demo_corp_001,
      runnerDeck: {
        id: "spare-part-memory",
        name: "Spare-part memory",
        side: "runner",
        identity: 587,
        cards: [...quantities].map(([id, quantity]) => ({ id, quantity })),
      },
    }),
  );
  state.runner.credits = 20;
  const source = moveRunnerCardToGrip(state, 1231);
  const target = moveDistinctRunnerCardToGrip(state, targetDefinitionId, [
    source,
  ]);
  removeFromAllZones(state, target);
  state.runner.heap.unshift(target);
  Object.assign(state.cardInstances[target]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "runner", zone: "heap" },
  });
  return { state, source, target };
}
export function moveDistinctRunnerCardToGrip(
  state: GameState,
  definitionId: number,
  excluded: string[],
) {
  const id = Object.entries(state.cardInstances).find(
    ([id, c]) =>
      c.owner === "runner" &&
      c.definitionId === definitionId &&
      !excluded.includes(id),
  )?.[0];
  if (!id) throw Error("spare_part_fixture_card_missing");
  removeFromAllZones(state, id);
  state.runner.grip.push(id);
  Object.assign(state.cardInstances[id]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "runner", zone: "grip" },
  });
  return id;
}
export function attachSparePart(
  state: GameState,
  source: string,
  target: string,
) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.targetCardId === target &&
      a.payload?.cardImplementationEffectKind ===
        "reserve_heap_card_for_memory",
  );
}
export function installMemoryAdapter(state: GameState, source: string) {
  return apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === source,
  );
}

/** Legal full rig after native installation and binding; the following removal is native. */
export function loadedMemoryAdapterFixture() {
  const f = sparePartMemoryFixture(358, [{ id: 1224, quantity: 1 }]);
  let state = installMemoryAdapter(f.state, f.source);
  state = attachSparePart(state, f.source, f.target);
  const event = moveDistinctRunnerCardToGrip(state, 1224, []);
  for (const [id, c] of Object.entries(state.cardInstances).filter(
    ([, c]) => c.definitionId === 220,
  )) {
    removeFromAllZones(state, id);
    state.runner.rig.programs.push(id);
    Object.assign(c, {
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "rig" },
    });
  }
  state.runner.memoryUsed = 6;
  return { ...f, state, event };
}

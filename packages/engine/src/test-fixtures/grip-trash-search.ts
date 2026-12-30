import { createMechanicFixtureGameAfterSetup, emptyRunnerGripForTest, moveRunnerCardCopyToGrip, putRunnerCardOnTopOfStack, toRunnerTurn } from "./mechanic-smoke-fixtures";
import { removeFromAllZones } from "../game/state/zone-mutation";

/** Existing canonical prerequisite + search, with controlled current zone sizes. */
export function gripTrashSearchFixture(gripCount = 2, stackCount = 3) {
  const state = toRunnerTurn(createMechanicFixtureGameAfterSetup({
    seed: "chronicle-grip-trash-search-" + gripCount + "-" + stackCount,
    runnerDeck: { id: "chronicle_grip_search", name: "Grip search fixture", side: "runner", identity: 587,
      cards: [{ id: 38, quantity: 1 }, { id: 191, quantity: 1 }, { id: 595, quantity: 6 }, { id: 600, quantity: 6 },
        { id: 48, quantity: 3 }, { id: 42, quantity: 3 }, { id: 43, quantity: 3 }] },
  }));
  emptyRunnerGripForTest(state);
  const source = moveRunnerCardCopyToGrip(state, 38);
  const trashed = [595, 600].slice(0, gripCount).map(id => moveRunnerCardCopyToGrip(state, id));
  const candidates = [48, 42, 43].map(id => putRunnerCardOnTopOfStack(state, id));
  const targets = candidates.slice(0, stackCount);
  for (const id of state.runner.stack.slice()) {
    if (targets.includes(id)) continue;
    removeFromAllZones(state, id);
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, { faceup: true, zone: { side: "runner", zone: "heap" } });
  }
  state.runner.credits = 20;
  state.runner.clicks = 4;
  return { state, source, trashed, targets, selected: targets.slice(0, Math.min(gripCount, stackCount)),
    sourceDefinition: 38, selectedDefinitions: [48, 42].slice(0, Math.min(gripCount, stackCount)) };
}

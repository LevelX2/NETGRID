import type { GameState } from "@netgrid/shared";
import { apply, moveRunnerCardCopyToGrip } from "./mechanic-smoke-fixtures";

/** Install the already prepared instance using the existing native payload binding.
 * Host and payment continuations remain the caller's separate fixture steps. */
export function installPreparedRunnerFixtureCard(
  state: GameState,
  source: string,
): GameState {
  return apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === source,
  );
}

/** Move a previously uninstalled copy using the existing fixture helper, then
 * install that exact source and return its identity with the resulting state. */
export function installRunnerFixtureCopy(state: GameState, definitionId: number) {
  const instanceId = moveRunnerCardCopyToGrip(state, definitionId);
  const next = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === instanceId,
  );
  return { state: next, instanceId };
}

/** Create a new, explicitly identified synthetic face-down Runner grip card.
 * Existing-card movement belongs to the separate copy/movement fixtures. */
export function addRunnerFixtureGripCard(
  state: GameState,
  definitionId: number,
  id: string,
): string {
  state.runner.grip.push(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return id;
}

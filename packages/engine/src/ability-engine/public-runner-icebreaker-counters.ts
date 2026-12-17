import type { CardInstanceId, CounterType, GameState } from "@netgrid/shared";
import { effectiveCardHasNormalizedSubtype } from "./card-implementation-modifiers";

export function visibleRunnerIcebreaker(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  return (
    instance?.faceup === true &&
    instance.controller === "runner" &&
    state.runner.rig.programs.includes(id) &&
    effectiveCardHasNormalizedSubtype(state, id, "icebreaker")
  );
}

export function totalPublicRunnerIcebreakerCounters(
  state: GameState,
  counterType: CounterType,
): number {
  return state.runner.rig.programs.reduce(
    (total, id) =>
      total +
      (visibleRunnerIcebreaker(state, id)
        ? (state.cardInstances[id]!.counters?.[counterType] ?? 0)
        : 0),
    0,
  );
}

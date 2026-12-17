import type { GameState, CardInstanceId } from "@netgrid/shared";
import { definitionFor } from "../game/state/card-server-lookup";
import {
  hiddenRunnerResourceSlotId,
  runnerResourceDefinitionCanBeConcealed,
} from "../game/view/hidden-card-slot";
export function isConcealedRunnerResource(
  state: GameState,
  id: CardInstanceId,
): boolean {
  if (!state.runner.rig.resources.includes(id)) return false;
  const instance = state.cardInstances[id];
  if (!instance || instance.faceup) return false;
  return runnerResourceDefinitionCanBeConcealed(definitionFor(state, id));
}

export function resolveHiddenRunnerResourceSlot(
  state: GameState,
  slotId: string,
): CardInstanceId | undefined {
  return state.runner.rig.resources.find(
    (id) =>
      isConcealedRunnerResource(state, id) &&
      hiddenRunnerResourceSlotId(state, id) === slotId,
  );
}

export function hiddenRunnerResourceRevealPayload(
  state: GameState,
  cardId: CardInstanceId,
): Record<string, string | number | boolean> {
  if (!isConcealedRunnerResource(state, cardId)) return {};
  const definition = definitionFor(state, cardId);
  return {
    hiddenRunnerResource: true,
    hiddenRunnerResourceRevealed: true,
    hiddenResourceSlotId: hiddenRunnerResourceSlotId(state, cardId),
    publicRevealDefinitionId: definition.id,
  };
}

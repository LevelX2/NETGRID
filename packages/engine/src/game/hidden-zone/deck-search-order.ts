import type { CardInstanceId, GameState } from "@netgrid/shared";

/** A complete search may show copies but never their positions. Keep the
 * actual pile intact for the subsequent shuffle. Top-N effects use pile order. */
export function deckSearchOrder(
  state: Pick<GameState, "cardInstances">,
  ids: readonly CardInstanceId[],
): CardInstanceId[] {
  return [...ids].sort((a, b) =>
    state.cardInstances[a]!.definitionId - state.cardInstances[b]!.definitionId ||
    (a < b ? -1 : a > b ? 1 : 0),
  );
}

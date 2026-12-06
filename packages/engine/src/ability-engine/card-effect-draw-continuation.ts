import type { CardEffectDrawContinuation, GameState } from "@netgrid/shared";

/** Both draw owners bind the same paid card-effect continuation. */
export function bindCardEffectDrawContinuation(
  state: GameState,
  continuation: CardEffectDrawContinuation,
  runnerDrawSuspended: boolean,
): void {
  if (state.pendingCorpDraw) {
    state.pendingCorpDraw.continuation = continuation;
    return;
  }
  if (
    !runnerDrawSuspended ||
    state.pendingCardEffectDrawContinuation ||
    (!state.runnerDrawSequence && !state.pendingChoice)
  )
    throw Error("card_effect_draw_continuation_unbound");
  state.pendingCardEffectDrawContinuation = continuation;
}

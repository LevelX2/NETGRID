import type { GameState } from "@netgrid/shared";
import type { CardEffectImplementation } from "./definition-types";
import { gripDiscardCount } from "./hand-discard";
import { runnerDirectDrawProjectionPayload } from "./runner-draw-projection";

/** Counts only; no drawn identity or choice result is predicted. */
export function runnerOrderedHandProjection(
  state: GameState,
  effects: readonly CardEffectImplementation[],
  initialHandCount = state.runner.grip.length,
) {
  const amounts = effects.flatMap((e) =>
    e.kind === "draw_cards" &&
    (e.recipient === "runner" || e.recipient === "controller")
      ? [e.amount]
      : [],
  );
  const projection = runnerDirectDrawProjectionPayload(state, amounts);
  let hand = initialHandCount;
  let stack = state.runner.stack.length;
  let discarded = 0;
  for (const effect of effects) {
    if (
      effect.kind === "draw_cards" &&
      (effect.recipient === "runner" || effect.recipient === "controller")
    ) {
      const draw = runnerDirectDrawProjectionPayload(
        state,
        [effect.amount],
        stack,
      );
      stack -= draw.projectedGrossDrawCount;
      hand += draw.projectedNetHandDelta;
    } else if (effect.kind === "discard_from_grip") {
      const count = gripDiscardCount(hand, effect.amount);
      discarded += count;
      hand -= count;
    }
  }
  return {
    ...projection,
    projectedPostDrawDispositionCount:
      projection.projectedPostDrawDispositionCount + discarded,
    projectedNetHandDelta: hand - initialHandCount,
  };
}

import { getPlayerView } from "@netgrid/engine";
import type { AiDecisionInput, GameState, Side } from "@netgrid/shared";

// Analysis must retain exactly the Runner's actor-private observations and
// current impact quotes. Public offers and normal reconnects use other views.
export function historicalActorView(
  state: GameState,
  side: Side,
  input: AiDecisionInput | undefined,
) {
  if (side === "runner" && input) {
    const view = input.playerView;
    if (
      input.matchId !== state.matchId ||
      input.side !== side ||
      view.side !== side ||
      view.stateVersion !== state.stateVersion ||
      view.timingPoint !== state.timingPoint
    )
      throw Error("ai_trace_runner_view_binding_mismatch");
    return structuredClone({ ...view, publicEvents: [], legalActions: [] });
  }
  // Failed decisions may precede construction of an AI input.
  return getPlayerView(state, side, {
    publicEventLimit: 0,
    includeRunnerRootObservations: side === "runner",
  });
}

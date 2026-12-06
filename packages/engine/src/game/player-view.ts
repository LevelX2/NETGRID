import type { GameState, PlayerView, Side } from "@netgrid/shared";
import { legalActionsFor } from "./legal-actions";
import { readEngineFactInFrame } from "./engine-fact-frame";
import { buildPlayerViewProjection } from "./view/player-view-projection";

export { buildPlayerViewProjection } from "./view/player-view-projection";

export function getPlayerView(
  state: GameState,
  side: Side,
  options: { publicEventLimit?: number } = {},
): PlayerView {
  return readEngineFactInFrame(
    state,
    JSON.stringify([
      "view",
      typeof side,
      side,
      typeof options.publicEventLimit,
      options.publicEventLimit,
    ]),
    () =>
      buildPlayerViewProjection(
        state,
        side,
        legalActionsFor(state, side),
        options,
      ),
  );
}

export function playerViewFor(state: GameState, side: Side): PlayerView {
  return getPlayerView(state, side);
}

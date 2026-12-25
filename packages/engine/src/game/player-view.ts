import type { GameState, PlayerView, Side } from "@netgrid/shared";
import { legalActionsFor } from "./legal-actions";
import { readEngineFactInFrame } from "./engine-fact-frame";
import { buildPlayerViewProjection } from "./view/player-view-projection";

export { buildPlayerViewProjection } from "./view/player-view-projection";

type PlayerViewOptions = NonNullable<
  Parameters<typeof buildPlayerViewProjection>[3]
>;

export function getPlayerView(
  state: GameState,
  side: Side,
  options: PlayerViewOptions = {},
): PlayerView {
  return selectCurrentPlayerView(state, side, options, (view) => view);
}

export function selectCurrentPlayerView<T>(
  state: GameState,
  side: Side,
  options: PlayerViewOptions,
  select: (view: PlayerView) => T,
): T {
  return readEngineFactInFrame(
    state,
    JSON.stringify([
      "view",
      typeof side,
      side,
      typeof options.publicEventLimit,
      options.publicEventLimit,
      options.publicTable === true,
      options.includeCorpRemotePlanning === true,
      options.includeRunnerRootObservations === true,
    ]),
    () => projectCurrentPlayerView(state, side, options),
    select,
  );
}

/** Build the native view once when the caller owns the transition and its result. */
export function projectCurrentPlayerView(
  state: GameState,
  side: Side,
  options: PlayerViewOptions,
): PlayerView {
  return buildPlayerViewProjection(
    state,
    side,
    legalActionsFor(state, side),
    options,
  );
}

export function playerViewFor(state: GameState, side: Side): PlayerView {
  return getPlayerView(state, side);
}

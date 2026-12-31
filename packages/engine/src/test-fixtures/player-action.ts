import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";

/** Bind an already offered action to the supplied state, without choosing it. */
export function playerActionFor(
  state: GameState,
  legalAction: LegalAction,
): PlayerAction {
  return {
    matchId: state.matchId,
    side: legalAction.side,
    actionId: legalAction.actionId,
    clientKnownStateVersion: state.stateVersion,
  };
}

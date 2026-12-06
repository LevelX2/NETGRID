import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";

type Projector = (
  state: GameState,
  action: LegalAction,
  choices?: PlayerAction["selectedChoices"],
) => GameState;
let projector: Projector | undefined;

/** Bound by apply-action to the same transition/checkpoint owner as real actions. */
export function configureActionQuoteProjector(value: Projector | undefined) {
  projector = value;
}
export function projectLegalActionForQuote(
  state: GameState,
  action: LegalAction,
  choices?: PlayerAction["selectedChoices"],
) {
  if (
    !projector ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint
  )
    throw Error("action_quote_projection_unbound");
  return projector(state, action, choices);
}

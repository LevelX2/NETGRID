import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";

export type ActionQuoteProjectionOptions = {
  /** Stop the native tag continuation before its captured damage packets.
   * The returned prefix is a quote input, never a playable/replay state. */
  deferTagDamage?: true;
};
export type ActionQuoteTransition = { state: GameState; action: LegalAction };
type Projector = (
  state: GameState,
  action: LegalAction,
  choices?: PlayerAction["selectedChoices"],
  options?: ActionQuoteProjectionOptions,
) => ActionQuoteTransition;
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
  return projectLegalActionTransitionForQuote(state, action, choices).state;
}
export function projectLegalActionTransitionForQuote(
  state: GameState,
  action: LegalAction,
  choices?: PlayerAction["selectedChoices"],
  options?: ActionQuoteProjectionOptions,
): ActionQuoteTransition {
  if (
    !projector ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint
  )
    throw Error("action_quote_projection_unbound");
  return projector(state, action, choices, options);
}

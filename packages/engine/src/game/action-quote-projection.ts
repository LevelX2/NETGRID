import type {
  GameState,
  ImminentEvent,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";

export type ActionQuoteProjectionOptions = {
  /** Stop the native tag continuation before its captured damage packets.
   * The returned prefix is a quote input, never a playable/replay state. */
  deferTagDamage?: true;
  /** Capture the native damage event before responses or random discards. */
  captureDamage?: (event: ImminentEvent) => void;
  /** Continue a previous projection that the caller owns exclusively. */
  mutateOwnedProjection?: true;
};
export type ActionQuoteTransition = { state: GameState; action: LegalAction };

const quoteTransitions = new WeakSet<GameState>();
export function withActionQuoteTransition(state: GameState, transition: () => void): void {
  if (quoteTransitions.has(state)) throw Error("action_quote_transition_already_bound");
  quoteTransitions.add(state);
  try {
    transition();
  } finally {
    quoteTransitions.delete(state);
  }
}
export function isActionQuoteTransition(state: GameState): boolean {
  return quoteTransitions.has(state);
}

const damageCaptures = new WeakMap<
  GameState,
  NonNullable<ActionQuoteProjectionOptions["captureDamage"]>
>();

export function withDamageCaptureForQuote(
  state: GameState,
  capture: NonNullable<ActionQuoteProjectionOptions["captureDamage"]>,
  transition: () => void,
): void {
  if (damageCaptures.has(state))
    throw Error("action_quote_damage_capture_already_bound");
  damageCaptures.set(state, capture);
  try {
    transition();
  } finally {
    damageCaptures.delete(state);
  }
}

/** The projection ends at this packet. No player can resume it. */
export function isCapturingDamageForQuote(state: GameState): boolean {
  return damageCaptures.has(state);
}

export function captureDamageForQuote(
  state: GameState,
  event: ImminentEvent,
): boolean {
  const capture = damageCaptures.get(state);
  if (!capture) return false;
  capture(event);
  return true;
}

/** An install/rez preparation stops before new private information. Comparing
 * zone membership here never publishes or predicts the contents of a draw. */
export function installationQuotePrivateBoundaryCrossed(
  before: GameState,
  after: GameState,
  sourceId: string,
): boolean {
  const same = (left: readonly string[], right: readonly string[]) =>
    left.length === right.length && left.every((id, i) => right[i] === id);
  return (
    before.randomCounter !== after.randomCounter ||
    Boolean(after.pendingMurphyProgramChecks?.length) ||
    Boolean(after.corpHqInstallSequence?.localDie) ||
    Boolean(after.run?.cyberPsychosisQuoteBoundary) ||
    Boolean(after.run?.lastIceLoopQuoteBoundary) ||
    Boolean(after.run?.encounterRdExchangeQuoteBoundary) ||
    Boolean(after.run?.strengthBoundPassQuoteBoundary) ||
    Boolean(after.runnerDrawSequence?.resourceControlSources?.length) ||
    !same(before.runner.stack, after.runner.stack) ||
    !same(before.corp.rd, after.corp.rd) ||
    !same(
      before.runner.grip.filter((id) => id !== sourceId),
      after.runner.grip,
    ) ||
    !same(
      before.corp.hq.filter((id) => id !== sourceId),
      after.corp.hq,
    )
  );
}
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

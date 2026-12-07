import type {
  GameState,
  ImminentEvent,
  LegalAction,
  TagAvoidanceDrawFrame,
} from "@netgrid/shared";
import {
  clearEventModificationState,
  drawRunnerCardsForPaidAvoidance,
} from "./damage-runtime-context";

/** Nest the ordinary draw owner, including City Surveillance / Crash Everett. */
export function startTagAvoidanceDraw(
  state: GameState,
  legalAction: LegalAction,
  event: ImminentEvent,
  preventedTags: number,
  decisionPayload: Record<string, string | number | boolean>,
  amount: number,
): void {
  const frame: TagAvoidanceDrawFrame = {
    event,
    preventedTags,
    decisionPayload,
    drawing: { drawnCount: 0 },
    ...(state.runnerDrawSequence
      ? { parentDrawSequence: state.runnerDrawSequence }
      : {}),
    ...(state.pendingAddTagContinuation
      ? { parentTagContinuation: state.pendingAddTagContinuation }
      : {}),
  };
  clearEventModificationState(state);
  delete state.runnerDrawSequence;
  delete state.pendingAddTagContinuation;
  (state.tagAvoidanceDrawFrames ??= []).push(frame);
  const drawn = drawRunnerCardsForPaidAvoidance(state, amount);
  bindAvoidanceDrawProgress(state, frame, drawn);
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...decisionPayload,
    tagAvoidanceDrawStarted: true,
    tagAvoidanceCardsDrawn: drawn,
  };
}

/** Re-read the actual sequence after the draw execution port has mutated state. */
function bindAvoidanceDrawProgress(
  state: GameState,
  frame: TagAvoidanceDrawFrame,
  drawn: number,
): void {
  frame.drawing.drawnCount = drawn;
  if (state.runnerDrawSequence)
    frame.drawing.drawSequenceId = state.runnerDrawSequence.sequenceId;
}

/** Only the innermost completed draw can restore its exact suspended parent. */
export function takeCompletedTagAvoidanceDraw(
  state: GameState,
): TagAvoidanceDrawFrame | undefined {
  if (
    state.pendingChoice ||
    state.runnerDrawSequence ||
    state.eventModificationWindow
  )
    return;
  const frame = state.tagAvoidanceDrawFrames?.pop();
  if (!frame) return;
  if (!state.tagAvoidanceDrawFrames!.length)
    delete state.tagAvoidanceDrawFrames;
  if (state.pendingAddTagContinuation)
    throw Error("tag_avoidance_draw_child_continuation_pending");
  if (frame.parentDrawSequence)
    state.runnerDrawSequence = frame.parentDrawSequence;
  if (frame.parentTagContinuation)
    state.pendingAddTagContinuation = frame.parentTagContinuation;
  return frame;
}

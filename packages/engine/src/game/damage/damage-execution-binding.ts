import type { ExecutionFrame, GameState } from "@netgrid/shared";

/** A paid damage step can own one suspended first-damage draw. A second
 * return for that same result would repeat an already paid effect. */
function validDamageReturnOrder(stack: ExecutionFrame[]): boolean {
  if (!Array.isArray(stack)) return false;
  const [caller, draw] = stack;
  if (caller?.kind === "first_damage_draw") return stack.length === 1;
  if (caller?.kind !== "on_play_damage") return false;
  if (caller.step === "finish_damage") return stack.length === 1;
  return (
    caller.step === "continue_effects" &&
    (stack.length === 1 ||
      (stack.length === 2 &&
        draw?.kind === "first_damage_draw" &&
        draw.damageId === caller.damageId))
  );
}

/** Check the specific answered window before it is consumed, or at import. */
export function damageExecutionBindingError(
  state: GameState,
): string | undefined {
  const stack = state.executionStack;
  if (stack === undefined) return;
  if (!validDamageReturnOrder(stack)) return "execution_return_order_invalid";
  const caller = stack[0]!;
  if (caller.kind !== "first_damage_draw" && caller.step === "finish_damage") {
    const event = state.imminentEvent;
    if (
      event?.eventType !== "damage" ||
      event.payload.damageId !== caller.damageId ||
      event.source.definitionId !== caller.sourceDefinitionId ||
      event.source.instanceId !== caller.sourceCardId
    )
      return "execution_damage_window_mismatch";
    return;
  }
  if (
    !caller.damageId ||
    caller.damageId !== state.pendingFirstDamageRewards?.damageId ||
    caller.damageId !== state.firstRunnerDamageThisTurn?.damageId
  )
    return "execution_damage_reward_mismatch";
  const frame = stack.at(-1)!;
  if (frame.kind !== "first_damage_draw") return;
  // A child draw can park the original draw until tag avoidance ends.
  const sequence =
    state.tagAvoidanceDrawFrames?.find((f) => f.parentDrawSequence)
      ?.parentDrawSequence ?? state.runnerDrawSequence;
  if (
    sequence?.sequenceId !== frame.drawSequenceId ||
    (sequence && frame.drawnCount !== sequence.drawnCardIds.length)
  )
    return "first_damage_draw_sequence_mismatch";
}

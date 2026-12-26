import type { ExecutionFrame, GameState } from "@netgrid/shared";

type ExecutionState = Pick<GameState, "executionStack" | "winner">;

export function currentExecution(state: ExecutionState) {
  return state.executionStack?.at(-1);
}

export function suspendExecution(state: ExecutionState, frame: ExecutionFrame) {
  if (state.winner) throw Error("execution_after_game_end");
  const parent = currentExecution(state);
  if (
    (frame.kind === "run_start_damage" && parent) ||
    (parent?.kind === "run_start_damage" &&
      (parent.step !== "continue_effects" ||
        frame.kind !== "first_damage_draw" ||
        frame.damageId !== parent.damageId))
  )
    throw Error("run_start_damage_stack_invalid");
  (state.executionStack ??= []).push(frame);
}

type ExecutionDriver = {
  ready: (frame: ExecutionFrame) => boolean;
  resume: (frame: ExecutionFrame) => void;
  /** Publish the last result, without executing any dependent effect. */
  finishTerminal: (
    frame: Extract<ExecutionFrame, { step: "finish_damage" }>,
  ) => void;
};

/**
 * The action owns the working copy. A rule handler may open a choice or
 * suspend a new child. Always consult the new top before returning again.
 */
export function advanceExecutionStack(
  state: ExecutionState,
  driver: ExecutionDriver,
): void {
  while (state.executionStack) {
    const frame = currentExecution(state);
    if (!frame) throw Error("execution_frame_missing");
    if (state.winner) {
      delete state.executionStack;
      if (
        (frame.kind === "on_play_damage" ||
          frame.kind === "access_damage" ||
          frame.kind === "run_start_damage") &&
        frame.step === "finish_damage"
      )
        driver.finishTerminal(frame);
      return;
    }
    if (!driver.ready(frame)) return;
    state.executionStack.pop();
    if (!state.executionStack.length) delete state.executionStack;
    driver.resume(frame);
  }
}

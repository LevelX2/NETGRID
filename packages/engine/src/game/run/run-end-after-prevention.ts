import type { CardDefinitionId, GameState, LegalAction } from "@netgrid/shared";

export function queueRunEndAfterPrevention(
  state: GameState,
  sourceDefinitionId: CardDefinitionId,
): void {
  if (!state.run || state.phase !== "run")
    throw Error("prevention_run_end_unbound");
  const marker = state.executionStack?.[0];
  if (marker?.kind === "run_start_damage") marker.endSource ??= sourceDefinitionId;
  state.run.endAfterPrevention ??= {
    runId: state.run.runId,
    sourceDefinitionId,
  };
}

/** Finish only after the actual event and its bound cost/choice continuations. */
export function resumeRunEndAfterPrevention(
  state: GameState,
  action: LegalAction,
  finishRun: (successful: boolean) => void,
): void {
  const request = state.run?.endAfterPrevention;
  if (!request) return;
  if (state.run!.runId !== request.runId)
    throw Error("prevention_run_end_changed");
  if (state.winner) {
    delete state.run!.endAfterPrevention;
    return;
  }
  if (
    state.run?.startDamage ||
    state.pendingChoice ||
    state.imminentEvent ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.pendingAddTagContinuation ||
    state.pendingPreventableTrashCostContinuation ||
    state.pendingTraceProgramTrashContinuation ||
    state.pendingTraceHardwareWreckerContinuation ||
    state.runnerCostPenaltySupportWindow
  )
    return;
  const successful = state.run!.successful;
  delete state.run!.endAfterPrevention;
  finishRun(successful);
  action.payload = {
    ...action.payload,
    preventionRunEndSourceDefinitionId: request.sourceDefinitionId,
  };
}

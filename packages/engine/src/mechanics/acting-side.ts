import { restrictedInstallPaidWindow } from "./restricted-install-paid-window";
import type { GameState, Side } from "@netgrid/shared";

/**
 * The side whose turn or run window it is. This follows from the state alone.
 * Undefined while an open decision, a trace or another window names its own
 * side. It is also undefined on approach and after passing an ICE: there both
 * sides are offered their actions, and the active side records whose are next.
 */
export function actingSide(state: GameState): Side | undefined {
  if (
    state.winner ||
    state.pendingChoice ||
    state.trace ||
    state.eventModificationWindow ||
    state.runnerCostPenaltySupportWindow ||
    state.strengthCounterTransfer ||
    state.runnerVirusPurgeWindow
  )
    return undefined;
  const run = state.run;
  if (!run) {
    const installWindow = restrictedInstallPaidWindow(state);
    if(installWindow)return installWindow.priority;
    if (state.phase.startsWith("runner_")) return "runner";
    if (state.phase.startsWith("corp_")) return "corp";
    return undefined;
  }
  switch (state.timingPoint) {
    case "run.encounter_ice":
    case "access.resolve_card":
    case "game.checkpoint":
      return "runner";
    case "run.movement_rez_window":
      return "corp";
    case "run.jack_out_window":
      return run.corpPostPassIceReturnToHq ? "corp" : undefined;
    case "run.approach_ice":
      return run.preEncounterInstallWindow ? "runner" : undefined;
    default:
      return undefined;
  }
}

/**
 * Ends an interruption. The remembered side counts only while the state does
 * not name one, because the interrupted run or window can be over by now.
 */
export function returnActingSide(state: GameState, remembered: Side): void {
  state.activeSide = actingSide(state) ?? remembered;
}

/** Every action ends here, so no card effect can leave the wrong side acting. */
export function settleActingSide(state: GameState): void {
  returnActingSide(state, state.activeSide);
}

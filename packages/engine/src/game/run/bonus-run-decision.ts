import type { GameState } from "@netgrid/shared";

/** A grant can wait through several runs, even through the forfeiture
 * of an unavailable compulsory run. Record the first decision once. */
export function settleRunEndBonusDecision(state: GameState): void {
  const flags = state.runnerTurnFlags;
  const grant = flags?.runEndBonusRun;
  if (!flags || !grant || grant.openedAtStateVersion !== undefined) return;
  if (
    state.winner || state.run || state.pendingChoice ||
    state.runnerCostPenaltySupportWindow || state.runnerVirusPurgeWindow ||
    state.strengthCounterTransfer ||
    state.activeSide !== "runner" || state.timingPoint !== "runner_action.main" ||
    flags.runnerEndRunPair || flags.requiredInstallRuns?.length || flags.distinctFortRunSequence
  ) return;
  // A success-triggered grant precedes a multi-server continuation.
  if (!flags.successfulRunExtraRunPending && flags.pendingSequences?.some(
    sequence => sequence.kind === "multi_server_success_sequence" && sequence.pendingServerIds.length,
  )) return;
  flags.runEndBonusRun = { ...grant, openedAtStateVersion: state.stateVersion };
}

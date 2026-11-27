import type { CueDisplayMode } from "../settings/settings-model";

const QUEUED_FLOATING_CUE_DURATION_MS = 550;

export function shouldUseFloatingCue(
  displayMode: CueDisplayMode,
  manualAdvanceRequired: boolean,
  forceWindow = false,
): boolean {
  return displayMode === "floating" && !manualAdvanceRequired && !forceWindow;
}

export function actionCueDisplayDurationMs(
  configuredMs: number,
  floating: boolean,
  hasQueuedCue: boolean,
): number {
  return floating && hasQueuedCue
    ? Math.min(configuredMs, QUEUED_FLOATING_CUE_DURATION_MS)
    : configuredMs;
}

import type { GameState } from "@netgrid/shared";

/** Public installed presence and visibility metadata only. In particular do
 * not inspect a concealed source's definition to decide whether to inspect it.
 * Grip, stack, heap and other inactive opposing zones are not consulted. */
export function hasUnprovenInstalledRunnerVisibility(
  state: GameState,
): boolean {
  return [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ].some((id) => {
    const instance = state.cardInstances[id];
    return (
      !instance ||
      instance.faceup !== true ||
      instance.zone.side !== "runner" ||
      instance.zone.zone !== "rig"
    );
  });
}

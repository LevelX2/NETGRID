import type { GameState } from "@netgrid/shared";

/** The installed program ledger includes hosted and transformed programs.
 * Public face-up state and actual control determine this finite target set. */
export function faceupRunnerControlledProgramIds(state: GameState) {
  return state.runner.rig.programs.filter((id) => {
    const instance = state.cardInstances[id];
    return instance?.controller === "runner" && instance.faceup === true;
  });
}

import type { GameState } from "@netgrid/shared";

export function isCorpMain(
  state: Pick<GameState, "phase" | "timingPoint" | "activeSide" | "run">,
): boolean {
  return (
    state.phase === "corp_action_phase" &&
    state.timingPoint === "corp_action.main" &&
    state.activeSide === "corp" &&
    !state.run
  );
}

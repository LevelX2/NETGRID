import type { GameState } from "@netgrid/shared";
import {
  activeCardImplementationModifiersForRunnerInstalled,
  isPublicRunnerInstalledModifier,
} from "./card-implementation-modifiers";

export function unusedMandatoryRunnerRunSources(state: GameState) {
  return activeCardImplementationModifiersForRunnerInstalled(
    state,
    "runner_mandatory_run_action",
  )
    .filter(({ modifier, sourceCardInstanceId }) => {
      const source = state.cardInstances[sourceCardInstanceId];
      return (
        source?.faceup === true &&
        source.owner === "runner" &&
        source.controller === "runner" &&
        isPublicRunnerInstalledModifier(modifier) &&
        !state.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn?.includes(
          sourceCardInstanceId,
        )
      );
    })
    .map(({ sourceCardInstanceId }) => sourceCardInstanceId)
    .sort();
}

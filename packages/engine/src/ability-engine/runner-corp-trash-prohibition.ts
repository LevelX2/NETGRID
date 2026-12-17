import type { GameState } from "@netgrid/shared";
import {
  activeCardImplementationModifiersForRunnerInstalled,
  isPublicRunnerInstalledModifier,
} from "./card-implementation-modifiers";

/** Corp trash ordered by the Corp or a game rule is intentionally not covered. */
export function runnerMayTrashCorpCards(state: GameState): boolean {
  return !activeCardImplementationModifiersForRunnerInstalled(
    state,
    "runner_corp_trash_prohibition",
  ).some(({ modifier, sourceCardInstanceId }) => {
    const source = state.cardInstances[sourceCardInstanceId];
    return (
      source?.faceup === true &&
      source.controller === "runner" &&
      isPublicRunnerInstalledModifier(modifier)
    );
  });
}

export function assertRunnerMayTrashCorpCards(state: GameState): void {
  if (!runnerMayTrashCorpCards(state))
    throw Error("runner_corp_trash_prohibited");
}

import type { GameState } from "@netgrid/shared";
import {
  activeCardImplementationModifiersForRunnerInstalled,
  isPublicRunnerInstalledModifier,
} from "./card-implementation-modifiers";

function runnerCorpTrashProhibition(
  state: GameState,
  accesses: boolean,
): boolean {
  return activeCardImplementationModifiersForRunnerInstalled(
    state,
    "runner_corp_trash_prohibition",
  ).some(({ modifier, sourceCardInstanceId }) => {
    const source = state.cardInstances[sourceCardInstanceId];
    return (
      (modifier.accessOnly !== true || accesses) &&
      source?.faceup === true &&
      source.controller === "runner" &&
      isPublicRunnerInstalledModifier(modifier)
    );
  });
}

/** Corp trash ordered by the Corp or a game rule is intentionally not covered. */
export function runnerMayTrashCorpCards(state: GameState): boolean {
  return !runnerCorpTrashProhibition(state, false);
}

/** Access-specific prohibitions do not apply to a different encounter or paid-effect trash. */
export function runnerMayTrashAccessedCorpCards(state: GameState): boolean {
  return (
    state.run?.accessedCardTrashProhibitedBy === undefined &&
    !runnerCorpTrashProhibition(state, true)
  );
}

export function assertRunnerMayTrashCorpCards(state: GameState): void {
  if (!runnerMayTrashCorpCards(state))
    throw Error("runner_corp_trash_prohibited");
}

export function assertRunnerMayTrashAccessedCorpCards(state: GameState): void {
  if (!runnerMayTrashAccessedCorpCards(state))
    throw Error("runner_corp_access_trash_prohibited");
}

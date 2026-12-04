import type { GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { runnerInstalledCardIds } from "../state/card-server-lookup";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";

/** Run after a complete counter mutation / installation, never before loading. */
export function trashEmptyRunnerCreditSources(
  state: GameState,
  action: LegalAction,
): void {
  for (const id of runnerInstalledCardIds(state).slice().sort()) {
    const instance = state.cardInstances[id]!;
    if (
      instance.controller !== "runner" ||
      !instance.faceup ||
      instance.maintenance
    )
      continue;
    const source = cardImplementationForDefinitionId(
      instance.definitionId,
    )?.restrictedHostedCreditSource;
    if (
      source?.availability === "runner_installed" &&
      source.onEmpty === "trash_source" &&
      (instance.counters?.[source.counterType] ?? 0) === 0
    ) {
      trashRunnerInstalledCardToHeap(state, id, action);
    }
  }
}

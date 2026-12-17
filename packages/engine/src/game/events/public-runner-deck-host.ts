import type { GameState, LegalAction } from "@netgrid/shared";
import {
  decksInHost,
  runnerDeckHostIds,
} from "../../mechanics/runner-deck-host-state";

export function publicRunnerDeckHostContext(
  before: GameState,
  after: GameState,
  action: LegalAction,
) {
  const context: Record<string, string | number | boolean> = {};
  for (const key of [
    "deckHostSourceDefinitionId",
    "deckHostParkedDefinitionId",
    "deckHostSwitchClickPaid",
    "deckHostSwitchOpenedDefinitionId",
    "deckHostRestoredDefinitionId",
    "deckHostInstalledDefinitionId",
    "deckHostCreditsPaid",
    "deckHostOrdinaryInstall",
  ] as const) {
    const item = action.payload?.[key];
    if (typeof item === "number" || typeof item === "boolean")
      context[key] = item;
  }
  const departures = runnerDeckHostIds(before)
    .filter((id) => !after.runner.rig.hardware.includes(id))
    .flatMap((id) => {
      const { active, parked } = decksInHost(before, id);
      const trashed = [...active, ...parked]
        .filter((card) => after.runner.heap.includes(card))
        .map((card) => after.cardInstances[card]!.definitionId);
      return trashed.length
        ? [{ host: before.cardInstances[id]!.definitionId, trashed }]
        : [];
    });
  if (departures.length)
    context.deckHostDeparturesJson = JSON.stringify(departures);
  return context;
}

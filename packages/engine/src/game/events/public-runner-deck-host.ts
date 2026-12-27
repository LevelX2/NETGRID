import type { GameState, LegalAction, PublicEventPayload } from "@netgrid/shared";
import { deckHostDepartures } from "../../mechanics/runner-deck-host-state";

export function publicRunnerDeckHostContext(state: GameState, action: LegalAction) {
  const context: PublicEventPayload = {};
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
  const departures = deckHostDepartures(state);
  if (departures) context.deckHostDepartures = departures;
  return context;
}

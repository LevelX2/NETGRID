import { decksInHost, runnerDeckHostRule } from "../../mechanics/runner-deck-host-state";
import type { GameState, Side } from "@netgrid/shared";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { visibleCorpCard, visibleRunnerRigCardReader } from "./card-view";
import { withCurrentBreakerEncounter } from "./visible-breaker-encounter-quote";
import { visibleEffectiveEncounteredIceRunQuote } from "./visible-run-quote";

export function visibleEncounterForSide(state: GameState, side: Side) {
  const id = state.run?.encounteredIceId;
  const ice = id ? visibleCorpCard(state, id, side, "ice") : undefined;
  const quote =
    id && ice
      ? visibleEffectiveEncounteredIceRunQuote(state, id, ice)
      : undefined;
  return { ice, quote };
}

export function visibleRunnerRig(
  state: GameState,
  side: Side,
  encounter = visibleEncounterForSide(state, side),
) {
  const ice = state.run?.phase === "encounter_ice" ? encounter.ice : undefined;
  const readCard = visibleRunnerRigCardReader(state, side);
  return runnerInstalledCardIds(state).map((id) =>
    (() => {
      const view = withCurrentBreakerEncounter(readCard(id), ice, encounter.quote);
      const host = runnerDeckHostRule(state, id);
      const slots = host && decksInHost(state, id);
      return slots && view.known ? { ...view, deckHost: { capacity: 2 as const, activeDeckCount: slots.active.length, parkedDeckCount: slots.parked.length } } : view;
    })(),
  );
}

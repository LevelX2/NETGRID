import type { CardInstanceId, GameState } from "@netgrid/shared";

/** A revealed HQ ICE participates in the bound temporary encounter without a rez. */
export function isCurrentTemporaryIceEncounter(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const card = state.cardInstances[id],
    run = state.run;
  return (
    !!card &&
    card.controller === "corp" &&
    card.faceup === true &&
    card.zone.side === "special" &&
    card.zone.zone === "set_aside" &&
    card.zone.visibility === "public" &&
    state.specialZones?.setAside.includes(id) === true &&
    run?.phase === "encounter_ice" &&
    run.encounteredIceId === id &&
    run.delayedSuccessfulRun?.pendingMode === "temporary_hq_ice_encounter" &&
    run.delayedSuccessfulRun.temporaryIceId === id
  );
}

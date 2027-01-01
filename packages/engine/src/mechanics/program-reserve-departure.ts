import type { CardInstanceId, GameState } from "@netgrid/shared";

/** A spare part was never installed. Returning it on source departure cannot
 * trigger installed-card trash, and must clear the public reserve binding. */
export function returnProgramReserveOnSourceDeparture(
  state: GameState,
  sourceId: CardInstanceId,
): void {
  for (const card of Object.values(state.cardInstances)) {
    if (card.programReserve?.sourceCardId !== sourceId) continue;
    moveProgramReserveToHeap(state, card.instanceId);
  }
}

export function moveProgramReserveToHeap(
  state: GameState,
  targetId: CardInstanceId,
): void {
  const card = state.cardInstances[targetId];
  if (!card || card.owner !== "runner" || !card.programReserve)
    throw Error("program_reserve_departure_unbound");
  if (
    card.zone.side !== "special" ||
    card.zone.zone !== "set_aside" ||
    !state.specialZones?.setAside.includes(card.instanceId)
  )
    throw Error("program_reserve_departure_unbound");
  state.specialZones.setAside = state.specialZones.setAside.filter(
    (id) => id !== card.instanceId,
  );
  delete card.programReserve;
  // The end of the pile is the top of the heap.
  state.runner.heap.push(card.instanceId);
  card.faceup = true;
  card.rezzed = false;
  card.zone = { side: "runner", zone: "heap" };
}

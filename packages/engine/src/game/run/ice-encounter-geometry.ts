import type { GameState, IceEncounterGeometry } from "@netgrid/shared";

/** A missing position is distinct from an explicitly bound temporary encounter. */
export function iceEncounterGeometry(
  state: GameState,
  iceId: string,
): IceEncounterGeometry | undefined {
  const server = state.corp.servers.find((s) => s.ice.includes(iceId));
  if (server)
    return {
      kind: "installed",
      outerIceCount: server.ice.length - server.ice.indexOf(iceId) - 1,
    };
  const card = state.cardInstances[iceId];
  if (
    state.run?.encounteredIceId === iceId &&
    card?.zone.side === "special" &&
    card.zone.zone === "set_aside" &&
    card.zone.visibility === "public" &&
    state.specialZones?.setAside.includes(iceId)
  )
    return { kind: "temporary" };
  return undefined;
}

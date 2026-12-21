import type { CardInstanceId, GameState, PlayerView } from "@netgrid/shared";
import { projectedRedistributionForts } from "../play/corp-ice-redistribution";

/** Reuse the insertion order of the live offers. Keep the underlying installation
 * and its quotes intact until the last placement commits the redistribution. */
export function iceRedistributionBoard(
  state: GameState,
  servers: PlayerView["servers"],
): PlayerView["iceRedistribution"] {
  const frame = state.pendingCorpIceRedistribution;
  if (frame?.stage !== "place") return undefined;
  const references = new Map<CardInstanceId, CardInstanceId>();
  for (const fort of state.corp.servers) {
    const visible = servers.find((server) => server.id === fort.id);
    if (!visible || visible.ice.length !== fort.ice.length)
      throw Error("ice_redistribution_fort_view_mismatch");
    fort.ice.forEach((id, index) => {
      references.set(id, visible.ice[index]!.instanceId);
    });
  }
  const reference = (id: CardInstanceId) => {
    const visibleId = references.get(id);
    if (!visibleId) throw Error("ice_redistribution_card_view_missing");
    return visibleId;
  };
  return {
    forts: [...projectedRedistributionForts(state, frame)].map(
      ([serverId, ice]) => ({ serverId, ice: ice.map(reference) }),
    ),
    waiting: frame.selected.slice(frame.placements.length).map(reference),
  };
}

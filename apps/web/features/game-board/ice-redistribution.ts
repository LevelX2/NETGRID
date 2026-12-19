import type { PlayerView } from "../../lib/presented-player-view";

/** Place the already filtered cards in the slots supplied by the Engine. */
export function boardIceLayout(view: PlayerView) {
  const layout = view.iceRedistribution;
  if (!layout) return { servers: view.servers, waiting: [] };
  const cards = new Map(
    view.servers.flatMap((server) =>
      server.ice.map((ice) => [ice.instanceId, ice] as const),
    ),
  );
  const take = (id: string) => {
    const card = cards.get(id);
    if (!card) throw Error("ice_redistribution_board_card_unbound");
    cards.delete(id);
    return card;
  };
  const servers = view.servers.map((server) => {
    const fort = layout.forts.find((row) => row.serverId === server.id);
    if (!fort) throw Error("ice_redistribution_board_fort_missing");
    return { ...server, ice: fort.ice.map(take) };
  });
  const waiting = layout.waiting.map(take);
  if (cards.size || !waiting.length || layout.forts.length !== servers.length)
    throw Error("ice_redistribution_board_layout_incomplete");
  return { servers, waiting };
}

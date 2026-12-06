import type { CardInstanceId, CorpServer, GameState } from "@netgrid/shared";

/** Canonical root placement; an install-time rez is paid after attachment, before activation. */
export function placeCorpRoot(
  state: GameState,
  cardId: CardInstanceId,
  server: CorpServer,
  rezzed: boolean,
  payInstallTimeRez?: () => void,
): void {
  const instance = state.cardInstances[cardId];
  if (!instance || server.root.includes(cardId))
    throw Error("corp_root_placement_invalid");
  delete instance.maintenance;
  server.root.push(cardId);
  payInstallTimeRez?.();
  state.cardInstances[cardId] = {
    ...instance,
    faceup: rezzed,
    rezzed,
    zone: { side: "corp", zone: "serverRoot", serverId: server.id },
  };
}

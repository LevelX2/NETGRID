import { allVisibleServerCards } from "../runtime/visible-server-cards";
import type { AiPlayerView, VisibleCard } from "@netgrid/shared";

export function visibleCardByInstanceId(
  playerView: AiPlayerView,
  instanceId: string,
): VisibleCard | undefined {
  const ownCards = [
    ...playerView.own.gripOrHq,
    ...playerView.own.heapOrArchives,
    ...(playerView.own.rig ?? []),
    ...playerView.own.scoreArea,
  ];
  const serverCards = playerView.servers.flatMap(allVisibleServerCards);
  return [...ownCards, ...serverCards].find(
    (card) => card.instanceId === instanceId,
  );
}

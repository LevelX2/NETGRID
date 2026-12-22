import { allVisibleServerCards } from "./visible-server-cards";
import type {
  AiPlayerView,
  CardDefinitionId,
  CardInstanceId,
  VisibleCard,
} from "@netgrid/shared";

export function visibleSourceDefinitionsByInstanceId(
  playerView: AiPlayerView,
): Readonly<Record<CardInstanceId, CardDefinitionId>> {
  const ownCards: VisibleCard[] = [
    playerView.own.identity,
    ...playerView.own.gripOrHq,
    ...playerView.own.heapOrArchives,
    ...playerView.own.scoreArea,
    ...(playerView.own.rig ?? []),
    ...(playerView.specialZones?.setAside ?? []),
    ...(playerView.run?.accessedCard ? [playerView.run.accessedCard] : []),
    ...playerView.servers.flatMap(allVisibleServerCards),
  ];
  const entries = ownCards
    .filter(
      (
        card,
      ): card is VisibleCard & {
        instanceId: CardInstanceId;
        definitionId: CardDefinitionId;
      } => card.known && card.definitionId !== undefined,
    )
    .map((card) => [card.instanceId, card.definitionId] as const);
  return Object.fromEntries(entries) as Record<
    CardInstanceId,
    CardDefinitionId
  >;
}

import type { CardInstanceId, GameState } from "@netgrid/shared";

export function hostedArchivesIce(
  state: GameState,
  hostId: CardInstanceId,
): CardInstanceId[] {
  return (state.specialZones?.setAside ?? []).filter((id) => {
    const row = state.cardInstances[id];
    return row?.corpHostedArchivesIce && row.hostedOn === hostId;
  });
}

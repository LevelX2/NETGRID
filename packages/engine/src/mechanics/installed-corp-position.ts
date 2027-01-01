import type {
  CardInstanceId,
  GameState,
  PublicCounterMutationScope,
} from "@netgrid/shared";

/** Public position of an installed Corp card, without its identity. */
export function installedCorpPosition(
  state: GameState,
  cardInstanceId: CardInstanceId,
): PublicCounterMutationScope | undefined {
  for (const server of state.corp.servers) {
    const rootIndex = server.root.indexOf(cardInstanceId);
    if (rootIndex >= 0)
      return {
        kind: "installed_corp_card",
        serverId: server.id,
        area: "root",
        positionKey: `root:${rootIndex}`,
      };
    const iceIndex = server.ice.indexOf(cardInstanceId);
    if (iceIndex >= 0)
      return {
        kind: "installed_corp_card",
        serverId: server.id,
        area: "ice",
        positionKey: `ice:${iceIndex}`,
      };
  }
  return undefined;
}

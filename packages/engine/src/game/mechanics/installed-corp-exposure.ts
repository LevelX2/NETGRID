import type { CardInstanceId, CorpServer, GameState } from "@netgrid/shared";

export function installedCorpCardServerContext(
  state: GameState,
  cardId: CardInstanceId,
): { server: CorpServer; area: "root" | "ice"; index: number } | undefined {
  for (const server of state.corp.servers) {
    const rootIndex = server.root.indexOf(cardId);
    if (rootIndex >= 0) return { server, area: "root", index: rootIndex };
    const iceIndex = server.ice.indexOf(cardId);
    if (iceIndex >= 0) return { server, area: "ice", index: iceIndex };
  }
  return undefined;
}

export function installedCorpExposureBindings(
  state: GameState,
  cardIds: readonly CardInstanceId[],
): { exposedServerIds: string; exposedPositionKeys: string } {
  const positions = cardIds.map((cardId) => {
    const context = installedCorpCardServerContext(state, cardId);
    if (!context)
      throw new Error("Dem Expose-Ziel fehlt die aktuelle Serverposition.");
    return context;
  });
  return {
    exposedServerIds: positions.map(({ server }) => server.id).join(","),
    exposedPositionKeys: positions
      .map(({ area, index }) => `${area}:${index}`)
      .join(","),
  };
}

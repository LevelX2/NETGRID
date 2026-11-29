import type { CardInstanceId, CorpServer, GameState } from "@netgrid/shared";

/** Current prerequisites shared by the real offer, resolver and private quote.
 * No run, swap, future HQ card or replacement choice is manufactured. */
export function fortIceSwapPrerequisites(
  state: GameState,
  server: CorpServer,
  cardType: (id: CardInstanceId) => string,
) {
  return {
    hqIceIds: state.corp.hq.filter((id) => cardType(id) === "ice").sort(),
    unrezzedIceTargets: server.ice
      .map((cardId, iceIndex) => ({ cardId, iceIndex }))
      .filter(({ cardId }) => !state.cardInstances[cardId]!.rezzed)
      .sort((a, b) => a.iceIndex - b.iceIndex),
  };
}

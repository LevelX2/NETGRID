import { visibleServerAccessCards } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";

export function corpRedirectServerExposure(
  input: AiDecisionInput,
  serverId: string,
  centralAllocation: CorpCentralDefenseAllocation | undefined,
  projectedIce?: readonly VisibleCard[],
): number {
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) return Number.POSITIVE_INFINITY;
  const ownAgendaCount =
    serverId === "hq"
      ? input.playerView.own.gripOrHq.filter((card) => card.type === "agenda")
          .length
      : serverId === "archives"
        ? input.playerView.own.heapOrArchives.filter(
            (card) => card.type === "agenda",
          ).length
        : server.root.filter((card) => card.known && card.type === "agenda")
            .length;
  const centralBase = serverId === "rd" ? 1_500 : serverId === "hq" ? 1_000 : 0;
  const allocationPressure =
    centralAllocation?.status === "known" &&
    centralAllocation.selectedServerId === serverId
      ? 2_000
      : 0;
  // A redirect exposes discards as well as installed upgrades in Archives.
  const accessCardValue = visibleServerAccessCards(server).length * 250;
  const outermostRezzedIce = [...(projectedIce ?? server.ice)]
    .reverse()
    .find((ice) => ice.rezzed === true);
  const rezzedIceProtection = outermostRezzedIce ? 1_000 : 0;
  return (
    ownAgendaCount * 5_000 +
    centralBase +
    allocationPressure +
    accessCardValue -
    rezzedIceProtection
  );
}

import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { isRemoteServerId } from "@netgrid/shared";
import type { AiDecisionInput } from "@netgrid/shared";
import {
  corpIceHasExactPostRezRunFriction,
  corpInstalledIceInteractionRezQuote,
  corpRemoteHasEngineQuotedFundableScoreFriction,
} from "./corp-score-defense-continuity";

export function runnerHasNoVisibleBreakerPreparation(input: AiDecisionInput) {
  const rig = input.playerView.opponent.rig;
  return (
    !!rig &&
    !input.playerView.specialZones?.setAside?.some(
      (c) => c.known && c.subtypes?.includes("icebreaker"),
    ) &&
    rig.every((c) => c.known && !c.subtypes?.includes("icebreaker")) &&
    visibleRunnerHeapBreakerPreparations(input).length === 0
  );
}

/** Score owns the concrete agenda-search purpose; Hand owns draw capacity. */
export function corpStartDrawAgendaSearchServerId(
  input: AiDecisionInput,
): string | undefined {
  return agendaSearchServers(input)[0]?.id;
}

export function cheapestAgendaSearchStop(input: AiDecisionInput) {
  return agendaSearchServers(input)
    .flatMap((server) =>
      server.ice.flatMap((ice) => {
        if (ice.rezzed === true)
          return ice.effectiveRunQuote?.subroutines.some(
            (s) => s.type === "end_the_run",
          )
            ? [{ serverId: server.id, rez: 0 }]
            : [];
        const post = ice.effectivePostRezRunQuote;
        if (
          !corpIceHasExactPostRezRunFriction(input, ice, server.id) ||
          !post?.complete ||
          !post.effectiveRunQuote.subroutines.some(
            (s) => s.type === "end_the_run",
          )
        )
          return [];
        const quote = corpInstalledIceInteractionRezQuote(
          input,
          ice,
          server.id,
        );
        return quote ? [{ serverId: server.id, rez: quote.finalCredits }] : [];
      }),
    )
    .sort((a, b) => a.rez - b.rez)[0];
}

function agendaSearchServers(input: AiDecisionInput) {
  if (
    input.playerView.own.gripOrHq.some(
      (card) => card.known && card.type === "agenda",
    ) ||
    input.playerView.servers.some(
      (server) =>
        isRemoteServerId(server.id) &&
        server.root.some((card) => card.known && card.type === "agenda"),
    )
  )
    return [];
  return input.playerView.servers.filter(
    (server) =>
      isRemoteServerId(server.id) &&
      server.root.length === 0 &&
      (server.ice.some(
        (ice) =>
          ice.rezzed === true &&
          (ice.effectiveRunQuote?.subroutines.length ?? 0) > 0,
      ) ||
        corpRemoteHasEngineQuotedFundableScoreFriction(input, server.id, 0)),
  );
}

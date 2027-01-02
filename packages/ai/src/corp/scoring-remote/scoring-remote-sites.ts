import {
  isRemoteServerId,
  type AiDecisionInput,
  type CorpAgendaInstallReview,
  type LegalAction,
  type PlayerView,
  type VisibleCorpAgendaRootPlacement,
} from "@netgrid/shared";

type Site = PlayerView["servers"][number];
type Board = Pick<PlayerView, "stateVersion" | "side">;

// The Engine owns capacity and overwrite. Keep the same positive quote
// boundary for current inputs, nested projections and native forecasts.
export function readRemotePlacement(
  view: Board,
  site: Site,
): VisibleCorpAgendaRootPlacement | undefined {
  const quote = site.corpAgendaRootPlacement;
  if (
    view.side !== "corp" ||
    !isRemoteServerId(site.id) ||
    !quote ||
    quote.serverId !== site.id ||
    quote.stateVersion !== view.stateVersion ||
    typeof quote.canReceiveAgenda !== "boolean" ||
    typeof quote.replacesAssets !== "boolean" ||
    (quote.replacesAssets &&
      (!quote.canReceiveAgenda ||
        !site.root.some((c) => c.known && c.type === "asset")))
  )
    return;
  return {
    serverId: site.id,
    stateVersion: view.stateVersion,
    canReceiveAgenda: quote.canReceiveAgenda,
    replacesAssets: quote.replacesAssets,
  };
}

export function remoteCapacity(view: Board, site: Site) {
  const placement = readRemotePlacement(view, site);
  return !placement
    ? "unknown"
    : !placement.canReceiveAgenda
      ? "blocked"
      : placement.replacesAssets
        ? "replace"
        : "vacant";
}

// Placement is only a possibility. A comparison of an overwrite needs the
// actual departure, the new agenda and the effects on the subsequent board.
export function agendaReplacement(
  input: AiDecisionInput,
  action: LegalAction,
  projection: CorpAgendaInstallReview,
) {
  const development = action.corpScoreDevelopmentQuote;
  if (
    action.payload?.rootReplacement !== "asset_to_agenda" ||
    action.payload.rootDepartureDrawCount ||
    !projection.complete ||
    "installation" in projection ||
    !projection.runnerWindow.complete ||
    projection.actionId !== action.actionId ||
    projection.stateVersion !== input.playerView.stateVersion ||
    projection.agendaCardId !== action.source ||
    projection.projectedServerId !== action.payload.serverId ||
    !development?.complete ||
    !development.serverRemains ||
    development.actionId !== projection.actionId ||
    development.stateVersion !== projection.stateVersion ||
    development.agendaCardId !== projection.agendaCardId ||
    development.serverId !== projection.projectedServerId ||
    development.targetServerId !== projection.targetServerId
  )
    return;
  const site = input.playerView.servers.find(
    (s) => s.id === projection.projectedServerId,
  );
  if (!site || remoteCapacity(input.playerView, site) !== "replace") return;
  const assets = site.root.filter((c) => c.type === "asset");
  if (assets.length !== 1 || !assets[0]!.known) return;
  const old = assets[0]!;
  for (const view of [
    projection.projectedView,
    projection.runnerWindow.projectedView,
  ]) {
    const next = view.servers.find((s) => s.id === site.id);
    if (
      !next ||
      !next.root.some(
        (c) => c.known && c.type === "agenda" && c.instanceId === action.source,
      ) ||
      next.root.some((c) => c.instanceId === old.instanceId)
    )
      return;
  }
  return { server: site.id, displaced: old.instanceId, active: !!old.rezzed };
}

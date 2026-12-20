import type { PlayerView } from "@netgrid/shared";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import type { CorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";

type Board = Omit<PlayerView, "legalActions" | "publicEvents">;

// Only the Corp's view at the decision and the same forecast that supplied
// the attack value. A hidden face says nothing about Runner memory or intent.
function installed(view: Board) {
  return view.servers.flatMap((server) =>
    visibleInstalledRoot(server).flatMap((a) => {
      if (!a.known || a.type !== "agenda") return [];
      const q = a.scoreContinuationQuote;
      if (
        !q ||
        q.agendaCardId !== a.instanceId ||
        q.serverId !== server.id ||
        q.expiresAtStateVersion !== view.stateVersion
      )
        throw Error("corp_agenda_observation:continuation");
      return [
        {
          source: a.instanceId,
          title: a.title ?? null,
          server: server.id,
          points: a.agendaPoints ?? null,
          publicFace:
            a.publiclyExposedInRoot === true || a.faceup === true
              ? true
              : a.faceup === false
                ? false
                : null,
          markers: a.advancementCounters ?? 0,
          timing: q.complete
            ? {
                remaining: q.remainingAdvancementCounters,
                minimum: q.creditsRequiredBeforeNextCorpTurn,
                terminal: q.terminalScore,
              }
            : q.reason,
        },
      ];
    }),
  );
}

export function observeAgendaWindow(
  before: Board,
  next: Board,
  risk: CorpAgendaWindowRisk,
) {
  if (
    next.activeSide !== "runner" ||
    next.timingPoint !== "runner_action.main" ||
    risk.stateVersion !== next.stateVersion ||
    next.stateVersion <= before.stateVersion
  )
    throw Error("corp_agenda_observation:window");
  const original = installed(before);
  const sites = installed(next).map((a) => {
    const prior = original.find((x) => x.source === a.source);
    const fact =
      risk.knowledge === "known"
        ? risk.servers.find((s) => s.serverId === a.server)
        : undefined;
    if (
      risk.knowledge === "known" &&
      a.points !== null &&
      a.points > 0 &&
      !fact
    )
      throw Error("corp_agenda_observation:fort");
    return {
      ...a,
      prior: prior
        ? { server: prior.server, markers: prior.markers, timing: prior.timing }
        : null,
      firstMarker: a.markers > 0 && (!prior || prior.markers === 0),
      access: fact ? { ...fact.accessProbability } : null,
    };
  });
  return {
    from: before.stateVersion,
    version: next.stateVersion,
    unresolved: risk.knowledge === "unknown" ? risk.reason : null,
    sites,
  };
}

export type AgendaWindowObservation = ReturnType<typeof observeAgendaWindow>;

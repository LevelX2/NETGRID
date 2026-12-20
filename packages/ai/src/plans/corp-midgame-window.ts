import type { AiDecisionInput } from "@netgrid/shared";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { readCorpActionRiskProjection } from "../corp/defense/corp-action-risk-projection";
import { readCorpAgendaInstallRiskProjection } from "../corp/defense/agenda-install-risk-projection";
import { priceRunnerWindow } from "../corp/defense/corp-opening-defense";
import type { CorpStrategicOffer } from "./corp-strategic-offers";

// Only the final click closes the resource ledger. Earlier forecasts
// still have open choices and must not pretend the Runner is up next.
export function midgameWindow(
  input: AiDecisionInput,
  actionId: string,
  offer: {
    immediate: Pick<CorpStrategicOffer["immediate"], "clicks">;
    forecast: Pick<CorpStrategicOffer["forecast"], "reserve">;
  },
) {
  const a = input.legalActions.find((a) => a.actionId === actionId);
  if (!a) throw Error("corp_midgame:unbound_action");
  if (offer.immediate.clicks !== input.playerView.own.clicks)
    return { known: false, reason: "further_choices" } as const;
  const v = input.playerView;
  const agendas = v.own.gripOrHq.filter((c) => c.type === "agenda");
  if (
    !agendas.length &&
    !v.servers.some((s) =>
      visibleInstalledRoot(s).some((c) => c.known && c.type === "agenda"),
    )
  )
    return { known: false, reason: "no_current_agenda" } as const;
  const installing =
    a.type === "install_card" &&
    a.payload?.placement === "root" &&
    agendas.some((c) => c.instanceId === a.source);
  const q = installing
    ? readCorpAgendaInstallRiskProjection(input, a)
    : readCorpActionRiskProjection(input, a);
  if (!q.complete || !q.runnerWindow.complete)
    return { known: false, reason: "unresolved_window" } as const;
  const view = q.runnerWindow.projectedView;
  const reserve = offer.forecast.reserve?.requiredCredits;
  return priceRunnerWindow(
    {
      ...input,
      playerView: { ...view, legalActions: [], publicEvents: [] },
      legalActions: [],
    },
    reserve ?? 0,
  );
}

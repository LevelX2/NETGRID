import type { AiDecisionInput } from "@netgrid/shared";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { corpRunnerRiskWindowViews, readCorpActionRiskProjection } from "../corp/defense/corp-action-risk-projection";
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
  if (!q.complete) return { known: false, reason: "unresolved_window" } as const;
  const views = corpRunnerRiskWindowViews(q.runnerWindow);
  if (!views.length) return { known: false, reason: "unresolved_window" } as const;
  const reserve = offer.forecast.reserve?.requiredCredits;
  const outcomes = views.map((view) => priceRunnerWindow(
    { ...input, playerView: { ...view, legalActions: [], publicEvents: [] }, legalActions: [] },
    reserve ?? 0,
  ));
  if (outcomes.length === 1) return outcomes[0]!;
  const known = outcomes.filter((value): value is Extract<ReturnType<typeof priceRunnerWindow>, { known: true }> => value.known);
  if (known.length !== outcomes.length) return { known: false, reason: "public_reserve_trade_window_unknown" } as const;
  const signature = (value: typeof known[number]) => {
    const { runnerCredits: _cash, ...facts } = value.profile;
    return JSON.stringify(facts);
  };
  if (!known.every((value) => signature(value) === signature(known[0]!)))
    return { known: false, reason: "public_reserve_trade_window_differs" } as const;
  // Common protection profiles; the cash value is a conservative bound
  // across both native alternatives, not an opponent choice.
  return { known: true, profile: {
    ...known[0]!.profile,
    runnerCredits: Math.max(...known.map((value) => value.profile.runnerCredits)),
  } } as const;
}

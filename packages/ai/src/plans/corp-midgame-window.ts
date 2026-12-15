import type { AiDecisionInput } from "@netgrid/shared";
import { readCorpActionRiskProjection } from "../corp/defense/corp-action-risk-projection";
import { priceRunnerWindow } from "../corp/defense/corp-opening-defense";
import type { CorpStrategicOffer } from "./corp-strategic-offers";

// Only the final click closes the resource ledger. Earlier forecasts
// still have open choices and must not pretend the Runner is up next.
export function midgameWindow(
  input: AiDecisionInput,
  actionId: string,
  offer: CorpStrategicOffer,
) {
  const a = input.legalActions.find((a) => a.actionId === actionId);
  if (!a) throw Error("corp_midgame:unbound_action");
  if (offer.immediate.clicks !== input.playerView.own.clicks)
    return { known: false, reason: "further_choices" } as const;
  const q = readCorpActionRiskProjection(input, a);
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

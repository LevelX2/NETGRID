import { actionCreditCost } from "../../runtime/action-cost";
import type { AiDecisionInput } from "@netgrid/shared";

export function mandatoryRunOnlyAction(input: AiDecisionInput) {
  const view = input.playerView;
  if (
    input.side !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    (view.own.clicks ?? 0) > 0 ||
    view.pendingChoice ||
    view.run ||
    input.legalActions.some((a) => a.type === "end_turn")
  )
    return;
  const routes = input.legalActions
    .flatMap((action) => {
      if (
        action.type !== "start_run" ||
        action.payload?.mandatoryRunOnlyAction !== true ||
        action.expiresAtStateVersion !== view.stateVersion
      )
        return [];
      const destination = view.servers.find(
        (s) => s.id === action.payload?.serverId,
      );
      if (!destination) return [];
      const rawRisk = destination.ice.reduce(
        (n, ice) => n + (ice.rezzed ? 10 + (ice.strength ?? 1) : 3),
        0,
      );
      const cost = actionCreditCost(action);
      const visibleAgenda = destination.root.some(
        (c) => c.known && c.type === "agenda",
      );
      const rank =
        destination.id === "hq"
          ? 0
          : destination.id === "rd"
            ? 1
            : destination.id === "archives"
              ? 3
              : 2;
      return [
        {
          action,
          score: rawRisk * 10 + cost * 3 + rank - (visibleAgenda ? 6 : 0),
        },
      ];
    })
    .sort(
      (a, b) =>
        a.score - b.score || a.action.actionId.localeCompare(b.action.actionId),
    );
  return routes[0]?.action;
}

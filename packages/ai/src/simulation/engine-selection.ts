import {
  applyRandomizedIceInstallSelection,
  applyRandomizedTraceBidSelection,
  applyRandomizedTurnPlanSelection,
} from "@netgrid/engine";
import type { AiDecision, GameState, Side } from "@netgrid/shared";

export { playerRuleQueries as simulationEngineRuntimeOptions } from "@netgrid/engine";

export function applySimulationEngineSelection(
  state: GameState,
  side: Side,
  decision: AiDecision,
  idempotencyKey: string,
) {
  if (decision.engineCommand && decision.engineCommand.quote.side !== side)
    return {
      ok: false as const,
      state,
      error: {
        code: "ERR_WRONG_SIDE" as const,
        message: "Die Auswahl gehört zur anderen Spielseite.",
      },
    };
  if (decision.selectionKind === "engine_randomized_ice_install_selection")
    return applyRandomizedIceInstallSelection(state, {
      ...decision.engineCommand,
      idempotencyKey,
    }, { publicEventsMode: "latest" });
  if (decision.selectionKind === "engine_randomized_turn_plan_selection")
    return applyRandomizedTurnPlanSelection(state, {
      ...decision.engineCommand,
      idempotencyKey,
    }, { publicEventsMode: "latest" });
  if (decision.selectionKind === "engine_randomized_trace_bid_selection")
    return applyRandomizedTraceBidSelection(state, {
      ...decision.engineCommand,
      idempotencyKey,
    }, { publicEventsMode: "latest" });
  return undefined;
}

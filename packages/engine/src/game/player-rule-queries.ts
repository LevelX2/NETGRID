import type { EngineError, GameState, Side } from "@netgrid/shared";
import { quoteCorpPunishRoute } from "./view/corp-punish-route-quotes";
import { quoteRandomizedIceInstallSelection } from "./randomized-ice-install-selection";
import { quoteRandomizedTraceBidSelection } from "./randomized-trace-bid-selection";
import { quoteRandomizedTurnPlanSelection } from "./randomized-turn-plan-selection";

/** Bind the seat outside the request. Both sides can have simultaneous offers. */
export function playerRuleQueries(state: GameState, side: Side) {
  function bind<Request extends { side: Side }, Result>(
    query: (state: GameState, request: Request) => Result,
  ) {
    return (request: Request): Result | { ok: false; error: EngineError } => {
      if (request.side !== side)
        return {
          ok: false,
          error: {
            code: "ERR_WRONG_SIDE",
            message: "Diese Anfrage gehört zur anderen Spielseite.",
          },
        };
      return query(state, request);
    };
  }
  return {
    quoteCorpPunishRoute: bind(quoteCorpPunishRoute),
    quoteRandomizedIceInstallSelection: bind(quoteRandomizedIceInstallSelection),
    quoteRandomizedTraceBidSelection: bind(quoteRandomizedTraceBidSelection),
    quoteRandomizedTurnPlanSelection: bind(quoteRandomizedTurnPlanSelection),
  };
}

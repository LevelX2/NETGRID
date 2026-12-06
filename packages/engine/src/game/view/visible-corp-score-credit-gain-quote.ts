import type { CorpScoreCreditGainQuote, GameState } from "@netgrid/shared";
import { deriveCorpScoreCreditGainQuotes } from "../corp/scored-agenda/score-credit-gain-quote";

/** Only own HQ and installed agendas are entitled to conditional income facts. */
export function visibleCorpScoreCreditGainQuotes(
  state: GameState,
): CorpScoreCreditGainQuote[] {
  return deriveCorpScoreCreditGainQuotes(state, [
    ...state.corp.hq,
    ...state.corp.servers.flatMap((server) => server.root),
  ]);
}

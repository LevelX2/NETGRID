import type { CorpBoardRunProjection, GameState } from "@netgrid/shared";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import {
  visibleCorpArchives,
  visibleCorpCard,
  visibleRunnerRigCardForViewer,
} from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

/** Recompute the whole visible board after the actual transition owner. */
export function corpBoardRunProjection(
  state: GameState,
): CorpBoardRunProjection {
  return {
    runnerRig: runnerInstalledCardIds(state).map((id) =>
      visibleRunnerRigCardForViewer(state, id, "corp"),
    ),
    servers: state.corp.servers.map((server) => ({
      id: server.id,
      root:
        server.id === "archives"
          ? visibleCorpArchives(state, "corp")
          : server.root.map((id) => visibleCorpCard(state, id, "corp", "root")),
      ice: server.ice.map((id) => {
        const card = visibleCorpCard(state, id, "corp", "ice");
        const quote = card.rezzed
          ? visibleEffectiveIceRunQuote(state, id, card)
          : undefined;
        if (card.rezzed && !quote)
          throw Error("corp_board_ice_run_quote_missing");
        return { ...card, ...(quote ? { effectiveRunQuote: quote } : {}) };
      }),
    })),
  };
}

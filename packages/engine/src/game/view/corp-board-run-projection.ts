import type { CorpBoardRunProjection, GameState } from "@netgrid/shared";
import { visibleRunnerRig } from "./visible-runner-rig";
import {
  visibleCorpArchives,
  visibleCorpCard,
} from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

/** Recompute the whole visible board after the actual transition owner. */
export function corpBoardRunProjection(
  state: GameState,
): CorpBoardRunProjection {
  return {
    runnerRig: visibleRunnerRig(state, "corp"),
    servers: state.corp.servers.map((server) => ({
      id: server.id,
      root:
        server.id === "archives"
          ? visibleCorpArchives(state, "corp")
          : server.root.map((id) => visibleCorpCard(state, id, "corp", "root")),
      ...(server.id === "archives" && server.root.length > 0
        ? {
            archivesInstalledRoot: server.root.map((id) =>
              visibleCorpCard(state, id, "corp", "root"),
            ),
          }
        : {}),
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

import type { GameState } from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { minimumPlayCostCredits } from "./play-cost";

export function runnerGripDiscardPrices(state: GameState) {
  return state.runner.grip
    .filter((id) => state.cardInstances[id]?.owner === "runner")
    .map((id) => {
      const card = definitionFor(state, id);
      return {
        id,
        definitionId: card.id,
        cardType: card.type,
        title: card.title,
        price:
          card.type === "event"
            ? minimumPlayCostCredits(card)
            : (card.installCost ?? 0),
      };
    });
}

import type { GameState, LegalAction } from "@netgrid/shared";
import { boundOnPlayInstalledCardCost } from "../../mechanics/on-play-installed-card-cost";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { definitionFor } from "../state/card-server-lookup";

/** One common mutation for actual play and the isolated pre-effect quote. */
export function payOnPlayInstalledCardCost(
  state: GameState,
  action: LegalAction,
): void {
  const id = boundOnPlayInstalledCardCost(state, action);
  if (!id) return;
  const source = definitionFor(state, action.source);
  const target = definitionFor(state, id);
  const previousHeap = new Set(state.runner.heap);
  trashRunnerInstalledCardToHeap(state, id, action);
  if (!state.runner.heap.includes(id))
    throw Error("on_play_installed_card_cost_not_paid");
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    ...state.runner.heap
      .filter((cardId) => !previousHeap.has(cardId))
      .map((cardId) => {
        const removed = definitionFor(state, cardId);
        return {
          effectId: `${source.id}.cost.trash_installed_card.${cardId}`,
          kind: "trash_card" as const,
          visibility: "public" as const,
          side: "runner" as const,
          reason: "card_resolver" as const,
          sourceDefinitionId: source.id,
          sourceTitle: source.title,
          cardDefinitionId: removed.id,
          cardTitle: removed.title,
        };
      }),
  ];
  action.payload = {
    ...action.payload,
    onPlayTrashCostPaid: true,
    trashedCardDefinitionId: target.id,
  };
}

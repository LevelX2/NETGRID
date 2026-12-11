import type { GameState, LegalAction } from "@netgrid/shared";
import {
  onPlayInstalledCardCost,
  onPlayInstalledCardCostTargets,
} from "../../mechanics/on-play-installed-card-cost";
import { buildLegalAction } from "./action-builders";

/** Cross-product with existing event variants; no target is chosen by the UI. */
export function bindOnPlayInstalledCardCostOffers(
  state: GameState,
  actions: LegalAction[],
): LegalAction[] {
  return actions.flatMap((action) => {
    if (
      action.type !== "play_event" ||
      !onPlayInstalledCardCost(state, action.source)
    )
      return [action];
    return onPlayInstalledCardCostTargets(state, action.source).map((id) =>
      buildLegalAction(
        state,
        action.side,
        action.type,
        action.label,
        action.source,
        [...action.costs, { trashInstalledCardId: id }],
        { ...action.payload, onPlayTrashCardId: id },
        action,
      ),
    );
  });
}

import type { GameState, LegalAction } from "@netgrid/shared";
import { getLegalActions } from "../index";

/** Resolve the actual offered Corp draw; never synthesize an action. */
export function mandatoryDrawLegalAction(state: GameState): LegalAction {
  const legalAction = getLegalActions(state, "corp").find(
    (action) => action.type === "mandatory_draw",
  );
  if (!legalAction) throw new Error("Missing mandatory draw action.");
  return legalAction;
}

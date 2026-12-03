import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { cloneGameStateForAction } from "./apply-action-state";

type CurrentActionExecutor = (
  state: GameState,
  action: LegalAction,
  submission: PlayerAction,
) => void;
let executeCurrentAction: CurrentActionExecutor | undefined;

/** Bound by the ordinary apply-action owner, including its test reset. */
export function configureCorpRepairOperationQuoteExecutor(
  execute: CurrentActionExecutor | undefined,
): void {
  executeCurrentAction = execute;
}

/** Execute an already bound deterministic repair operation on an isolated clone.
 * The quote validates its single canonical repair capability before calling.
 * Real payment, effect and source disposition share the live execution owner;
 * action enumeration and event emission are not recursively invoked. */
export function projectCurrentCorpRepairOperationForQuote(
  state: GameState,
  action: LegalAction,
): GameState {
  if (
    !executeCurrentAction ||
    action.side !== "corp" ||
    action.type !== "play_operation" ||
    action.payload?.cardImplementationEffectKind !==
      "repair_maintained_cards" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint
  )
    throw Error("corp_repair_operation_projection_unbound");
  const projected = cloneGameStateForAction(state);
  executeCurrentAction(projected, structuredClone(action), {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  return projected;
}

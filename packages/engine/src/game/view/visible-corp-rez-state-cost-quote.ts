import type {
  CorpRezStateCostQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { resolveMaintenanceEntryCreditRewards } from "../economy/maintenance-entry-credit-rewards";
import { iceRezDerezDiscountForAction } from "../payment/corp-ice-rez-derez-discount";
import { visibleCorpCard } from "./card-view";
import { corpBoardRunProjection } from "./corp-board-run-projection";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { projectCorpIcePostRezRunState } from "./visible-post-rez-run-quote";

/** Shares the existing target rez projection, including the actual state-cost
 * owners. Recompute every board receiver; never edit a projected VisibleCard. */
export function visibleCorpRezStateCostQuote(
  state: GameState,
  action: LegalAction,
): CorpRezStateCostQuote | undefined {
  if (action.side !== "corp" || action.type !== "rez_ice") return;
  const discount = iceRezDerezDiscountForAction(state, action);
  if (!discount) return;
  const frame = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: discount.runId,
    sourceCardInstanceId: discount.sourceCardInstanceId,
    donorIceInstanceId: discount.donorIceInstanceId,
    targetIceInstanceId: action.source,
    scope:
      "after_state_costs_and_target_rez_before_credit_payment_and_responses" as const,
  };
  if (hasUnprovenInstalledRunnerVisibility(state))
    return { ...frame, complete: false, reason: "unproven_runner_visibility" };
  const projection = projectCorpIcePostRezRunState(
    state,
    action.source,
    visibleCorpCard(state, action.source, "corp", "ice"),
    action,
  );
  if (!projection?.complete)
    return {
      ...frame,
      complete: false,
      reason: "post_rez_projection_unavailable",
    };
  const projected = projection.state;
  // The target projection owns an isolated clone for a state-cost route.
  resolveMaintenanceEntryCreditRewards(projected, {});
  if (
    projected.pendingMaintenanceEntryCreditRewards ||
    projected.pendingCorpCreditGainReplacement
  )
    return {
      ...frame,
      complete: false,
      reason: "unresolved_automatic_credit_gain",
    };
  return {
    ...frame,
    complete: true,
    ...corpBoardRunProjection(projected),
  };
}

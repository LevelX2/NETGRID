import type {
  CorpRezStateCostQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { resolveMaintenanceEntryCreditRewards } from "../economy/maintenance-entry-credit-rewards";
import { iceRezDerezDiscountForAction } from "../payment/corp-ice-rez-derez-discount";
import {
  visibleCorpArchives,
  visibleCorpCard,
  visibleRunnerRigCardForViewer,
} from "./card-view";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { projectCorpIcePostRezRunState } from "./visible-post-rez-run-quote";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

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
    runnerRig: runnerInstalledCardIds(projected).map((id) =>
      visibleRunnerRigCardForViewer(projected, id, "corp"),
    ),
    servers: projected.corp.servers.map((server) => ({
      id: server.id,
      root:
        server.id === "archives"
          ? visibleCorpArchives(projected, "corp")
          : server.root.map((id) =>
              visibleCorpCard(projected, id, "corp", "root"),
            ),
      ice: server.ice.map((id) => {
        const card = visibleCorpCard(projected, id, "corp", "ice");
        const quote = card.rezzed
          ? visibleEffectiveIceRunQuote(projected, id, card)
          : undefined;
        if (card.rezzed && !quote)
          throw Error("corp_rez_state_cost_ice_quote_missing");
        return { ...card, ...(quote ? { effectiveRunQuote: quote } : {}) };
      }),
    })),
  };
}

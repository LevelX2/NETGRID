import type { AiDecisionInput, CorpPunishRouteQuote } from "@netgrid/shared";
import { projectedHardwareLoss } from "./punish-hardware";
import type { CorpPunishCampaignSignal } from "./punish-types";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { guaranteedCorpIncomeWithinClicks } from "../economy/economy-routes";

/** Reserve the concrete sources of this route, including later steps.
 * A spare copy can still pay. Re-quote after the first actual payment. */
export function punishRouteFundingActions(
  input: AiDecisionInput,
  route: CorpPunishRouteQuote,
  candidates: readonly ActionSemanticCandidate[],
  gap: number,
): string[] {
  const availableClicks = input.playerView.own.clicks - route.totalClicks;
  if (gap <= 0 || availableClicks <= 0) return [];
  const reserved = new Set(
    route.steps.map((step) => step.sourceCardInstanceId),
  );
  const actions = currentLegalActionsById(input);
  return candidates.flatMap((candidate) => {
    if (
      guaranteedCorpIncomeWithinClicks(input, candidate, availableClicks) < gap
    )
      return [];
    const action = actions.get(candidate.actionId);
    return action && !reserved.has(action.source) ? [action.actionId] : [];
  });
}

/** A route can authorize only its own current command. */
export function punishExecutionForAction(
  signal: CorpPunishCampaignSignal,
  actionId: string,
  stateVersion: number,
): CorpPunishCampaignSignal | undefined {
  const current =
    signal.routeContract?.currentHeadActionId === actionId
      ? signal
      : signal.executionAlternatives?.find(
          (option) => option.routeContract?.currentHeadActionId === actionId,
        );
  const route = current?.routeContract;
  return current?.feasible &&
    route?.quoteStatus === "complete" &&
    route.quoteStateVersion === stateVersion &&
    route.horizon === "execute"
    ? current
    : undefined;
}

/** Only the private order carries target identities. The comparison receives
 * the resulting loss, including collateral, without any execution authority. */
export function punishRouteProjection(
  input: AiDecisionInput,
  route: CorpPunishRouteQuote,
) {
  const hardware = projectedHardwareLoss(
    route,
    input.playerView.opponent.rig ?? [],
  );
  if (!hardware) return;
  const { headTargets, ...loss } = hardware;
  return {
    headTargets,
    outcome: {
      damage: route.damageEnvelope.effectiveDamage.minimum,
      tags: route.tagOutcomeEnvelope?.addedTags.minimum ?? 0,
      creditsLost: route.nonDamageEnvelope?.runnerCreditLoss.minimum ?? 0,
      ...loss,
    },
  };
}

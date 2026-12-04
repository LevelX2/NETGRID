import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpFundedRemoteAccessRiskNeed } from "../../runtime/corp-funded-score-protection";
import { visibleCardIsAgenda } from "../../runtime/visible-action-facts";
import { requireVisibleAgendaPoints } from "../../runtime/visible-agenda-facts";
import { corpRemoteHasEngineQuotedReusableScoreFriction } from "./corp-score-defense-continuity";
import { corpFloodInstallCreatesCombinedTerminalExposure } from "./score-flood-exposure";

/** A nonagenda discard cannot release HQ's agenda capacity. This is urgency
 * for the Score owner, not a certificate of safe future access. */
export function corpHqAgendaCapacityPressure(input: AiDecisionInput): boolean {
  const capacity = input.playerView.own.maxHandSize;
  return (
    Number.isSafeInteger(capacity) &&
    capacity > 0 &&
    input.playerView.own.gripOrHq.filter((card) =>
      visibleCardIsAgenda(input, card),
    ).length >= Math.max(2, capacity)
  );
}

/** Accept a bounded, explicitly exposed conversion when HQ is agenda-full,
 * the current Defense quote is complete, more cash cannot satisfy it, and
 * no held ICE installation can prepare better protection first. */
export function corpHqCapacityScoreAttempt(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  agenda: VisibleCard,
  serverId: string | undefined,
  need: CorpFundedRemoteAccessRiskNeed | undefined,
  certifiedNearTermScoreHorizon: boolean,
): boolean {
  const view = input.playerView;
  const baseline = need?.baseline;
  if (
    !corpHqAgendaCapacityPressure(input) ||
    !certifiedNearTermScoreHorizon ||
    !serverId ||
    serverId === "new_remote" ||
    !corpRemoteHasEngineQuotedReusableScoreFriction(input, serverId) ||
    need?.targetServerId !== serverId ||
    need.observedAtStateVersion !== view.stateVersion ||
    baseline?.knowledge !== "known" ||
    baseline.fundedProtection ||
    !baseline.preservesScoreCreditReserve ||
    !baseline.preservesHardClickReserve ||
    baseline.minimumAdditionalCreditsToSatisfy !== undefined ||
    baseline.minimumAdditionalClicksToSatisfy !== undefined ||
    view.opponent.agendaPoints + requireVisibleAgendaPoints(input, agenda) >=
      view.agendaPointsToWin ||
    input.legalActions.some(
      (action) =>
        action.type === "install_card" &&
        action.payload?.placement === "ice" &&
        view.own.gripOrHq.some(
          (card) =>
            card.instanceId === action.source &&
            card.known &&
            card.type === "ice",
        ),
    ) ||
    corpFloodInstallCreatesCombinedTerminalExposure(
      input,
      agenda,
      serverId,
      candidate.actionId,
    )
  )
    return false;
  return true;
}

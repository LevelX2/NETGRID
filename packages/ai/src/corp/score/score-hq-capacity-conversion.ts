import { isRemoteServerId } from "@netgrid/shared";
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

/** An exposed attempt, never a protection certificate. A full hand with
 * only one free slot after cleanup can lose its next installation window.
 * Only use an empty prepared site and the current, fully funded timing quote.
 * Do not add a second exposed agenda or offer the winning steal. */
function concealedRigCapacityAttempt(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  agenda: VisibleCard,
  serverId: string,
  need: CorpFundedRemoteAccessRiskNeed,
): boolean {
  const view = input.playerView;
  const { own, servers } = view;
  if (
    !view.opponent.rig?.some((card) => !card.known) ||
    own.gripOrHq.length <= own.maxHandSize ||
    own.gripOrHq.filter((card) => visibleCardIsAgenda(input, card)).length <
      Math.max(2, own.maxHandSize - 1) ||
    !isRemoteServerId(serverId) ||
    !servers.some(
      (s) => s.id === serverId && s.root.length === 0 && s.ice.length > 0,
    ) ||
    !servers.some(
      (s) =>
        s.id === "archives" &&
        s.ice.length === 0 &&
        !s.statuses?.some((status) => status.kind === "run_prohibited"),
    ) ||
    own.heapOrArchives.some((card) => visibleCardIsAgenda(input, card)) ||
    servers.some((s) =>
      s.root.some((card) => visibleCardIsAgenda(input, card)),
    ) ||
    view.opponent.agendaPoints + requireVisibleAgendaPoints(input, agenda) >=
      view.agendaPointsToWin ||
    need.targetServerId !== serverId ||
    need.observedAtStateVersion !== view.stateVersion ||
    candidate.sourceCardInstanceId !== agenda.instanceId ||
    candidate.costProfile.clickCost !== 1 ||
    candidate.costProfile.creditCost !== 0 ||
    candidate.costProfile.additionalCosts.length > 0
  )
    return false;
  const reserves = need.scoreReserve.creditBreakdown;
  return (
    reserves.some(
      (r) => r.reserveId === `remaining_advancement:${agenda.instanceId}`,
    ) &&
    reserves.every((r) => Number.isSafeInteger(r.credits) && r.credits >= 0) &&
    reserves.reduce((n, r) => n + r.credits, 0) <= own.credits
  );
}

/** Accept a bounded, explicitly exposed conversion when HQ is agenda-full,
 * the exact post-install Defense quote is complete, cannot be funded, and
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
  if (
    certifiedNearTermScoreHorizon &&
    serverId &&
    need &&
    concealedRigCapacityAttempt(input, candidate, agenda, serverId, need)
  )
    return true;
  // Defense uses the current board to plan support. The Score attempt
  // needs the Runner window of this installation, including start choices.
  const installation = need?.agendaInstallProtection;
  const protection = installation?.assessment;
  if (
    !corpHqAgendaCapacityPressure(input) ||
    !certifiedNearTermScoreHorizon ||
    !serverId ||
    serverId === "new_remote" ||
    !corpRemoteHasEngineQuotedReusableScoreFriction(input, serverId) ||
    need?.targetServerId !== serverId ||
    need.observedAtStateVersion !== view.stateVersion ||
    installation?.actionId !== candidate.actionId ||
    installation.observedAtStateVersion !== view.stateVersion ||
    protection?.knowledge !== "known" ||
    protection.rezSearchIncomplete ||
    protection.fundedProtection ||
    !protection.preservesScoreCreditReserve ||
    !protection.preservesHardClickReserve ||
    protection.minimumAdditionalCreditsToSatisfy !== undefined ||
    protection.minimumAdditionalClicksToSatisfy !== undefined ||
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

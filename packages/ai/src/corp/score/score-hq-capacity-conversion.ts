import { remoteCapacity } from "../scoring-remote/scoring-remote-sites";
import { corpExactCurrentBasicLiquidCreditAction } from "../economy/economy-domain-signals";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { isRemoteServerId } from "@netgrid/shared";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpFundedRemoteAccessRiskNeed } from "../../runtime/corp-funded-score-protection";
import {
  readCorpActionRiskProjection,
  corpRunnerRiskWindowViews,
} from "../defense/corp-action-risk-projection";
import { readCorpAgendaInstallFacts } from "../defense/agenda-install-risk-projection";
import {
  assessBoundCorpRunnerWindowRisk,
  type AgendaRiskNotes,
} from "../defense/corp-agenda-window-risk";
import { safestFundedHold } from "../defense/corp-agenda-window-alternatives";
import {
  developmentAfterInstall,
  secondTurnInstallReserve,
} from "./score-agenda-window-comparison";
import { visibleCardIsAgenda } from "../../runtime/visible-action-facts";
import {
  requireVisibleAgendaPoints,
  visibleHqAgendas,
} from "../../runtime/visible-agenda-facts";
import { corpRemoteHasEngineQuotedReusableScoreFriction } from "./corp-score-defense-continuity";
import { corpFloodInstallCreatesCombinedTerminalExposure } from "./score-flood-exposure";

/** A nonagenda discard cannot release HQ's agenda capacity. This is urgency
 * for the Score owner, not a certificate of safe future access. */
export function corpHqAgendaCapacityPressure(input: AiDecisionInput): boolean {
  const capacity = input.playerView.own.maxHandSize;
  return (
    Number.isSafeInteger(capacity) &&
    capacity > 0 &&
    visibleHqAgendas(input).length >= Math.max(2, capacity)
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
    visibleHqAgendas(input).length < Math.max(2, own.maxHandSize - 1) ||
    !isRemoteServerId(serverId) ||
    !servers.some(
      (s) =>
        s.id === serverId &&
        remoteCapacity(view, s) === "vacant" &&
        s.ice.length > 0,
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

/** A pending discard has no quoted wait position. Price the exact attempt
 * independently. In a mixed hand this is only an offer for the private
 * turn comparison. No urgency or safety certificate follows from it. */
export function congestedScoreAttempt(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  agenda: VisibleCard,
  serverId: string | undefined,
  need: CorpFundedRemoteAccessRiskNeed | undefined,
  compareMixed = false,
) {
  const view = input.playerView;
  const mixed =
    compareMixed &&
    view.own.gripOrHq.length > view.own.maxHandSize &&
    visibleHqAgendas(input).length >= 2 &&
    !corpHqAgendaCapacityPressure(input) &&
    view.servers.some(
      (s) =>
        s.id === serverId &&
        remoteCapacity(view, s) === "vacant" &&
        s.ice.length > 0,
    );
  const installation = need?.agendaInstallProtection;
  const path = installation?.assessment;
  if (
    input.profileId !== "corp-maestro-v0.1-hard" ||
    (!mixed && !corpHqAgendaCapacityPressure(input)) ||
    !serverId ||
    !isRemoteServerId(serverId) ||
    !corpRemoteHasEngineQuotedReusableScoreFriction(
      input,
      serverId,
      view.own.credits,
    ) ||
    !view.opponent.rig ||
    view.opponent.rig.some((c) => !c.known) ||
    view.servers.some(
      (s) => isRemoteServerId(s.id) && s.root.some((c) => c.type === "agenda"),
    ) ||
    view.opponent.agendaPoints + requireVisibleAgendaPoints(input, agenda) >=
      view.agendaPointsToWin ||
    view.own.installRezOnlyCredits ||
    view.own.corpEndTurnCreditObligation?.creditsDue ||
    need?.targetServerId !== serverId ||
    need.observedAtStateVersion !== view.stateVersion ||
    installation?.actionId !== candidate.actionId ||
    installation.observedAtStateVersion !== view.stateVersion ||
    path?.knowledge !== "known" ||
    path.rezSearchIncomplete ||
    path.fundedProtection ||
    !path.preservesHardClickReserve ||
    !path.preservesScoreCreditReserve ||
    path.totalSelectedAgendaPointCost ||
    path.minimumAdditionalCreditsToSatisfy !== undefined ||
    path.minimumAdditionalClicksToSatisfy !== undefined ||
    candidate.costProfile.clickCost !== 1 ||
    candidate.costProfile.creditCost !== 0 ||
    candidate.costProfile.additionalCosts.length
  )
    return;
  const move = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (
    !move ||
    move.source !== agenda.instanceId ||
    move.payload?.serverId !== serverId ||
    move.payload.rootReplacement
  )
    return;
  const development = developmentAfterInstall(input, move);
  const counters = development
    ? agenda.advancementRequirement
    : secondTurnInstallReserve(input, move);
  if (!counters) return;
  const parts = need.scoreReserve.creditBreakdown;
  const advances = parts.find(
    (p) => p.reserveId === `remaining_advancement:${agenda.instanceId}`,
  );
  const floor = parts.find(
    (p) => p.reserveId === `post_score_floor:${agenda.instanceId}`,
  );
  if (
    advances?.credits !== counters ||
    !floor ||
    parts.some((p) => !Number.isSafeInteger(p.credits) || p.credits < 0) ||
    parts.reduce((n, r) => n + r.credits, 0) > view.own.credits
  )
    return;
  const reserve = counters + floor.credits;
  const { projection } = readCorpAgendaInstallFacts(input, move);
  if (!projection.complete || !projection.runnerWindow.complete) return;
  const funded = capacityRisk(input, projection.runnerWindow, reserve, mixed);
  if (!funded) return;
  return {
    action: move.actionId,
    version: view.stateVersion,
    ...(mixed ? { comparisonOnly: true as const } : {}),
    reserve,
    rez: funded.jointRezCredits,
    maximum: funded.maximumAccessiblePoints,
    exposure: funded.conditionalPointExposure,
    ...(development ? { development } : {}),
  };
}

// A speculative ICE search for another HQ agenda must not pre-empt
// the only credit that closes the current development budget. This is
// not an installation certificate. Price the real state after payment.
export function capacityFundingWindow(
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
) {
  const v = input.playerView,
    own = v.own;
  if (
    input.profileId !== "corp-maestro-v0.1-hard" ||
    own.clicks !== 2 ||
    !corpHqAgendaCapacityPressure(input) ||
    !v.opponent.rig ||
    v.opponent.rig.some((c) => !c.known) ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue ||
    own.corpCreditGainDebt ||
    v.servers.some((s) => s.root.some((c) => c.type === "agenda")) ||
    !input.legalActions.some((a) =>
      corpExactCurrentBasicLiquidCreditAction(input, a),
    )
  )
    return false;
  return projects.some((p) => {
    const need = p.protectionNeed,
      q = need?.agendaInstallProtection,
      path = q?.assessment;
    if (
      p.phase !== "install_agenda" ||
      p.feasible ||
      !p.serverId ||
      !need ||
      !q ||
      !corpRemoteHasEngineQuotedReusableScoreFriction(
        input,
        p.serverId,
        own.credits,
      ) ||
      p.agendaPoints + v.opponent.agendaPoints >= v.agendaPointsToWin ||
      q.observedAtStateVersion !== v.stateVersion ||
      !p.actionIds?.includes(q.actionId) ||
      path?.knowledge !== "known" ||
      path.rezSearchIncomplete ||
      !path.preservesHardClickReserve ||
      path.preservesScoreCreditReserve ||
      path.totalSelectedAgendaPointCost ||
      need.scoreReserve.creditBreakdown.reduce((n, r) => n + r.credits, 0) !==
        own.credits + 1
    )
      return false;
    const move = input.legalActions.find(
      (a) =>
        a.actionId === q.actionId &&
        a.source === p.agendaInstanceId &&
        a.payload !== undefined &&
        a.payload.serverId === p.serverId &&
        !a.payload.rootReplacement,
    );
    return !!move && !!secondTurnInstallReserve(input, move);
  });
}

// Once a congested HQ has released a card, preserve the quoted development
// window against a speculative ICE draw. Recompute after each action. An
// actual defense or a lethal access still takes precedence.
export function capacityAdvanceWindow(
  input: AiDecisionInput,
  actionId: string,
  agenda: VisibleCard,
  site: string,
  floor: number,
) {
  const v = input.playerView,
    own = v.own;
  if (
    input.profileId !== "corp-maestro-v0.1-hard" ||
    !isRemoteServerId(site) ||
    !v.opponent.rig ||
    v.opponent.rig.some((c) => !c.known) ||
    own.gripOrHq.length > own.maxHandSize ||
    visibleHqAgendas(input).length + 1 < Math.max(3, own.maxHandSize) ||
    !v.servers.some(
      (s) =>
        s.id === site &&
        s.ice.length &&
        s.root.some((c) => c.instanceId === agenda.instanceId),
    ) ||
    v.servers.some((s) =>
      s.root.some(
        (c) => c.type === "agenda" && c.instanceId !== agenda.instanceId,
      ),
    ) ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue ||
    v.opponent.agendaPoints + requireVisibleAgendaPoints(input, agenda) >=
      v.agendaPointsToWin
  )
    return;
  const move = input.legalActions.find((a) => a.actionId === actionId);
  const line = move?.corpScoreDevelopmentQuote;
  const required = agenda.advancementRequirement;
  if (
    !required ||
    move?.type !== "advance_card" ||
    move.source !== agenda.instanceId ||
    move.expiresAtStateVersion !== v.stateVersion ||
    !line?.complete ||
    line.actionId !== actionId ||
    line.agendaCardId !== agenda.instanceId ||
    line.stateVersion !== v.stateVersion ||
    !line.serverRemains ||
    line.serverId !== site ||
    line.targetServerId !== site ||
    line.outcome.kind !== "conditional_next_corp_turn" ||
    line.before.clicks !== own.clicks ||
    line.before.liquidCredits !== own.credits ||
    line.before.advancement !== (agenda.advancementCounters ?? 0) ||
    line.steps.some((s) => s !== "advance_agenda") ||
    line.after.advancement !==
      line.before.advancement + 1 + line.steps.length ||
    line.after.liquidCredits < line.outcome.minimumOpeningCredits
  )
    return;
  const projection = readCorpActionRiskProjection(input, move);
  if (!projection.complete || !projection.runnerWindow.complete) return;
  const reserve = required - line.before.advancement - 1 + floor;
  return capacityRisk(input, projection.runnerWindow, reserve);
}

function capacityRisk(
  input: AiDecisionInput,
  window: Parameters<typeof assessBoundCorpRunnerWindowRisk>[1],
  reserve: number,
  comparisonOnly = false,
) {
  if (
    !window?.complete ||
    corpRunnerRiskWindowViews(window).length !== 1 ||
    reserve < 0 ||
    window.projectedView.own.credits < reserve
  )
    return;
  const notes: AgendaRiskNotes = new WeakMap();
  const risk = assessBoundCorpRunnerWindowRisk(
    input,
    window,
    reserve,
    undefined,
    notes,
  );
  const bill = notes.get(risk);
  const funded =
    bill?.kind === "joint_budget"
      ? safestFundedHold(
          {
            ...input,
            playerView: {
              ...window.projectedView,
              legalActions: [],
              publicEvents: [],
            },
            legalActions: [],
            eventTail: [],
          },
          bill,
        )
      : risk;
  // Only the private comparison can measure an existing terminal threat.
  // Normal capacity conversions still require a nonterminal window.
  if (
    funded?.knowledge !== "known" ||
    (!comparisonOnly && funded.terminalAccessPossible)
  )
    return;
  return funded;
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

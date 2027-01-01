import { remoteCapacity } from "../scoring-remote/scoring-remote-sites";
import type { AiDecisionInput } from "@netgrid/shared";
import { readCorpAgendaInstallTiming } from "../../actions/corp-agenda-install-score-horizon";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  assessCorpAgendaProtectionWindow,
  corpScoringProtectionAssessment,
} from "../defense/agenda-install-risk-projection";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import {
  corpFundedScoreProtectionNeed,
  corpConditionalScoreCreditReserve,
  corpScoreProtectionNeedIsSatisfied,
  remainingAgendaAdvancementCreditsAfterAction,
} from "./score-protection-needs";
import {
  compareCorpAgendaInstallWindow,
  type CorpAgendaWindowObserver,
} from "./score-agenda-window-comparison";
import { agendaScoreWinsMatch } from "../../runtime/visible-agenda-facts";

export type SafekeepingReview = {
  action: string;
  project: string;
  reason: string;
  outcome: "risk" | "protection" | "offered";
  protection: {
    rez: number;
    reserve: number;
    remaining: number;
    pointsAfterDefense: number;
    preservesCredits: boolean;
    preservesClicks: boolean;
  } | null;
  protectionUnknown: string | null;
};

export type SafekeepingObserver = CorpAgendaWindowObserver & {
  safekeeping: SafekeepingReview[];
};

/** A distinct current purpose. Missing score funding is never itself evidence. */
export function withCorpAgendaSafekeeping(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
  observation?: SafekeepingObserver & { origins: readonly number[] },
): CorpScoreProjectSignal {
  if (
    !project.agendaInstanceId ||
    !project.serverId ||
    project.serverId === "new_remote"
  )
    return project;
  if (project.phase !== "install_agenda")
    return heldAgenda(input, project, candidates, previous);
  if (
    project.sameTurnCloseout ||
    project.routeAssessment === "corp_current_turn_scoreline_unreachable" ||
    project.routeAssessment ===
      "corp_resident_score_parent_dominates_sibling_route" ||
    project.routeAssessment === "corp_winning_score_sibling_dominates"
  )
    return project;
  if (project.feasible) return project;
  const action = input.legalActions.find((action) =>
    project.actionIds?.includes(action.actionId),
  );
  const candidate = candidates.find(
    (candidate) => candidate.actionId === action?.actionId,
  );
  const server = input.playerView.servers.find(
    (server) => server.id === project.serverId,
  );
  const agenda = input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === project.agendaInstanceId,
  );
  if (
    !action ||
    !candidate ||
    !agenda ||
    !server ||
    server.root.some((card) => card.type !== "upgrade") ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root"
  )
    return project;
  const comparison = compareCorpAgendaInstallWindow(
    input,
    action,
    0,
    "safekeeping",
    observation ? { ...observation, project: project.projectId } : undefined,
  );
  // The missing future score budget is separate from the final legal
  // custody action. A last-click long-horizon placement may compete even
  // when current HQ and remote risks are equal, but only with the native
  // timing quote, actual vacant protected target and no increased exposure.
  const timing = readCorpAgendaInstallTiming(input, action);
  const lastClickCustody =
    input.playerView.own.clicks === 1 &&
    project.routeAssessment === "corp_last_click_score_install_deferred" &&
    remoteCapacity(input.playerView, server) === "vacant" &&
    server.ice.length > 0 &&
    timing?.maximumCurrentTurnAdvances === 0 &&
    timing.advancementRequirement > timing.nextCorpTurnFlexibleClicks &&
    comparison.knowledge === "known" &&
    comparison.disposition === "comparable_contested_window" &&
    !comparison.after.terminalAccessPossible &&
    comparison.after.servers.some(
      (s) =>
        s.serverId === project.serverId && s.accessProbability.numerator === 0,
    );
  function record(
    outcome: SafekeepingReview["outcome"],
    assessment?: ReturnType<typeof corpScoringProtectionAssessment>,
  ) {
    observation?.safekeeping.push({
      action: comparison.actionId,
      project: project.projectId,
      reason:
        comparison.knowledge === "known"
          ? comparison.disposition
          : comparison.reason,
      outcome,
      protection:
        assessment?.knowledge === "known"
          ? {
              rez: assessment.totalSelectedRezCost,
              reserve: assessment.totalScoreReserveCredits,
              remaining: assessment.creditsAfterDefense,
              pointsAfterDefense: assessment.agendaPointsAfterDefense,
              preservesCredits: assessment.preservesScoreCreditReserve,
              preservesClicks: assessment.preservesHardClickReserve,
            }
          : null,
      protectionUnknown:
        assessment?.knowledge === "unknown" ? assessment.unknownReason : null,
    });
  }
  if (
    comparison.knowledge !== "known" ||
    (comparison.disposition !== "improves_access_exposure" && !lastClickCustody)
  ) {
    if (observation) record("risk");
    return project;
  }
  const need = corpFundedScoreProtectionNeed(
    input,
    candidate,
    agenda,
    project.projectId,
    project.serverId,
    false,
    false,
    "safekeeping",
  );
  const protection = corpScoringProtectionAssessment(need);
  if (
    protection?.knowledge !== "known" ||
    protection.creditsAfterDefense < 0 ||
    protection.agendaPointsAfterDefense < 0 ||
    !protection.preservesScoreCreditReserve ||
    !protection.preservesHardClickReserve
  ) {
    if (observation) record("protection", protection);
    return project;
  }
  if (observation) record("offered", protection);
  const {
    fundingGap,
    fundingMilestone,
    sameTurnFundingActionIds,
    continuationReserve,
    deferredAdvanceBudget,
    deferredAdvanceWindow,
    terminalDefense,
    openingRush,
    scoreHorizonCertification,
    uncertainty,
    ...current
  } = project;
  return {
    ...current,
    feasible: true,
    deadlinePressure: false,
    routeAssessment: "corp_agenda_safekeeping",
    preventsTerminalSteal:
      comparison.before.terminalAccessPossible &&
      !comparison.after.terminalAccessPossible,
    protectionNeed: need,
    agendaWindowComparison: comparison,
    safekeeping: {
      kind: "agenda_safekeeping",
      observedAtStateVersion: input.playerView.stateVersion,
      minimumProtectionCredits: protection.totalSelectedRezCost,
      ...(lastClickCustody &&
      project.conversion?.remainingScoreCredits !== undefined
        ? { futureScoreCredits: project.conversion.remainingScoreCredits }
        : {}),
      protectionReserve: need.scoreReserve,
      protection,
    },
    ...(lastClickCustody
      ? {
          uncertainty: {
            kind: "later_score_route" as const,
            knowledge: "unknown" as const,
            reason: "last_click_custody_only",
            currentActionScope: "exact_install_only" as const,
          },
        }
      : {}),
    evidenceCode: lastClickCustody
      ? "corp_agenda_safekeeping_equal_safe_window_later_score_unproved"
      : "corp_agenda_safekeeping_native_exposure_reduced",
  };
}

function heldAgenda(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
): CorpScoreProjectSignal {
  const retained = previous?.campaigns?.some(
    (campaign) =>
      campaign.origin.agendaSafekeeping === true &&
      campaign.origin.targetCardInstanceId === project.agendaInstanceId &&
      campaign.origin.targetServerId === project.serverId &&
      campaign.status !== "completed" &&
      campaign.status !== "abandoned",
  );
  if (
    !retained ||
    (project.phase !== "advance_agenda" &&
      project.phase !== "hold_safekept_agenda")
  )
    return project;
  const cost = project.sameTurnConversionResourceCost;
  if (
    project.sameTurnCloseout &&
    project.feasible &&
    (project.sameTurnConversionProof === "engine_quoted_path" ||
      (cost?.stateVersion === input.playerView.stateVersion &&
        cost.credits <= input.playerView.own.credits &&
        cost.clicks <= input.playerView.own.clicks))
  )
    return project;
  const end = input.legalActions.find(
    (action) => action.type === "end_turn" && action.source === "game_rule",
  );
  const endCandidate = candidates.find(
    (candidate) => candidate.actionId === end?.actionId,
  );
  const currentAgenda = input.playerView.servers
    .find((server) => server.id === project.serverId)
    ?.root.find((card) => card.instanceId === project.agendaInstanceId);
  if (!end || !endCandidate || !currentAgenda) return project;
  const projection = readCorpActionRiskProjection(input, end);
  if (!projection.complete || !projection.runnerWindow.complete) return project;
  const view = projection.runnerWindow.projectedView;
  const server = view.servers.find((server) => server.id === project.serverId);
  const agenda = server?.root.find(
    (card) => card.instanceId === project.agendaInstanceId,
  );
  if (!agenda) return project;
  const frame: AiDecisionInput = {
    ...input,
    playerView: { ...view, legalActions: [], publicEvents: [] },
    legalActions: [],
  };
  const reserve = {
    creditBreakdown: [
      {
        reserveId: "defense_central_protection",
        credits: corpFundedCentralProtectionReserve(
          frame,
          undefined,
          agenda.agendaPoints,
        ),
      },
    ],
    hardClickReserve: 0,
  };
  const protection = assessCorpAgendaProtectionWindow(
    input,
    view,
    server!.id,
    reserve,
    { numerator: 0, denominator: 1 },
    input.playerView.own.clicks,
  );
  if (
    protection.knowledge !== "known" ||
    !protection.preservesScoreCreditReserve
  )
    return project;
  const currentNeed = corpFundedScoreProtectionNeed(
    input,
    endCandidate,
    currentAgenda,
    project.projectId,
    server!.id,
    false,
    false,
    "safekeeping",
  );
  const future = agenda.scoreContinuationQuote;
  const futureScoreCredits =
    future?.complete &&
    future.expiresAtStateVersion === view.stateVersion &&
    future.agendaCardId === agenda.instanceId &&
    future.serverId === server!.id
      ? future.creditsRequiredBeforeNextCorpTurn +
        corpConditionalScoreCreditReserve(
          input,
          currentAgenda,
          project.terminalScore,
        )
      : undefined;
  const advance = candidates.find(
    (candidate) =>
      candidate.semanticActionType === "score.advance_card" &&
      project.actionIds?.includes(candidate.actionId) &&
      input.legalActions.some(
        (action) =>
          action.actionId === candidate.actionId &&
          action.source === currentAgenda.instanceId,
      ),
  );
  const scoreNeed = project.protectionNeed;
  // A multi-turn score need already prices every remaining advance. Its
  // complete current budget does not require a one-turn completion quote.
  if (
    advance &&
    scoreNeed &&
    (project.fundingGap ?? 0) === 0 &&
    (project.fundingMilestone?.remainingGap ?? 0) === 0 &&
    corpScoreProtectionNeedIsSatisfied(
      input,
      scoreNeed,
      project.projectId,
      server!.id,
    ) &&
    scoreNeed.scoreReserve.creditBreakdown.some(
      (item) =>
        item.reserveId === `score_action:${advance.actionId}` &&
        item.credits === advance.costProfile.creditCost,
    ) &&
    scoreNeed.scoreReserve.creditBreakdown.some(
      (item) =>
        item.reserveId === `remaining_advancement:${agenda.instanceId}` &&
        item.credits ===
          remainingAgendaAdvancementCreditsAfterAction(
            input,
            advance,
            currentAgenda,
          ),
    )
  ) {
    if (project.feasible) return project;
    if (nativeFundedAdvanceResumesScore(input, project, advance, scoreNeed)) {
      return {
        ...project,
        feasible: true,
        evidenceCode:
          "corp_agenda_safekeeping_native_funded_advance_resumes_score",
      };
    }
  }
  const {
    protectionNeed,
    fundingGap,
    fundingMilestone,
    continuationReserve,
    deferredAdvanceWindow,
    deferredAdvanceBudget,
    terminalDefense,
    scoreHorizonCertification,
    ...current
  } = project;
  return {
    ...current,
    phase: "hold_safekept_agenda",
    sameTurnCloseout: false,
    feasible: false,
    deadlinePressure: false,
    routeAssessment: "corp_agenda_safekeeping_holds",
    preventsTerminalSteal: false,
    actionIds: input.legalActions
      .filter(
        (action) =>
          action.type === "advance_card" && action.source === agenda.instanceId,
      )
      .map((action) => action.actionId),
    protectionNeed: currentNeed,
    safekeeping: {
      kind: "agenda_safekeeping",
      observedAtStateVersion: input.playerView.stateVersion,
      minimumProtectionCredits: protection.totalSelectedRezCost,
      protectionReserve: reserve,
      protection,
      ...(futureScoreCredits === undefined ? {} : { futureScoreCredits }),
    },
    evidenceCode: "corp_agenda_safekeeping_waits_for_funded_score",
  };
}

/** A limited completion horizon does not reject a fully funded current
 * advance whose native successor preserves the remaining budget and defense. */
function nativeFundedAdvanceResumesScore(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  advance: ActionSemanticCandidate,
  need: NonNullable<CorpScoreProjectSignal["protectionNeed"]>,
): boolean {
  if (
    project.deadlinePressure ||
    project.routeAssessment !== "corp_funded_protected_score_advance"
  )
    return false;
  const action = input.legalActions.find(
    (action) => action.actionId === advance.actionId,
  )!;
  const projection = readCorpActionRiskProjection(input, action);
  if (!projection.complete || !projection.runnerWindow.complete) return false;
  const view = projection.runnerWindow.projectedView;
  const server = view.servers.find((server) => server.id === project.serverId);
  const agenda = server?.root.find(
    (card) => card.instanceId === project.agendaInstanceId,
  );
  const continuation = agenda?.scoreContinuationQuote;
  if (
    !agenda ||
    !server ||
    !continuation ||
    continuation.expiresAtStateVersion !== view.stateVersion ||
    continuation.agendaCardId !== agenda.instanceId ||
    continuation.serverId !== server.id
  )
    return false;
  const frame: AiDecisionInput = {
    ...input,
    playerView: { ...view, legalActions: [], publicEvents: [] },
    legalActions: [],
  };
  const reserve = {
    ...need.scoreReserve,
    creditBreakdown: need.scoreReserve.creditBreakdown.map((item) => ({
      ...item,
      credits:
        item.reserveId === `score_action:${advance.actionId}`
          ? 0
          : item.reserveId === "defense_central_protection"
            ? corpFundedCentralProtectionReserve(
                frame,
                undefined,
                agenda.agendaPoints,
              )
            : item.credits,
    })),
  };
  const after = assessCorpAgendaProtectionWindow(
    input,
    view,
    server.id,
    reserve,
    need.objective.maximumRunnerAccessSuccessProbability,
    projection.projectedView.own.clicks,
  );
  return after.knowledge === "known" && after.fundedProtection;
}

/** Hold still exists when no advance is currently affordable. Identity alone
 * is retained; all protection and funding facts are requoted above. */
export function corpSafekeepingProjectsWithoutAdvance(
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
): CorpScoreProjectSignal[] {
  return (previous?.campaigns ?? []).flatMap((campaign) => {
    const id = campaign.origin.targetCardInstanceId;
    const serverId = campaign.origin.targetServerId;
    if (
      !campaign.origin.agendaSafekeeping ||
      !id ||
      !serverId ||
      campaign.status === "completed" ||
      campaign.status === "abandoned" ||
      projects.some((project) => project.agendaInstanceId === id)
    )
      return [];
    const agenda = input.playerView.servers
      .find((server) => server.id === serverId)
      ?.root.find(
        (card) =>
          card.instanceId === id && card.known && card.type === "agenda",
      );
    if (
      !agenda ||
      agenda.definitionId === undefined ||
      agenda.agendaPoints === undefined
    )
      return [];
    const base: CorpScoreProjectSignal = {
      projectId: campaign.identity.objectiveKey,
      agendaInstanceId: id,
      agendaDefinitionId: agenda.definitionId,
      agendaPoints: agenda.agendaPoints,
      serverId,
      actionIds: [],
      phase: "hold_safekept_agenda",
      sameTurnCloseout: false,
      terminalScore: agendaScoreWinsMatch(input, agenda),
      feasible: false,
      evidenceCode: "corp_agenda_safekeeping_requires_current_quote",
    };
    const held = heldAgenda(input, base, candidates, previous);
    return held.safekeeping ? [held] : [];
  });
}

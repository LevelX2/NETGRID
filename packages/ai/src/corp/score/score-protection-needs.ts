import { scoreProtectionRunnerFacts } from "../defense/score-protection-runner-facts";
import {
  assessCorpAgendaInstallProtection,
  assessCorpAgendaProtectionWindow,
  corpScoringProtectionAssessment,
} from "../defense/agenda-install-risk-projection";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { type CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { corpConditionalScoreCreditProfile } from "../../runtime/corp-canonical-credit-facts";
import {
  assessBestFundedCorpScoreProtection,
  corpFundedScoreProtectionCertifiesBinding,
  reserveOneAdvanceCreditNextCorpTurn,
  type CorpBestFundedScoreProtectionInput,
  type CorpFundedRemoteAccessRiskNeed,
  type CorpScoreReserve,
} from "../../runtime/corp-funded-score-protection";
import {
  finiteNonNegativeIntegerOrResolutionFailure,
  isFiniteNonNegativeInteger,
} from "../../runtime/exact-action-cost-facts";
import { visibleOwnCardByInstanceId } from "../../runtime/runner-action-source-facts";
import {
  requireVisibleCandidateSource,
  visibleCardIsAgenda,
} from "../../runtime/visible-action-facts";
import {
  requireVisibleAgendaAdvancementRequirement,
  requireVisibleAgendaPoints,
  requireVisibleCardDefinition,
} from "../../runtime/visible-agenda-facts";
import { sanitizeCorpScoreDevelopmentQuote } from "./score-development-quote";

// An HQ card has no installed location. If the Engine has certified an
// uninterrupted path into next turn, use its actual paid advances and
// remaining standard advances at this fort. Never net a scoring payout
// against the amount needed to get there.
export function quotedInstallAdvances(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  agenda: VisibleCard,
) {
  if (candidate.actionType !== "install_card") return undefined;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (
    !actionMatchesCurrentDecision(input, action) ||
    action.source !== agenda.instanceId
  )
    return undefined;
  const q = sanitizeCorpScoreDevelopmentQuote(action);
  if (!q?.complete || q.outcome.kind !== "conditional_next_corp_turn")
    return undefined;
  const clicks = q.steps.length + q.outcome.advancementRemaining;
  const spent = q.before.liquidCredits - q.after.liquidCredits;
  // Only an exact standard-cost sequence can replace the existing
  // one-credit-per-counter reserve. The install cost is already booked.
  if (
    q.steps.some((step) => step !== "advance_agenda") ||
    spent !== q.steps.length + Number(candidate.costProfile.creditCost) ||
    q.before.clicks - q.after.clicks !==
      q.steps.length + Number(candidate.costProfile.clickCost)
  )
    return undefined;
  return clicks;
}

export function remainingAgendaAdvancementCreditsAfterAction(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  agenda: VisibleCard | undefined,
): number {
  const visibleAgenda =
    agenda ?? requireVisibleCandidateSource(input, candidate);
  const quoted = quotedInstallAdvances(input, candidate, visibleAgenda);
  if (quoted !== undefined) return quoted;
  const requirement = requireVisibleAgendaAdvancementRequirement(
    input,
    visibleAgenda,
  );
  const current = Math.max(0, visibleAgenda.advancementCounters ?? 0);
  const placedByCurrentAction =
    candidate.semanticActionType === "score.advance_card" ? 1 : 0;
  return Math.max(0, requirement - current - placedByCurrentAction);
}

// A deadline can reserve the full conversion. A selected development
// across two turns only reserves what must be paid in clicks this turn.
type ScoreClickReserve = boolean | { developmentClicks: number };

function corpScoreReserveForCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  agenda: VisibleCard,
  terminalScore: boolean,
  reserveClicksThisTurn: ScoreClickReserve,
  purpose: "score" | "safekeeping" = "score",
): CorpScoreReserve {
  const actionCredits = finiteNonNegativeIntegerOrResolutionFailure(
    input,
    candidate.costProfile.creditCost,
    `Provide an exact non-negative credit cost for score route ${candidate.actionId}.`,
  );
  const actionClicks = finiteNonNegativeIntegerOrResolutionFailure(
    input,
    candidate.costProfile.clickCost,
    `Provide an exact non-negative click cost for score route ${candidate.actionId}.`,
  );
  const remainingAdvancementCredits =
    purpose === "score"
      ? remainingAgendaAdvancementCreditsAfterAction(input, candidate, agenda)
      : 0;
  const conditionalPostScoreFloor =
    purpose === "score"
      ? corpConditionalScoreCreditReserve(input, agenda, terminalScore)
      : 0;
  return {
    creditBreakdown: [
      {
        reserveId: "defense_central_protection",
        credits: corpFundedCentralProtectionReserve(
          input,
          candidate.actionType === "install_card"
            ? agenda.instanceId
            : undefined,
          requireVisibleAgendaPoints(input, agenda),
        ),
      },
      {
        reserveId: `score_action:${candidate.actionId}`,
        credits: actionCredits,
      },
      ...(purpose === "score"
        ? [
            {
              reserveId: `remaining_advancement:${agenda.instanceId}`,
              credits: remainingAdvancementCredits,
            },
            {
              reserveId: `post_score_floor:${agenda.instanceId}`,
              credits: conditionalPostScoreFloor,
            },
          ]
        : []),
    ],
    hardClickReserve:
      typeof reserveClicksThisTurn === "object"
        ? reserveClicksThisTurn.developmentClicks
        : reserveClicksThisTurn
          ? actionClicks + remainingAdvancementCredits
          : 0,
  };
}

export function corpFundedScoreProtectionNeed(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  agenda: VisibleCard,
  projectId: string,
  serverId: string,
  terminalScore: boolean,
  reserveClicksThisTurn: ScoreClickReserve,
  purpose: "score" | "safekeeping" = "score",
): CorpFundedRemoteAccessRiskNeed {
  const policy = corpScoreProtectionPolicy();
  let scoreReserve = corpScoreReserveForCandidate(
    input,
    candidate,
    agenda,
    terminalScore,
    reserveClicksThisTurn,
    purpose,
  );
  const server =
    serverId === "new_remote"
      ? undefined
      : input.playerView.servers.find(
          (candidateServer) => candidateServer.id === serverId,
        );
  if (serverId !== "new_remote" && !server) {
    throw new PlanResolutionFailure("step_target_mismatch", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "plan_module",
      removalCondition: `Bind score protection need ${projectId} to visible server ${serverId}.`,
    });
  }
  const removesRootAssets =
    candidate.actionType === "install_card" &&
    input.legalActions.some(
      (action) =>
        action.actionId === candidate.actionId &&
        actionMatchesCurrentDecision(input, action) &&
        action.source === agenda.instanceId &&
        action.payload?.serverId === serverId &&
        action.payload.rootReplacement === "asset_to_agenda",
    );
  const protectionInput: CorpBestFundedScoreProtectionInput = {
    serverIce: server?.ice ?? [],
    ...(server
      ? {
          serverRoot: removesRootAssets
            ? server.root.filter((card) => card.type !== "asset")
            : server.root,
        }
      : {}),
    ...scoreProtectionRunnerFacts(input),
    targetServerId:
      serverId as CorpFundedRemoteAccessRiskNeed["targetServerId"],
    observedAtStateVersion: input.playerView.stateVersion,
    availableCorpCredits: input.playerView.own.credits,
    availableCorpClicks: input.playerView.own.clicks,
    availableCorpAgendaPoints: input.playerView.own.agendaPoints,
    scoreReserve,
    maximumRunnerAccessSuccessProbability:
      policy.maximumRunnerAccessSuccessProbability,
  };
  let baseline = assessBestFundedCorpScoreProtection(protectionInput);
  const allowNextTurnFunding =
    purpose === "score" &&
    terminalScore &&
    !reserveClicksThisTurn &&
    input.playerView.own.stackOrRdCount > 0;
  if (
    allowNextTurnFunding &&
    server &&
    candidate.actionType === "advance_card" &&
    baseline.knowledge === "known" &&
    baseline.minimumAdditionalCreditsToSatisfy === 1
  ) {
    const timed = nextTurnFundedAdvanceReserve(
      input,
      candidate,
      agenda,
      server.id,
      protectionInput,
    );
    if (timed) ({ scoreReserve, baseline } = timed);
  }
  const installAction =
    candidate.actionType === "install_card"
      ? input.legalActions.find(
          (action) => action.actionId === candidate.actionId,
        )
      : undefined;
  const agendaInstallProtection = installAction
    ? assessCorpAgendaInstallProtection(
        input,
        installAction,
        scoreReserve,
        policy.maximumRunnerAccessSuccessProbability,
        allowNextTurnFunding,
      )
    : undefined;
  return {
    needId: `score-protection:${projectId}`,
    parentProjectId: projectId,
    targetServerId:
      serverId as CorpFundedRemoteAccessRiskNeed["targetServerId"],
    observedAtStateVersion: input.playerView.stateVersion,
    objective: {
      kind: "funded_remote_access_risk",
      maximumRunnerAccessSuccessProbability:
        policy.maximumRunnerAccessSuccessProbability,
      policySource: policy.policySource,
    },
    scoreReserve,
    baseline,
    ...(agendaInstallProtection ? { agendaInstallProtection } : {}),
  };
}

/** Requote the actual advance through the native Runner window before
 * allowing the current score parent to reserve one fewer credit. */
function nextTurnFundedAdvanceReserve(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  agenda: VisibleCard,
  serverId: string,
  protectionInput: CorpBestFundedScoreProtectionInput,
) {
  const action = input.legalActions.find(
    (item) => item.actionId === candidate.actionId,
  );
  if (
    !action ||
    !actionMatchesCurrentDecision(input, action) ||
    candidate.semanticActionType !== "score.advance_card" ||
    action.payload?.cardId !== agenda.instanceId ||
    candidate.costProfile.clickCost !== 1 ||
    candidate.costProfile.creditCost !== 1 ||
    (input.playerView.own.installRezOnlyCredits ?? 0) > 0
  )
    return undefined;
  const projection = readCorpActionRiskProjection(input, action);
  if (!projection.complete || !projection.runnerWindow.complete)
    return undefined;
  const view = projection.runnerWindow.projectedView;
  const advanced = view.servers
    .find((fort) => fort.id === serverId)
    ?.root.find((card) => card.instanceId === agenda.instanceId);
  const quote = advanced?.scoreContinuationQuote;
  const nextCorpTurnClicks = view.own.corpFutureFlexibleClicks?.[0];
  const remaining = remainingAgendaAdvancementCreditsAfterAction(
    input,
    candidate,
    agenda,
  );
  if (
    quote?.complete !== true ||
    quote.context !== "installed_agenda" ||
    quote.agendaCardId !== agenda.instanceId ||
    quote.serverId !== serverId ||
    quote.expiresAtStateVersion !== view.stateVersion ||
    !quote.terminalScore ||
    (view.own.corpCreditGainDebt ?? 0) > 0 ||
    remaining < 1 ||
    quote.remainingAdvancementCounters !== remaining ||
    quote.advancementCreditCostPerCounter !== 1 ||
    quote.advancementClickCostPerCounter !== 1 ||
    quote.scoreActionCreditCost !== 0 ||
    quote.scoreActionClickCost !== 0 ||
    !isFiniteNonNegativeInteger(nextCorpTurnClicks) ||
    quote.nextCorpTurnGuaranteedFlexibleClicks !== nextCorpTurnClicks ||
    !isFiniteNonNegativeInteger(quote.certifiedCreditGainFromFreeClicks) ||
    quote.certifiedCreditGainFromFreeClicks < 1 ||
    remaining + quote.certifiedCreditGainFromFreeClicks > nextCorpTurnClicks
  )
    return undefined;

  const scoreReserve = reserveOneAdvanceCreditNextCorpTurn(
    protectionInput.scoreReserve,
    agenda.instanceId,
  );
  const after = assessCorpAgendaProtectionWindow(
    input,
    view,
    serverId,
    {
      ...scoreReserve,
      creditBreakdown: scoreReserve.creditBreakdown.filter(
        (item) => item.reserveId !== `score_action:${action.actionId}`,
      ),
    },
    protectionInput.maximumRunnerAccessSuccessProbability,
    projection.projectedView.own.clicks,
  );
  if (
    after.knowledge !== "known" ||
    !after.fundedProtection ||
    after.agendaPointsAfterDefense + requireVisibleAgendaPoints(input, agenda) <
      input.playerView.agendaPointsToWin
  )
    return undefined;
  const baseline = assessBestFundedCorpScoreProtection({
    ...protectionInput,
    scoreReserve,
  });
  if (baseline.knowledge !== "known" || !baseline.fundedProtection)
    return undefined;
  return {
    scoreReserve,
    baseline: {
      ...baseline,
      evidence: [...baseline.evidence, "one_basic_credit_in_next_corp_turn"],
    },
  };
}

export function corpScoreProtectionNeedIsSatisfied(
  input: AiDecisionInput,
  need: CorpFundedRemoteAccessRiskNeed | undefined,
  expectedParentProjectId: string,
  expectedTargetServerId: string | undefined,
): boolean {
  if (need?.agendaInstallProtection) {
    const conditional = need.agendaInstallProtection;
    const assessment = corpScoringProtectionAssessment(need)!;
    return (
      need.parentProjectId === expectedParentProjectId &&
      need.targetServerId === expectedTargetServerId &&
      need.observedAtStateVersion === input.playerView.stateVersion &&
      conditional.observedAtStateVersion === input.playerView.stateVersion &&
      input.legalActions.some(
        (action) =>
          action.actionId === conditional.actionId &&
          actionMatchesCurrentDecision(input, action),
      ) &&
      assessment.knowledge === "known" &&
      assessment.fundedProtection &&
      assessment.protection.protectsScore
    );
  }
  return corpFundedScoreProtectionCertifiesBinding({
    need,
    expectedParentProjectId,
    expectedTargetServerId,
    observedAtStateVersion: input.playerView.stateVersion,
  });
}

export function corpScoreProtectionIsSatisfied(
  input: AiDecisionInput,
  project: Pick<
    CorpScoreProjectSignal,
    "projectId" | "serverId" | "protectionNeed"
  >,
): boolean {
  return corpScoreProtectionNeedIsSatisfied(
    input,
    project.protectionNeed,
    project.projectId,
    project.serverId,
  );
}

/** A public breach requires a current owner requote. A bounded mature score
 * may span turns, while its current paid protection and resources remain exact.
 * The ordinary same-turn funded click reserve is not relaxed. */
export function corpScoreProjectHasCurrentProtectionRequote(
  input: AiDecisionInput,
  project: Pick<
    CorpScoreProjectSignal,
    "projectId" | "serverId" | "protectionNeed" | "scoreHorizonCertification"
  >,
): boolean {
  if (corpScoreProtectionIsSatisfied(input, project)) return true;
  const need = project.protectionNeed,
    certification = project.scoreHorizonCertification;
  if (
    !need ||
    !certification ||
    !project.serverId ||
    project.serverId === "new_remote" ||
    need.parentProjectId !== project.projectId ||
    need.targetServerId !== project.serverId ||
    need.observedAtStateVersion !== input.playerView.stateVersion ||
    need.baseline.knowledge !== "known" ||
    !need.baseline.protection.protectsScore ||
    need.baseline.protection.runnerAccessSuccessProbability.numerator !== 0 ||
    !need.baseline.preservesScoreCreditReserve ||
    need.baseline.agendaPointsAfterDefense < 0 ||
    certification.kind !== "affordable_engine_quoted_defense_layers" ||
    certification.serverId !== project.serverId ||
    certification.observedAtStateVersion !== input.playerView.stateVersion ||
    certification.layerInstanceIds.length !== 2 ||
    new Set(certification.layerInstanceIds).size !== 2 ||
    !isFiniteNonNegativeInteger(certification.requiredCredits) ||
    !isFiniteNonNegativeInteger(certification.requiredAgendaPoints) ||
    certification.requiredCredits + need.baseline.totalScoreReserveCredits >
      input.playerView.own.credits ||
    certification.requiredAgendaPoints > input.playerView.own.agendaPoints
  )
    return false;
  const server = input.playerView.servers.find(
    (s) => s.id === project.serverId,
  );
  return certification.layerInstanceIds.every((id) =>
    server?.ice.some((ice) => ice.instanceId === id && ice.known !== false),
  );
}

export function corpScoreRemainingAdvancementClicks(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
): number | undefined {
  if (project.continuationReserve) {
    return project.continuationReserve.remainingAdvancementCounters;
  }
  if (!project.agendaInstanceId) return undefined;
  const agenda = visibleOwnCardByInstanceId(input, project.agendaInstanceId);
  if (!agenda || !visibleCardIsAgenda(input, agenda)) return undefined;
  const requirement = requireVisibleAgendaAdvancementRequirement(input, agenda);
  const current =
    project.phase === "install_agenda"
      ? 0
      : Math.max(0, agenda.advancementCounters ?? 0);
  return Math.max(0, requirement - current);
}

export function corpScoreProjectNeedsProtectionMaturity(
  project: CorpScoreProjectSignal,
): boolean {
  return project.routeAssessment === "corp_score_horizon_unbounded";
}

export function corpConditionalScoreCreditReserve(
  input: AiDecisionInput,
  agenda: VisibleCard,
  terminalScore: boolean,
): number {
  if (terminalScore) return 0;
  const definition = requireVisibleCardDefinition(input, agenda, "agenda");
  return corpConditionalScoreCreditProfile(definition.id)?.threshold ?? 0;
}

function corpScoreProtectionPolicy(): {
  maximumRunnerAccessSuccessProbability: {
    numerator: number;
    denominator: number;
  };
  policySource: string;
} {
  // This objective certifies protection, not willingness to take a risk.
  // Contested lines are compared separately against holding the agenda in HQ.
  return {
    maximumRunnerAccessSuccessProbability: {
      numerator: 0,
      denominator: 1,
    },
    policySource: "corp_engine_quoted_access_prevention",
  };
}

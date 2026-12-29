import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import { scoringTurns } from "../corp/score/score-funding-windows";
import { protectedScoreWindowBeforeStaging } from "./corp-score-install-timing";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { readCorpActionRiskProjection } from "../corp/defense/corp-action-risk-projection";
import {
  actionMatchesCurrentDecision,
  currentLegalActionsById,
} from "../actions/current-legal-action";
import type { CorpFundingOrder } from "./corp-funding-orders";
import type { CorpProtectionDecision } from "./corp-protection-allocation";
import type { CorpDefenseSignal } from "./corp-defense-contracts";
import { samePlanObligations } from "./corp-strategic-offers";
import type { ProjectedDecisionFrame } from "./turn-projection";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import {
  compareTurnLinePriorities,
  searchDeterministicRemainderTurnPlans,
  type TurnRemainderSearchLine,
  type TurnRemainderSearchOffer,
  type TurnRemainderSearchResult,
} from "./turn-remainder-search";

// The ordinary planner already chose to place this ICE. Changing its
// destination from an independent P3 action to support for a P4 agenda
// must not silently substitute an unrelated P4 action. Use only a real
// retained line for the same project with equally covered obligations.
export function selectedIceDestinationLine(
  decision: CorpProtectionDecision | undefined,
  next: import("./corp-protection-order").CorpIceFollowUp | undefined,
  search: TurnRemainderSearchResult,
  heads: readonly TurnPlanningHeadCandidate[],
) {
  const vote = decision?.iceDestination;
  if (
    !next &&
    (vote?.status !== "decided" ||
      vote.choice !== "fort" ||
      decision?.kind !== "score" ||
      !decision.scoreInstall)
  )
    return;
  const first = search.lines.find((l) => l.lineId === search.selectedLineId);
  if (
    !first ||
    first.priorityClass !== "P4" ||
    first.priorityCoverage.violatedObligationIds.length
  )
    return;
  const reference = heads.find(
    (h) => h.candidateId === first.steps[0]?.candidateId,
  );
  if (
    !reference ||
    reference.priorityClass !== "P4" ||
    reference.moduleId === "corp.execute_punish_sequence" ||
    reference.rootPlanModuleId === "corp.execute_punish_sequence" ||
    reference.rootPlanModuleId === "corp.complete_turn" ||
    reference.ownsCurrentTurnScoreBudget ||
    reference.scoreWindow === "same_turn_closeout" ||
    // Only the old two-way follow-up is tied to one particular income.
    (next &&
      (reference.moduleId !== "corp.economy" ||
        reference.rootPlanModuleId !== "corp.economy" ||
        reference.currentBinding.actionId !== next.income))
  )
    return;
  const candidates = heads.filter((h) => {
    if (
      h.priorityClass !== "P4" ||
      h.rootPlanModuleId !== "corp.score_agenda" ||
      h.ownsCurrentTurnScoreBudget ||
      h.scoreWindow === "same_turn_closeout"
    )
      return false;
    if (next)
      return (
        h.moduleId === "corp.score_agenda" &&
        h.currentBinding.stateVersion === next.version &&
        h.currentBinding.actionId === next.action &&
        h.invocation.sourceCardInstanceId === next.agenda
      );
    return (
      decision?.scoreInstall &&
      h.moduleId === "corp.defend_servers" &&
      h.executorParentPlanInstanceId === h.rootPlanInstanceId &&
      h.rootPlanDedupeKey === decision.project &&
      h.executorParentNeedId === decision.need &&
      h.currentBinding.stateVersion === decision.version &&
      h.currentBinding.actionId === decision.scoreAction &&
      h.invocation.sourceCardInstanceId === decision.scoreInstall.ice
    );
  });
  // Different lines can share one physical command. Within the approved
  // purpose the normal planner still ranks them and covers each obligation.
  return search.lines.find(
    (l) =>
      candidates.some((h) => l.steps[0]?.candidateId === h.candidateId) &&
      compareTurnLinePriorities(first, l) === 0 &&
      samePlanObligations(first, l, true),
  );
}

// Exposure creates a race to convert, not a way to interrupt a real
// deadline. Reuse an independently offered advance only if it can meet
// the same next turn with its own funded protection and conversion costs.
export function competingAdvances(
  input: AiDecisionInput,
  first: TurnRemainderSearchLine,
  offers: readonly TurnRemainderSearchOffer[],
  projects: readonly CorpScoreProjectSignal[],
  entryFrame: ProjectedDecisionFrame,
) {
  const view = input.playerView;
  const next = view.own.corpFutureFlexibleClicks?.[0];
  const due = first.priorityCoverage;
  if (
    first.priorityClass !== "P3" ||
    first.steps.length !== 1 ||
    !next ||
    !scoringTurns(view) ||
    due.requiredObligationIds.length !== 1 ||
    due.requiredObligationIds[0] !== "priority-band:P3" ||
    due.satisfiedObligationIds.length !== 1 ||
    due.satisfiedObligationIds[0] !== "priority-band:P3" ||
    due.deferredObligationIds.length ||
    due.violatedObligationIds.length
  )
    return [];
  const urgent = offers.filter((o) => o.head.priorityClass === "P3");
  const source = urgent[0]?.head;
  if (
    !source ||
    urgent.length !== 1 ||
    source.candidateId !== first.steps[0]!.candidateId
  )
    return [];
  const capacity = view.own.clicks - 1 + next;
  const actions = currentLegalActionsById(input);
  function direct(head: TurnPlanningHeadCandidate) {
    if (
      head.moduleId !== "corp.score_agenda" ||
      head.rootPlanModuleId !== head.moduleId ||
      head.executorPlanInstanceId !== head.rootPlanInstanceId ||
      head.executorParentNeedId ||
      head.ownsCurrentTurnScoreBudget ||
      head.scoreWindow === "same_turn_closeout"
    )
      return;
    const action = actions.get(head.currentBinding.actionId);
    if (
      !action ||
      action.type !== "advance_card" ||
      !actionMatchesCurrentDecision(input, action) ||
      actionClickCost(action) !== 1 ||
      actionCreditCost(action) !== 1
    )
      return;
    const project = projects.find(
      (p) => p.projectId === head.rootPlanDedupeKey,
    );
    const need = project?.protectionNeed;
    const baseline = need?.baseline;
    if (
      !project?.feasible ||
      project.phase !== "advance_agenda" ||
      project.terminalScore ||
      project.sameTurnCloseout ||
      !project.conversion ||
      project.conversion.runnerStealIsMatchpoint ||
      project.conversion.remainingAdvancementClicks > capacity ||
      project.fundingMilestone?.deadline !== "multi_turn" ||
      project.fundingMilestone.remainingGap !== 0 ||
      project.agendaInstanceId !== action.source ||
      !project.actionIds?.includes(action.actionId) ||
      !need ||
      need.parentProjectId !== project.projectId ||
      need.targetServerId !== project.serverId ||
      need.observedAtStateVersion !== view.stateVersion ||
      baseline?.knowledge !== "known" ||
      baseline.rezSearchIncomplete ||
      !baseline.preservesScoreCreditReserve ||
      baseline.hardClickReserve !== 0 ||
      baseline.totalSelectedAgendaPointCost !== 0
    )
      return;
    return project;
  }
  const reference = direct(source);
  if (!reference?.exposureOnlyAdvance) return [];
  return offers.flatMap((offer) => {
    if (
      offer.head.priorityClass !== "P4" ||
      offer.rootEligible !== false ||
      offer.dependencyCandidateIds?.length !== 1 ||
      offer.dependencyCandidateIds[0] !== source.candidateId
    )
      return [];
    const other = direct(offer.head);
    if (
      other?.routeAssessment !== "corp_funded_protected_score_advance" ||
      other.deadlinePressure ||
      other.agendaInstanceId === reference.agendaInstanceId ||
      other.serverId === reference.serverId
    )
      return [];
    return searchDeterministicRemainderTurnPlans({
      entryFrame,
      offers: [{ ...offer, rootEligible: true, dependencyCandidateIds: [] }],
      budget: { maximumDepth: 1 },
    }).lines.filter((line) => samePlanObligations(first, line, true));
  });
}

/** Compare only two already admitted, equally urgent closes. The Engine
 * has re-offered and projected the other free score in each branch. Bind
 * only the first step, preserving the normal result for equal balances. */
export function compareFreeScoreOrders(
  input: AiDecisionInput,
  search: TurnRemainderSearchResult,
  heads: readonly TurnPlanningHeadCandidate[],
) {
  const base = search.lines.find((l) => l.lineId === search.selectedLineId);
  if (base?.priorityClass !== "P3" || base.steps.length !== 1) return;
  const actions = input.legalActions.filter((a) => a.type === "score_agenda");
  if (actions.length !== 2) return;
  const [first, second] = actions.map((action) => {
    if (
      !actionMatchesCurrentDecision(input, action) ||
      action.costs.length ||
      action.targetRequirements.length ||
      action.choiceRequirements?.length ||
      action.payload?.corpScoreCreditOutcomeQuoteComplete !== true
    )
      return;
    const head = heads.find(
      (h) =>
        h.currentBinding.actionId === action.actionId &&
        h.currentBinding.stateVersion === input.playerView.stateVersion &&
        h.moduleId === "corp.score_agenda" &&
        h.rootPlanModuleId === h.moduleId &&
        h.executorPlanInstanceId === h.rootPlanInstanceId &&
        h.invocation.sourceCardInstanceId === action.source,
    );
    if (!head) return;
    const line = search.lines.find(
      (l) =>
        l.steps.length === 1 && l.steps[0]?.candidateId === head.candidateId,
    );
    if (
      !line ||
      compareTurnLinePriorities(line, base) !== 0 ||
      !samePlanObligations(line, base, true)
    )
      return;
    const q = readCorpActionRiskProjection(input, action);
    if (
      !q.complete ||
      q.projectedView.own.credits !==
        action.payload.corpScoreCreditOutcomeQuoteCreditsAfter ||
      !q.projectedView.own.scoreArea.some((c) => c.instanceId === action.source)
    )
      return;
    const other = actions.find((a) => a.source !== action.source);
    const outcome = q.freeScoreOutcomes?.find(
      (x) => x.agendaCardId === other?.source,
    );
    if (!outcome) return;
    return {
      line,
      result: {
        first: action.source,
        second: outcome.agendaCardId,
        credits: outcome.creditsAfter,
      },
    };
  });
  if (!first || !second || (base !== first.line && base !== second.line))
    return;
  const preferred =
    first.result.credits === second.result.credits
      ? base
      : first.result.credits > second.result.credits
        ? first.line
        : second.line;
  return { lineId: preferred.lineId, orders: [first.result, second.result] };
}

// Resolve the first competing purpose in the existing order, before
// materialization. A staging signal certifies installation, not protection.
// A guaranteed receipt closes part of an exact funding gap. Neither a
// provisional scheduler choice nor a shared action ID identifies its owner.
export function compareCorpScoreSupport(
  search: TurnRemainderSearchResult,
  heads: readonly TurnPlanningHeadCandidate[],
  funding: ReadonlyMap<string, CorpFundingOrder>,
  defenses: readonly CorpDefenseSignal[],
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
) {
  const first = search.lines.find((l) => l.lineId === search.selectedLineId);
  if (
    !first ||
    first.priorityClass !== "P4" ||
    first.priorityCoverage.violatedObligationIds.length
  )
    return;
  const head = heads.find((h) => h.candidateId === first.steps[0]?.candidateId);
  if (
    !head ||
    head.priorityClass !== "P4" ||
    head.moduleId !== "corp.defend_servers" ||
    head.rootPlanModuleId !== "corp.score_agenda" ||
    head.executorParentPlanInstanceId !== head.rootPlanInstanceId
  )
    return;
  const stage = defenses.find(
    (s) =>
      s.kind === "score_protection_staging_install" &&
      s.delegatedPriorityClass === "P4" &&
      s.parentProjectId === head.rootPlanDedupeKey &&
      s.parentNeedId === head.executorParentNeedId &&
      s.actionId === head.currentBinding.actionId &&
      s.sourceCardInstanceId === head.invocation.sourceCardInstanceId &&
      head.invocation.boundTargets.some((slot) =>
        slot.values.some((v) => v.kind === "server" && v.id === s.serverId),
      ),
  );
  if (stage?.kind !== "score_protection_staging_install") return;
  for (const line of search.lines) {
    const other = heads.find(
      (h) => h.candidateId === line.steps[0]?.candidateId,
    );
    if (!other) return;
    if (
      other.rootPlanInstanceId === head.rootPlanInstanceId &&
      other.executorParentNeedId === stage.parentNeedId &&
      other.moduleId === "corp.defend_servers"
    )
      continue;
    if (compareTurnLinePriorities(first, line) !== 0) return;
    if (
      other.moduleId === "corp.score_agenda" &&
      other.rootPlanModuleId === "corp.score_agenda" &&
      other.priorityClass === "P4" &&
      other.currentBinding.stateVersion === input.playerView.stateVersion &&
      head.currentBinding.stateVersion === other.currentBinding.stateVersion &&
      samePlanObligations(first, line, true)
    ) {
      const project = projects.find(
        (p) => p.projectId === other.rootPlanDedupeKey,
      );
      const parent = projects.find(
        (p) => p.projectId === stage.parentProjectId,
      );
      const ice = currentLegalActionsById(input).get(stage.actionId);
      if (
        !project ||
        !parent ||
        project.agendaInstanceId === parent.agendaInstanceId ||
        !ice ||
        ice.source !== stage.sourceCardInstanceId ||
        ice.payload?.serverId !== stage.serverId
      )
        return;
      const installCredits = actionCreditCost(ice);
      const window = protectedScoreWindowBeforeStaging(
        input,
        project,
        other.currentBinding.actionId,
        { installClicks: actionClickCost(ice), installCredits },
      );
      if (!window) return;
      return {
        lineId: line.lineId,
        comparison: {
          reason: "protected_score_reserve_before_staging" as const,
          proposed: head.candidateId,
          stagedProject: stage.parentProjectId,
          stagedNeed: stage.parentNeedId,
          ice: stage.sourceCardInstanceId,
          fort: stage.serverId,
          selected: other.candidateId,
          installCredits,
          ...window,
        },
      };
    }
    const order = funding.get(other.candidateId);
    if (
      other.moduleId !== "corp.economy" ||
      other.rootPlanModuleId !== "corp.score_agenda" ||
      other.priorityClass !== "P4" ||
      other.executorParentPlanInstanceId !== other.rootPlanInstanceId ||
      other.rootPlanInstanceId === head.rootPlanInstanceId ||
      order?.kind !== "score" ||
      order.project === stage.parentProjectId ||
      order.project !== other.rootPlanDedupeKey ||
      order.need !== other.executorParentNeedId ||
      order.gain <= 0 ||
      order.balance - order.gain >= order.target ||
      other.currentBinding.stateVersion !== head.currentBinding.stateVersion
    )
      return;
    return {
      lineId: line.lineId,
      comparison: {
        reason: "guaranteed_funding_before_staging" as const,
        proposed: head.candidateId,
        stagedProject: stage.parentProjectId,
        stagedNeed: stage.parentNeedId,
        ice: stage.sourceCardInstanceId,
        fort: stage.serverId,
        selected: other.candidateId,
        fundedProject: order.project,
        fundedNeed: order.need,
        gain: order.gain,
        remaining: order.remaining,
      },
    };
  }
}

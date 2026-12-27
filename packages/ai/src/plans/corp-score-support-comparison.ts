import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import { protectedScoreWindowBeforeStaging } from "./corp-score-install-timing";
import { currentLegalActionsById } from "../actions/current-legal-action";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import type { CorpFundingOrder } from "./corp-funding-orders";
import type { CorpProtectionDecision } from "./corp-protection-allocation";
import type { CorpDefenseSignal } from "./corp-defense-contracts";
import { samePlanObligations } from "./corp-strategic-offers";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import {
  compareTurnLinePriorities,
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

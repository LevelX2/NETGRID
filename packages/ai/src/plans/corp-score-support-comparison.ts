import type { CorpFundingOrder } from "./corp-funding-orders";
import type { CorpDefenseSignal } from "./corp-defense-contracts";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import {
  compareTurnLinePriorities,
  type TurnRemainderSearchResult,
} from "./turn-remainder-search";

// Resolve the first competing purpose in the existing order, before
// materialization. A staging signal certifies installation, not protection.
// A guaranteed receipt closes part of an exact funding gap. Neither a
// provisional scheduler choice nor a shared action ID identifies its owner.
export function compareCorpScoreSupport(
  search: TurnRemainderSearchResult,
  heads: readonly TurnPlanningHeadCandidate[],
  funding: ReadonlyMap<string, CorpFundingOrder>,
  defenses: readonly CorpDefenseSignal[],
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
    if (!other || compareTurnLinePriorities(first, line) !== 0) return;
    if (
      other.rootPlanInstanceId === head.rootPlanInstanceId &&
      other.currentBinding.actionId === stage.actionId
    )
      continue;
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

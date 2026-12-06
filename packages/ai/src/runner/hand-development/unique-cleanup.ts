import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  boundUniqueCleanupSelection,
  currentUniqueCleanup,
  uniqueCleanupBinding,
} from "../../actions/unique-cleanup-facts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type {
  DevelopmentState,
  RunnerDevelopmentSignal,
} from "./development-types";

export function runnerUniqueCleanupDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  if (input.side !== "runner") return [];
  const facts = currentUniqueCleanup(input);
  if (!facts) return [];
  if (
    !candidates.some(
      (entry) =>
        entry.actionId === facts.action.actionId &&
        entry.semanticActionType === "choice.resolve",
    )
  )
    throw Error("runner_unique_cleanup_semantics_missing");
  // Definitions are equal. Preserve active installations, their hosted cards and
  // explicitly spendable credit counters; unknown counter meanings earn no value.
  const preservation = (card: VisibleCard) =>
    Number(!card.maintenance && !card.tapped) * 1000 +
    (input.playerView.own.rig ?? []).filter(
      (entry) => entry.hostedOn === card.instanceId,
    ).length *
      100 +
    (card.counters?.recurring_credit ?? 0);
  const ranked = facts.options
    .slice()
    .sort(
      (a, b) =>
        preservation(b.card) - preservation(a.card) ||
        a.card.instanceId.localeCompare(b.card.instanceId),
    );
  const binding = uniqueCleanupBinding(input, ranked[0]!.option.id);
  return [
    {
      developmentId: `unique:${facts.choice.choiceId}`,
      targetKind: "capability",
      definitionId: facts.options[0]!.card.definitionId!,
      phase: "execute",
      purposeCode: "resolve_current_unique_cleanup",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: ["choice.resolve"],
      actionIds: [facts.action.actionId],
      priorityClass: "P3",
      value: 1000,
      evidenceCode: "runner_unique_keep_known_instance_investment",
      uniqueCleanupChoice: binding,
    },
  ];
}

export function selectedRunnerUniqueCleanup(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const executor = portfolio?.instances.find(
    (entry) =>
      entry.instanceId === portfolio.executorInstanceId &&
      entry.moduleId === "runner.develop_board_and_hand" &&
      entry.executionState === "executor",
  );
  const state = executor?.moduleState as DevelopmentState | undefined;
  if (
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "development" ||
    !state.signal.actionIds.includes(action.actionId)
  )
    throw Error("runner_unique_cleanup_executor_missing");
  return boundUniqueCleanupSelection(
    input,
    action,
    state.signal.uniqueCleanupChoice,
  );
}

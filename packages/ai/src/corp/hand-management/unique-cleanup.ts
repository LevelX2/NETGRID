import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  boundUniqueCleanupSelection,
  currentUniqueCleanup,
  uniqueCleanupBinding,
} from "../../actions/unique-cleanup-facts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";
import type { CorpHandManagementSignal } from "./hand-management-types";
import type { HandState } from "./hand-management-plan-module";

export function corpUniqueCleanupSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpHandManagementSignal | undefined {
  if (input.side !== "corp") return;
  const facts = currentUniqueCleanup(input);
  if (!facts) return;
  if (
    !candidates.some(
      (entry) =>
        entry.actionId === facts.action.actionId &&
        entry.semanticActionType === "choice.resolve",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      facts.action,
      "Materialize the current Hand-owned unique cleanup action.",
    );
  const ranked = facts.options
    .slice()
    .sort(
      (a, b) =>
        (b.card.advancementCounters ?? 0) - (a.card.advancementCounters ?? 0) ||
        Number(b.card.rezzed === true) - Number(a.card.rezzed === true) ||
        (b.card.counters?.recurring_credit ?? 0) -
          (a.card.counters?.recurring_credit ?? 0) ||
        a.card.instanceId.localeCompare(b.card.instanceId),
    );
  return {
    handPlanId: `unique:${facts.choice.choiceId}`,
    phase: "unique_cleanup",
    actionIds: [facts.action.actionId],
    exactActionRoute: true,
    agendaCount: 0,
    handSize: input.playerView.own.gripOrHq.length,
    maximumHandSize: input.playerView.own.maxHandSize,
    concretePurposeCode:
      "Resolve the current Unique rule while preserving known installed investment.",
    priorityClass: "P3",
    routeAllowed: true,
    value: 1000,
    evidenceCode: "corp_unique_keep_known_instance_investment",
    uniqueCleanupChoice: uniqueCleanupBinding(input, ranked[0]!.option.id),
  };
}

export function selectedCorpUniqueCleanup(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const executor = portfolio?.instances.find(
    (entry) =>
      entry.instanceId === portfolio.executorInstanceId &&
      entry.moduleId === "corp.hand_and_agenda_management" &&
      entry.executionState === "executor",
  );
  const state = executor?.moduleState as HandState | undefined;
  if (
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "hand" ||
    state.signal?.phase !== "unique_cleanup" ||
    !state.signal.actionIds.includes(action.actionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Resolve unique cleanup only from the current Hand executor's bound choice.",
    );
  return boundUniqueCleanupSelection(
    input,
    action,
    state.signal.uniqueCleanupChoice,
  );
}

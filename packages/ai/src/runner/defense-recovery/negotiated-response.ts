import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  bindNegotiatedOption,
  negotiatedChoiceFacts,
  requireBoundNegotiatedSelection,
  visibleNegotiationReplacementCost,
} from "../../actions/negotiated-choice-facts";
import type { DefenseState } from "./defense-types";

export function runnerNegotiatedResponse(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
) {
  if (input.side !== "runner") return;
  const f = negotiatedChoiceFacts(input);
  if (!f) return;
  if (
    !f.choice.source.endsWith(".response") ||
    !candidates.some(
      (a) =>
        a.actionId === f.action.actionId &&
        a.semanticActionType === "choice.resolve",
    )
  )
    throw Error("negotiated_runner_response_unbound");
  const accept = f.choice.options.find((item) => item.value === "accept");
  const decline = f.choice.options.find((item) => item.value === "decline");
  const amount = accept?.metadata?.amount;
  if (
    !accept ||
    !decline ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    decline.metadata?.amount !== amount
  )
    throw Error("negotiated_runner_terms_missing");
  const target = accept.card;
  const risk = target?.known
    ? target.controller === "runner"
      ? visibleNegotiationReplacementCost(target) + 1
      : 0
    : Math.max(
        0,
        ...(input.playerView.own.rig ?? []).map(
          (card) => visibleNegotiationReplacementCost(card) + 1,
        ),
      );
  return bindNegotiatedOption(f, amount >= risk ? accept.id : decline.id);
}

export function selectedRunnerNegotiatedResponse(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const executor = portfolio?.instances.find(
    (item) =>
      item.instanceId === portfolio.executorInstanceId &&
      item.moduleId === "runner.defense_and_recovery" &&
      item.executionState === "executor",
  );
  const current = executor?.moduleState as DefenseState | undefined;
  return requireBoundNegotiatedSelection(
    input,
    action,
    portfolio,
    current?.phase === "negotiated_response"
      ? current.signals.negotiatedChoiceBinding
      : undefined,
  );
}

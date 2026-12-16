import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  bindNegotiatedOption,
  negotiatedChoiceFacts,
  negotiatedRule,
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
  if (
    negotiatedRule(f.definitionId)?.transfer ===
    "initiator_agenda_point_to_responder"
  ) {
    const offer = f.choice.negotiatedAgendaOffer;
    if (!offer || amount !== 1)
      throw Error("negotiated_runner_agenda_terms_missing");
    const own = input.playerView.own;
    const pointsToWin = input.playerView.agendaPointsToWin - own.agendaPoints;
    if (pointsToWin <= 1) return bindNegotiatedOption(f, accept.id);
    // Duplicate definitions are consumed separately, and unknown targets never
    // gain card identity in this computation. They may hit the remaining rig.
    const rig = (own.rig ?? [])
      .filter((c) => c.known)
      .map((card) => ({
        definitionId: card.definitionId,
        value: visibleNegotiationReplacementCost(card),
      }));
    let risk = 0;
    for (const known of offer.knownTargets) {
      if (known.controller !== "runner") continue;
      const i = rig.findIndex(
        (card) => card.definitionId === known.definitionId,
      );
      if (i >= 0) risk += rig.splice(i, 1)[0]!.value;
    }
    const hidden = offer.targetCount - offer.knownTargets.length;
    risk += rig
      .sort((a, b) => b.value - a.value)
      .slice(0, hidden)
      .reduce((sum, card) => sum + card.value, 0);
    const pointValue = pointsToWin === 2 ? 7 : 4;
    return bindNegotiatedOption(f, pointValue >= risk ? accept.id : decline.id);
  }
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

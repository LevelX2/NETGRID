import {
  corpIceRezPaymentBalance,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { validateCorpIceRezPaymentFacts } from "../../actions/corp-ice-rez-payment-facts";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

import {
  currentDefenseIceRezPaymentChoice,
  type CorpDefenseIceRezPayment,
} from "./ice-rez-payment-current";

export function corpIceRezPaymentChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const choice = input.playerView.pendingChoice;
  const payment = currentDefenseIceRezPaymentChoice(input);
  const action = choice && exactCurrentChoiceAction(input, choice);
  if (
    !choice ||
    !payment ||
    !action ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    return undefined;
  return {
    kind: "generic",
    defenseId: `ice-rez-payment:${payment.quote.actionId}:${choice.stateVersion}`,
    serverId: payment.quote.serverId,
    phase: "resolve_ice_rez_payment",
    sourceDefinitionIds: [payment.quote.targetDefinitionId],
    targetIceInstanceId: payment.quote.targetCardInstanceId,
    actionIds: [action.actionId],
    urgent: true,
    value: 1,
    evidenceCode: "corp_current_engine_bound_ice_rez_payment",
    choiceResolution: {
      kind: "ice_rez_payment",
      choiceId: choice.choiceId,
      choiceSource: "corp.ice_rez_payment",
      sourceStateVersion: choice.stateVersion,
      targetIceInstanceId: payment.quote.targetCardInstanceId,
      payment,
    },
  };
}

export function validDefenseIceRezPayment(
  value: unknown,
): value is CorpDefenseIceRezPayment {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  const quote = validateCorpIceRezPaymentFacts(v.quote);
  if (
    Object.keys(v).some(
      (k) => !["quote", "selection", "regularCredits"].includes(k),
    ) ||
    !quote ||
    !Array.isArray(v.selection) ||
    v.selection.some(
      (s) =>
        !s ||
        typeof s !== "object" ||
        Object.keys(s).some(
          (k) => !["sourceCardInstanceId", "amount"].includes(k),
        ),
    )
  )
    return false;
  const balance = corpIceRezPaymentBalance(quote, v.selection);
  return !!balance?.canPay && balance.regularCredits === v.regularCredits;
}

export function selectedDefenseIceRezPayment(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
): {
  choiceId: string;
  selectedOptionIds: string[];
  selectedOptionAmounts: number[];
} {
  const choice = input.playerView.pendingChoice;
  const current = currentDefenseIceRezPaymentChoice(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signal = moduleState?.signals?.find(
    (s) =>
      s.phase === "resolve_ice_rez_payment" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const resolution = signal?.choiceResolution;
  if (
    !choice ||
    !current ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    moduleState?.kind !== "defense" ||
    resolution?.kind !== "ice_rez_payment" ||
    resolution.choiceId !== choice.choiceId ||
    resolution.choiceSource !== choice.source ||
    resolution.sourceStateVersion !== input.playerView.stateVersion ||
    resolution.targetIceInstanceId !== current.quote.targetCardInstanceId ||
    JSON.stringify(resolution.payment) !== JSON.stringify(current) ||
    !action.choiceRequirements?.some((r) => r.choiceId === choice.choiceId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind current ICE-rez payment amounts only from the selected corp.defend_servers plan, step, route and exact Engine choice.",
    );
  return {
    choiceId: choice.choiceId,
    selectedOptionIds: resolution.payment.selection.map(
      (s) => `ice_rez_credit:${s.sourceCardInstanceId}`,
    ),
    selectedOptionAmounts: resolution.payment.selection.map((s) => s.amount),
  };
}

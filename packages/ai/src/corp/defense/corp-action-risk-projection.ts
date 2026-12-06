import {
  CORP_ACTION_RISK_VERSION,
  type AiDecisionInput,
  type CorpActionRiskProjection,
  type LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

export function readCorpActionRiskProjection(
  input: AiDecisionInput,
  action: LegalAction,
): CorpActionRiskProjection {
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Provide a native Corp risk projection for this current action and state.",
    });
  };
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.timingPoint !== "corp_action.main" ||
    typeof action.payload?.corpActionRiskProjectionJson !== "string"
  )
    return fail();
  let quote: CorpActionRiskProjection;
  try {
    quote = JSON.parse(action.payload.corpActionRiskProjectionJson);
  } catch {
    return fail();
  }
  if (
    !quote ||
    quote.schemaVersion !== CORP_ACTION_RISK_VERSION ||
    quote.actionId !== action.actionId ||
    quote.stateVersion !== input.playerView.stateVersion ||
    typeof quote.complete !== "boolean" ||
    (quote.complete &&
      (quote.projectedView?.side !== "corp" ||
        quote.projectedView.stateVersion !== quote.stateVersion + 1 ||
        !corpRunnerWindowProjectionIsBound(
          quote.runnerWindow,
          quote.stateVersion + 1,
        )))
  )
    return fail();
  if (
    quote.complete &&
    quote.agendaInstallContinuations?.some(
      (continuation) =>
        typeof continuation.agendaCardId !== "string" ||
        typeof continuation.targetServerId !== "string" ||
        !Number.isSafeInteger(continuation.clickCost) ||
        continuation.clickCost < 0 ||
        !Number.isSafeInteger(continuation.creditCost) ||
        continuation.creditCost < 0 ||
        (continuation.complete &&
          (continuation.projectedView?.side !== "corp" ||
            continuation.projectedView.stateVersion !==
              quote.stateVersion + 2 ||
            !corpRunnerWindowProjectionIsBound(
              continuation.runnerWindow,
              quote.stateVersion + 2,
            ))),
    )
  )
    return fail();
  return quote;
}

export function corpRunnerWindowProjectionIsBound(
  value: unknown,
  baseVersion: number,
): boolean {
  if (!value || typeof value !== "object") return false;
  const quote =
    value as import("@netgrid/shared").CorpRunnerWindowRiskProjection;
  if (quote.complete === false) return typeof quote.reason === "string";
  return (
    quote.complete === true &&
    (quote.additionalActions === 0 || quote.additionalActions === 1) &&
    quote.projectedView?.side === "corp" &&
    quote.projectedView.activeSide === "runner" &&
    quote.projectedView.timingPoint === "runner_action.main" &&
    quote.projectedView.stateVersion === baseVersion + quote.additionalActions
  );
}

import { parseCanonicalCapabilityId } from "@netgrid/cards/planning";
import {
  isRunId,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import {
  validRunnerRunContinuationBoard,
  inputWithRunContinuationBoard,
} from "./runner-run-continuation-board";
import { actionMatchesCurrentDecision } from "./current-legal-action";

const count = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
export function validateRunnerRunActionQuote(action: LegalAction) {
  const q = action.runnerRunActionQuote;
  if (!q) return;
  const fail = (): never => {
    throw Object.assign(new Error("runner_run_action_quote_invalid"), {
      code: "runner_run_action_quote_invalid",
      owner: "action_semantics",
      actionId: action.actionId,
      stateVersion: action.expiresAtStateVersion,
    });
  };
  if (
    Object.keys(q).some(
      (k) =>
        ![
          "schemaVersion",
          "visibility",
          "actionId",
          "actionType",
          "stateVersion",
          "timingPoint",
          "runId",
          "sourceCardInstanceId",
          "sourceDefinitionId",
          "capabilityKey",
          "capabilityId",
          "price",
          "condition",
          "continuation",
          "complete",
          "reason",
          "payment",
          "after",
          "runAfter",
        ].includes(k),
    ) ||
    q.schemaVersion !== "runner-run-action-quote-v1" ||
    q.visibility !== "runner_private" ||
    (q.condition ===
    "after_current_action_costs_and_effects_before_run_continuation"
      ? action.payload?.strengthCounterTransfer !== true ||
        !["movement", "forced_jack_out", "delayed_successful_run"].includes(
          q.continuation ?? "",
        )
      : q.condition !== "after_current_action_costs_and_effects" ||
        q.continuation !== undefined) ||
    action.side !== "runner" ||
    !["trigger_ability", "continue_run"].includes(q.actionType) ||
    q.actionType !== action.type ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.timingPoint !== action.timingPoint ||
    !isRunId(q.runId) ||
    q.runId !== action.payload?.runId ||
    q.sourceCardInstanceId !== action.source ||
    !count(q.sourceDefinitionId) ||
    q.sourceDefinitionId === 0 ||
    typeof q.capabilityKey !== "string" ||
    q.capabilityKey.length === 0 ||
    q.sourceDefinitionId !== action.payload?.sourceDefinitionId ||
    q.capabilityKey !== action.payload?.cardImplementationAbilityKey ||
    parseCanonicalCapabilityId(q.capabilityId).cardDefinitionId !==
      q.sourceDefinitionId ||
    parseCanonicalCapabilityId(q.capabilityId).capabilityKey !==
      q.capabilityKey ||
    q.capabilityId !== action.payload?.cardImplementationAbilityId ||
    action.abilityRef?.sourceCardInstanceId !== q.sourceCardInstanceId ||
    action.abilityRef.sourceAbilityId !== q.capabilityId ||
    !count(q.price) ||
    action.costs.some(
      (c) => Object.keys(c).some((k) => k !== "credits") || !count(c.credits),
    ) ||
    action.costs.reduce((sum, c) => sum + c.credits!, 0) !== q.price
  )
    return fail();
  if (!q.complete) {
    if (
      q.complete !== false ||
      !["payment_support_choice", "run_spend_limit"].includes(q.reason) ||
      "payment" in q ||
      "after" in q ||
      "runAfter" in q
    )
      return fail();
    return structuredClone(q);
  }
  if (
    !q.payment ||
    Object.keys(q.payment).some(
      (k) =>
        ![
          "normalCreditsSpent",
          "hostedCreditsSpent",
          "badPublicityCreditsSpent",
          "temporaryRunCreditsSpent",
        ].includes(k),
    ) ||
    !Object.values(q.payment).every(count) ||
    Object.keys(q.payment).length !== 4 ||
    Object.values(q.payment).reduce((a, b) => a + b, 0) !== q.price ||
    !validRunnerRunContinuationBoard(q.after) ||
    !q.runAfter ||
    Object.keys(q.runAfter).some(
      (k) => !["badPublicityCredits", "runnerRunTemporaryCredits"].includes(k),
    ) ||
    !count(q.runAfter.badPublicityCredits) ||
    (q.runAfter.runnerRunTemporaryCredits &&
      (!count(q.runAfter.runnerRunTemporaryCredits.remaining) ||
        !count(q.runAfter.runnerRunTemporaryCredits.sourceDefinitionId) ||
        q.runAfter.runnerRunTemporaryCredits.returnUnusedAtRunEnd !== true))
  )
    return fail();
  return structuredClone(q);
}

/** Applies facts only for assessment; no projected action or pass receipt is created. */
export function inputAfterRunnerRunAction(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerRunActionQuote(action);
  if (
    !q ||
    !actionMatchesCurrentDecision(input, action) ||
    !input.legalActions.includes(action) ||
    input.side !== "runner" ||
    input.playerView.run?.runId !== q.runId
  )
    return;
  if (!q.complete) return { quote: q };
  const before = input.playerView.run;
  if (
    q.after.own.credits !==
      input.playerView.own.credits - q.payment.normalCreditsSpent ||
    q.runAfter.badPublicityCredits !==
      (before.badPublicityCredits ?? 0) - q.payment.badPublicityCreditsSpent ||
    (q.runAfter.runnerRunTemporaryCredits?.remaining ?? 0) !==
      (before.runnerRunTemporaryCredits?.remaining ?? 0) -
        q.payment.temporaryRunCreditsSpent ||
    q.runAfter.runnerRunTemporaryCredits?.sourceDefinitionId !==
      before.runnerRunTemporaryCredits?.sourceDefinitionId
  )
    throw new Error("runner_run_action_payment_state_mismatch");
  const after = inputWithRunContinuationBoard(input, q.after);
  after.playerView.run = { ...before, ...q.runAfter };
  return { quote: q, after };
}

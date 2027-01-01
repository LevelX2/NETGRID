import { actionCreditCost } from "../runtime/action-cost";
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
import { sanitizeVisibleEffectiveIceRunQuote } from "./visible-effective-ice-run-quote";

/** A return can change counter-based conditions on the remaining packet. */
export function requiresBreakerSourceQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  return (
    action.type === "break_subroutine" &&
    (action.costs.some((c) => c.trashInstalledCardId !== undefined) ||
      action.runnerRunActionQuote !== undefined ||
      (action.payload?.breakerReturnsToGripOnBreak === true &&
        input.playerView.run?.encounteredIce?.effectiveRunQuote?.subroutines.some(
          (s) => s.runnerIcebreakerCounterConditionMet !== undefined,
        ) === true))
  );
}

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
          "encounterAfter",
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
    !["trigger_ability", "continue_run", "break_subroutine"].includes(
      q.actionType,
    ) ||
    q.actionType !== action.type ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.timingPoint !== action.timingPoint ||
    !isRunId(q.runId) ||
    (action.type !== "break_subroutine" && q.runId !== action.payload?.runId) ||
    q.sourceCardInstanceId !== action.source ||
    !count(q.sourceDefinitionId) ||
    q.sourceDefinitionId === 0 ||
    typeof q.capabilityKey !== "string" ||
    q.capabilityKey.length === 0 ||
    (action.type !== "break_subroutine" &&
      q.sourceDefinitionId !== action.payload?.sourceDefinitionId) ||
    q.capabilityKey !== action.payload?.cardImplementationAbilityKey ||
    parseCanonicalCapabilityId(q.capabilityId).cardDefinitionId !==
      q.sourceDefinitionId ||
    parseCanonicalCapabilityId(q.capabilityId).capabilityKey !==
      q.capabilityKey ||
    q.capabilityId !== action.payload?.cardImplementationAbilityId ||
    action.abilityRef?.sourceCardInstanceId !== q.sourceCardInstanceId ||
    action.abilityRef.sourceAbilityId !== q.capabilityId ||
    !count(q.price) ||
    action.costs.some((c) =>
      c.trashInstalledCardId !== undefined
        ? action.type !== "break_subroutine" ||
          Object.keys(c).length !== 1 ||
          c.trashInstalledCardId !== action.source
        : Object.keys(c).some((k) => k !== "credits") || !count(c.credits),
    ) ||
    (action.type === "break_subroutine" &&
      action.costs.filter((c) => c.trashInstalledCardId === action.source)
        .length !==
        (action.payload?.breakerReturnsToGripOnBreak === true ? 0 : 1)) ||
    actionCreditCost(action) !== q.price
  )
    return fail();
  if (!q.complete) {
    if (
      q.complete !== false ||
      ![
        "payment_support_choice",
        "run_spend_limit",
        "unresolved_transition",
      ].includes(q.reason) ||
      "payment" in q ||
      "after" in q ||
      "runAfter" in q ||
      "encounterAfter" in q
    )
      return fail();
    return structuredClone(q);
  }
  if (
    "reason" in q ||
    (action.type === "break_subroutine"
      ? !q.encounterAfter ||
        Object.keys(q.encounterAfter).some(
          (k) =>
            ![
              "iceInstanceId",
              "remainingSubroutineIds",
              "gripSizeAfterBreak",
              "temporaryIceRunQuote",
            ].includes(k),
        ) ||
        q.encounterAfter.iceInstanceId !== action.payload?.iceId ||
        !count(q.encounterAfter.gripSizeAfterBreak) ||
        !Array.isArray(q.encounterAfter.remainingSubroutineIds) ||
        q.encounterAfter.remainingSubroutineIds.some(
          (id) => typeof id !== "string" || !id,
        ) ||
        new Set(q.encounterAfter.remainingSubroutineIds).size !==
          q.encounterAfter.remainingSubroutineIds.length ||
        q.after?.own.rig?.some((c) => c.instanceId === q.sourceCardInstanceId)
      : q.encounterAfter !== undefined) ||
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
    !validRunnerRunContinuationBoard(q.after, q.stateVersion) ||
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
  const clean = structuredClone(q);
  if (clean.encounterAfter?.temporaryIceRunQuote !== undefined) {
    const packet = sanitizeVisibleEffectiveIceRunQuote(
      clean.encounterAfter.temporaryIceRunQuote,
    );
    if (
      !packet ||
      packet.iceGeometry?.kind !== "temporary" ||
      packet.iceInstanceId !== clean.encounterAfter.iceInstanceId ||
      packet.iceDefinitionId !== action.payload?.targetIceDefinitionId ||
      clean.after.servers.some((s) =>
        s.ice.some((c) => c.instanceId === packet.iceInstanceId),
      )
    )
      return fail();
    clean.encounterAfter.temporaryIceRunQuote = packet;
  }
  return clean;
}

/** Applies facts only for assessment; no projected action or pass receipt is created. */
export function inputAfterRunnerRunAction(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerRunActionQuote(action);
  if (
    !q &&
    requiresBreakerSourceQuote(input, action) &&
    input.legalActions.includes(action)
  )
    throw Object.assign(new Error("runner_breaker_source_quote_missing"), {
      code: "runner_breaker_source_quote_missing",
      owner: "action_semantics",
      actionId: action.actionId,
      stateVersion: action.expiresAtStateVersion,
    });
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
    action.type === "break_subroutine" &&
    input.playerView.own.rig?.find(
      (c) => c.instanceId === q.sourceCardInstanceId,
    )?.definitionId !== q.sourceDefinitionId
  )
    throw Error("runner_breaker_source_quote_identity_invalid");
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
  if (q.encounterAfter) {
    const gained =
      q.encounterAfter.gripSizeAfterBreak -
      input.playerView.own.gripOrHq.length;
    if (
      gained !== 0 &&
      !(gained === 1 && action.payload?.breakerReturnsToGripOnBreak === true)
    )
      throw Error("runner_breaker_source_quote_grip_invalid");
    const temporary = q.encounterAfter.temporaryIceRunQuote;
    const current = before.encounteredIce;
    if (
      temporary &&
      (!current?.known ||
        current.rezzed ||
        current.instanceId !== temporary.iceInstanceId ||
        current.definitionId !== temporary.iceDefinitionId ||
        current.effectiveRunQuote?.iceGeometry?.kind !== "temporary")
    )
      throw Error("runner_breaker_source_quote_packet_invalid");
    const ice =
      temporary && current
        ? { ...current, effectiveRunQuote: temporary }
        : q.after.servers
            .flatMap((s) => s.ice)
            .find((c) => c.instanceId === q.encounterAfter!.iceInstanceId);
    if (
      !ice?.effectiveRunQuote ||
      q.encounterAfter.remainingSubroutineIds.some(
        (id) => !ice.effectiveRunQuote!.subroutines.some((s) => s.id === id),
      )
    )
      throw Error("runner_breaker_source_quote_packet_invalid");
    after.playerView.run.encounteredIce = ice;
  }
  return { quote: q, after };
}

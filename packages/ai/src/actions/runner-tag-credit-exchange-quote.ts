import { engineQuoteContractFailure } from "./engine-quote-contract-failure";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type {
  LegalAction,
  RunnerTagCreditExchangeQuote,
} from "@netgrid/shared";
const count = (n: unknown): n is number =>
  Number.isSafeInteger(n) && Number(n) >= 0;

/** Validate the current source, exact capability and optional choice binding. */
export function currentTagCreditExchangeQuote(
  action: LegalAction,
  supplied = action.runnerTagCreditExchangeQuote,
): RunnerTagCreditExchangeQuote | undefined {
  const q = supplied;
  if (!q) return;
  const closed = (value: object, keys: string[]) =>
    Object.keys(value).length === keys.length &&
    keys.every((k) => Object.hasOwn(value, k));

  const fail = (): never => {
    throw engineQuoteContractFailure(
      action,
      "Supply a complete current tag-credit exchange quote bound to the exact source, capability, action and optional choice.",
    );
  };
  if (
    !closed(q, [
      "schemaVersion",
      "visibility",
      "context",
      "actionId",
      "stateVersion",
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "capabilityId",
      "tagAmount",
      "creditAmount",
      "eligible",
      ...(q.choice ? ["choice"] : []),
      "complete",
      ...(q.complete
        ? ["after", "handCountAfterSourceCosts", "budgets"]
        : ["reason"]),
    ])
  )
    return fail();
  if (q.choice && !closed(q.choice, ["choiceId", "optionId"])) return fail();
  const rule = planningCardByDefinitionId(
    q.sourceDefinitionId,
  )?.engine.successfulRunFollowups?.find(
    (r) =>
      r.kind === "optional_tags_for_credits" &&
      canonicalCapabilityId(q.sourceDefinitionId, r.capabilityKey) ===
        q.capabilityId,
  );
  if (
    q.schemaVersion !== 1 ||
    q.visibility !== "runner_private" ||
    action.side !== "runner" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    typeof q.sourceCardInstanceId !== "string" ||
    !rule ||
    rule.kind !== "optional_tags_for_credits" ||
    q.tagAmount !== rule.tagAmount ||
    q.creditAmount !== rule.creditAmount ||
    typeof q.eligible !== "boolean"
  )
    return fail();
  if (q.context === "after_install_before_first_success") {
    if (
      action.type !== "install_card" ||
      q.sourceCardInstanceId !== action.source ||
      q.choice !== undefined
    )
      return fail();
  } else if (q.context === "current_successful_run_exchange") {
    if (
      action.type !== "resolve_choice" ||
      !q.choice ||
      q.choice.optionId !== "take_tags" ||
      !action.choiceRequirements?.some(
        (r) =>
          r.choiceId === q.choice!.choiceId &&
          r.optionIds.includes(q.choice!.optionId),
      )
    )
      return fail();
  } else if (q.context === "before_current_run_first_success") {
    if (action.type !== "start_run" || q.choice !== undefined) return fail();
  } else return fail();
  if (!q.complete) {
    if (q.complete !== false || q.reason !== "source_response_required")
      return fail();
    return { ...q };
  }
  if (
    !q.after ||
    !count(q.after.own.credits) ||
    !count(q.handCountAfterSourceCosts) ||
    !Array.isArray(q.budgets) ||
    new Set(q.budgets.map((b) => b.creditsBefore)).size !== q.budgets.length ||
    (q.eligible &&
      !q.budgets.some((b) => b.creditsBefore === q.after.own.credits)) ||
    (!q.eligible && q.budgets.length)
  )
    return fail();
  for (const b of q.budgets) {
    if (
      !closed(b, [
        "creditsBefore",
        "complete",
        ...(b.complete ? ["outcomes"] : ["reason"]),
      ])
    )
      return fail();
    if (!count(b.creditsBefore) || b.creditsBefore > q.after.own.credits)
      return fail();
    if (!b.complete) {
      if (
        b.complete !== false ||
        ![
          "tag_response_required",
          "damage_response_required",
          "damage_quote_budget_exhausted",
        ].includes(b.reason)
      )
        return fail();
      continue;
    }
    if (
      !Array.isArray(b.outcomes) ||
      !b.outcomes.length ||
      b.outcomes.some(
        (o) =>
          !closed(o, [
            "receivedTags",
            "gainedCredits",
            "creditsAfter",
            "tagsAfter",
            "handAfter",
            "damage",
            "flatline",
          ]) ||
          ![
            o.receivedTags,
            o.gainedCredits,
            o.creditsAfter,
            o.tagsAfter,
            o.handAfter,
            o.damage,
          ].every(count) ||
          o.receivedTags > q.tagAmount ||
          typeof o.flatline !== "boolean" ||
          ((o.flatline || o.receivedTags !== q.tagAmount) &&
            o.gainedCredits !== 0),
      )
    )
      return fail();
  }
  return structuredClone(q);
}

import type {
  VisiblePrintedTraceResponse,
  VisiblePrintedTraceResponseFrontier,
} from "@netgrid/shared";
import {
  modeFactClosed as closed,
  modeFactId as id,
  modeFactIds as ids,
  modeFactNatural as natural,
  modeFactRecord as record,
} from "./printed-mode-fact-validation";

const amounts = [
  "corpGeneralCreditsSpent",
  "runnerGeneralCreditsSpent",
  "runnerRestrictedCreditsSpent",
  "runnerCreditsLost",
  "runnerCreditsGained",
  "tagsBeforePrevention",
  "tagsAdded",
  "runnerFutureActionsForgone",
  "remainingCorpGeneralCredits",
  "remainingRunnerGeneralCredits",
] as const;

function response(value: unknown): value is VisiblePrintedTraceResponse {
  if (
    !record(value) ||
    !closed(value, [
      "responseId",
      "kind",
      "outcome",
      ...amounts,
      "consumedPublicSourceIds",
      "tappedPublicSourceIds",
      "remainingTraceCreditSources",
    ]) ||
    !id(value.responseId) ||
    ![
      "zero_payment",
      "pay_link",
      "trace_start_failure",
      "prevent_tag",
    ].includes(String(value.kind)) ||
    !["success", "failure"].includes(String(value.outcome)) ||
    !amounts.every((key) => natural(value[key])) ||
    !ids(value.consumedPublicSourceIds) ||
    !ids(value.tappedPublicSourceIds) ||
    !Array.isArray(value.remainingTraceCreditSources) ||
    !value.remainingTraceCreditSources.every(
      (source) =>
        record(source) &&
        closed(source, ["sourceCardInstanceId", "amount", "counter"]) &&
        id(source.sourceCardInstanceId) &&
        natural(source.amount) &&
        ["bit", "recurring_credit"].includes(String(source.counter)),
    ) ||
    new Set(
      value.remainingTraceCreditSources.map(
        (source) => source.sourceCardInstanceId,
      ),
    ).size !== value.remainingTraceCreditSources.length ||
    (value.tagsAdded as number) > (value.tagsBeforePrevention as number)
  )
    return false;
  if (
    value.outcome === "failure" &&
    (value.tagsBeforePrevention !== 0 ||
      value.tagsAdded !== 0 ||
      value.runnerCreditsLost !== 0)
  )
    return false;
  return (
    value.kind !== "trace_start_failure" ||
    (value.outcome === "failure" &&
      value.corpGeneralCreditsSpent === 0 &&
      value.runnerGeneralCreditsSpent === 0 &&
      value.runnerRestrictedCreditsSpent === 0 &&
      value.consumedPublicSourceIds.length > 0)
  );
}

/** A complete Engine response set, not a suggested bid or a tag-value model. */
export function sanitizePrintedTraceResponseFrontier(
  value: unknown,
): VisiblePrintedTraceResponseFrontier | undefined {
  if (
    !record(value) ||
    !closed(value, [
      "schemaVersion",
      "profile",
      "corpBidVisibility",
      "complete",
      "unknownReason",
      "bids",
    ]) ||
    value.schemaVersion !== 1 ||
    !["modern_open", "classic_blind", "classic_blind_corp_ties"].includes(
      String(value.profile),
    ) ||
    value.corpBidVisibility !==
      (value.profile === "modern_open" ? "immediate" : "after_both_commit") ||
    typeof value.complete !== "boolean" ||
    !Array.isArray(value.bids)
  )
    return undefined;
  if (!value.complete) {
    if (
      value.bids.length !== 0 ||
      ![
        "hidden_runner_support",
        "additional_trace_response",
        "unmodeled_tag_prevention",
        "credit_gain_replacement_choice_required",
      ].includes(String(value.unknownReason))
    )
      return undefined;
  } else {
    if (
      value.unknownReason !== undefined ||
      value.bids.length === 0 ||
      value.bids.length > 2 ||
      !value.bids.some((entry) => entry?.bid === 0) ||
      !value.bids.every(
        (entry) =>
          record(entry) &&
          closed(entry, ["bid", "responses"]) &&
          natural(entry.bid) &&
          Array.isArray(entry.responses) &&
          entry.responses.length > 0 &&
          entry.responses.every(response) &&
          entry.responses.every(
            (reply) => reply.corpGeneralCreditsSpent <= (entry.bid as number),
          ) &&
          new Set(entry.responses.map((reply) => reply.responseId)).size ===
            entry.responses.length,
      ) ||
      new Set(value.bids.map((entry) => entry.bid)).size !== value.bids.length
    )
      return undefined;
  }
  return structuredClone(value) as VisiblePrintedTraceResponseFrontier;
}

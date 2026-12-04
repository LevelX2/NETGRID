import {
  isCardDefinitionId,
  type VisiblePrintedSubroutineModeOutcomeQuote,
} from "@netgrid/shared";
import { sanitizeVisibleEffectiveIceRunQuote } from "./visible-effective-ice-run-quote";
import { traceComparisonIsSuccessful } from "@netgrid/engine";
import { sanitizePrintedModeFollowupQuote } from "./printed-mode-followup-facts";
import { sanitizePrintedTraceResponseFrontier } from "./printed-mode-trace-response-facts";

const natural = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const closed = (v: Record<string, unknown>, keys: string[]) =>
  Object.keys(v).every((key) => keys.includes(key));

/** Positive boundary for public mode facts, not an outcome evaluator. */
export function sanitizePrintedModeOutcomeQuote(
  value: unknown,
): VisiblePrintedSubroutineModeOutcomeQuote | undefined {
  if (
    !record(value) ||
    !closed(value, [
      "sourceMaintenance",
      "runnerActionsLost",
      "repairCost",
      "followingIce",
      "trace",
      "corpFollowupQuote",
    ]) ||
    typeof value.sourceMaintenance !== "boolean" ||
    (value.runnerActionsLost !== undefined &&
      !natural(value.runnerActionsLost)) ||
    !Array.isArray(value.followingIce) ||
    value.followingIce.length > 128
  )
    return undefined;
  const corpFollowupQuote =
    value.corpFollowupQuote === undefined
      ? undefined
      : sanitizePrintedModeFollowupQuote(value.corpFollowupQuote);
  if (value.corpFollowupQuote !== undefined && !corpFollowupQuote)
    return undefined;
  const repair = value.repairCost;
  if (
    value.sourceMaintenance
      ? !record(repair) ||
        !closed(repair, ["actions", "credits"]) ||
        !natural(repair.actions) ||
        !natural(repair.credits)
      : repair !== undefined
  )
    return undefined;
  const followingIce = value.followingIce.map((ice) => {
    if (
      !record(ice) ||
      !closed(ice, [
        "instanceId",
        "definitionId",
        "strength",
        "subtypes",
        "effectiveRunQuote",
      ]) ||
      typeof ice.instanceId !== "string" ||
      !ice.instanceId ||
      !isCardDefinitionId(ice.definitionId) ||
      typeof ice.strength !== "number" ||
      !Number.isSafeInteger(ice.strength) ||
      !Array.isArray(ice.subtypes) ||
      !ice.subtypes.every(
        (subtype): subtype is string =>
          typeof subtype === "string" && !!subtype,
      )
    )
      return undefined;
    const quote = sanitizeVisibleEffectiveIceRunQuote(ice.effectiveRunQuote);
    if (
      !quote ||
      quote.iceInstanceId !== ice.instanceId ||
      quote.iceDefinitionId !== ice.definitionId
    )
      return undefined;
    return {
      instanceId: ice.instanceId,
      definitionId: ice.definitionId,
      strength: ice.strength,
      subtypes: ice.subtypes.slice() as string[],
      effectiveRunQuote: quote,
    };
  });
  if (
    followingIce.some((ice) => !ice) ||
    new Set(followingIce.map((ice) => ice!.instanceId)).size !==
      followingIce.length
  )
    return undefined;
  const trace = value.trace;
  if (
    trace !== undefined &&
    (!record(trace) ||
      !closed(trace, [
        "profile",
        "corpBaseStrength",
        "regularCreditBalance",
        "regularCreditBidLimit",
        "fundingUnknownReason",
        "responseKnown",
        "responseUnknownReason",
        "runnerMaximumStrength",
        "guaranteedSuccessBid",
        "automaticSuccess",
        "automaticAdditionalTags",
        "publicResponseFrontier",
      ]) ||
      !["modern_open", "classic_blind", "classic_blind_corp_ties"].includes(
        String(trace.profile),
      ) ||
      !natural(trace.corpBaseStrength) ||
      (trace.regularCreditBalance !== undefined &&
        !natural(trace.regularCreditBalance)) ||
      (trace.regularCreditBidLimit !== undefined &&
        (!natural(trace.regularCreditBidLimit) ||
          !natural(trace.regularCreditBalance) ||
          trace.regularCreditBidLimit > trace.regularCreditBalance)) ||
      (trace.fundingUnknownReason !== undefined &&
        (trace.fundingUnknownReason !==
          "credit_gain_replacement_choice_required" ||
          trace.regularCreditBalance !== undefined ||
          trace.regularCreditBidLimit !== undefined ||
          trace.guaranteedSuccessBid !== undefined)) ||
      typeof trace.responseKnown !== "boolean" ||
      (trace.responseKnown &&
        trace.fundingUnknownReason === undefined &&
        !natural(trace.regularCreditBidLimit)) ||
      (trace.responseUnknownReason === "hidden_runner_support" &&
        (trace.regularCreditBalance !== undefined ||
          trace.regularCreditBidLimit !== undefined ||
          trace.runnerMaximumStrength !== undefined)) ||
      (trace.responseKnown
        ? trace.responseUnknownReason !== undefined
        : !["hidden_runner_support", "additional_trace_response"].includes(
            String(trace.responseUnknownReason),
          )) ||
      (trace.runnerMaximumStrength !== undefined &&
        !natural(trace.runnerMaximumStrength)) ||
      (trace.guaranteedSuccessBid !== undefined &&
        (!natural(trace.guaranteedSuccessBid) ||
          !trace.responseKnown ||
          !natural(trace.regularCreditBidLimit) ||
          trace.guaranteedSuccessBid > trace.regularCreditBidLimit)) ||
      typeof trace.automaticSuccess !== "boolean" ||
      !natural(trace.automaticAdditionalTags) ||
      (!trace.automaticSuccess && trace.automaticAdditionalTags !== 0))
  )
    return undefined;
  const publicResponseFrontier =
    record(trace) && trace.publicResponseFrontier !== undefined
      ? sanitizePrintedTraceResponseFrontier(trace.publicResponseFrontier)
      : undefined;
  if (
    record(trace) &&
    trace.publicResponseFrontier !== undefined &&
    (!publicResponseFrontier ||
      publicResponseFrontier.profile !== trace.profile ||
      (publicResponseFrontier.complete &&
        (!natural(trace.regularCreditBidLimit) ||
          publicResponseFrontier.bids.some(
            (entry) => entry.bid > (trace.regularCreditBidLimit as number),
          ))))
  )
    return undefined;
  if (record(trace) && trace.guaranteedSuccessBid !== undefined) {
    const profile = trace.profile as NonNullable<
      VisiblePrintedSubroutineModeOutcomeQuote["trace"]
    >["profile"];
    const bid = trace.guaranteedSuccessBid as number;
    if (
      trace.automaticSuccess
        ? bid !== 0
        : !natural(trace.runnerMaximumStrength) ||
          !traceComparisonIsSuccessful(
            profile,
            (trace.corpBaseStrength as number) + bid,
            trace.runnerMaximumStrength,
          ) ||
          (bid > 0 &&
            traceComparisonIsSuccessful(
              profile,
              (trace.corpBaseStrength as number) + bid - 1,
              trace.runnerMaximumStrength,
            ))
    )
      return undefined;
  }
  return {
    ...(corpFollowupQuote ? { corpFollowupQuote } : {}),
    sourceMaintenance: value.sourceMaintenance,
    ...(natural(value.runnerActionsLost)
      ? { runnerActionsLost: value.runnerActionsLost }
      : {}),
    ...(record(repair)
      ? {
          repairCost: {
            actions: repair.actions as number,
            credits: repair.credits as number,
          },
        }
      : {}),
    followingIce:
      followingIce as VisiblePrintedSubroutineModeOutcomeQuote["followingIce"],
    ...(record(trace)
      ? {
          trace: {
            ...(publicResponseFrontier ? { publicResponseFrontier } : {}),
            profile: trace.profile as NonNullable<
              VisiblePrintedSubroutineModeOutcomeQuote["trace"]
            >["profile"],
            corpBaseStrength: trace.corpBaseStrength as number,
            ...(trace.regularCreditBalance !== undefined
              ? { regularCreditBalance: trace.regularCreditBalance as number }
              : {}),
            ...(trace.regularCreditBidLimit !== undefined
              ? { regularCreditBidLimit: trace.regularCreditBidLimit as number }
              : {}),
            ...(trace.fundingUnknownReason !== undefined
              ? {
                  fundingUnknownReason:
                    "credit_gain_replacement_choice_required" as const,
                }
              : {}),
            responseKnown: trace.responseKnown as boolean,
            ...(trace.responseUnknownReason !== undefined
              ? {
                  responseUnknownReason: trace.responseUnknownReason as
                    | "hidden_runner_support"
                    | "additional_trace_response",
                }
              : {}),
            ...(trace.runnerMaximumStrength !== undefined
              ? { runnerMaximumStrength: trace.runnerMaximumStrength as number }
              : {}),
            ...(trace.guaranteedSuccessBid !== undefined
              ? { guaranteedSuccessBid: trace.guaranteedSuccessBid as number }
              : {}),
            automaticSuccess: trace.automaticSuccess as boolean,
            automaticAdditionalTags: trace.automaticAdditionalTags as number,
          },
        }
      : {}),
  };
}

import type { VisibleCorpIceCounterRepairQuote } from "@netgrid/shared";
import { validateEncounterStrengthProjection } from "./current-encounter-strength-quote";
import type { VisibleEffectiveIceRunQuote } from "@netgrid/shared";

const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;

export function validateIceCounterRepairQuote(
  value: unknown,
): VisibleCorpIceCounterRepairQuote {
  const invalid = (): never => {
    throw Error("invalid_ice_counter_repair_quote");
  };
  if (!record(value)) return invalid();
  const keys = [
    "schemaVersion",
    "kind",
    "condition",
    "actionId",
    "stateVersion",
    "capabilityKey",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "targetIceInstanceId",
    "targetDefinitionId",
    "targetServerId",
    "counterType",
    "countersRemoved",
    "creditCost",
    "clickCost",
    "complete",
    ...(value.complete === true
      ? [
          "corpCreditsAfter",
          "corpClicksAfter",
          "remainingEndTheRunCount",
          "before",
          "after",
          "beforeExchange",
          "afterExchange",
        ]
      : ["reason"]),
  ];
  if (
    Object.keys(value).some((k) => !keys.includes(k)) ||
    value.schemaVersion !== 1 ||
    value.kind !== "repair_ice_counters" ||
    value.condition !== "same_board_and_visible_runner_budget" ||
    value.counterType !== "strain" ||
    ![
      "actionId",
      "capabilityKey",
      "sourceCardInstanceId",
      "targetIceInstanceId",
      "targetServerId",
    ].every((k) => text(value[k])) ||
    ![
      "stateVersion",
      "sourceDefinitionId",
      "targetDefinitionId",
      "countersRemoved",
      "creditCost",
      "clickCost",
    ].every((k) => integer(value[k])) ||
    Number(value.sourceDefinitionId) <= 0 ||
    Number(value.targetDefinitionId) <= 0 ||
    Number(value.countersRemoved) <= 0 ||
    (value.complete !== true && value.complete !== false)
  )
    return invalid();
  if (value.complete) {
    if (
      !integer(value.corpCreditsAfter) ||
      !integer(value.corpClicksAfter) ||
      !integer(value.remainingEndTheRunCount)
    )
      return invalid();
    // Repair can remove a conditional subroutine as well as restore strength.
    const count = (quote: unknown): number => {
      if (!record(quote) || !Array.isArray(quote.subroutines)) return invalid();
      return (quote as VisibleEffectiveIceRunQuote).subroutines.filter(
        (s) => s.type === "end_the_run",
      ).length;
    };
    const counts = [count(value.before), count(value.after)] as const;
    if (counts[1] !== value.remainingEndTheRunCount) return invalid();
    validateEncounterStrengthProjection(value, invalid, counts);
  } else if (!text(value.reason)) return invalid();
  return structuredClone(value) as VisibleCorpIceCounterRepairQuote;
}

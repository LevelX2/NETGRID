import type { VisibleCorpEncounterStrengthPreparationQuote } from "@netgrid/shared";
import {
  sameStructure,
  validateEncounterStrengthProjection,
  validateEncounterStrengthLifecycle,
} from "./current-encounter-strength-quote";

const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v) &&
  Object.getPrototypeOf(v) === Object.prototype;
const closed = (v: object, keys: string[]) =>
  Object.keys(v).every((k) => keys.includes(k));

/** Closed transport validation only. The Engine owns costs and rule projection. */
export function validateEncounterStrengthPreparationQuote(
  value: unknown,
): VisibleCorpEncounterStrengthPreparationQuote {
  const invalid = (): never => {
    throw new Error("invalid_encounter_strength_preparation_quote");
  };
  if (!record(value)) return invalid();
  const base = [
    "schemaVersion",
    "kind",
    "condition",
    "context",
    "actionId",
    "stateVersion",
    "runId",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "sourceServerId",
    "targetServerId",
    "iceOrder",
    "capabilityKey",
    "sourceTrashed",
    "expires",
    "complete",
  ];
  if (
    !closed(value, [
      ...base,
      ...(value.complete === true
        ? [
            "targetIceInstanceId",
            "targetDefinitionId",
            "actionCredits",
            "actionClicks",
            "rezCredits",
            "activationCredits",
            "corpCreditsAfterPreparationAndUse",
            "remainingEndTheRunCount",
            "before",
            "after",
            "beforeExchange",
            "afterExchange",
            "encounterEndCounter",
          ]
        : ["reason"]),
    ]) ||
    value.schemaVersion !== 1 ||
    value.kind !== "prepare_encounter_strength" ||
    value.condition !== "same_board_and_visible_runner_budget" ||
    !["install", "rez"].includes(String(value.context)) ||
    ![
      "actionId",
      "sourceCardInstanceId",
      "targetServerId",
      "capabilityKey",
    ].every((k) => text(value[k])) ||
    !integer(value.stateVersion) ||
    !integer(value.sourceDefinitionId) ||
    value.sourceDefinitionId === 0 ||
    (value.sourceServerId !== null && !text(value.sourceServerId)) ||
    (value.runId !== null && (!integer(value.runId) || value.runId === 0)) ||
    !Array.isArray(value.iceOrder) ||
    value.iceOrder.some((id) => !text(id)) ||
    new Set(value.iceOrder).size !== value.iceOrder.length ||
    typeof value.sourceTrashed !== "boolean" ||
    value.expires !== "encounter_end" ||
    (value.complete !== true && value.complete !== false)
  )
    return invalid();
  if (!value.complete) {
    if (!text(value.reason)) return invalid();
  } else {
    if (
      !text(value.targetIceInstanceId) ||
      !integer(value.targetDefinitionId) ||
      value.targetDefinitionId === 0 ||
      ![
        "actionCredits",
        "actionClicks",
        "rezCredits",
        "activationCredits",
        "corpCreditsAfterPreparationAndUse",
        "remainingEndTheRunCount",
      ].every((k) => integer(value[k])) ||
      value.remainingEndTheRunCount === 0 ||
      !value.iceOrder.includes(value.targetIceInstanceId) ||
      (value.context === "install" &&
        !sameStructure(value.iceOrder, [value.targetIceInstanceId]))
    )
      return invalid();
    validateEncounterStrengthProjection(value);
    validateEncounterStrengthLifecycle(value, invalid);
  }
  return structuredClone(
    value,
  ) as unknown as VisibleCorpEncounterStrengthPreparationQuote;
}

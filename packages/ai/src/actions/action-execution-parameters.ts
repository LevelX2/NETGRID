import type { LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

/** Execution selectors are declared by the Engine, not inferred from arbitrary
 * quote/routing metadata. Each declaration remains bound to its native payload. */
export function currentActionExecutionParameters(action: LegalAction) {
  const parameters = action.executionParameters;
  // Only an on-play variable selection requires this declaration. The basic
  // remove_tag receipt adds the actual removed amount after execution; that
  // result is not a selector and must not rename its observed invocation.
  const tagSelection =
    action.type === "play_event" &&
    action.payload?.cardImplementationTagMode === "up_to_amount"
      ? action.payload.removeTagAmount
      : undefined;
  if (
    (tagSelection !== undefined &&
      parameters?.removeTagAmount !== tagSelection) ||
    (parameters !== undefined &&
      (!parameters ||
        typeof parameters !== "object" ||
        Array.isArray(parameters) ||
        Object.entries(parameters).some(
          ([key, value]) =>
            !key ||
            /quote|projection/i.test(key) ||
            [
              "actionid",
              "matchid",
              "choiceid",
              "requestfingerprint",
              "stateversion",
              "statehash",
            ].includes(key.toLowerCase()) ||
            !["string", "number", "boolean"].includes(typeof value) ||
            (typeof value === "number" && !Number.isFinite(value)) ||
            action.payload?.[key] !== value,
        )))
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Declare current native execution selectors and bind every value to its actual Engine payload.",
    });
  return parameters === undefined ? undefined : { ...parameters };
}

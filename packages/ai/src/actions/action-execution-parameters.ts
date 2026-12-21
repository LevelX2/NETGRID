import { actionAmountParameterKey, type LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

/** Execution selectors are declared by the Engine, not inferred from arbitrary
 * quote/routing metadata. Each declaration remains bound to its native payload. */
export function currentActionExecutionParameters(action: LegalAction) {
  const parameters = action.executionParameters;
  const amountKey = actionAmountParameterKey(action.type, action.payload);
  const amount = amountKey && parameters?.[amountKey];
  const consumesResource =
    action.side === "runner" &&
    action.type === "trash_accessed_card" &&
    action.payload?.hiddenResourceCurrentAccessTrash === true;
  if (
    (consumesResource &&
      (typeof parameters?.hiddenResourceSourceCardId !== "string" ||
        !parameters.hiddenResourceSourceCardId.trim())) ||
    (amountKey &&
      (typeof amount !== "number" ||
        !Number.isSafeInteger(amount) ||
        amount < 0 ||
        amount !== action.payload?.[amountKey] ||
        (amountKey === "removeTagAmount" &&
          amount !== action.payload?.cardImplementationTagAmount))) ||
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

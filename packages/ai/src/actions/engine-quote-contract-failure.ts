import type { LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
/** Source/action facts only; no recommendation or replacement behavior. */
export function engineQuoteContractFailure(
  action: LegalAction,
  requirement: string,
): PlanResolutionFailure {
  return new PlanResolutionFailure("engine_quote_contract_failed", {
    side: action.side,
    stateVersion: action.expiresAtStateVersion,
    timingPoint: action.timingPoint,
    legalActionTypes: [action.type],
    unresolvedActionIds: [action.actionId],
    owner: "rules_contract",
    removalCondition: requirement,
  });
}

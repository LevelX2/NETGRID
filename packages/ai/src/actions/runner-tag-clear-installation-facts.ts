import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

export function validateRunnerTagClearInstallationQuote(action: LegalAction) {
  const quote = action.runnerTagClearInstallationQuote;
  if (!quote) return;
  const card = planningCardByDefinitionId(quote.sourceDefinitionId);
  const ability = card?.engine.abilities?.some(
    (a) =>
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
        quote.activationAbilityId &&
      a.kind === "activated" &&
      a.effects.length === 1 &&
      a.effects[0]?.kind === "remove_tags" &&
      (a.effects[0].mode === "all" ||
        (a.effects[0].mode === "amount" &&
          (a.effects[0].amount ?? 0) >= quote.removableTags)),
  );
  if (
    action.type !== "install_card" ||
    action.side !== "runner" ||
    action.actionId !== quote.installActionId ||
    action.expiresAtStateVersion !== quote.stateVersion ||
    !ability ||
    !Number.isSafeInteger(quote.removableTags) ||
    quote.removableTags <= 0 ||
    !Number.isSafeInteger(quote.totalClickCost) ||
    quote.totalClickCost < 2 ||
    !Number.isSafeInteger(quote.totalCreditCost) ||
    quote.totalCreditCost < 0
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind tag clearing to the real current install, its exact paid activation, and visible tags.",
    });
  const {
    stateVersion,
    installActionId,
    sourceDefinitionId,
    activationAbilityId,
    removableTags,
    totalClickCost,
    totalCreditCost,
  } = quote;
  return {
    stateVersion,
    installActionId,
    sourceDefinitionId,
    activationAbilityId,
    removableTags,
    totalClickCost,
    totalCreditCost,
  };
}

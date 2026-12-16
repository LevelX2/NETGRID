import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { isRemoteServerId, type LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

export function validateRunnerAgendaSubtypePreparationQuote(
  action: LegalAction,
) {
  const q = action.runnerAgendaSubtypePreparationQuote;
  if (!q) return;
  const card = planningCardByDefinitionId(q.sourceDefinitionId);
  const agenda = planningCardByDefinitionId(q.agendaDefinitionId);
  const matchingSubtype = agenda?.engine.characteristics?.subtypes?.some(
    (sub) => sub.toLowerCase().replace(/[ -]+/gu, "_") === q.subtype,
  );
  if (
    action.side !== "runner" ||
    (action.type !== "install_card" &&
      (action.type !== "trigger_ability" ||
        action.payload?.runnerAbility !== "change_license_agenda_subtype")) ||
    action.actionId !== q.preparationActionId ||
    action.expiresAtStateVersion !== q.stateVersion ||
    action.payload?.selectedSubtype !== q.subtype ||
    !card?.engine.runnerAgendaSubtypeLicense?.choices.includes(q.subtype) ||
    !isRemoteServerId(q.targetServerId) ||
    agenda?.cardType !== "agenda" ||
    !matchingSubtype ||
    !Number.isSafeInteger(q.creditsAfterVictory) ||
    q.creditsAfterVictory < 0
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind this action to the current selected agenda subtype and proven visible victory route.",
    });
  const {
    stateVersion,
    preparationActionId,
    sourceDefinitionId,
    subtype,
    targetServerId,
    agendaDefinitionId,
    creditsAfterVictory,
  } = q;
  return {
    stateVersion,
    preparationActionId,
    sourceDefinitionId,
    subtype,
    targetServerId,
    agendaDefinitionId,
    creditsAfterVictory,
  };
}

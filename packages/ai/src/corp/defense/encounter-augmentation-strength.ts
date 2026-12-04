import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  assessEncounterStrengthExchange,
  sameStructure,
  validateCurrentEncounterStrengthQuote,
} from "./current-encounter-strength-quote";

/** Same Defense exchange policy as a paid boost, bound to this exact public choice. */
export function assessEncounterAugmentationStrength(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const run = input.playerView.run,
    ice = run?.encounteredIce;
  const effect =
    ice?.definitionId &&
    planningCardByDefinitionId(ice.definitionId)?.engine.iceEncounter;
  const quotes =
    ice?.currentEncounterDefenseQuotes?.filter(
      (q) => q.actionId === action.actionId,
    ) ?? [];
  if (
    !run ||
    !ice ||
    !effect ||
    effect.kind !== "optional_strength_with_encounter_end_counter" ||
    quotes.length !== 1
  )
    throw Error("corp_encounter_augmentation_strength_quote_missing");
  const q = validateCurrentEncounterStrengthQuote(quotes[0]);
  if (
    q.kind !== "ice_strength" ||
    q.actionId !== action.actionId ||
    q.capabilityKey !== effect.capabilityKey ||
    q.sourceCardInstanceId !== ice.instanceId ||
    q.sourceDefinitionId !== ice.definitionId ||
    q.targetIceInstanceId !== ice.instanceId ||
    q.targetDefinitionId !== ice.definitionId ||
    q.sourceServerId !== run.attackedServerId ||
    q.targetServerId !== run.attackedServerId ||
    q.runId !== run.runId ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.creditCost !== 0 ||
    q.sourceTrashed ||
    action.costs.length !== 0
  )
    throw Error("corp_encounter_augmentation_strength_quote_binding_invalid");
  if (!q.complete)
    return { productive: false, reason: `unresolved_${q.reason}`, value: 0 };
  if (
    q.corpCreditsAfter !== input.playerView.own.credits ||
    !sameStructure(q.encounterEndCounter, effect.effect.encounterEndCounter) ||
    !q.beforeChoice ||
    !sameStructure(q.beforeChoice, ice.effectiveRunQuote)
  )
    throw Error("corp_encounter_augmentation_strength_projection_invalid");
  return assessEncounterStrengthExchange(q);
}
